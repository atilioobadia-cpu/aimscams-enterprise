using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record CrbFacilityRecord(
    string MemberNo,
    string BorrowerName,
    string NationalId,
    string Phone,
    string AccountNumber,
    string FacilityStatus,
    string Currency,
    long DisbursedPrincipalMinorUnits,
    long OutstandingPrincipalMinorUnits,
    long ArrearsMinorUnits,
    int DaysPastDue,
    string Classification,
    string? LastPaymentDate,
    int GuarantorCount);

public sealed record CrbExportResult(
    Guid BatchId,
    DateOnly AsOfDate,
    string Format,
    int RecordCount,
    string Sha256Checksum,
    IReadOnlyList<CrbFacilityRecord> Records,
    string? CsvContent);

public sealed class CrbExportService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<CrbExportResult> GenerateExportAsync(
        BranchScope scope,
        DateOnly asOfDate,
        string format,
        CancellationToken cancellationToken)
    {
        var normalizedFormat = string.Equals(format, "csv", StringComparison.OrdinalIgnoreCase) ? "CSV" : "JSON";

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(cancellationToken);
        if (!scope.InstitutionWide)
            loans = loans.Where(l => l.BranchId is { } b && scope.Allows(b)).ToList();

        var clientIds = loans.Select(l => l.ClientId).Distinct().ToList();
        var loanIds = loans.Select(l => l.Id).ToList();

        var clients = clientIds.Count == 0
            ? new Dictionary<Guid, Client>()
            : await db.Clients.AsNoTracking()
                .Where(c => c.InstitutionId == scope.InstitutionId && clientIds.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id, cancellationToken);

        var installments = loanIds.Count == 0
            ? []
            : await db.LoanScheduleInstallments.AsNoTracking()
                .Where(i => i.InstitutionId == scope.InstitutionId && loanIds.Contains(i.LoanAccountId) && i.DueDate <= asOfDate)
                .ToListAsync(cancellationToken);

        var guarantorLoanIds = loanIds.Count == 0
            ? []
            : await db.LoanGuarantors.AsNoTracking()
                .Where(g => g.InstitutionId == scope.InstitutionId && loanIds.Contains(g.LoanAccountId) && g.Status == "ACTIVE")
                .Select(g => g.LoanAccountId)
                .ToListAsync(cancellationToken);
        var guarantorCounts = guarantorLoanIds
            .GroupBy(id => id)
            .ToDictionary(g => g.Key, g => g.Count());

        var repaymentRows = loanIds.Count == 0
            ? []
            : await db.FinancialTransactions.AsNoTracking()
                .Where(t => t.InstitutionId == scope.InstitutionId &&
                    t.LoanAccountId != null &&
                    loanIds.Contains(t.LoanAccountId.Value) &&
                    t.LoanOperation == "REPAYMENT" &&
                    t.Status == "POSTED")
                .Select(t => new { LoanAccountId = t.LoanAccountId!.Value, t.ValueDate })
                .ToListAsync(cancellationToken);
        var lastPayments = repaymentRows
            .GroupBy(r => r.LoanAccountId)
            .ToDictionary(g => g.Key, g => g.Max(r => r.ValueDate));

        var records = new List<CrbFacilityRecord>(loans.Count);
        foreach (var loan in loans)
        {
            clients.TryGetValue(loan.ClientId, out var client);
            var loanInstallments = installments.Where(i => i.LoanAccountId == loan.Id).ToList();
            var arrearsMinor = loanInstallments.Sum(i =>
                Math.Max(0, i.PrincipalDueMinorUnits - i.PrincipalPaidMinorUnits) +
                Math.Max(0, i.InterestDueMinorUnits - i.InterestPaidMinorUnits) +
                Math.Max(0, i.ChargesDueMinorUnits - i.ChargesPaidMinorUnits) +
                Math.Max(0, i.PenaltiesDueMinorUnits - i.PenaltiesPaidMinorUnits));

            var oldestUnpaid = loanInstallments
                .Where(i =>
                    (i.PrincipalDueMinorUnits - i.PrincipalPaidMinorUnits) +
                    (i.InterestDueMinorUnits - i.InterestPaidMinorUnits) > 0)
                .OrderBy(i => i.DueDate)
                .FirstOrDefault();

            var dpd = oldestUnpaid is null ? loan.OverdueDays : Math.Max(0, asOfDate.DayNumber - oldestUnpaid.DueDate.DayNumber);
            var classification = dpd switch
            {
                >= 361 => "LOSS",
                >= 181 => "DOUBTFUL",
                >= 91 => "SUBSTANDARD",
                >= 31 => "WATCH",
                _ => "CURRENT"
            };
            var outstanding = Math.Max(0, loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits - loan.WrittenOffPrincipalMinorUnits);
            lastPayments.TryGetValue(loan.Id, out var lastPay);

            records.Add(new CrbFacilityRecord(
                MemberNo: client?.MemberNo ?? client?.ReferenceNo ?? "",
                BorrowerName: client?.FullName ?? loan.MemberName,
                NationalId: client?.NationalId ?? "",
                Phone: client?.Phone ?? "",
                AccountNumber: loan.AccountNumber,
                FacilityStatus: loan.Status,
                Currency: "TZS",
                DisbursedPrincipalMinorUnits: loan.DisbursedPrincipalMinorUnits,
                OutstandingPrincipalMinorUnits: outstanding,
                ArrearsMinorUnits: arrearsMinor,
                DaysPastDue: dpd,
                Classification: classification,
                LastPaymentDate: lastPay == default ? null : lastPay.ToString("yyyy-MM-dd"),
                GuarantorCount: guarantorCounts.GetValueOrDefault(loan.Id)));
        }

        string? csvContent = normalizedFormat == "CSV" ? BuildCsv(records) : null;
        var checksumPayload = csvContent ?? JsonSerializer.Serialize(records);
        var sha256 = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(checksumPayload))).ToLowerInvariant();

        var batch = new CrbExportBatch
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            AsOfDate = asOfDate,
            Format = normalizedFormat,
            RecordCount = records.Count,
            Sha256Checksum = sha256,
            GeneratedByUserId = scope.UserId,
            GeneratedAt = clock.GetUtcNow()
        };
        db.CrbExportBatches.Add(batch);
        await db.SaveChangesAsync(cancellationToken);

        return new CrbExportResult(batch.Id, asOfDate, normalizedFormat, records.Count, sha256, records, csvContent);
    }

    public async Task<IReadOnlyList<CrbExportBatch>> GetHistoryAsync(
        Guid institutionId, CancellationToken cancellationToken) =>
        await db.CrbExportBatches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId)
            .OrderByDescending(b => b.GeneratedAt)
            .Take(50)
            .ToListAsync(cancellationToken);

    private static string BuildCsv(IReadOnlyList<CrbFacilityRecord> records)
    {
        var sb = new StringBuilder();
        sb.AppendLine("MemberNo,BorrowerName,NationalId,Phone,AccountNumber,FacilityStatus,Currency,DisbursedPrincipalMinorUnits,OutstandingPrincipalMinorUnits,ArrearsMinorUnits,DaysPastDue,Classification,LastPaymentDate,GuarantorCount");
        foreach (var r in records)
        {
            sb.Append(EscapeCsv(r.MemberNo)).Append(',')
              .Append(EscapeCsv(r.BorrowerName)).Append(',')
              .Append(EscapeCsv(r.NationalId)).Append(',')
              .Append(EscapeCsv(r.Phone)).Append(',')
              .Append(EscapeCsv(r.AccountNumber)).Append(',')
              .Append(EscapeCsv(r.FacilityStatus)).Append(',')
              .Append(EscapeCsv(r.Currency)).Append(',')
              .Append(r.DisbursedPrincipalMinorUnits).Append(',')
              .Append(r.OutstandingPrincipalMinorUnits).Append(',')
              .Append(r.ArrearsMinorUnits).Append(',')
              .Append(r.DaysPastDue).Append(',')
              .Append(EscapeCsv(r.Classification)).Append(',')
              .Append(EscapeCsv(r.LastPaymentDate ?? "")).Append(',')
              .Append(r.GuarantorCount)
              .AppendLine();
        }
        return sb.ToString();
    }

    public static string EscapeCsv(string value)
    {
        if (string.IsNullOrEmpty(value)) return "";
        var trimmedStart = value.TrimStart();
        if (value[0] is '\t' or '\r' ||
            (trimmedStart.Length > 0 && trimmedStart[0] is '=' or '+' or '-' or '@'))
        {
            value = "'" + value;
        }
        if (value.Contains(',') || value.Contains('"') || value.Contains('\n') || value.Contains('\r'))
            return "\"" + value.Replace("\"", "\"\"") + "\"";
        return value;
    }
}
