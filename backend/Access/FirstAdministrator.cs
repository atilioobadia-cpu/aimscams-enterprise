using System.Data;
using System.ComponentModel.DataAnnotations;
using Aimscams.Enterprise.Api.Auditing;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Aimscams.Enterprise.Api.Access;

public sealed class FirstAdministrator(
    EnterpriseDbContext db,
    UserManager<StaffUser> users,
    RoleManager<IdentityRole<Guid>> roles)
{
    public async Task CreateAsync(Guid institutionId, string email, string password)
    {
        if (institutionId == Guid.Empty || string.IsNullOrWhiteSpace(email) ||
            email.Length > 256 || !new EmailAddressAttribute().IsValid(email.Trim()) ||
            string.IsNullOrEmpty(password))
        {
            throw new ArgumentException("Institution, email and password are required.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted);
        var connection = db.Database.GetDbConnection();
        await using var permission = connection.CreateCommand();
        permission.Transaction = db.Database.CurrentTransaction!.GetDbTransaction();
        permission.CommandText = """
            SELECT current_user, COALESCE(
                (SELECT pg_has_role(current_user, oid, 'MEMBER')
                 FROM pg_roles WHERE rolname = 'aimscams_bootstrap_operator'), false)
            """;
        await using var reader = await permission.ExecuteReaderAsync();
        if (!await reader.ReadAsync() || !reader.GetBoolean(1))
        {
            throw new UnauthorizedAccessException("Database operator is not authorized for bootstrap.");
        }
        var operatorName = reader.GetString(0);
        await reader.DisposeAsync();

        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(794314867211)");
        if (await db.BootstrapRecords.AnyAsync() || await db.Users.AnyAsync())
        {
            throw new InvalidOperationException("The initial administrator can only be provisioned in an empty user store.");
        }

        const string roleName = "Admin";
        if (await roles.RoleExistsAsync(roleName))
        {
            throw new InvalidOperationException("The administrator role already exists.");
        }
        EnsureSuccess(await roles.CreateAsync(new IdentityRole<Guid>(roleName)));

        var administrator = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = email.Trim(),
            Email = email.Trim(),
            // Local bootstrap is performed by the trusted database operator. In
            // Development, this account must be eligible for the configured
            // local sign-in policy, which may deliberately skip email OTP.
            EmailConfirmed = true,
            LockoutEnabled = true
        };
        EnsureSuccess(await users.CreateAsync(administrator, password));
        var adminRole = await roles.FindByNameAsync(roleName);
        EnsureSuccess(await users.AddToRoleAsync(administrator, roleName));

        var permissions = new[]
        {
            "accounting.rows",
            "accounting.view",
            "clients.edit",
            "clients.view",
            "dashboard.members.view",
            "imports.create",
            "imports.execute",
            "imports.view",
            "loans.approve",
            "loans.create",
            "loans.delete",
            "loans.edit",
            "loans.view",
            "messages.edit",
            "messages.view",
            "reports.view",
            "savings.create",
            "savings.delete",
            "savings.edit",
            "savings.view",
            "shares.create",
            "shares.edit",
            "shares.view",
            "settings.accounting.edit",
            "settings.accounting.view",
            "settings.branch.create",
            "settings.branch.delete",
            "settings.branch.edit",
            "settings.branch.view",
            "settings.organisation.edit",
            "settings.organisation.view",
            "settings.policy.delete",
            "settings.policy.edit",
            "settings.policy.view",
            "settings.product.create",
            "settings.product.delete",
            "settings.product.edit",
            "settings.product.view",
            "settings.regulatory.edit",
            "settings.regulatory.verify",
            "settings.regulatory.view",
            "settings.role.create",
            "settings.role.delete",
            "settings.role.edit",
            "settings.role.view",
            "settings.user.create",
            "settings.user.edit",
            "settings.user.view",
            "transactions.approve",
            "transactions.create",
            "transactions.reverse",
            "transactions.view",
        };
        foreach (var perm in permissions)
        {
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = adminRole!.Id,
                InstitutionId = institutionId,
                InstitutionWide = true,
                Permission = perm,
            });
        }
        db.BootstrapRecords.Add(new BootstrapRecord
        {
            Id = 1,
            AdministratorId = administrator.Id,
            DatabaseOperator = operatorName,
            CreatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    public async Task ConfirmExistingBootstrapAdministratorEmailAsync()
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted);
        var connection = db.Database.GetDbConnection();
        await using var permission = connection.CreateCommand();
        permission.Transaction = db.Database.CurrentTransaction!.GetDbTransaction();
        permission.CommandText = """
            SELECT current_user, COALESCE(
                (SELECT pg_has_role(current_user, oid, 'MEMBER')
                 FROM pg_roles WHERE rolname = 'aimscams_bootstrap_operator'), false)
            """;
        await using var reader = await permission.ExecuteReaderAsync();
        if (!await reader.ReadAsync() || !reader.GetBoolean(1))
        {
            throw new UnauthorizedAccessException("Database operator is not authorized for bootstrap.");
        }
        var operatorName = reader.GetString(0);
        await reader.DisposeAsync();

        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(794314867211)");
        var bootstrapRecords = await db.BootstrapRecords.ToListAsync();
        if (bootstrapRecords.Count != 1)
        {
            throw new InvalidOperationException("A single first-administrator bootstrap record is required.");
        }

        var bootstrap = bootstrapRecords[0];
        var administrator = await users.FindByIdAsync(bootstrap.AdministratorId.ToString());
        if (administrator is null || administrator.IsDisabled || !administrator.LockoutEnabled)
        {
            throw new InvalidOperationException("The bootstrap administrator account is unavailable.");
        }
        if (administrator.EmailConfirmed)
        {
            await transaction.CommitAsync();
            return;
        }

        var token = await users.GenerateEmailConfirmationTokenAsync(administrator);
        EnsureSuccess(await users.ConfirmEmailAsync(administrator, token));
        db.AuditEvents.Add(AuditEvent.Record(
            administrator.InstitutionId, administrator.Id,
            "bootstrap-admin-email-confirmed", "success", operatorName,
            DateTimeOffset.UtcNow, "StaffUser", administrator.Id.ToString()));
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    private static void EnsureSuccess(IdentityResult result)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(
                string.Join(" ", result.Errors.Select(error => error.Description)));
        }
    }
}
