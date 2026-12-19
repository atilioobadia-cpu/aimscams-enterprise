using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<CoaGroup>> ListGroupsAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.CoaGroups
            .AsNoTracking()
            .Where(group => group.InstitutionId == institutionId && group.IsActive)
            .OrderBy(group => group.SortOrder)
            .ThenBy(group => group.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CoaLedger>> ListLedgersAsync(Guid institutionId, string? search, CancellationToken cancellationToken)
    {
        var query = db.CoaLedgers
            .AsNoTracking()
            .Where(ledger => ledger.InstitutionId == institutionId && ledger.IsActive);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(ledger =>
                ledger.Name.Contains(term) || ledger.Code.Contains(term));
        }

        var ledgers = await query
            .OrderBy(ledger => ledger.Code)
            .ThenBy(ledger => ledger.Name)
            .ToListAsync(cancellationToken);

        var ledgerIds = ledgers.Select(ledger => ledger.Id).ToList();
        var balances = await db.LedgerBalances.AsNoTracking()
            .Where(balance => balance.InstitutionId == institutionId && ledgerIds.Contains(balance.LedgerId))
            .ToListAsync(cancellationToken);
        var balanceByLedger = balances.ToDictionary(balance => balance.LedgerId);
        foreach (var ledger in ledgers)
        {
            if (balanceByLedger.TryGetValue(ledger.Id, out var balance))
            {
                ledger.DebitMinorUnits = balance.DebitMinorUnits;
                ledger.CreditMinorUnits = balance.CreditMinorUnits;
            }
        }
        return ledgers;
    }

    public async Task<CoaGroup?> GetGroupAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.CoaGroups
            .AsNoTracking()
            .SingleOrDefaultAsync(group => group.InstitutionId == institutionId && group.Id == id, cancellationToken);
    }

    public async Task<CoaLedger?> GetLedgerAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.CoaLedgers
            .AsNoTracking()
            .SingleOrDefaultAsync(ledger => ledger.InstitutionId == institutionId && ledger.Id == id, cancellationToken);
    }

    public async Task<(CoaGroup? Group, string? Error)> CreateGroupAsync(Guid institutionId, CreateCoaGroupRequest input, CancellationToken cancellationToken)
    {
        var name = input.Name?.Trim() ?? "";
        var code = input.Code?.Trim() ?? "";
        var groupType = input.GroupType?.Trim() ?? "";
        if (name.Length is 0 or > 128 || code.Length > 32 || !CoaGroupTypes.IsCanonical(groupType))
            return (null, "Enter a group name, valid group type, and a code no longer than 32 characters.");

        if (input.ParentGroupId is Guid parentId && !await db.CoaGroups.AnyAsync(
                group => group.Id == parentId && group.InstitutionId == institutionId && group.IsActive,
                cancellationToken))
            return (null, "The selected parent group is unavailable.");

        var group = new CoaGroup
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            ParentGroupId = input.ParentGroupId,
            Name = name,
            Code = code,
            GroupType = groupType,
            SortOrder = Math.Clamp(input.SortOrder, 0, 100000),
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        db.CoaGroups.Add(group);
        await db.SaveChangesAsync(cancellationToken);
        return (group, null);
    }

    public async Task<(CoaGroup? Group, string? Error)> UpdateGroupAsync(Guid institutionId, Guid id, UpdateCoaGroupRequest input, CancellationToken cancellationToken)
    {
        var group = await db.CoaGroups.SingleOrDefaultAsync(
            item => item.Id == id && item.InstitutionId == institutionId, cancellationToken);
        if (group is null) return (null, "The selected group is unavailable.");

        var name = input.Name?.Trim() ?? group.Name;
        var code = input.Code?.Trim() ?? group.Code;
        var groupType = input.GroupType?.Trim() ?? group.GroupType;
        if (name.Length is 0 or > 128 || code.Length > 32 || !CoaGroupTypes.IsSupported(groupType))
            return (null, "Enter a group name, valid group type, and a code no longer than 32 characters.");

        if (input.ParentGroupId is Guid parentId && parentId != group.Id && !await db.CoaGroups.AnyAsync(
                item => item.Id == parentId && item.InstitutionId == institutionId && item.IsActive,
                cancellationToken))
            return (null, "The selected parent group is unavailable.");

        group.Name = name;
        group.Code = code;
        group.GroupType = groupType;
        group.ParentGroupId = input.ClearParent ? null : (input.ParentGroupId ?? group.ParentGroupId);
        group.SortOrder = Math.Clamp(input.SortOrder ?? group.SortOrder, 0, 100000);
        group.IsActive = input.IsActive ?? group.IsActive;
        group.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return (group, null);
    }

    public async Task<(CoaLedger? Ledger, string? Error)> CreateLedgerAsync(Guid institutionId, CreateCoaLedgerRequest input, CancellationToken cancellationToken)
    {
        var name = input.Name?.Trim() ?? "";
        var code = input.Code?.Trim() ?? "";
        var description = input.Description?.Trim();
        if (name.Length is 0 or > 128 || code.Length is 0 or > 32 || description?.Length > 512)
            return (null, "Enter a ledger name, a code up to 32 characters, and a description up to 512 characters.");

        if (!await db.CoaGroups.AnyAsync(
                group => group.Id == input.GroupId && group.InstitutionId == institutionId && group.IsActive,
                cancellationToken))
            return (null, "The selected group is unavailable.");

        var optionalError = await ValidateLedgerOptionsAsync(institutionId, input.BankCashAccountId, input.CategoryId, input.OpeningBalanceDc, input.OpeningBalanceMinorUnits, input.Notes, cancellationToken);
        if (optionalError is not null) return (null, optionalError);

        var ledger = new CoaLedger
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            GroupId = input.GroupId,
            Name = name,
            Code = code,
            Description = string.IsNullOrEmpty(description) ? null : description,
            OpeningBalanceMinorUnits = input.OpeningBalanceMinorUnits,
            OpeningBalanceDc = string.IsNullOrWhiteSpace(input.OpeningBalanceDc) ? "Debit" : input.OpeningBalanceDc,
            OpeningDate = input.OpeningDate,
            BankCashAccountId = input.BankCashAccountId,
            Reconciliation = input.Reconciliation,
            CategoryId = input.CategoryId,
            MaturityDate = input.MaturityDate,
            Notes = string.IsNullOrWhiteSpace(input.Notes) ? null : input.Notes.Trim(),
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        db.CoaLedgers.Add(ledger);
        await db.SaveChangesAsync(cancellationToken);
        return (ledger, null);
    }

    public async Task<(CoaLedger? Ledger, string? Error)> UpdateLedgerAsync(Guid institutionId, Guid id, UpdateCoaLedgerRequest input, CancellationToken cancellationToken)
    {
        var ledger = await db.CoaLedgers.SingleOrDefaultAsync(item => item.InstitutionId == institutionId && item.Id == id, cancellationToken);
        if (ledger is null) return (null, "Ledger not found.");
        var name = input.Name?.Trim() ?? "";
        var code = input.Code?.Trim() ?? "";
        var description = input.Description?.Trim();
        if (name.Length is 0 or > 128 || code.Length is 0 or > 32 || description?.Length > 512)
            return (null, "Enter a ledger name, a code up to 32 characters, and a description up to 512 characters.");
        if (!await db.CoaGroups.AnyAsync(group => group.Id == input.GroupId && group.InstitutionId == institutionId && group.IsActive, cancellationToken))
            return (null, "The selected parent group is unavailable.");
        var optionalError = await ValidateLedgerOptionsAsync(institutionId, input.BankCashAccountId, input.CategoryId, input.OpeningBalanceDc, input.OpeningBalanceMinorUnits, input.Notes, cancellationToken);
        if (optionalError is not null) return (null, optionalError);

        ledger.Name = name;
        ledger.Code = code;
        ledger.GroupId = input.GroupId;
        ledger.Description = string.IsNullOrEmpty(description) ? null : description;
        ledger.OpeningBalanceMinorUnits = input.OpeningBalanceMinorUnits;
        ledger.OpeningBalanceDc = input.OpeningBalanceDc;
        ledger.OpeningDate = input.OpeningDate;
        ledger.BankCashAccountId = input.BankCashAccountId;
        ledger.Reconciliation = input.Reconciliation;
        ledger.CategoryId = input.CategoryId;
        ledger.MaturityDate = input.MaturityDate;
        ledger.Notes = string.IsNullOrWhiteSpace(input.Notes) ? null : input.Notes.Trim();
        ledger.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return (ledger, null);
    }

    private async Task<string?> ValidateLedgerOptionsAsync(Guid institutionId, Guid? bankCashAccountId, Guid? categoryId, string? openingBalanceDc, long? openingBalanceMinorUnits, string? notes, CancellationToken cancellationToken)
    {
        if (bankCashAccountId is Guid accountId && !await db.CashBankAccounts.AnyAsync(account => account.Id == accountId && account.InstitutionId == institutionId, cancellationToken))
            return "The selected bank or cash account is unavailable.";
        if (categoryId is Guid selectedCategoryId && !await db.AccountingCategories.AnyAsync(category => category.Id == selectedCategoryId && category.InstitutionId == institutionId, cancellationToken))
            return "The selected category is unavailable.";
        if (openingBalanceMinorUnits < 0 || openingBalanceDc is not ("Debit" or "Credit") || notes?.Length > 2048)
            return "Enter a valid opening balance direction and notes no longer than 2048 characters.";
        return null;
    }
}

public sealed record CreateCoaGroupRequest(string Name, string? Code, string GroupType, Guid? ParentGroupId, int SortOrder);
public sealed record UpdateCoaGroupRequest(string? Name, string? Code, string? GroupType, Guid? ParentGroupId, bool ClearParent, int? SortOrder, bool? IsActive);
public sealed record CreateCoaLedgerRequest(string Name, string Code, Guid GroupId, string? Description, long? OpeningBalanceMinorUnits = null, string? OpeningBalanceDc = "Debit", DateOnly? OpeningDate = null, Guid? BankCashAccountId = null, bool Reconciliation = false, Guid? CategoryId = null, DateOnly? MaturityDate = null, string? Notes = null);
public sealed record UpdateCoaLedgerRequest(string? Name, string? Code, Guid GroupId, string? Description, long? OpeningBalanceMinorUnits, string OpeningBalanceDc, DateOnly? OpeningDate, Guid? BankCashAccountId, bool Reconciliation, Guid? CategoryId, DateOnly? MaturityDate, string? Notes);
