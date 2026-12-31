using System.ComponentModel.DataAnnotations.Schema;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// A loan application. Field names follow the live Wakandi create form
/// captured on `/account/loan-application/create` and the AIMSCAMS source.
/// </summary>
public sealed class LoanApplication
{
    public Guid Id { get; set; }
    public string ApplicationNumber { get; set; } = "";
    [NotMapped]
    public Guid? LinkedLoanAccountId { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ClientId { get; set; }
    public string MemberName { get; set; } = "";
    public string? MemberNo { get; set; }
    public Guid ProductId { get; set; }
    public string ProductName { get; set; } = "";
    public Guid LoanOfficerId { get; set; }
    public string LoanOfficerName { get; set; } = "";
    public decimal PrincipalAmount { get; set; }
    public int Tenure { get; set; }
    public string TenurePeriod { get; set; } = "Months";
    public decimal InterestRate { get; set; }
    public string InterestRatePeriod { get; set; } = "Month";
    public string InterestCalculationMethod { get; set; } = "REDUCING_BALANCE_EQUAL_INSTALLMENT";
    public int GracePeriod { get; set; }
    public bool InterestOnGrace { get; set; }
    public DateTimeOffset? InstallmentStartDate { get; set; }
    public decimal? DebtCapacity { get; set; }
    public string InsiderRelationship { get; set; } = "None";
    public string? EconomicSector { get; set; }
    public string? SubEconomicSector { get; set; }
    public string? SubSubEconomicSector { get; set; }
    public string? Description { get; set; }
    public string? Purpose { get; set; }
    public bool HasGuarantor { get; set; }
    public bool HasCollateral { get; set; }
    public string DisbursementPreference { get; set; } = "Cash at branch";
    public string? Remarks { get; set; }
    public string? NomineeName { get; set; }
    public string? NomineeGender { get; set; }
    public string? NomineePhone { get; set; }
    public string? NomineeEmail { get; set; }
    public DateTimeOffset? NomineeDateOfBirth { get; set; }
    public string? NomineeRelation { get; set; }
    public string? NomineeIdNumber { get; set; }
    public int? NomineePercentage { get; set; }
    public string PaymentDestination { get; set; } = "CASH";
    public string? BankName { get; set; }
    public string? BankAccountName { get; set; }
    public string? BankAccountNumber { get; set; }
    public string? MnoProvider { get; set; }
    public string? MnoWalletNumber { get; set; }
    public string Stage { get; set; } = "KYC & Documentation";
    public string Status { get; set; } = "Pending";
    public Guid? StageAssigneeId { get; set; }
    public string? StageAssigneeName { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
