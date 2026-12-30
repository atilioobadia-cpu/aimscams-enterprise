using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record NotesOfAccountLine(
    string LedgerCode,
    string LedgerName,
    long CurrentMinorUnits,
    long PriorMinorUnits);

public sealed record NotesOfAccountNote(
    string NoteNumber,
    string GroupCode,
    string GroupName,
    string GroupType,
    IReadOnlyList<NotesOfAccountLine> Lines,
    long TotalCurrentMinorUnits,
    long TotalPriorMinorUnits);

public sealed record NotesOfAccountView(
    string AsAtDate,
    string PriorAsAtDate,
    IReadOnlyList<NotesOfAccountNote> Notes);

public sealed class NotesOfAccountService(EnterpriseDbContext db)
{
    private static readonly Dictionary<string, string> NoteNumbers = new(StringComparer.Ordinal)
    {
        ["1000"] = "2",
        ["1010"] = "3",
        ["1200"] = "4",
        ["1500"] = "5",
        ["1700"] = "6",
        ["2000"] = "7",
        ["4000"] = "8",
        ["4100"] = "9",
        ["5100"] = "10",
        ["5200"] = "11",
        ["5500"] = "12",
        ["2200"] = "13",
        ["1100"] = "14",
        ["1300"] = "15",
        ["1400"] = "16",
        ["1600"] = "17",
        ["2100"] = "18",
        ["2300"] = "19",
        ["2400"] = "20",
        ["2500"] = "21",
        ["2600"] = "22",
        ["2700"] = "23",
        ["3000"] = "24",
        ["3100"] = "25",
        ["3200"] = "26",
        ["3300"] = "27",
        ["3400"] = "28",
        ["4200"] = "29",
        ["4300"] = "30",
        ["4400"] = "31",
        ["4500"] = "32",
        ["5000"] = "33",
        ["5300"] = "34",
        ["5400"] = "35",
        ["5600"] = "36",
        ["5700"] = "37",
        ["5800"] = "38",
        ["5900"] = "39",
    };

    public async Task<NotesOfAccountView> GetAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var priorAsAtDate = asAtDate.AddYears(-1);
        var ledgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                             join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                             where ledger.InstitutionId == institutionId && ledger.IsActive
                             orderby group_.Code, ledger.Code, ledger.Name
                             select new { ledger, group_ })
            .ToListAsync(cancellationToken);

        var journalCurrent = await LedgerNetByDateAsync(institutionId, asAtDate, cancellationToken);
        var journalPrior = await LedgerNetByDateAsync(institutionId, priorAsAtDate, cancellationToken);

        var notes = new List<NotesOfAccountNote>();
        var usedNoteNumbers = new HashSet<string>(NoteNumbers.Values, StringComparer.Ordinal);
        var nextDynamicNote = NoteNumbers.Values
            .Select(v => int.TryParse(v, out var n) ? n : 0)
            .DefaultIfEmpty(0)
            .Max() + 1;
        foreach (var group in ledgers.Select(x => x.group_).DistinctBy(x => x.Id))
        {
            var groupLedgers = ledgers.Where(x => x.group_.Id == group.Id).ToList();
            var lines = new List<NotesOfAccountLine>();
            long totalCurrent = 0;
            long totalPrior = 0;
            foreach (var item in groupLedgers)
            {
                var isAssetOrExpense = CoaGroupTypes.Matches(item.group_.GroupType, CoaAccountClass.Asset) ||
                                       CoaGroupTypes.Matches(item.group_.GroupType, CoaAccountClass.Expense);
                var openingCurrent = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, asAtDate, isAssetOrExpense);
                var openingPrior = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, priorAsAtDate, isAssetOrExpense);
                var jc = journalCurrent.GetValueOrDefault(item.ledger.Id);
                var jp = journalPrior.GetValueOrDefault(item.ledger.Id);
                long current;
                long prior;
                if (isAssetOrExpense)
                {
                    current = openingCurrent + (jc.Debit - jc.Credit);
                    prior = openingPrior + (jp.Debit - jp.Credit);
                }
                else
                {
                    current = openingCurrent + (jc.Credit - jc.Debit);
                    prior = openingPrior + (jp.Credit - jp.Debit);
                }
                if (current == 0 && prior == 0) continue;
                lines.Add(new NotesOfAccountLine(item.ledger.Code, item.ledger.Name, current, prior));
                totalCurrent += current;
                totalPrior += prior;
            }
            if (lines.Count == 0) continue;
            if (!NoteNumbers.TryGetValue(group.Code, out var noteNumber) || string.IsNullOrWhiteSpace(noteNumber))
            {
                while (!usedNoteNumbers.Add(nextDynamicNote.ToString()))
                {
                    nextDynamicNote++;
                }
                noteNumber = nextDynamicNote.ToString();
                nextDynamicNote++;
            }
            notes.Add(new NotesOfAccountNote(noteNumber, group.Code, group.Name, group.GroupType, lines, totalCurrent, totalPrior));
        }

        return new NotesOfAccountView(asAtDate.ToString("yyyy-MM-dd"), priorAsAtDate.ToString("yyyy-MM-dd"), notes);
    }

    private static long IncludedOpening(long? amount, string dc, DateOnly? openingDate, DateOnly asAtDate, bool isAssetOrExpense)
    {
        if (openingDate.HasValue && openingDate.Value > asAtDate) return 0;
        var value = amount ?? 0;
        var isCredit = string.Equals(dc, "Credit", StringComparison.OrdinalIgnoreCase);
        if (isAssetOrExpense) return isCredit ? -value : value;
        return isCredit ? value : -value;
    }

    private async Task<Dictionary<Guid, (long Debit, long Credit)>> LedgerNetByDateAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var rows = await (from line in db.JournalLines.AsNoTracking()
                          join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                          where line.InstitutionId == institutionId && entry.PostingDate <= asAtDate
                          group line by line.LedgerId into grouped
                          select new { LedgerId = grouped.Key, Debit = grouped.Sum(x => x.DebitMinorUnits), Credit = grouped.Sum(x => x.CreditMinorUnits) })
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(row => row.LedgerId, row => (row.Debit, row.Credit));
    }
}