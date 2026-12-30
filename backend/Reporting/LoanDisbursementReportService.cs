using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanDisbursementLine(
    string DisbursementDate,
    string TransactionNumber,
    string AccountNumber,
    string ClientName,
    string ReferenceId,
    string NationalId,
    string DateOfBirth,
    string Gender,
    string Branch,
    int NumberOfDependents,
    string PersonWithDisability,
    string ImpairmentType,
    string LoanProduct,
    string LoanOfficer,
    string MemberType,
    string MembershipPolicy,
    string TenureType,
    int Tenure,
    long TotalLoanAmountMinorUnits,
    long ChargesMinorUnits,
    long TotalDisbursementAmountMinorUnits,
    long TotalInterestMinorUnits,
    string Group,
    string Region,
    string LoanOfficerId = "",
    string ProductId = "",
    string BranchId = "",
    string GroupId = "");

public sealed record LoanDisbursementReportView(IReadOnlyList<LoanDisbursementLine> Lines);

public sealed class LoanDisbursementReportService(EnterpriseDbContext db)
{
    public Task<LoanDisbursementReportView> GetAsync(Guid institutionId, CancellationToken ct) =>
        GetAsync(new BranchScope(institutionId, Guid.Empty, true, []), ct);

    public async Task<LoanDisbursementReportView> GetAsync(BranchScope scope, CancellationToken ct)
    {
        var txQuery = db.FinancialTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == scope.InstitutionId &&
                        t.Status == TransactionStatus.Posted &&
                        t.LoanAccountId.HasValue &&
                        t.LoanOperation == "DISBURSEMENT");
        if (!scope.InstitutionWide)
        {
            txQuery = txQuery.Where(t => t.BranchId.HasValue && scope.BranchIds.Contains(t.BranchId.Value));
        }

        var transactions = await txQuery
            .OrderByDescending(t => t.ValueDate)
            .ThenByDescending(t => t.PostedAt)
            .ToListAsync(ct);

        if (transactions.Count == 0)
        {
            return new LoanDisbursementReportView([]);
        }

        var loanIds = transactions.Select(t => t.LoanAccountId!.Value).Distinct().ToList();
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && loanIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, ct);

        var clientIds = loans.Values.Select(l => l.ClientId).Distinct().ToList();
        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == scope.InstitutionId && clientIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);

        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == scope.InstitutionId)
            .ToDictionaryAsync(b => b.Id, ct);

        var policies = await db.MembershipPolicies.AsNoTracking()
            .Where(p => p.InstitutionId == scope.InstitutionId)
            .ToDictionaryAsync(p => p.Id, ct);

        var groups = await db.MemberGroups.AsNoTracking()
            .Where(g => g.InstitutionId == scope.InstitutionId)
            .ToDictionaryAsync(g => g.Id, ct);

        var lines = new List<LoanDisbursementLine>(transactions.Count);
        foreach (var tx in transactions)
        {
            if (!loans.TryGetValue(tx.LoanAccountId!.Value, out var loan)) continue;
            clients.TryGetValue(loan.ClientId, out var client);
            var branchId = tx.BranchId ?? loan.BranchId ?? client?.BranchId;
            var branch = branchId.HasValue && branches.TryGetValue(branchId.Value, out var b) ? b : null;
            var policy = client?.MembershipPolicyId is { } pid && policies.TryGetValue(pid, out var p) ? p : null;
            var groupId = loan.GroupId ?? client?.GroupId;
            var group = groupId.HasValue && groups.TryGetValue(groupId.Value, out var g) ? g : null;

            var profile = ReadProfileMetadata(client?.ProfileJson);
            var chargesMinor = tx.LoanChargesMinorUnits + tx.LoanManagementFeeMinorUnits;
            var grossMinor = tx.LoanPrincipalMinorUnits > 0 ? tx.LoanPrincipalMinorUnits : tx.AmountMinorUnits;
            var netDisbursementMinor = Math.Max(0L, grossMinor - chargesMinor);

            lines.Add(new LoanDisbursementLine(
                tx.ValueDate.ToString("yyyy-MM-dd"),
                string.IsNullOrWhiteSpace(tx.Number) ? tx.Reference : tx.Number,
                loan.AccountNumber,
                client?.FullName ?? loan.MemberName,
                client?.ReferenceNo ?? loan.AccountNumber,
                client?.NationalId ?? "",
                profile.DateOfBirth,
                profile.Gender,
                branch?.Name ?? "",
                profile.Dependents,
                profile.Disability,
                profile.ImpairmentType,
                loan.ProductName,
                loan.LoanOfficerName,
                client?.ClientType ?? "INDIVIDUAL",
                policy?.Name ?? "",
                loan.TenureUnit,
                loan.Tenure,
                grossMinor,
                chargesMinor,
                netDisbursementMinor,
                loan.AccruedInterestMinorUnits,
                group?.Name ?? "",
                branch?.Region ?? "",
                loan.LoanOfficerId != Guid.Empty ? loan.LoanOfficerId.ToString() : "",
                loan.ProductId != Guid.Empty ? loan.ProductId.ToString() : "",
                branchId?.ToString() ?? "",
                groupId?.ToString() ?? ""));
        }

        return new LoanDisbursementReportView(lines);
    }

    private static (string DateOfBirth, string Gender, int Dependents, string Disability, string ImpairmentType) ReadProfileMetadata(string? profileJson)
    {
        if (string.IsNullOrWhiteSpace(profileJson)) return ("", "", 0, "No", "");
        try
        {
            using var doc = JsonDocument.Parse(profileJson);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return ("", "", 0, "No", "");
            var dob = ReadString(root, "dateOfBirth", "dob");
            var gender = ReadString(root, "gender", "sex");
            var dependents = ReadInt(root, "numberOfDependents", "dependents");
            var disability = ReadString(root, "personWithDisability", "disability");
            var impairment = ReadString(root, "impairmentType");
            return (dob, gender, dependents, string.IsNullOrWhiteSpace(disability) ? "No" : disability, impairment);
        }
        catch (JsonException)
        {
            return ("", "", 0, "No", "");
        }
    }

    private static string ReadString(JsonElement root, params string[] keys)
    {
        foreach (var key in keys)
        {
            if (root.TryGetProperty(key, out var prop) && prop.ValueKind == JsonValueKind.String)
                return prop.GetString() ?? "";
        }
        return "";
    }

    private static int ReadInt(JsonElement root, params string[] keys)
    {
        foreach (var key in keys)
        {
            if (root.TryGetProperty(key, out var prop))
            {
                if (prop.ValueKind == JsonValueKind.Number && prop.TryGetInt32(out var val)) return val;
                if (prop.ValueKind == JsonValueKind.String && int.TryParse(prop.GetString(), out var parsed)) return parsed;
            }
        }
        return 0;
    }
}