using System.Text.Json.Serialization;

namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// A loan product definition. Field names follow the live Wakandi product detail
/// captured on `/settings/products`. Charges are stored as child rows.
/// </summary>
public sealed class LoanProduct
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string Status { get; set; } = "Active";
    public string LoanType { get; set; } = "";
    public decimal? ManagementFeeRatePercent { get; set; }
    public Guid? ManagementFeeLedgerId { get; set; }
    /// <summary>Approved interest income ledger snapshotted onto each originated loan.</summary>
    public Guid? InterestIncomeLedgerId { get; set; }

    // Terms
    public decimal MinimumLoanAmount { get; set; }
    public decimal MaximumLoanAmount { get; set; }
    public int TenureMin { get; set; }
    public int TenureMax { get; set; }
    public string TenureUnit { get; set; } = "Months";
    public int GracePeriod { get; set; }
    public bool InterestOnGracePeriod { get; set; }
    public int MultiplierOnSavings { get; set; } = 1;
    public int MultiplierOnShares { get; set; } = 1;

    // Settings
    public int BeforeDueDateNotificationDays { get; set; }
    public int GracePeriodBeforeArrear { get; set; }
    public int OverDueDateNotificationDays { get; set; }
    public int DaysBeforeNPA { get; set; }
    public int AfterDefaultNotificationDays { get; set; }
    public string? LoanProvisioning { get; set; }
    public bool EnableMultipleDisbursements { get; set; }
    public bool EnableMultipleLoans { get; set; }
    public bool QuickLoan { get; set; }
    public bool ExcludeHolidaysOnArrears { get; set; }
    public bool CreateStandingInstructionAtDisbursement { get; set; }

    // Interest
    public decimal InterestRate { get; set; }
    public string InterestRateType { get; set; } = "Fixed";
    public string? InterestRatePeriod { get; set; }
    public string InterestRateCalculationMethod { get; set; } = "Reducing Balance With Equal Installment";
    public bool FixedYearlyInterest { get; set; }
    public string ConfigureType { get; set; } = "Accrual";
    public string AccrualInterestCalculationTerm { get; set; } = "On Due Date";
    public bool AccrueInterestAfterMaturity { get; set; }
    public decimal? CapOnPrincipalBorrowed { get; set; }

    // Repayments
    public string RepaymentStrategy { get; set; } = "Charges, Interest and Principal";
    public string? AdvancePaymentStrategy { get; set; }
    public string AdvancePaymentsAdjustment { get; set; } = "Adjust Next Installment";
    public string? PreClosureInterestCalculation { get; set; }
    public bool RecalculateInterestOnRepayment { get; set; }
    public bool RecalculateInterestOnAccrual { get; set; }
    public string? InterestCompoundingOn { get; set; }

    // Guarantors and Collateral
    public string Guarantors { get; set; } = "Others";
    public int MinimumGuarantors { get; set; } = 2;
    public string CollateralType { get; set; } = "Others";
    public int CollateralRatio { get; set; } = 150;

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<LoanProductCharge> Charges { get; set; } = [];
}

/// <summary>Interest income ledgers approved for product-level accrual posting by the COA contract.</summary>
public static class LoanInterestIncomeLedgerContract
{
    private static readonly HashSet<string> ApprovedCodes = ["4001", "4002", "4003", "4004", "4005"];

    public static bool IsApprovedCode(string? code) => code is not null && ApprovedCodes.Contains(code.Trim());
}

public sealed class LoanProductCharge
{
    public Guid Id { get; set; }
    public Guid LoanProductId { get; set; }

    // EF populates this inverse navigation when charges are loaded with a
    // product. Serializing it would cycle through LoanProduct.Charges, so the
    // API exposes only LoanProductId on a charge row.
    [JsonIgnore]
    public LoanProduct? LoanProduct { get; set; }
    public string AccountNumber { get; set; } = "";
    public string PaymentMode { get; set; } = "Payment Upon Processing And Disbursement";
    public string? PaymentUponLoanRepayment { get; set; }
    public string ChargeName { get; set; } = "";
    public string ChargeFeeType { get; set; } = "Percentage";
    public string Component { get; set; } = "Loan Amount";
    public decimal Value { get; set; }
    public Guid? IncomeLedgerId { get; set; }
}
