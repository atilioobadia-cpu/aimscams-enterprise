using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Auditing;

namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanAccountService(EnterpriseDbContext db)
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

        var now = DateTimeOffset.UtcNow;
        var account = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanApplicationId = application.Id,
            BranchId = client.BranchId,
            AccountNumber = $"LN-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
            ClientId = client.Id,
            MemberName = client.FullName,
            ProductId = product.Id,
            ProductName = product.Name,
            ManagementFeeRatePercent = product.ManagementFeeRatePercent,
            ManagementFeeLedgerId = product.ManagementFeeLedgerId,
            LoanOfficerId = application.LoanOfficerId,
            LoanOfficerName = application.LoanOfficerName,
            Status = "NEW",
            Tenure = application.Tenure,
            TenureUnit = application.TenurePeriod,
            LoanAmount = application.PrincipalAmount,
            Balance = 0,
            InstallmentStartDate = application.InstallmentStartDate is { } installmentStart
                ? DateOnly.FromDateTime(installmentStart.UtcDateTime)
                : null,
            MinimumLoanAmount = product.MinimumLoanAmount,
            MaximumLoanAmount = product.MaximumLoanAmount,
            GracePeriod = application.GracePeriod,
            InterestOnGracePeriod = application.InterestOnGrace,
            InterestRate = application.InterestRate,
            InterestRateType = application.InterestRatePeriod,
            InterestRateCalculationMethod = application.InterestCalculationMethod,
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
                Value = charge.Value
            }).ToList()
        };

        db.LoanAccounts.Add(account);
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "loan-account-created-from-approved-application", "success", "loan-account-service",
            now, "LoanAccount", account.Id.ToString(), application.Id.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return (account, null);
    }

    public async Task<IReadOnlyList<LoanAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.LoanAccounts
            .AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(cancellationToken);
    }

    public async Task<LoanAccount?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.LoanAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<LoanAccount> CreateAsync(Guid institutionId, LoanAccount input, CancellationToken cancellationToken)
    {
        input.Id = Guid.NewGuid();
        input.InstitutionId = institutionId;
        input.CreatedAt = DateTimeOffset.UtcNow;
        if (string.IsNullOrWhiteSpace(input.AccountNumber))
        {
            input.AccountNumber = $"LN-{Guid.NewGuid().ToString("N")[..8].ToUpper()}";
        }
        db.LoanAccounts.Add(input);
        await db.SaveChangesAsync(cancellationToken);
        return input;
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, LoanAccount input, CancellationToken cancellationToken)
    {
        var existing = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Loan account not found.");

        existing.Status = input.Status;
        existing.Balance = input.Balance;
        existing.OverdueDays = input.OverdueDays;
        existing.ProvisioningStatus = input.ProvisioningStatus;
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Loan account not found.");
        db.LoanAccounts.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
