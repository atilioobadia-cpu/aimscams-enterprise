namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// A loan account. Field names follow the live Wakandi loan detail view
/// captured on `/account/loan` (View Details dialog).
/// </summary>
public sealed class LoanAccount
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    /// <summary>Approved application that originated this loan, when converted from an application.</summary>
    public Guid? LoanApplicationId { get; set; }
    public Guid? BranchId { get; set; }
    public string AccountNumber { get; set; } = "";
    public Guid ClientId { get; set; }
    public string MemberName { get; set; } = "";
    public Guid ProductId { get; set; }
    public string ProductName { get; set; } = "";
    public Guid LoanOfficerId { get; set; }
    public string LoanOfficerName { get; set; } = "";
    public string Status { get; set; } = "Disbursed";
    public int Tenure { get; set; }
    public string TenureUnit { get; set; } = "Months";
    public decimal LoanAmount { get; set; }
    public decimal Balance { get; set; }
    public long DisbursedPrincipalMinorUnits { get; set; }
    public long RepaidPrincipalMinorUnits { get; set; }
    public long ManagementFeeChargedMinorUnits { get; set; }
    public decimal? ManagementFeeRatePercent { get; set; }
    public Guid? ManagementFeeLedgerId { get; set; }
    public DateOnly? InstallmentStartDate { get; set; }
    public int OverdueDays { get; set; }
    public string? ProvisioningStatus { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    // Terms
    public decimal MinimumLoanAmount { get; set; }
    public decimal MaximumLoanAmount { get; set; }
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

    // Interest
    public decimal InterestRate { get; set; }
    public string InterestRateType { get; set; } = "Fixed";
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

    public List<LoanAccountCharge> Charges { get; set; } = [];
}

/// <summary>Immutable scheduled installment amounts with mutable paid allocations.</summary>
public sealed class LoanScheduleInstallment
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public int Sequence { get; set; }
    public DateOnly DueDate { get; set; }
    public long PrincipalDueMinorUnits { get; set; }
    public long InterestDueMinorUnits { get; set; }
    public long PrincipalPaidMinorUnits { get; set; }
    public long InterestPaidMinorUnits { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public uint Version { get; set; }
}

public sealed class LoanAccountCharge
{
    public Guid Id { get; set; }
    public Guid LoanAccountId { get; set; }
    public string PaymentMode { get; set; } = "Payment Upon Processing And Disbursement";
    public string? PaymentUponLoanRepayment { get; set; }
    public string ChargeName { get; set; } = "";
    public string ChargeFeeType { get; set; } = "Percentage";
    public string Component { get; set; } = "Loan Amount";
    public decimal Value { get; set; }
}
