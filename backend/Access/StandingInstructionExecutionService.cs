using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class StandingInstructionExecutionService(
    EnterpriseDbContext db,
    TransactionPostingService transactions,
    RoleGrantReader grants,
    TimeProvider clock)
{
    private const string TanzaniaTimeZone = "Africa/Dar_es_Salaam";

    public async Task<int> ExecuteAsync(Guid institutionId, CancellationToken cancellationToken) =>
        await ExecuteDueAsync(institutionId, null, cancellationToken);

    public async Task<int> ExecuteForLoanAsync(Guid institutionId, Guid loanAccountId, CancellationToken cancellationToken) =>
        await ExecuteDueAsync(institutionId, loanAccountId, cancellationToken);

    private async Task<int> ExecuteDueAsync(Guid institutionId, Guid? loanAccountId, CancellationToken cancellationToken)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(TanzaniaTimeZone);
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone).DateTime);
        var due = await db.StandingInstructions
            .Where(item => item.InstitutionId == institutionId && item.Status == "Active" &&
                item.NextExecutionDate <= today && (loanAccountId == null || item.LoanAccountId == loanAccountId))
            .OrderBy(item => item.NextExecutionDate).ThenBy(item => item.CreatedAt)
            .ToListAsync(cancellationToken);
        var submitted = 0;
        foreach (var instruction in due)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var result = await SubmitPeriodAsync(instruction, cancellationToken);
            if (result) submitted++;
        }
        return submitted;
    }

    private async Task<bool> SubmitPeriodAsync(StandingInstruction instruction, CancellationToken cancellationToken)
    {
        if (!HasCompleteExecutionConfiguration(instruction))
            return false;

        var creatorGrants = await grants.GetGrantsAsync(instruction.CreatedByUserId, "transactions.create", cancellationToken);
        var scope = BranchScope.From(instruction.InstitutionId, instruction.CreatedByUserId, creatorGrants);
        if (!scope.Allows(instruction.BranchId)) return false;

        var loan = await db.LoanAccounts.Include(item => item.Charges).SingleOrDefaultAsync(
            item => item.Id == instruction.LoanAccountId && item.InstitutionId == instruction.InstitutionId,
            cancellationToken);
        var savings = await db.SavingsAccounts.SingleOrDefaultAsync(item =>
            item.Id == instruction.SourceSavingsAccountId && item.InstitutionId == instruction.InstitutionId,
            cancellationToken);
        if (loan is null || savings is null || loan.BranchId != instruction.BranchId ||
            savings.ClientId != loan.ClientId || loan.Status is not ("ACTIVE" or "DELINQUENT" or "DISBURSED"))
            return false;

        var idempotencyKey = $"standing:{instruction.Id:N}:{instruction.NextExecutionDate:yyyyMMdd}";
        if (instruction.LastTransactionId is { } priorId)
        {
            var prior = await db.FinancialTransactions.AsNoTracking().SingleOrDefaultAsync(
                item => item.Id == priorId && item.InstitutionId == instruction.InstitutionId,
                cancellationToken);
            if (prior is null || !CanStartNextPeriod(prior.Status)) return false;

            // Recover the narrow crash window where checker approval posted the
            // repayment before the instruction recorded its transaction ID.
            if (prior?.Status == TransactionStatus.Posted &&
                string.Equals(instruction.LastExecutionIdempotencyKey, idempotencyKey, StringComparison.Ordinal))
            {
                instruction.NextExecutionDate = NextDate(
                    instruction.NextExecutionDate, instruction.Frequency, instruction.Interval);
                instruction.ExecutionCount++;
                instruction.LastExecutedAt = prior.PostedAt ?? clock.GetUtcNow();
                await db.SaveChangesAsync(cancellationToken);
                return false;
            }
        }

        var quote = await transactions.GetLoanRepaymentQuoteAsync(
            scope, loan.Id, instruction.AmountMinorUnits, instruction.NextExecutionDate, cancellationToken);
        if (quote.Quote is not { } allocation) return false;

        var savingsProduct = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
            item => item.Id == savings.ProductId && item.InstitutionId == instruction.InstitutionId,
            cancellationToken);
        var savingsLedger = savingsProduct is null || string.IsNullOrWhiteSpace(savingsProduct.GeneralLedgerCode)
            ? null
            : await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
                item.InstitutionId == instruction.InstitutionId && item.Code == savingsProduct.GeneralLedgerCode &&
                item.IsActive, cancellationToken);
        var principalLedger = await ActiveLedger(instruction.InstitutionId, instruction.PrincipalLedgerId, cancellationToken);
        if (savingsLedger is null || principalLedger is null) return false;

        var lines = new List<PostingLineInput>
        {
            new(savingsLedger.Id, instruction.AmountMinorUnits, 0, "Savings")
        };
        if (allocation.PrincipalMinorUnits > 0)
            lines.Add(new(principalLedger.Id, 0, allocation.PrincipalMinorUnits, "Principal"));
        if (allocation.InterestMinorUnits > 0)
        {
            var receivable = await ActiveLedgerByCode(instruction.InstitutionId, "1505", cancellationToken);
            if (receivable is null || loan.InterestIncomeLedgerId is not { } interestId) return false;
            var interestIncome = await ActiveLedger(instruction.InstitutionId, interestId, cancellationToken);
            if (interestIncome is null) return false;
            var accrued = Math.Min(allocation.InterestMinorUnits, loan.AccruedInterestMinorUnits);
            if (accrued > 0) lines.Add(new(receivable.Id, 0, accrued, "InterestReceivable"));
            if (allocation.InterestMinorUnits > accrued)
                lines.Add(new(interestIncome.Id, 0, allocation.InterestMinorUnits - accrued, "Interest"));
        }
        if (allocation.ChargesMinorUnits > 0)
        {
            var chargeLedgers = loan.Charges.Where(charge =>
                    string.Equals(charge.PaymentMode, "Payment Upon Loan Repayment", StringComparison.OrdinalIgnoreCase))
                .Select(charge => charge.IncomeLedgerId).Distinct().ToList();
            if (chargeLedgers.Count != 1 || chargeLedgers[0] != instruction.ChargeIncomeLedgerId ||
                instruction.ChargeIncomeLedgerId is not { } chargeLedgerId) return false;
            var chargeLedger = await ActiveLedger(instruction.InstitutionId, chargeLedgerId, cancellationToken);
            if (chargeLedger is null) return false;
            lines.Add(new(chargeLedger.Id, 0, allocation.ChargesMinorUnits, "Charges"));
        }
        if (allocation.PenaltiesMinorUnits > 0)
        {
            var penaltyLedger = await ActiveLedgerByCode(instruction.InstitutionId, "4104", cancellationToken);
            if (penaltyLedger is null) return false;
            lines.Add(new(penaltyLedger.Id, 0, allocation.PenaltiesMinorUnits, "Penalties"));
        }
        if (allocation.OverpaymentMinorUnits > 0)
        {
            var overpaymentLedger = await ActiveLedgerByCode(instruction.InstitutionId, "2004", cancellationToken);
            if (overpaymentLedger is null) return false;
            lines.Add(new(overpaymentLedger.Id, 0, allocation.OverpaymentMinorUnits, "Overpayment"));
        }

        var request = new CreateTransactionRequest(
            "Loan Repayment", "Loans", instruction.AmountMinorUnits, "TZS", 0, 0,
            $"Standing instruction {instruction.Id:N}", "Scheduled savings-funded loan repayment",
            instruction.NextExecutionDate.ToString("yyyy-MM-dd"), idempotencyKey, idempotencyKey, lines,
            new LoanPostingInput(loan.Id, "REPAYMENT", allocation.PrincipalMinorUnits,
                allocation.InterestMinorUnits, allocation.ChargesMinorUnits, allocation.PenaltiesMinorUnits, 0),
            instruction.SourceSavingsAccountId,
            TransactionChannelResolver.StandingOrder);
        var created = await transactions.CreateAsync(scope, instruction.BranchId, request, cancellationToken);
        if (created.Transaction is not { } transaction) return false;
        if (transaction.Status == TransactionStatus.Draft)
        {
            var submitted = await transactions.SubmitAsync(scope, transaction.Id, cancellationToken);
            if (submitted.Transaction is null) return false;
            transaction = submitted.Transaction;
        }
        else if (transaction.Status != TransactionStatus.PendingApproval)
        {
            return false;
        }

        instruction.LastExecutionIdempotencyKey = idempotencyKey;
        instruction.LastTransactionId = transaction.Id;
        instruction.LastExecutedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public static bool CanStartNextPeriod(string? previousTransactionStatus) =>
        string.IsNullOrWhiteSpace(previousTransactionStatus) ||
        string.Equals(previousTransactionStatus, TransactionStatus.Posted, StringComparison.OrdinalIgnoreCase);

    public static bool HasCompleteExecutionConfiguration(StandingInstruction instruction) =>
        instruction.InstitutionId != Guid.Empty &&
        instruction.LoanAccountId != Guid.Empty &&
        instruction.AmountMinorUnits > 0 &&
        instruction.BranchId != Guid.Empty &&
        instruction.CreatedByUserId != Guid.Empty &&
        instruction.SourceSavingsAccountId != Guid.Empty &&
        instruction.PrincipalLedgerId != Guid.Empty &&
        instruction.NextExecutionDate != default &&
        !string.IsNullOrWhiteSpace(instruction.ConsentReference) &&
        instruction.ConsentReference.Trim().Length <= 256 &&
        instruction.Interval is >= 1 and <= 365 &&
        instruction.Frequency?.Trim().ToLowerInvariant() is
            "day" or "daily" or "week" or "weekly" or "month" or "monthly";

    private Task<CoaLedger?> ActiveLedger(Guid institutionId, Guid id, CancellationToken cancellationToken) =>
        db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
            item.Id == id && item.InstitutionId == institutionId && item.IsActive, cancellationToken);

    private Task<CoaLedger?> ActiveLedgerByCode(Guid institutionId, string code, CancellationToken cancellationToken) =>
        db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
            item.InstitutionId == institutionId && item.Code == code && item.IsActive, cancellationToken);

    public static DateOnly NextDate(DateOnly current, string frequency, int interval)
    {
        if (interval is < 1 or > 365) throw new ArgumentOutOfRangeException(nameof(interval));
        return frequency.Trim().ToLowerInvariant() switch
        {
            "day" or "daily" => current.AddDays(interval),
            "week" or "weekly" => current.AddDays(checked(interval * 7)),
            "month" or "monthly" => current.AddMonths(interval),
            _ => throw new InvalidOperationException("Standing instruction frequency is not supported.")
        };
    }
}
