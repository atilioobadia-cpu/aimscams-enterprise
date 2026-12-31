using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record TransactionReportLine(
    string TransactionNumber,
    string TransactionDate,
    string TransactionTime,
    string Type,
    long AmountMinorUnits,
    string DrCr,
    string Branch,
    string Region,
    string AccountNumber,
    string AccountType,
    string ProductName,
    string ClientName,
    string MemberId,
    string Group,
    string Origin,
    string Comment,
    string TransactionReferenceCode,
    string PhoneNumber,
    string ExternalId,
    string LoanOfficer = "",
    string ReversalUser = "");

public sealed record TransactionReportView(IReadOnlyList<TransactionReportLine> Lines);

public sealed class TransactionReportService(EnterpriseDbContext db)
{
    public async Task<TransactionReportView> GetAsync(Guid institutionId, string? typeFilter, string? categoryFilter, bool feeOnly, CancellationToken ct)
    {
        var query = db.FinancialTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == institutionId);

        if (!string.IsNullOrEmpty(categoryFilter))
        {
            query = query.Where(t => t.Category == categoryFilter);
        }

        if (feeOnly)
        {
            query = query.Where(t => t.FeeMinorUnits > 0 || t.LoanManagementFeeMinorUnits > 0);
        }

        var transactions = await query
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(ct);

        var branchIds = transactions.Where(t => t.BranchId.HasValue).Select(t => t.BranchId!.Value).Distinct().ToList();
        var branches = await db.Branches.AsNoTracking()
            .Where(b => branchIds.Contains(b.Id))
            .ToDictionaryAsync(b => b.Id, ct);

        var loanAccountIds = transactions.Where(t => t.LoanAccountId.HasValue).Select(t => t.LoanAccountId!.Value).Distinct().ToList();
        var loanAccounts = await db.LoanAccounts.AsNoTracking()
            .Where(l => loanAccountIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, ct);

        var savingsAccountIds = transactions.Where(t => t.SavingsAccountId.HasValue).Select(t => t.SavingsAccountId!.Value).Distinct().ToList();
        var savingsAccounts = await db.SavingsAccounts.AsNoTracking()
            .Where(s => savingsAccountIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, ct);

        var clientIds = loanAccounts.Values.Select(l => l.ClientId).Distinct().ToList();
        clientIds.AddRange(savingsAccounts.Values.Select(s => s.ClientId));
        clientIds = clientIds.Distinct().ToList();
        var clients = await db.Clients.AsNoTracking()
            .Where(c => clientIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);

        var groupIds = clients.Values.Where(c => c.GroupId.HasValue).Select(c => c.GroupId!.Value)
            .Concat(loanAccounts.Values.Where(l => l.GroupId.HasValue).Select(l => l.GroupId!.Value))
            .Distinct().ToList();
        var groups = await db.MemberGroups.AsNoTracking()
            .Where(g => groupIds.Contains(g.Id))
            .ToDictionaryAsync(g => g.Id, ct);

        var makerIds = transactions.Select(t => t.MakerUserId).Where(id => id != Guid.Empty).Distinct().ToList();
        var staffUsers = makerIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.Users.AsNoTracking()
                .Where(u => makerIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => string.IsNullOrWhiteSpace(u.FullName) ? (u.UserName ?? u.Email ?? "") : u.FullName, ct);

        var lines = transactions.Select(t =>
        {
            branches.TryGetValue(t.BranchId ?? Guid.Empty, out var branch);
            loanAccounts.TryGetValue(t.LoanAccountId ?? Guid.Empty, out var loanAcct);
            savingsAccounts.TryGetValue(t.SavingsAccountId ?? Guid.Empty, out var savingsAcct);

            Client? client = null;
            if (loanAcct != null) clients.TryGetValue(loanAcct.ClientId, out client);
            else if (savingsAcct != null) clients.TryGetValue(savingsAcct.ClientId, out client);

            MemberGroup? group = null;
            var groupId = loanAcct?.GroupId ?? client?.GroupId;
            if (groupId.HasValue) groups.TryGetValue(groupId.Value, out group);

            string accountNumber = "";
            string accountType = "";
            string productName = "";
            if (loanAcct != null)
            {
                accountNumber = loanAcct.AccountNumber;
                accountType = "Loan";
                productName = loanAcct.ProductName;
            }
            else if (savingsAcct != null)
            {
                accountNumber = savingsAcct.AccountNumber;
                accountType = "Savings";
                productName = "";
            }

            return new TransactionReportLine(
                t.Number,
                t.ValueDate.ToString("yyyy-MM-dd"),
                t.CreatedAt.ToString("HH:mm:ss"),
                t.Type,
                t.AmountMinorUnits,
                t.Category == "Credit" ? "Cr" : "Dr",
                branch?.Name ?? "",
                branch?.Region ?? "",
                accountNumber,
                accountType,
                productName,
                client?.FullName ?? t.Narration ?? "",
                client?.ReferenceNo ?? "",
                group?.Name ?? "",
                t.Channel ?? "",
                t.Narration ?? "",
                t.Reference ?? "",
                client?.Phone ?? "",
                t.SourceReference ?? "",
                loanAcct?.LoanOfficerName ?? "",
                staffUsers.GetValueOrDefault(t.MakerUserId, "")
            );
        }).ToList();

        if (!string.IsNullOrEmpty(typeFilter))
        {
            lines = lines.Where(l => l.Type.Contains(typeFilter, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        return new TransactionReportView(lines);
    }
}