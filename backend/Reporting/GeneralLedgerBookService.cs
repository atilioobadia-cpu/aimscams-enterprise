using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record GeneralLedgerBookEntry(
    DateOnly Date,
    string Particulars,
    long DebitMinorUnits,
    long CreditMinorUnits,
    long BalanceMinorUnits);

public sealed record GeneralLedgerBookAccount(
    string LedgerCode,
    string LedgerName,
    IReadOnlyList<GeneralLedgerBookEntry> Entries);

public sealed record GeneralLedgerBookView(
    string FromDate,
    string ToDate,
    IReadOnlyList<GeneralLedgerBookAccount> Accounts);

public sealed class GeneralLedgerBookService(EnterpriseDbContext db)
{
    public async Task<GeneralLedgerBookView> GetAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, CancellationToken cancellationToken)
    {
        // Get all active ledgers ordered by code
        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.IsActive)
            .OrderBy(l => l.Code)
            .ToListAsync(cancellationToken);

        var accounts = new List<GeneralLedgerBookAccount>();

        foreach (var ledger in ledgers)
        {
            var entries = new List<GeneralLedgerBookEntry>();

            // Opening balance
            long opening = ledger.OpeningBalanceMinorUnits ?? 0;
            var isCredit = string.Equals(ledger.OpeningBalanceDc, "Credit", StringComparison.OrdinalIgnoreCase);
            var openingBalance = isCredit ? -opening : opening; // debit positive
            // Actually: for assets, debit increases. Opening balance DC tells us the side.
            // Let's use: if DC=Debit, balance is +opening (debit side); if DC=Credit, balance is -opening (credit side)
            openingBalance = isCredit ? -opening : opening;

            entries.Add(new GeneralLedgerBookEntry(fromDate, "Opening Balance", 0, 0, openingBalance));

            // Journal lines for this ledger within date range
            var lines = await (from line in db.JournalLines.AsNoTracking()
                               join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                               join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                               where line.InstitutionId == institutionId && line.LedgerId == ledger.Id &&
                                     entry.PostingDate >= fromDate && entry.PostingDate <= toDate
                               orderby entry.PostingDate, entry.CreatedAt, line.LineNo
                               select new { entry.PostingDate, transaction.Channel, line.DebitMinorUnits, line.CreditMinorUnits })
                .ToListAsync(cancellationToken);

            long running = openingBalance;
            foreach (var line in lines)
            {
                running += line.DebitMinorUnits - line.CreditMinorUnits;
                var particulars = string.IsNullOrWhiteSpace(line.Channel) ? "Journal Book" :
                    (line.Channel.Contains("Cash") || line.Channel.Contains("Teller") || line.Channel.Contains("Bank") ? "Cash Book" : "Journal Book");
                entries.Add(new GeneralLedgerBookEntry(
                    line.PostingDate,
                    particulars,
                    line.DebitMinorUnits,
                    line.CreditMinorUnits,
                    running));
            }

            // Closing balance
            entries.Add(new GeneralLedgerBookEntry(toDate, "Closing Balance", 0, 0, running));

            accounts.Add(new GeneralLedgerBookAccount(ledger.Code, ledger.Name, entries));
        }

        return new GeneralLedgerBookView(fromDate.ToString("yyyy-MM-dd"), toDate.ToString("yyyy-MM-dd"), accounts);
    }
}