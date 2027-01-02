using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;
using System.Security.Cryptography;
using System.Diagnostics;
using Aimscams.Enterprise.Api.Messaging;
using IEmailSender = Aimscams.Enterprise.Api.Messaging.IEmailSender;


namespace Aimscams.Enterprise.Api.Access;

public sealed record InviteUserResult(Guid UserId, Guid InvitationId);
public sealed record AcceptInvitationResult(bool Succeeded, string? Error);
public sealed class InvitationEmailDeliveryException(string message, Exception innerException) : Exception(message, innerException);

public sealed class UserInvitationService(
    UserManager<StaffUser> users,
    RoleManager<IdentityRole<Guid>> roles,
    EnterpriseDbContext db,
    IEmailSender mailer,
    TimeProvider clock,
    ILogger<UserInvitationService> logger,
    IConfiguration configuration,
    IHostEnvironment environment)
{
    public async Task<InviteUserResult> InviteAsync(
        Guid institutionId,
        CreateUserInput input,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input.Email))
        {
            throw new ArgumentException("Email is required.");
        }

        var email = input.Email!.Trim();

        var existing = await users.FindByEmailAsync(email);
        if (existing is not null)
        {
            throw new InvalidOperationException("A user with this email already exists.");
        }

        var fullName = string.Join(" ", new[] { input.FirstName, input.MiddleName, input.Surname }
            .Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!.Trim()));

        var branchIds = input.BranchIds?.Where(id => id != Guid.Empty).Distinct().ToList() ?? [];
        if (branchIds.Count > 0)
        {
            var hasForeignBranch = await db.Branches.AsNoTracking()
                .AnyAsync(b => branchIds.Contains(b.Id) && b.InstitutionId != institutionId, cancellationToken);
            if (hasForeignBranch)
            {
                throw new ArgumentException("One or more selected branches do not belong to this institution.");
            }
        }

        // Create with a random password that is never shared; the user sets their
        // own password through the invitation link.
        var randomPassword = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) + "Aa1!";

        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = email,
            Email = email,
            EmailConfirmed = false,
            FullName = string.IsNullOrWhiteSpace(fullName) ? null : fullName,
            CountryCode = input.CountryCode?.Trim(),
            PhoneNumber = input.PhoneNumber?.Trim(),
            PhoneNumberDisplay = string.IsNullOrWhiteSpace(input.CountryCode)
                ? input.PhoneNumber?.Trim()
                : $"{input.CountryCode} {input.PhoneNumber?.Trim()}",
            HasWBAAccess = input.HasWBAAccess ?? false,
            HasAccessToAllBranches = branchIds.Count == 0,
            IsTeller = input.IsTeller ?? false,
            LockoutEnabled = true,
        };

        var createResult = await users.CreateAsync(user, randomPassword);
        if (!createResult.Succeeded)
        {
            throw new InvalidOperationException(string.Join(" ", createResult.Errors.Select(e => e.Description)));
        }

        // Assign roles (only those that exist).
        if (input.RoleNames is not null)
        {
            foreach (var roleName in input.RoleNames)
            {
                if (await roles.RoleExistsAsync(roleName))
                {
                    await users.AddToRoleAsync(user, roleName);
                }
            }
        }

        // Persist branch access.
        foreach (var branchId in branchIds)
        {
            db.UserBranchAccesses.Add(new UserBranchAccess
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                InstitutionId = institutionId,
                BranchId = branchId,
            });
        }

        // Persist teller info.
        if (input.IsTeller == true && input.TellerInfo is not null)
        {
            var t = input.TellerInfo;
            db.TellerInfos.Add(new TellerInfo
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                InstitutionId = institutionId,
                BranchId = t.BranchId,
                TellerName = t.TellerName,
                GeneralLedgerId = t.GeneralLedgerId,
                ReserveLedgerId = t.ReserveLedgerId,
                OverageLedgerId = t.OverageLedgerId,
                ShortageLedgerId = t.ShortageLedgerId,
                PostPrincipalInterestPenaltySeparately = t.PostPrincipalInterestPenaltySeparately,
                AllowInterBranchAccountsLookup = t.AllowInterBranchAccountsLookup,
                AllowInterBranchTransactions = t.AllowInterBranchTransactions,
                TransactionModesJson = System.Text.Json.JsonSerializer.Serialize(t.TransactionModes),
                OpeningHoursPosting = t.OpeningHoursPosting,
                BackdatedRestriction = t.BackdatedRestriction,
                BackdatedAllowedDays = t.BackdatedAllowedDays,
                ClientTransactionPermissionsJson = System.Text.Json.JsonSerializer.Serialize(t.ClientTransactionPermissions),
                GeneralLedgerTransactionPermissionsJson = System.Text.Json.JsonSerializer.Serialize(t.GeneralLedgerTransactionPermissions),
            });
        }

        await db.SaveChangesAsync(cancellationToken);

        // Create invitation.
        var now = clock.GetUtcNow();
        var (invitation, token) = UserInvitation.Create(user.Id, now);
        var body = CreateInvitationEmailBody(token);
        db.UserInvitations.Add(invitation);
        await db.SaveChangesAsync(cancellationToken);

        // Send invitation email.
        var subject = "AIMSCAMS account invitation";
        try
        {
            await mailer.SendAsync(email, subject, body, cancellationToken);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            logger.LogWarning(
                "Invitation email was not accepted by SMTP. Flow invitation; correlation {CorrelationId}; category {Category}; detail {Detail}.",
                Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N"),
                EmailRuntimeConfiguration.FailureCategory(error),
                EmailRuntimeConfiguration.FailureDetail(error));
            throw new InvitationEmailDeliveryException("Invitation email was not accepted by the mail server.", error);
        }

        return new InviteUserResult(user.Id, invitation.Id);
    }

    public async Task ResendAsync(Guid institutionId, Guid userId, CancellationToken cancellationToken)
    {
        var user = await db.Users.FirstOrDefaultAsync(
            candidate => candidate.Id == userId && candidate.InstitutionId == institutionId,
            cancellationToken);
        if (user is null) throw new KeyNotFoundException("User not found.");
        if (user.IsDisabled) throw new InvalidOperationException("Invitation cannot be sent to an inactive user.");
        // Active confirmed users are also allowed to receive a fresh setup invitation link
        // (for example, SSO-provisioned staff setting a local password or admin-initiated re-invitation).

        var now = clock.GetUtcNow();
        var pendingInvitations = await db.UserInvitations
            .Where(invitation => invitation.UserId == userId && invitation.ConsumedAt == null)
            .ToListAsync(cancellationToken);

        var (invitation, token) = UserInvitation.Create(user.Id, now);
        var body = CreateInvitationEmailBody(token);
        db.UserInvitations.Add(invitation);
        await db.SaveChangesAsync(cancellationToken);

        var subject = "AIMSCAMS account invitation";
        try
        {
            await mailer.SendAsync(user.Email!, subject, body, cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception error)
        {
            // A failed SMTP attempt must not invalidate the invitation the user
            // already has. Remove only the token created for this attempt.
            db.UserInvitations.Remove(invitation);
            await db.SaveChangesAsync(CancellationToken.None);
            logger.LogWarning(
                "Invitation resend was not accepted by SMTP. Flow invitation; correlation {CorrelationId}; category {Category}; detail {Detail}.",
                Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N"),
                EmailRuntimeConfiguration.FailureCategory(error),
                EmailRuntimeConfiguration.FailureDetail(error));
            throw new InvitationEmailDeliveryException("Invitation email was not accepted by the mail server.", error);
        }

        foreach (var pendingInvitation in pendingInvitations)
        {
            pendingInvitation.Revoke(now);
        }
        await db.SaveChangesAsync(cancellationToken);
    }

    private string CreateInvitationEmailBody(string token)
    {
        var configuredBaseUrl = configuration["Frontend:BaseUrl"];
        if (string.IsNullOrWhiteSpace(configuredBaseUrl) &&
            (environment.IsDevelopment() || environment.IsEnvironment("Testing")))
        {
            configuredBaseUrl = "http://localhost:5173";
        }

        if (!Uri.TryCreate(configuredBaseUrl, UriKind.Absolute, out var frontendUri) ||
            (frontendUri.Scheme != Uri.UriSchemeHttps &&
             !(frontendUri.Scheme == Uri.UriSchemeHttp && frontendUri.IsLoopback)))
        {
            throw new InvalidOperationException("Frontend:BaseUrl must be an HTTPS URL; HTTP is allowed only for localhost.");
        }

        var invitationUri = new UriBuilder(frontendUri)
        {
            Path = "/accept-invitation",
            Query = string.Empty,
            Fragment = $"token={Uri.EscapeDataString(token)}",
        };

        return $"You have been invited to AIMSCAMS. Open this link to create your password:\n\n{invitationUri.Uri.AbsoluteUri}\n\nThen sign in using this email address and your new password. This invitation expires in 7 days.";
    }

    public async Task<bool> AcceptAsync(string token, string newPassword, CancellationToken cancellationToken)
    {
        return (await AcceptWithResultAsync(token, newPassword, cancellationToken)).Succeeded;
    }

    public async Task<AcceptInvitationResult> AcceptWithResultAsync(string token, string newPassword, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var invitationId = UserInvitation.ReadInvitationId(token);
        if (invitationId is null)
        {
            return new AcceptInvitationResult(false, "Invalid or expired invitation.");
        }

        var invitation = await db.UserInvitations.FindAsync([invitationId.Value], cancellationToken);
        if (invitation is null || !invitation.MatchesUnconsumed(token, now))
        {
            return new AcceptInvitationResult(false, "Invalid or expired invitation.");
        }

        var user = await users.FindByIdAsync(invitation.UserId.ToString());
        if (user is null || user.IsDisabled)
        {
            return new AcceptInvitationResult(false, "Invalid or expired invitation.");
        }

        // Validate password requirements BEFORE consuming the invitation token so a weak
        // password never burns a valid single-use setup link.
        var validationErrors = new List<string>();
        foreach (var validator in users.PasswordValidators)
        {
            var check = await validator.ValidateAsync(users, user, newPassword);
            if (!check.Succeeded)
            {
                validationErrors.AddRange(check.Errors.Select(e => e.Description));
            }
        }
        if (validationErrors.Count > 0)
        {
            return new AcceptInvitationResult(false, string.Join(" ", validationErrors.Distinct()));
        }

        var identityToken = await users.GeneratePasswordResetTokenAsync(user);
        var result = await users.ResetPasswordAsync(user, identityToken, newPassword);
        if (!result.Succeeded)
        {
            var message = string.Join(" ", result.Errors.Select(e => e.Description).Distinct());
            return new AcceptInvitationResult(
                false,
                string.IsNullOrWhiteSpace(message) ? "Could not set password. Please try again." : message);
        }

        if (!invitation.TryConsume(token, now))
        {
            return new AcceptInvitationResult(false, "Invalid or expired invitation.");
        }

        user.EmailConfirmed = true;
        await users.UpdateAsync(user);
        await db.SaveChangesAsync(cancellationToken);

        return new AcceptInvitationResult(true, null);
    }
}
