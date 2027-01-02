using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Accounting;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class LoanProductService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<LoanProduct>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var products = await db.LoanProducts
            .AsNoTracking()
            .Where(p => p.InstitutionId == institutionId)
            .OrderBy(p => p.Name)
            .Include(p => p.Charges)
            .ToListAsync(cancellationToken);
        foreach (var product in products)
        {
            product.Charges.Sort(static (left, right) => string.CompareOrdinal(left.ChargeName, right.ChargeName));
        }
        return products;
    }

    public async Task<LoanProduct?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var product = await db.LoanProducts
            .AsNoTracking()
            .Include(p => p.Charges)
            .FirstOrDefaultAsync(p => p.Id == id && p.InstitutionId == institutionId, cancellationToken);
        if (product is not null)
        {
            product.Charges.Sort(static (left, right) => string.CompareOrdinal(left.ChargeName, right.ChargeName));
        }
        return product;
    }

    public async Task<LoanProduct> CreateAsync(Guid institutionId, Guid actorUserId, LoanProduct input, CancellationToken cancellationToken)
    {
        LoanProductContractValidator.Validate(input);
        ValidateInterestRatePeriod(input.InterestRatePeriod);
        if (string.IsNullOrWhiteSpace(input.InterestRatePeriod)) throw new ArgumentException("Interest rate period must be Day, Week or Month.", nameof(input.InterestRatePeriod));
        ValidateRepaymentStrategy(input.RepaymentStrategy);
        await ValidateProvisioningRuleAsync(institutionId, input.LoanProvisioning, cancellationToken);
        foreach (var charge in input.Charges) ChargeService.ValidateValue(charge);
        await ValidateManagementFeeAsync(institutionId, input.ManagementFeeRatePercent, input.ManagementFeeLedgerId, cancellationToken);
        if (input.ManagementFeeRatePercent is not null && input.Charges.Any(IsLoanManagementFeeCharge))
            throw new ArgumentException("Configure the loan management fee as either product terms or a product charge, not both.");
        await ValidateInterestIncomeLedgerAsync(institutionId, input.InterestIncomeLedgerId, cancellationToken);
        input.Id = Guid.NewGuid();
        input.InstitutionId = institutionId;
        input.CreatedAt = DateTimeOffset.UtcNow;
        input.UpdatedAt = DateTimeOffset.UtcNow;
        var sequences = new NumberSequenceService(db);
        var allocatedChargeNumbers = new HashSet<string>(StringComparer.Ordinal);
        foreach (var charge in input.Charges)
        {
            charge.Id = Guid.NewGuid();
            charge.LoanProductId = input.Id;
            charge.AccountNumber = await sequences.NextProductChargeAccountNumberAsync(institutionId, allocatedChargeNumbers, cancellationToken);
            allocatedChargeNumbers.Add(charge.AccountNumber);
        }
        db.LoanProducts.Add(input);
        if (input.ManagementFeeRatePercent is not null)
        {
            db.ManagementFeeConfigurations.Add(new ManagementFeeConfiguration
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                LoanProductId = input.Id,
                ActorUserId = actorUserId,
                NewRatePercent = input.ManagementFeeRatePercent,
                NewLedgerId = input.ManagementFeeLedgerId,
                OccurredAt = input.CreatedAt
            });
            db.AuditEvents.Add(AuditEvent.Record(institutionId, actorUserId,
                "loan-product-management-fee-configured", "success", "loan-product-service",
                input.CreatedAt, "LoanProduct", input.Id.ToString()));
        }
        await db.SaveChangesAsync(cancellationToken);
        return input;
    }

    private async Task ValidateInterestIncomeLedgerAsync(Guid institutionId, Guid? ledgerId, CancellationToken cancellationToken)
    {
        if (ledgerId is null) throw new ArgumentException("Select the approved interest income ledger (COA 4001-4005) for this loan product.");
        var code = await (from ledger in db.CoaLedgers.AsNoTracking()
                          join ledgerGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals ledgerGroup.Id
                          where ledger.Id == ledgerId && ledger.InstitutionId == institutionId && ledger.IsActive &&
                                ledgerGroup.InstitutionId == institutionId && ledgerGroup.IsActive &&
                                CoaGroupTypes.For(CoaAccountClass.Income).Contains(ledgerGroup.GroupType)
                          select ledger.Code).SingleOrDefaultAsync(cancellationToken);
        if (!LoanInterestIncomeLedgerContract.IsApprovedCode(code))
            throw new ArgumentException("Select an active approved interest income ledger (COA 4001-4005) in this institution.");
    }

    private async Task ValidateManagementFeeAsync(Guid institutionId, decimal? rate, Guid? ledgerId, CancellationToken cancellationToken)
    {
        if (rate is null && ledgerId is null) return;
        if (rate is null || rate < 0 || rate > 100 || ledgerId is null)
            throw new ArgumentException("Select an income ledger and a management fee percentage from 0 to 100.");
        var incomeGroupTypes = CoaGroupTypes.For(CoaAccountClass.Income);
        var validLedger = await (from ledger in db.CoaLedgers
                                 join ledgerGroup in db.CoaGroups on ledger.GroupId equals ledgerGroup.Id
                                 where ledger.Id == ledgerId && ledger.InstitutionId == institutionId && ledger.IsActive &&
                                       ledgerGroup.InstitutionId == institutionId && ledgerGroup.IsActive && incomeGroupTypes.Contains(ledgerGroup.GroupType)
                                 select ledger.Id).AnyAsync(cancellationToken);
        if (!validLedger) throw new ArgumentException("Select an active income ledger in this institution.");
    }

    private async Task ValidateProvisioningRuleAsync(
        Guid institutionId, string? ruleCode, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(ruleCode) || ruleCode.Trim() is "N.A." or "N/A") return;
        var normalized = ruleCode.Trim().ToUpperInvariant();
        if (!await db.LoanProvisioningRules.AsNoTracking().AnyAsync(rule =>
                rule.InstitutionId == institutionId && rule.Code == normalized && rule.Status == "ACTIVE",
                cancellationToken))
            throw new ArgumentException("Select an active provisioning rule configured for this institution.", nameof(ruleCode));
    }

    public async Task<ManagementFeeConfigurationResult> ConfigureManagementFeeAsync(
        Guid institutionId, Guid actorUserId, Guid productId,
        ManagementFeeConfigurationRequest request, CancellationToken cancellationToken)
    {
        if (request.ExpectedUpdatedAt is null)
            throw new ArgumentException("Reload the product before changing management fee terms.");
        await ValidateManagementFeeAsync(institutionId, request.RatePercent, request.LedgerId, cancellationToken);
        var product = await db.LoanProducts.SingleOrDefaultAsync(
            item => item.Id == productId && item.InstitutionId == institutionId, cancellationToken);
        if (product is null) throw new InvalidOperationException("Loan product not found.");
        if (request.RatePercent is not null && await db.LoanProductCharges.AnyAsync(charge =>
                charge.LoanProductId == product.Id &&
                charge.ChargeName.Trim().ToUpper() == "LOAN MANAGEMENT FEE", cancellationToken))
            throw new ArgumentException("This product already has a Loan Management Fee charge. Update that charge instead of adding a second fee configuration.");
        if (product.UpdatedAt != request.ExpectedUpdatedAt)
            throw new DbUpdateConcurrencyException("Management fee terms may have changed.");
        if (product.ManagementFeeRatePercent == request.RatePercent &&
            product.ManagementFeeLedgerId == request.LedgerId) return new(product.UpdatedAt);

        var now = DateTimeOffset.UtcNow;
        var occurredAt = new DateTimeOffset(now.Ticks - now.Ticks % 10, TimeSpan.Zero);
        if (occurredAt <= product.UpdatedAt)
            occurredAt = new DateTimeOffset(product.UpdatedAt.UtcTicks - product.UpdatedAt.UtcTicks % 10 + 10, TimeSpan.Zero);
        db.ManagementFeeConfigurations.Add(new ManagementFeeConfiguration
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanProductId = product.Id,
            ActorUserId = actorUserId,
            PreviousRatePercent = product.ManagementFeeRatePercent,
            PreviousLedgerId = product.ManagementFeeLedgerId,
            NewRatePercent = request.RatePercent,
            NewLedgerId = request.LedgerId,
            OccurredAt = occurredAt
        });
        product.ManagementFeeRatePercent = request.RatePercent;
        product.ManagementFeeLedgerId = request.LedgerId;
        product.UpdatedAt = occurredAt;
        await db.SaveChangesAsync(cancellationToken);
        return new(product.UpdatedAt);
    }

    private static bool IsLoanManagementFeeCharge(LoanProductCharge charge) =>
        string.Equals(charge.ChargeName.Trim(), "LOAN MANAGEMENT FEE", StringComparison.OrdinalIgnoreCase);

    public async Task<IReadOnlyList<ManagementFeeLedgerOption>> ListManagementFeeLedgersAsync(
        Guid institutionId, CancellationToken cancellationToken)
    {
        var incomeGroupTypes = CoaGroupTypes.For(CoaAccountClass.Income);
        return await (from ledger in db.CoaLedgers.AsNoTracking()
                      join ledgerGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals ledgerGroup.Id
                      where ledger.InstitutionId == institutionId && ledger.IsActive &&
                            ledgerGroup.InstitutionId == institutionId && ledgerGroup.IsActive &&
                            incomeGroupTypes.Contains(ledgerGroup.GroupType)
                      orderby ledger.Code, ledger.Name
                      select new ManagementFeeLedgerOption(ledger.Id, ledger.Code, ledger.Name))
            .ToListAsync(cancellationToken);
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, LoanProduct input, CancellationToken cancellationToken)
    {
        LoanProductContractValidator.Validate(input);
        ValidateInterestRatePeriod(input.InterestRatePeriod);
        if (string.IsNullOrWhiteSpace(input.InterestRatePeriod)) throw new ArgumentException("Interest rate period must be Day, Week or Month.", nameof(input.InterestRatePeriod));
        ValidateRepaymentStrategy(input.RepaymentStrategy);
        await ValidateProvisioningRuleAsync(institutionId, input.LoanProvisioning, cancellationToken);
        await ValidateInterestIncomeLedgerAsync(institutionId, input.InterestIncomeLedgerId, cancellationToken);
        var existing = await db.LoanProducts
            .Include(p => p.Charges)
            .FirstOrDefaultAsync(p => p.Id == id && p.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Loan product not found.");
        if ((input.ManagementFeeRatePercent is not null && input.ManagementFeeRatePercent != existing.ManagementFeeRatePercent) ||
            (input.ManagementFeeLedgerId is not null && input.ManagementFeeLedgerId != existing.ManagementFeeLedgerId))
            throw new ArgumentException("Changing management fee terms is not available yet.");
        if (input.Charges is null || input.Charges.Count != existing.Charges.Count || existing.Charges.Any(current =>
            !input.Charges.Any(submitted =>
                submitted.Id == current.Id &&
                submitted.ChargeName == current.ChargeName &&
                submitted.ChargeFeeType == current.ChargeFeeType &&
                submitted.Component == current.Component &&
                submitted.Value == current.Value &&
                submitted.PaymentMode == current.PaymentMode &&
                submitted.PaymentUponLoanRepayment == current.PaymentUponLoanRepayment)))
            throw new ArgumentException("Loan product charges changed. Reload the product before saving.");

        // Update scalar fields
        existing.Name = input.Name;
        existing.Status = input.Status;
        existing.LoanType = input.LoanType;
        existing.MinimumLoanAmount = input.MinimumLoanAmount;
        existing.MaximumLoanAmount = input.MaximumLoanAmount;
        existing.TenureMin = input.TenureMin;
        existing.TenureMax = input.TenureMax;
        existing.TenureUnit = input.TenureUnit;
        existing.GracePeriod = input.GracePeriod;
        existing.InterestOnGracePeriod = input.InterestOnGracePeriod;
        existing.MultiplierOnSavings = input.MultiplierOnSavings;
        existing.MultiplierOnShares = input.MultiplierOnShares;
        existing.BeforeDueDateNotificationDays = input.BeforeDueDateNotificationDays;
        existing.GracePeriodBeforeArrear = input.GracePeriodBeforeArrear;
        existing.OverDueDateNotificationDays = input.OverDueDateNotificationDays;
        existing.DaysBeforeNPA = input.DaysBeforeNPA;
        existing.AfterDefaultNotificationDays = input.AfterDefaultNotificationDays;
        existing.LoanProvisioning = input.LoanProvisioning;
        existing.EnableMultipleDisbursements = input.EnableMultipleDisbursements;
        existing.EnableMultipleLoans = input.EnableMultipleLoans;
        existing.QuickLoan = input.QuickLoan;
        existing.ExcludeHolidaysOnArrears = input.ExcludeHolidaysOnArrears;
        existing.InterestIncomeLedgerId = input.InterestIncomeLedgerId;
        existing.InterestRate = input.InterestRate;
        existing.InterestRateType = input.InterestRateType;
        if (string.IsNullOrWhiteSpace(input.InterestRatePeriod))
            throw new ArgumentException("Interest rate period must be Day, Week or Month.", nameof(input.InterestRatePeriod));
        existing.InterestRatePeriod = input.InterestRatePeriod.Trim();
        existing.InterestRateCalculationMethod = input.InterestRateCalculationMethod;
        existing.FixedYearlyInterest = input.FixedYearlyInterest;
        existing.ConfigureType = input.ConfigureType;
        existing.AccrualInterestCalculationTerm = input.AccrualInterestCalculationTerm;
        existing.AccrueInterestAfterMaturity = input.AccrueInterestAfterMaturity;
        existing.CapOnPrincipalBorrowed = input.CapOnPrincipalBorrowed;
        existing.RepaymentStrategy = input.RepaymentStrategy;
        existing.AdvancePaymentStrategy = input.AdvancePaymentStrategy;
        existing.AdvancePaymentsAdjustment = input.AdvancePaymentsAdjustment;
        existing.PreClosureInterestCalculation = input.PreClosureInterestCalculation;
        existing.RecalculateInterestOnRepayment = input.RecalculateInterestOnRepayment;
        existing.RecalculateInterestOnAccrual = input.RecalculateInterestOnAccrual;
        existing.InterestCompoundingOn = input.InterestCompoundingOn;
        existing.Guarantors = input.Guarantors;
        existing.MinimumGuarantors = input.MinimumGuarantors;
        existing.CollateralType = input.CollateralType;
        existing.CollateralRatio = input.CollateralRatio;
        existing.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.LoanProducts.FirstOrDefaultAsync(p => p.Id == id && p.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Loan product not found.");
        db.LoanProducts.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }

    private static void ValidateRepaymentStrategy(string strategy)
    {
        try
        {
            var components = LoanScheduleCalculator.ParseRepaymentStrategy(strategy);
            if (!components.Contains(LoanRepaymentComponent.Interest) ||
                !components.Contains(LoanRepaymentComponent.Principal))
                throw new InvalidOperationException("The repayment strategy must include both interest and principal.");
        }
        catch (InvalidOperationException error)
        {
            throw new ArgumentException(error.Message, nameof(strategy), error);
        }
    }

    private static void ValidateInterestRatePeriod(string? period)
    {
        if (string.IsNullOrWhiteSpace(period)) return;
        if (period.Trim() is not ("Day" or "Week" or "Month"))
            throw new ArgumentException("Interest rate period must be Day, Week or Month. Yearly rates require an approved day-count convention.", nameof(period));
    }
}
