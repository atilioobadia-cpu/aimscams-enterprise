using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Auditing;

namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanAccountService(EnterpriseDbContext db, TimeProvider clock, NumberSequenceService sequences)
{
    public async Task<(LoanAccount? Account, string? Error)> CreateFromApprovedApplicationAsync(
        Guid institutionId, Guid applicationId, Guid actorUserId, CancellationToken cancellationToken)
    {
        var existingAccount = await db.LoanAccounts
            .SingleOrDefaultAsync(account => account.InstitutionId == institutionId &&
                account.LoanApplicationId == applicationId, cancellationToken);
        if (existingAccount is not null) return (existingAccount, null);

        var application = await db.LoanApplications
            .SingleOrDefaultAsync(item => item.InstitutionId == institutionId && item.Id == applicationId, cancellationToken);
        if (application is null) return (null, "Loan application not found.");
        if (!string.Equals(application.Status, "Approved", StringComparison.OrdinalIgnoreCase))
            return (null, "Only an approved loan application can create a loan account.");
        if (application.ClientId == Guid.Empty || application.ProductId == Guid.Empty || application.PrincipalAmount <= 0)
            return (null, "The approved application is missing its client, product, or approved amount.");

        var client = await db.Clients.AsNoTracking().SingleOrDefaultAsync(
            item => item.InstitutionId == institutionId && item.Id == application.ClientId, cancellationToken);
        if (client is null) return (null, "The application client is not available in this institution.");
        var product = await db.LoanProducts.AsNoTracking().Include(item => item.Charges)
            .SingleOrDefaultAsync(item => item.InstitutionId == institutionId && item.Id == application.ProductId, cancellationToken);
        if (product is null) return (null, "The application loan product is not available in this institution.");
        if (!string.Equals(product.Status, "Active", StringComparison.OrdinalIgnoreCase))
            return (null, "The application loan product is no longer active.");
        if (string.IsNullOrWhiteSpace(product.InterestRatePeriod))
            return (null, "The loan product must have a configured interest rate period before account creation.");
        if (product.InterestIncomeLedgerId is not { } interestIncomeLedgerId ||
            !await IsApprovedInterestIncomeLedgerAsync(institutionId, interestIncomeLedgerId, cancellationToken))
            return (null, "The loan product must map interest to an active approved interest income ledger (4001-4005) before account creation.");
        try
        {
            if (application.Tenure < product.TenureMin || application.Tenure > product.TenureMax ||
                !string.Equals(application.TenurePeriod, product.TenureUnit, StringComparison.OrdinalIgnoreCase))
                return (null, "The application tenure must match the saved loan product limits and unit.");
            if (application.InterestRate != product.InterestRate ||
                LoanScheduleCalculator.NormalizeRatePeriod(application.InterestRatePeriod) !=
                LoanScheduleCalculator.NormalizeRatePeriod(product.InterestRatePeriod))
                return (null, "The application interest rate and period must match the saved loan product terms.");
            if (LoanScheduleCalculator.NormalizeCalculationMethod(application.InterestCalculationMethod) !=
                LoanScheduleCalculator.NormalizeCalculationMethod(product.InterestRateCalculationMethod))
                return (null, "The application interest calculation method must match the saved loan product.");
        }
        catch (InvalidOperationException)
        {
            return (null, "Configure a supported interest rate period and calculation method on the loan product.");
        }
        if (application.PrincipalAmount < product.MinimumLoanAmount || application.PrincipalAmount > product.MaximumLoanAmount)
            return (null, "The application principal is outside the saved loan product amount limits.");
        if (application.GracePeriod != product.GracePeriod || application.InterestOnGrace != product.InterestOnGracePeriod)
            return (null, "The application grace terms must match the saved loan product.");

        var now = clock.GetUtcNow();
        var accountNumber = await sequences.NextLoanAccountNumberAsync(institutionId, null, cancellationToken);
        var account = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanApplicationId = application.Id,
            BranchId = client.BranchId,
            AccountNumber = accountNumber,
            ClientId = client.Id,
            MemberName = client.FullName,
            ProductId = product.Id,
            ProductName = product.Name,
            ManagementFeeRatePercent = product.ManagementFeeRatePercent,
            ManagementFeeLedgerId = product.ManagementFeeLedgerId,
            InterestIncomeLedgerId = product.InterestIncomeLedgerId,
            LoanOfficerId = application.LoanOfficerId,
            LoanOfficerName = application.LoanOfficerName,
            Status = "NEW",
            Tenure = application.Tenure,
            TenureUnit = product.TenureUnit,
            LoanAmount = application.PrincipalAmount,
            Balance = 0,
            InstallmentStartDate = application.InstallmentStartDate is { } installmentStart
                ? DateOnly.FromDateTime(installmentStart.UtcDateTime)
                : null,
            MinimumLoanAmount = product.MinimumLoanAmount,
            MaximumLoanAmount = product.MaximumLoanAmount,
            GracePeriod = product.GracePeriod,
            InterestOnGracePeriod = product.InterestOnGracePeriod,
            InterestRate = product.InterestRate,
            InterestRateType = product.InterestRateType,
            InterestRatePeriod = product.InterestRatePeriod,
            InterestRateCalculationMethod = product.InterestRateCalculationMethod,
            GracePeriodBeforeArrear = product.GracePeriodBeforeArrear,
            BeforeDueDateNotificationDays = product.BeforeDueDateNotificationDays,
            OverDueDateNotificationDays = product.OverDueDateNotificationDays,
            DaysBeforeNPA = product.DaysBeforeNPA,
            AfterDefaultNotificationDays = product.AfterDefaultNotificationDays,
            LoanProvisioning = product.LoanProvisioning,
            EnableMultipleDisbursements = product.EnableMultipleDisbursements,
            EnableMultipleLoans = product.EnableMultipleLoans,
            QuickLoan = product.QuickLoan,
            ExcludeHolidaysOnArrears = product.ExcludeHolidaysOnArrears,
            FixedYearlyInterest = product.FixedYearlyInterest,
            ConfigureType = product.ConfigureType,
            AccrualInterestCalculationTerm = product.AccrualInterestCalculationTerm,
            AccrueInterestAfterMaturity = product.AccrueInterestAfterMaturity,
            CapOnPrincipalBorrowed = product.CapOnPrincipalBorrowed,
            RepaymentStrategy = product.RepaymentStrategy,
            AdvancePaymentStrategy = product.AdvancePaymentStrategy,
            AdvancePaymentsAdjustment = product.AdvancePaymentsAdjustment,
            PreClosureInterestCalculation = product.PreClosureInterestCalculation,
            RecalculateInterestOnRepayment = product.RecalculateInterestOnRepayment,
            RecalculateInterestOnAccrual = product.RecalculateInterestOnAccrual,
            InterestCompoundingOn = product.InterestCompoundingOn,
            Guarantors = product.Guarantors,
            MinimumGuarantors = product.MinimumGuarantors,
            CollateralType = product.CollateralType,
            CollateralRatio = product.CollateralRatio,
            CreatedAt = now,
            Charges = product.Charges.Select(charge => new LoanAccountCharge
            {
                Id = Guid.NewGuid(),
                PaymentMode = charge.PaymentMode,
                PaymentUponLoanRepayment = charge.PaymentUponLoanRepayment,
                ChargeName = charge.ChargeName,
                ChargeFeeType = charge.ChargeFeeType,
                Component = charge.Component,
                Value = charge.Value,
                IncomeLedgerId = charge.IncomeLedgerId
            }).ToList()
        };

        try
        {
            LoanScheduleCalculator.ValidateTerms(account);
        }
        catch (InvalidOperationException error)
        {
            return (null, error.Message);
        }

        db.LoanAccounts.Add(account);

        // Copy guarantors from the approved application so they appear on the loan account.
        var applicationGuarantors = await db.LoanApplicationGuarantors
            .AsNoTracking()
            .Where(g => g.ApplicationId == application.Id && g.InstitutionId == institutionId)
            .ToListAsync(cancellationToken);
        foreach (var ag in applicationGuarantors)
        {
            if (!Guid.TryParse(ag.MemberId, out var guarantorClientId)) continue;
            long amountMinorUnits;
            if (ag.BlockedFundAmount > 0)
                amountMinorUnits = decimal.ToInt64(decimal.Round(ag.BlockedFundAmount * 100m, 0, MidpointRounding.AwayFromZero));
            else if (ag.Percentage > 0)
                amountMinorUnits = decimal.ToInt64(decimal.Round(application.PrincipalAmount * ag.Percentage, 0, MidpointRounding.AwayFromZero));
            else
                amountMinorUnits = 0;
            if (amountMinorUnits <= 0) amountMinorUnits = 1;
            db.LoanGuarantors.Add(new LoanGuarantor
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                LoanAccountId = account.Id,
                GuarantorClientId = guarantorClientId,
                GuaranteedAmountMinorUnits = amountMinorUnits,
                CreatedAt = now
            });
        }

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "loan-account-created-from-approved-application", "success", "loan-account-service",
            now, "LoanAccount", account.Id.ToString(), application.Id.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return (account, null);
    }

    private async Task<bool> IsApprovedInterestIncomeLedgerAsync(Guid institutionId, Guid ledgerId, CancellationToken cancellationToken)
    {
        var code = await (from ledger in db.CoaLedgers.AsNoTracking()
                          join ledgerGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals ledgerGroup.Id
                          where ledger.Id == ledgerId && ledger.InstitutionId == institutionId && ledger.IsActive &&
                                ledgerGroup.InstitutionId == institutionId && ledgerGroup.IsActive &&
                                CoaGroupTypes.For(CoaAccountClass.Income).Contains(ledgerGroup.GroupType)
                          select ledger.Code).SingleOrDefaultAsync(cancellationToken);
        return LoanInterestIncomeLedgerContract.IsApprovedCode(code);
    }

    public async Task<IReadOnlyList<LoanAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken, Guid? clientId = null)
    {
        var query = db.LoanAccounts
            .AsNoTracking()
            .Include(l => l.Charges)
            .Where(l => l.InstitutionId == institutionId);
        if (clientId is { } scopedClientId && scopedClientId != Guid.Empty)
            query = query.Where(l => l.ClientId == scopedClientId);
        var loans = await query
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(cancellationToken);
        var eligibleProductIds = loans
            .Where(IsUndisbursedAccount)
            .Select(loan => loan.ProductId)
            .Distinct()
            .ToList();
        if (eligibleProductIds.Count > 0)
        {
            var configuredCharges = await db.LoanProductCharges.AsNoTracking()
                .Where(charge => eligibleProductIds.Contains(charge.LoanProductId))
                .ToListAsync(cancellationToken);
            foreach (var loan in loans)
                ApplyMissingProductChargesToUndisbursedAccount(loan, configuredCharges.Where(charge => charge.LoanProductId == loan.ProductId));
        }
        await ApplyCurrentDelinquencyAsync(institutionId, loans, cancellationToken);
        return loans;
    }

    public static bool ApplyMissingProductChargesToUndisbursedAccount(
        LoanAccount account, IEnumerable<LoanProductCharge> configuredCharges)
    {
        if (!IsUndisbursedAccount(account)) return false;
        var existingChargeNames = account.Charges
            .Select(charge => charge.ChargeName.Trim())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var changed = false;
        foreach (var charge in configuredCharges)
        {
            if (!existingChargeNames.Add(charge.ChargeName.Trim())) continue;
            account.Charges.Add(new LoanAccountCharge
            {
                Id = Guid.NewGuid(),
                LoanAccountId = account.Id,
                PaymentMode = charge.PaymentMode,
                PaymentUponLoanRepayment = charge.PaymentUponLoanRepayment,
                ChargeName = charge.ChargeName,
                ChargeFeeType = charge.ChargeFeeType,
                Component = charge.Component,
                Value = charge.Value,
                IncomeLedgerId = charge.IncomeLedgerId
            });
            changed = true;
        }
        return changed;
    }

    private static bool IsUndisbursedAccount(LoanAccount account) =>
        account.DisbursedPrincipalMinorUnits == 0 &&
        (string.Equals(account.Status, "NEW", StringComparison.OrdinalIgnoreCase) ||
         string.Equals(account.Status, "APPROVED", StringComparison.OrdinalIgnoreCase));

    public async Task<LoanAccount?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var loan = await db.LoanAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == institutionId, cancellationToken);
        if (loan is not null)
            await ApplyCurrentDelinquencyAsync(institutionId, [loan], cancellationToken);
        return loan;
    }

    public async Task<IReadOnlyList<LoanScheduleInstallment>> GetScheduleAsync(
        Guid institutionId, Guid loanAccountId, CancellationToken cancellationToken)
    {
        return await db.LoanScheduleInstallments
            .AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.LoanAccountId == loanAccountId)
            .OrderBy(item => item.Sequence)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<LoanScheduleRevision>> GetScheduleRevisionsAsync(
        Guid institutionId, Guid loanAccountId, CancellationToken cancellationToken)
    {
        return await db.LoanScheduleRevisions
            .AsNoTracking()
            .Where(r => r.InstitutionId == institutionId && r.LoanAccountId == loanAccountId)
            .OrderByDescending(r => r.RevisionNumber)
            .ToListAsync(cancellationToken);
    }

    public async Task<LoanScheduleRevision> CreateScheduleRevisionAsync(
        Guid institutionId, Guid loanAccountId, string reason, Guid actorUserId, CancellationToken cancellationToken)
    {
        var loan = await db.LoanAccounts
            .Include(l => l.Charges)
            .FirstOrDefaultAsync(l => l.Id == loanAccountId && l.InstitutionId == institutionId, cancellationToken);
        if (loan is null) throw new InvalidOperationException("Loan account not found.");

        var schedule = await db.LoanScheduleInstallments
            .AsNoTracking()
            .Where(i => i.InstitutionId == institutionId && i.LoanAccountId == loanAccountId)
            .OrderBy(i => i.Sequence)
            .ToListAsync(cancellationToken);

        var json = System.Text.Json.JsonSerializer.Serialize(schedule);
        var lastRevision = await db.LoanScheduleRevisions
            .Where(r => r.InstitutionId == institutionId && r.LoanAccountId == loanAccountId)
            .OrderByDescending(r => r.RevisionNumber)
            .FirstOrDefaultAsync(cancellationToken);
        var nextNumber = (lastRevision?.RevisionNumber ?? 0) + 1;

        var revision = new LoanScheduleRevision
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = loanAccountId,
            RevisionNumber = nextNumber,
            Reason = reason,
            CreatedAt = DateTimeOffset.UtcNow,
            CreatedByUserId = actorUserId,
            ScheduleJson = json,
        };
        db.LoanScheduleRevisions.Add(revision);
        await db.SaveChangesAsync(cancellationToken);
        return revision;
    }

    /// <summary>
    /// Transitions a loan account to a new status, enforcing the Fineract-aligned
    /// state machine. Returns (account, error). No posting occurs; status changes
    /// are audited.
    /// </summary>
    public async Task<(LoanAccount? Account, string? Error)> TransitionStatusAsync(
        Guid institutionId, Guid loanAccountId, string newStatus, Guid actorUserId, CancellationToken cancellationToken)
    {
        var loan = await db.LoanAccounts
            .FirstOrDefaultAsync(l => l.Id == loanAccountId && l.InstitutionId == institutionId, cancellationToken);
        if (loan is null) return (null, "Loan account not found.");

        var error = LoanStatusTransitionValidator.Validate(loan.Status, newStatus);
        if (error is not null) return (loan, error);

        var fromStatus = loan.Status;
        loan.Status = newStatus.Trim().ToUpperInvariant();
        loan.Version++;

        db.AuditEvents.Add(Auditing.AuditEvent.Record(
            institutionId, actorUserId, "loan-status-transition", "success",
            "loan-account", DateTimeOffset.UtcNow,
            entityType: "LoanAccount", entityId: loan.Id.ToString()));

        await db.SaveChangesAsync(cancellationToken);
        return (loan, null);
    }

    private async Task ApplyCurrentDelinquencyAsync(
        Guid institutionId,
        IReadOnlyList<LoanAccount> loans,
        CancellationToken cancellationToken)
    {
        if (loans.Count == 0) return;
        var loanIds = loans.Select(loan => loan.Id).ToArray();
        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && loanIds.Contains(item.LoanAccountId))
            .ToListAsync(cancellationToken);
        var schedulesByLoan = schedules.GroupBy(item => item.LoanAccountId)
            .ToDictionary(group => group.Key, group => (IReadOnlyCollection<LoanScheduleInstallment>)group.ToList());
        var branchIds = loans.Where(loan => loan.BranchId.HasValue)
            .Select(loan => loan.BranchId!.Value).Distinct().ToArray();
        var holidays = await db.Holidays.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId &&
                (item.BranchId == null || branchIds.Contains(item.BranchId.Value)))
            .ToListAsync(cancellationToken);
        var asOfDate = LoanDelinquencyService.EastAfricaToday(clock.GetUtcNow());

        foreach (var loan in loans)
        {
            if (!schedulesByLoan.TryGetValue(loan.Id, out var loanSchedules) || loanSchedules.Count == 0)
            {
                // Do not turn a disbursed account with a missing schedule into a false current loan.
                if (loan.DisbursedPrincipalMinorUnits == 0) loan.OverdueDays = 0;
                continue;
            }

            var holidayDates = holidays.Where(item => item.BranchId is null || item.BranchId == loan.BranchId)
                .Select(item => item.HolidayDate).ToHashSet();
            var delinquency = LoanDelinquencyService.Calculate(loan, loanSchedules, asOfDate, holidayDates);
            loan.OverdueDays = delinquency.DaysPastDue;
            var isOpen = string.Equals(loan.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(loan.Status, "DISBURSED", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(loan.Status, "DELINQUENT", StringComparison.OrdinalIgnoreCase);
            if (isOpen)
                loan.Status = delinquency.DaysPastDue > 0 ? "DELINQUENT" :
                    string.Equals(loan.Status, "DELINQUENT", StringComparison.OrdinalIgnoreCase) ? "ACTIVE" : loan.Status;
        }
    }

}
