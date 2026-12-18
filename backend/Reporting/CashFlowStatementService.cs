using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record CashFlowLine(
    string LedgerCode,
    string LedgerName,
    long AmountMinorUnits);

public sealed record CashFlowSection(
    string Title,
    IReadOnlyList<CashFlowLine> Lines,
    long TotalMinorUnits);

public sealed record CashFlowStatementView(
    string AsAtDate,
    string PriorAsAtDate,
    CashFlowSection Operating,
    CashFlowSection Investing,
    CashFlowSection Financing,
    long NetChangeMinorUnits,
    long OpeningCashMinorUnits,
    long ClosingCashMinorUnits);

public sealed class CashFlowStatementService(EnterpriseDbContext db)
{
    public async Task<CashFlowStatementView> GetAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var priorAsAtDate = asAtDate.AddYears(-1);

        // Cash and cash equivalents: group 1000
        var cashGroup = await db.CoaGroups.AsNoTracking()
            .FirstOrDefaultAsync(g => g.InstitutionId == institutionId && g.Code == "1000", cancellationToken);
        var cashLedgerIds = cashGroup is null
            ? new List<Guid>()
            : await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == institutionId && l.GroupId == cashGroup.Id && l.IsActive)
                .Select(l => l.Id)
                .ToListAsync(cancellationToken);

        // Opening cash balance
        long openingCash = 0;
        if (cashLedgerIds.Count > 0)
        {
            var openingRows = await (from line in db.JournalLines.AsNoTracking()
                                    join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                    where line.InstitutionId == institutionId && cashLedgerIds.Contains(line.LedgerId) &&
                                          entry.PostingDate <= asAtDate.AddYears(-1)
                                    group line by line.LedgerId into g
                                    select new { Debit = g.Sum(x => x.DebitMinorUnits), Credit = g.Sum(x => x.CreditMinorUnits) })
                .ToListAsync(cancellationToken);
            foreach (var r in openingRows) openingCash += r.Debit - r.Credit;
        }

        // Get all non-cash ledgers grouped by class for activity classification
        var allLedgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                                join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                                where ledger.InstitutionId == institutionId && ledger.IsActive &&
                                      group_.Code != "1000"
                                select new { ledger, group_.GroupType, group_.Code })
            .ToListAsync(cancellationToken);

        // Journal net by ledger for current period
        var journalByLedger = await (from line in db.JournalLines.AsNoTracking()
                                    join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                    where line.InstitutionId == institutionId && entry.PostingDate <= asAtDate
                                    group line by line.LedgerId into g
                                    select new { LedgerId = g.Key, Debit = g.Sum(x => x.DebitMinorUnits), Credit = g.Sum(x => x.CreditMinorUnits) })
            .ToListAsync(cancellationToken);
        var journalMap = journalByLedger.ToDictionary(r => r.LedgerId, r => r.Debit - r.Credit);

        var operatingLines = new List<CashFlowLine>();
        var investingLines = new List<CashFlowLine>();
        var financingLines = new List<CashFlowLine>();
        long operatingTotal = 0, investingTotal = 0, financingTotal = 0;

        foreach (var item in allLedgers)
        {
            var net = journalMap.GetValueOrDefault(item.ledger.Id, 0);
            if (net == 0) continue;

            // Classify by group type
            var groupType = item.GroupType ?? "";
            var code = item.Code ?? "";
            var isOperating = groupType is "Incomes" or "Expenses" || code.StartsWith("14") || code.StartsWith("15");
            var isInvesting = code.StartsWith("11") || code.StartsWith("16") || code.StartsWith("17");
            var isFinancing = code.StartsWith("2") || code.StartsWith("3");

            var line = new CashFlowLine(item.ledger.Code, item.ledger.Name, net);
            if (isFinancing) { financingLines.Add(line); financingTotal += net; }
            else if (isInvesting) { investingLines.Add(line); investingTotal += net; }
            else { operatingLines.Add(line); operatingTotal += net; }
        }

        var netChange = operatingTotal + investingTotal + financingTotal;
        var closingCash = openingCash + netChange;

        return new CashFlowStatementView(
            asAtDate.ToString("yyyy-MM-dd"),
            priorAsAtDate.ToString("yyyy-MM-dd"),
            new CashFlowSection("Operating Activities", operatingLines, operatingTotal),
            new CashFlowSection("Investing Activities", investingLines, investingTotal),
            new CashFlowSection("Financing Activities", financingLines, financingTotal),
            netChange,
            openingCash,
            closingCash);
    }
}