using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// Rejects product configurations that cannot be honored by the current loan
/// application and servicing path. Product-specific values remain authoritative.
/// </summary>
public static class LoanProductContractValidator
{
    public static void Validate(LoanProduct product)
    {
        ArgumentNullException.ThrowIfNull(product);

        if (string.IsNullOrWhiteSpace(product.Name) || product.Name.Trim().Length > 128)
            throw new ArgumentException("Enter a product name of 1 to 128 characters.", nameof(product));
        if (product.MinimumLoanAmount < 0 || product.MaximumLoanAmount <= 0 ||
            product.MinimumLoanAmount > product.MaximumLoanAmount)
            throw new ArgumentException("The product loan amount limits are invalid.", nameof(product));
        if (product.TenureMin < 1 || product.TenureMax < product.TenureMin || product.TenureMax > 520)
            throw new ArgumentException("The product tenure limits must be ordered and within the supported schedule range.", nameof(product));
        if (product.TenureUnit.Trim().ToLowerInvariant() is not ("day" or "days" or "week" or "weeks" or "month" or "months"))
            throw new ArgumentException("Select a supported product tenure unit.", nameof(product));
        if (product.InterestRate < 0)
            throw new ArgumentException("The product interest rate cannot be negative.", nameof(product));
        if (product.GracePeriodBeforeArrear < 0 || product.BeforeDueDateNotificationDays < 0 ||
            product.OverDueDateNotificationDays < 0 || product.DaysBeforeNPA < 0 ||
            product.AfterDefaultNotificationDays < 0)
            throw new ArgumentException("Arrears and notification day settings cannot be negative.", nameof(product));
        if (product.EnableMultipleDisbursements)
            throw new ArgumentException("Multiple disbursements cannot be enabled until the saved schedule can be revised for each tranche.", nameof(product));

        ValidateRepaymentStrategy(product.RepaymentStrategy);
        ValidateScheduleTerms(product);
    }

    private static void ValidateRepaymentStrategy(string strategy)
    {
        try
        {
            var components = LoanScheduleCalculator.ParseRepaymentStrategy(strategy);
            if (!components.Contains(LoanRepaymentComponent.Interest) ||
                !components.Contains(LoanRepaymentComponent.Principal))
                throw new ArgumentException("The repayment strategy must include both interest and principal.", nameof(strategy));
        }
        catch (InvalidOperationException error)
        {
            throw new ArgumentException("Select a supported repayment strategy that includes interest and principal.", nameof(strategy), error);
        }
    }

    private static void ValidateScheduleTerms(LoanProduct product)
    {
        var candidate = new LoanAccount
        {
            Tenure = product.TenureMin,
            TenureUnit = product.TenureUnit,
            InterestRate = product.InterestRate,
            InterestRateType = product.InterestRateType,
            InterestRatePeriod = product.InterestRatePeriod,
            InterestRateCalculationMethod = product.InterestRateCalculationMethod,
            GracePeriod = product.GracePeriod,
            FixedYearlyInterest = product.FixedYearlyInterest,
            ConfigureType = product.ConfigureType,
            AccrualInterestCalculationTerm = product.AccrualInterestCalculationTerm,
            AccrueInterestAfterMaturity = product.AccrueInterestAfterMaturity,
            CapOnPrincipalBorrowed = product.CapOnPrincipalBorrowed,
            RecalculateInterestOnAccrual = product.RecalculateInterestOnAccrual,
            InterestCompoundingOn = product.InterestCompoundingOn
        };

        try
        {
            LoanScheduleCalculator.ValidateTerms(candidate);
        }
        catch (InvalidOperationException error)
        {
            throw new ArgumentException(error.Message, nameof(product), error);
        }
    }
}
