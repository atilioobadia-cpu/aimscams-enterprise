using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Diagnostics;
using Aimscams.Enterprise.Api.Messaging;
using IEmailSender = Aimscams.Enterprise.Api.Messaging.IEmailSender;


namespace Aimscams.Enterprise.Api.Access;

public sealed record InviteUserResult(Guid UserId, Guid InvitationId);

public sealed class UserInvitationService(
    UserManager<StaffUser> users,
    RoleManager<IdentityRole<Guid>> roles,
    EnterpriseDbContext db,
    IEmailSender mailer,
    TimeProvider clock,
    ILogger<UserInvitationService> logger)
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
        if (input.BranchIds is not null)
        {
            foreach (var branchId in input.BranchIds)
            {
                db.UserBranchAccesses.Add(new UserBranchAccess
                {
                    Id = Guid.NewGuid(),
                    UserId = user.Id,
                    InstitutionId = institutionId,
                    BranchId = branchId,
                });
            }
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
        db.UserInvitations.Add(invitation);
        await db.SaveChangesAsync(cancellationToken);

        // Send invitation email.
        var subject = "CAMS account invitation";
        var body = $"You have been invited to CAMS. Use the following token to set your password:\n\n{token}\n\nThis invitation expires in 7 days.";
        try
        {
            await mailer.SendAsync(email, subject, body, cancellationToken);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            logger.LogWarning(
                "Invitation email was not accepted by SMTP. Flow invitation; correlation {CorrelationId}; category {Category}.",
                Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N"),
                EmailRuntimeConfiguration.FailureCategory(error));
        }

        return new InviteUserResult(user.Id, invitation.Id);
    }

    public async Task<bool> AcceptAsync(string token, string newPassword, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var invitationId = UserInvitation.ReadInvitationId(token);
        if (invitationId is null)
        {
            return false;
        }

        var invitation = await db.UserInvitations.FindAsync([invitationId.Value], cancellationToken);
        if (invitation is null || !invitation.TryConsume(token, now))
        {
            return false;
        }

        var user = await users.FindByIdAsync(invitation.UserId.ToString());
        if (user is null || user.IsDisabled)
        {
            await db.SaveChangesAsync(cancellationToken);
            return false;
        }

        var identityToken = await users.GeneratePasswordResetTokenAsync(user);
        var result = await users.ResetPasswordAsync(user, identityToken, newPassword);
        if (!result.Succeeded)
        {
            await db.SaveChangesAsync(cancellationToken);
            return false;
        }

        user.EmailConfirmed = true;
        await users.UpdateAsync(user);
        await db.SaveChangesAsync(cancellationToken);

        return true;
    }
}
