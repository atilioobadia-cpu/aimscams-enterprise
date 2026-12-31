using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Transactions;

public sealed record SavingsTransferRequest(
    Guid SourceSavingsAccountId,
    Guid DestinationSavingsAccountId,
    long AmountMinorUnits,
    string? SourceReference = null,
    string? ValueDate = null,
    string? IdempotencyKey = null,
    string? Narration = null);

public sealed record SavingsToLoanTransferRequest(
    Guid SourceSavingsAccountId,
    Guid LoanAccountId,
    long AmountMinorUnits,
    string? SourceReference = null,
    string? ValueDate = null,
    string? IdempotencyKey = null,
    string? Narration = null);

public sealed record AccountTransferResult(
    bool Success,
    string? Error,
    int StatusCode,
    IReadOnlyList<Guid> TransactionIds,
    bool IsInterBranch = false);

public sealed class AccountTransferService(
    EnterpriseDbContext db,
    TransactionPostingService transactions,
    TimeProvider clock)
{
    public async Task<AccountTransferResult> RequestSavingsToSavingsAsync(
        BranchScope scope, SavingsTransferRequest input, CancellationToken cancellationToken)
    {
        if (input.AmountMinorUnits <= 0)
            return new AccountTransferResult(false, "Transfer amount must be positive.", 400, []);
        if (input.SourceSavingsAccountId == Guid.Empty || input.DestinationSavingsAccountId == Guid.Empty ||
            input.SourceSavingsAccountId == input.DestinationSavingsAccountId)
            return new AccountTransferResult(false, "Select two distinct savings accounts.", 400, []);

        var source = await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == input.SourceSavingsAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        var dest = await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == input.DestinationSavingsAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (source is null || dest is null)
            return new AccountTransferResult(false, "Source or destination savings account was not found.", 404, []);

        var sourceBranchId = source.BranchId ?? await db.Clients.AsNoTracking()
            .Where(c => c.Id == source.ClientId && c.InstitutionId == scope.InstitutionId)
            .Select(c => c.BranchId)
            .FirstOrDefaultAsync(cancellationToken);
        var destBranchId = dest.BranchId ?? await db.Clients.AsNoTracking()
            .Where(c => c.Id == dest.ClientId && c.InstitutionId == scope.InstitutionId)
            .Select(c => c.BranchId)
            .FirstOrDefaultAsync(cancellationToken);
        if (sourceBranchId is not { } srcBranch || !scope.Allows(srcBranch))
            return new AccountTransferResult(false, "Source savings account is outside your granted branch scope.", 403, []);
        if (destBranchId is not { } dstBranch)
            return new AccountTransferResult(false, "Destination savings account is missing a branch assignment.", 409, []);

        var sourceProduct = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == source.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        var destProduct = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == dest.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (sourceProduct is null || destProduct is null)
            return new AccountTransferResult(false, "Source or destination savings product was not found.", 409, []);

        var sourceLedger = await ResolveUniqueActiveLedgerAsync(scope.InstitutionId, sourceProduct.GeneralLedgerCode, cancellationToken);
        var destLedger = await ResolveUniqueActiveLedgerAsync(scope.InstitutionId, destProduct.GeneralLedgerCode, cancellationToken);
        if (sourceLedger is null || destLedger is null)
            return new AccountTransferResult(false, "Both savings products require a unique active control ledger in the chart of accounts.", 409, []);

        var now = clock.GetUtcNow();
        var valueDate = string.IsNullOrWhiteSpace(input.ValueDate)
            ? DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd")
            : input.ValueDate.Trim();
        var tag = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        var baseRef = string.IsNullOrWhiteSpace(input.SourceReference) ? $"XFER-{tag}" : input.SourceReference.Trim();
        var baseKey = string.IsNullOrWhiteSpace(input.IdempotencyKey) ? $"xfer-{Guid.NewGuid():N}" : input.IdempotencyKey.Trim();
        var narration = string.IsNullOrWhiteSpace(input.Narration)
            ? $"Transfer from {source.AccountNumber} to {dest.AccountNumber}."
            : input.Narration.Trim();

        // Same-branch single balanced transfer.
        if (srcBranch == dstBranch)
        {
            var req = new CreateTransactionRequest(
                "Account Transfer", "Transfer", input.AmountMinorUnits, "TZS", 0, 0,
                $"Transfer {source.AccountNumber} -> {dest.AccountNumber}", narration,
                valueDate, baseRef, baseKey,
                [
                    new PostingLineInput(sourceLedger.Id, input.AmountMinorUnits, 0, "SourceSavings"),
                    new PostingLineInput(destLedger.Id, 0, input.AmountMinorUnits, "DestinationSavings")
                ],
                SavingsAccountId: source.Id,
                Channel: TransactionChannelResolver.InternalTransfer,
                DestinationSavingsAccountId: dest.Id);

            var created = await transactions.CreateAsync(scope, srcBranch, req, cancellationToken);
            if (created.Transaction is null)
                return new AccountTransferResult(false, created.Error ?? "Transfer could not be created.", created.StatusCode, []);
            var submitted = created.Transaction.Status == TransactionStatus.Draft
                ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
                : created;
            if (submitted.Transaction is null)
                return new AccountTransferResult(false, submitted.Error ?? "Transfer could not be submitted.", submitted.StatusCode, []);

            return new AccountTransferResult(true, null, 202, [submitted.Transaction.Id], false);
        }

        // Cross-branch two-leg inter-branch transfer.
        var interBranchLedgerId = await db.AccountingSettings.AsNoTracking()
            .Where(s => s.InstitutionId == scope.InstitutionId)
            .Select(s => s.InterBranchLedgerId)
            .FirstOrDefaultAsync(cancellationToken);
        if (interBranchLedgerId is not { } ibLedgerId ||
            !await db.CoaLedgers.AsNoTracking().AnyAsync(l => l.InstitutionId == scope.InstitutionId && l.Id == ibLedgerId && l.IsActive, cancellationToken))
            return new AccountTransferResult(false, "Configure an active Inter-Branch clearing ledger in Accounting Settings before cross-branch transfers.", 409, []);

        var leg1Req = new CreateTransactionRequest(
            "Inter-Branch Transfer Out", "Transfer", input.AmountMinorUnits, "TZS", 0, 0,
            $"IB Transfer Out {source.AccountNumber} -> {dest.AccountNumber}", narration,
            valueDate, $"{baseRef}-L1", $"{baseKey}-l1",
            [
                new PostingLineInput(sourceLedger.Id, input.AmountMinorUnits, 0, "SourceSavings"),
                new PostingLineInput(ibLedgerId, 0, input.AmountMinorUnits, "InterBranch")
            ],
            SavingsAccountId: source.Id,
            Channel: TransactionChannelResolver.InternalTransfer);
        var leg1Created = await transactions.CreateAsync(scope, srcBranch, leg1Req, cancellationToken);
        if (leg1Created.Transaction is null)
            return new AccountTransferResult(false, leg1Created.Error ?? "Inter-branch leg 1 failed.", leg1Created.StatusCode, []);
        var leg1Submitted = leg1Created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, leg1Created.Transaction.Id, cancellationToken)
            : leg1Created;
        if (leg1Submitted.Transaction is null)
            return new AccountTransferResult(false, leg1Submitted.Error ?? "Inter-branch leg 1 submission failed.", leg1Submitted.StatusCode, []);

        var leg2Req = new CreateTransactionRequest(
            "Inter-Branch Transfer In", "Transfer", input.AmountMinorUnits, "TZS", 0, 0,
            $"IB Transfer In {source.AccountNumber} -> {dest.AccountNumber}", narration,
            valueDate, $"{baseRef}-L2", $"{baseKey}-l2",
            [
                new PostingLineInput(ibLedgerId, input.AmountMinorUnits, 0, "InterBranch"),
                new PostingLineInput(destLedger.Id, 0, input.AmountMinorUnits, "DestinationSavings")
            ],
            Channel: TransactionChannelResolver.InternalTransfer,
            DestinationSavingsAccountId: dest.Id);
        var leg2Scope = new BranchScope(scope.InstitutionId, scope.UserId, true, []);
        var leg2Created = await transactions.CreateAsync(leg2Scope, dstBranch, leg2Req, cancellationToken);
        if (leg2Created.Transaction is null)
            return new AccountTransferResult(false, leg2Created.Error ?? "Inter-branch leg 2 failed.", leg2Created.StatusCode, [leg1Submitted.Transaction.Id]);
        var leg2Submitted = leg2Created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(leg2Scope, leg2Created.Transaction.Id, cancellationToken)
            : leg2Created;
        if (leg2Submitted.Transaction is null)
            return new AccountTransferResult(false, leg2Submitted.Error ?? "Inter-branch leg 2 submission failed.", leg2Submitted.StatusCode, [leg1Submitted.Transaction.Id]);

        var leg1Entity = await db.FinancialTransactions.SingleAsync(t => t.Id == leg1Submitted.Transaction.Id, cancellationToken);
        var leg2Entity = await db.FinancialTransactions.SingleAsync(t => t.Id == leg2Submitted.Transaction.Id, cancellationToken);
        leg1Entity.LinkedInterBranchTransactionId = leg2Entity.Id;
        leg2Entity.LinkedInterBranchTransactionId = leg1Entity.Id;
        await db.SaveChangesAsync(cancellationToken);

        return new AccountTransferResult(true, null, 202, [leg1Entity.Id, leg2Entity.Id], true);
    }

    public async Task<AccountTransferResult> RequestSavingsToLoanRepaymentAsync(
        BranchScope scope, SavingsToLoanTransferRequest input, CancellationToken cancellationToken)
    {
        if (input.AmountMinorUnits <= 0)
            return new AccountTransferResult(false, "Repayment amount must be positive.", 400, []);

        var source = await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == input.SourceSavingsAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (source is null)
            return new AccountTransferResult(false, "Source savings account not found.", 404, []);
        var product = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == source.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null)
            return new AccountTransferResult(false, "Source savings product not found.", 409, []);
        var savingsLedger = await ResolveUniqueActiveLedgerAsync(scope.InstitutionId, product.GeneralLedgerCode, cancellationToken);
        if (savingsLedger is null)
            return new AccountTransferResult(false, "Source savings product is missing an active control ledger.", 409, []);

        var loan = await db.LoanAccounts.Include(l => l.Charges).AsNoTracking().SingleOrDefaultAsync(
            l => l.Id == input.LoanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null)
            return new AccountTransferResult(false, "Loan account not found.", 404, []);
        if (loan.BranchId is not { } branchId || !scope.Allows(branchId))
            return new AccountTransferResult(false, "Loan account is outside your granted branch scope.", 403, []);

        var now = clock.GetUtcNow();
        var valueDate = DateOnly.TryParse(input.ValueDate, out var parsedDate)
            ? parsedDate
            : DateOnly.FromDateTime(now.UtcDateTime);

        var (quote, quoteError) = await transactions.GetLoanRepaymentQuoteAsync(
            scope, loan.Id, input.AmountMinorUnits, valueDate, cancellationToken);
        if (quote is null)
            return new AccountTransferResult(false, quoteError ?? "Could not calculate loan repayment quote.", 409, []);

        var lines = new List<PostingLineInput>
        {
            new(savingsLedger.Id, input.AmountMinorUnits, 0, "Savings")
        };

        // Resolve standard loan control ledgers from COA.
        if (quote.PrincipalMinorUnits > 0)
        {
            var principalLedger = await FindLedgerByCodesAsync(scope.InstitutionId, ["1201", "1101", "1200"], cancellationToken);
            if (principalLedger is null) return new AccountTransferResult(false, "Loan principal receivable ledger not configured.", 409, []);
            lines.Add(new PostingLineInput(principalLedger.Id, 0, quote.PrincipalMinorUnits, "Principal"));
        }
        var accruedPaid = Math.Min(quote.InterestMinorUnits, loan.AccruedInterestMinorUnits);
        var cashInterest = quote.InterestMinorUnits - accruedPaid;
        if (accruedPaid > 0)
        {
            var intRecLedger = await FindLedgerByCodesAsync(scope.InstitutionId, ["1205", "1105", "1301"], cancellationToken);
            if (intRecLedger is null) return new AccountTransferResult(false, "Accrued interest receivable ledger not configured.", 409, []);
            lines.Add(new PostingLineInput(intRecLedger.Id, 0, accruedPaid, "InterestReceivable"));
        }
        if (cashInterest > 0)
        {
            var intIncLedgerId = loan.InterestIncomeLedgerId ??
                (await FindLedgerByCodesAsync(scope.InstitutionId, ["4001", "4101"], cancellationToken))?.Id;
            if (intIncLedgerId is not { } resolvedIntInc) return new AccountTransferResult(false, "Interest income ledger not configured.", 409, []);
            lines.Add(new PostingLineInput(resolvedIntInc, 0, cashInterest, "Interest"));
        }
        if (quote.ChargesMinorUnits > 0)
        {
            var chargeLedgerId = loan.Charges.FirstOrDefault(c => c.IncomeLedgerId.HasValue)?.IncomeLedgerId ??
                loan.ManagementFeeLedgerId ??
                (await FindLedgerByCodesAsync(scope.InstitutionId, ["4100", "4002"], cancellationToken))?.Id;
            if (chargeLedgerId is not { } resolvedCharge) return new AccountTransferResult(false, "Charge income ledger not configured.", 409, []);
            lines.Add(new PostingLineInput(resolvedCharge, 0, quote.ChargesMinorUnits, "Charges"));
        }
        if (quote.PenaltiesMinorUnits > 0)
        {
            var penaltyLedger = await FindLedgerByCodesAsync(scope.InstitutionId, ["4003", "4103", "4100"], cancellationToken);
            if (penaltyLedger is null) return new AccountTransferResult(false, "Penalty income ledger not configured.", 409, []);
            lines.Add(new PostingLineInput(penaltyLedger.Id, 0, quote.PenaltiesMinorUnits, "Penalties"));
        }
        if (quote.OverpaymentMinorUnits > 0)
        {
            var overpayLedger = await FindLedgerByCodesAsync(scope.InstitutionId, ["2004"], cancellationToken);
            if (overpayLedger is null) return new AccountTransferResult(false, "Overpayment liability ledger (2004) not configured.", 409, []);
            lines.Add(new PostingLineInput(overpayLedger.Id, 0, quote.OverpaymentMinorUnits, "Overpayment"));
        }

        var tag = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        var req = new CreateTransactionRequest(
            "Loan Repayment", "Loan", input.AmountMinorUnits, "TZS", 0, 0,
            $"Savings repayment {source.AccountNumber} -> {loan.AccountNumber}",
            string.IsNullOrWhiteSpace(input.Narration) ? $"Savings-funded repayment from {source.AccountNumber} to {loan.AccountNumber}." : input.Narration.Trim(),
            valueDate.ToString("yyyy-MM-dd"),
            string.IsNullOrWhiteSpace(input.SourceReference) ? $"SAV-REP-{tag}" : input.SourceReference.Trim(),
            string.IsNullOrWhiteSpace(input.IdempotencyKey) ? $"sav-rep-{Guid.NewGuid():N}" : input.IdempotencyKey.Trim(),
            lines,
            new LoanPostingInput(loan.Id, "REPAYMENT", quote.PrincipalMinorUnits, quote.InterestMinorUnits, quote.ChargesMinorUnits, quote.PenaltiesMinorUnits, 0),
            SavingsAccountId: source.Id,
            Channel: TransactionChannelResolver.InternalTransfer);

        var created = await transactions.CreateAsync(scope, branchId, req, cancellationToken);
        if (created.Transaction is null)
            return new AccountTransferResult(false, created.Error ?? "Savings-to-loan repayment could not be created.", created.StatusCode, []);
        var submitted = created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
            : created;
        if (submitted.Transaction is null)
            return new AccountTransferResult(false, submitted.Error ?? "Savings-to-loan repayment could not be submitted.", submitted.StatusCode, []);

        return new AccountTransferResult(true, null, 202, [submitted.Transaction.Id], false);
    }

    private async Task<Accounting.CoaLedger?> ResolveUniqueActiveLedgerAsync(
        Guid institutionId, string? code, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(code)) return null;
        var matches = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.Code == code.Trim() && l.IsActive)
            .ToListAsync(cancellationToken);
        return matches.Count == 1 ? matches[0] : null;
    }

    private async Task<Accounting.CoaLedger?> FindLedgerByCodesAsync(
        Guid institutionId, string[] candidateCodes, CancellationToken cancellationToken)
    {
        foreach (var code in candidateCodes)
        {
            var found = await ResolveUniqueActiveLedgerAsync(institutionId, code, cancellationToken);
            if (found is not null) return found;
        }
        return null;
    }
}
