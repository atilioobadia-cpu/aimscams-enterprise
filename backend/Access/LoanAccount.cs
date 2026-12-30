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
    /// <summary>When set, this loan is part of a group loan (joint liability).</summary>
    public Guid? GroupId { get; set; }
    public bool IsJointLiability { get; set; }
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
    public long ProvisionedMinorUnits { get; set; }
    public long AccruedInterestMinorUnits { get; set; }
    public long SuspendedInterestMinorUnits { get; set; }
    public long WrittenOffPrincipalMinorUnits { get; set; }
    public long RecoveredAfterWriteOffMinorUnits { get; set; }
    public DateOnly? NonAccrualSince { get; set; }
    public DateOnly? WrittenOffAt { get; set; }
    public long ManagementFeeChargedMinorUnits { get; set; }
    public decimal? ManagementFeeRatePercent { get; set; }
    public Guid? ManagementFeeLedgerId { get; set; }
    /// <summary>Interest income ledger copied from the product at loan origination.</summary>
    public Guid? InterestIncomeLedgerId { get; set; }
    public DateOnly? InstallmentStartDate { get; set; }
    public int OverdueDays { get; set; }
    public string? ProvisioningStatus { get; set; }
    public uint Version { get; set; }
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

    public List<LoanAccountCharge> Charges { get; set; } = [];
}

/// <summary>Evidence that the required borrower recovery notice was issued.</summary>
public sealed class LoanRecoveryNotice
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public DateOnly IssuedOn { get; set; }
    public DateOnly EarliestRecoveryOn { get; set; }
    public string DeliveryMethod { get; set; } = "";
    public string EvidenceReference { get; set; } = "";
    public string Status { get; set; } = "ISSUED";
    public Guid IssuedByUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record LoanRecoveryNoticeInput(
    DateOnly IssuedOn,
    string DeliveryMethod,
    string EvidenceReference);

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
    public long ChargesDueMinorUnits { get; set; }
    public long PenaltiesDueMinorUnits { get; set; }
    public long PrincipalPaidMinorUnits { get; set; }
    public long InterestPaidMinorUnits { get; set; }
    public long ChargesPaidMinorUnits { get; set; }
    public long PenaltiesPaidMinorUnits { get; set; }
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
    public decimal AmountPaid { get; set; }
    public Guid? IncomeLedgerId { get; set; }
    public Guid? PaymentTransactionId { get; set; }
    public Guid? ReversalTransactionId { get; set; }
    public Guid? WaiverMakerUserId { get; set; }
    public Guid? WaiverCheckerUserId { get; set; }
    public string? WaiverReason { get; set; }
    public DateTimeOffset? WaiverRequestedAt { get; set; }
    public DateOnly? DueDate { get; set; }
    public string Status { get; set; } = "ASSESSED";
}

public enum LoanChargeStatus
{
    Assessed,
    Paid,
    Waived,
    Reversed,
}


public sealed record LoanStatusTransitionRequest(string Status);

public sealed record LoanChargeWaiveRequest(string Reason);
public sealed record LoanChargeWaiverReviewRequest(bool Approve, string? Reason);
public sealed record LoanChargePayRequest(string? IdempotencyKey = null);

public sealed record GuarantorAmendRequest(long AmountMinorUnits);

public sealed record ScheduleRevisionRequest(string? Reason);

public sealed record OfficerAssignmentRequest(Guid? LoanOfficerId, string? LoanOfficerName);
