namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanApplicationGuarantor
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ApplicationId { get; set; }
    public string MemberName { get; set; } = "";
    public string MemberId { get; set; } = "";
    public string GuarantorType { get; set; } = "";
    public string AccountNumber { get; set; } = "";
    public string AccountType { get; set; } = "";
    public string AccountName { get; set; } = "";
    public decimal Percentage { get; set; }
    public decimal BlockedFundAmount { get; set; }
    public string? BlockedFundStatus { get; set; }
    public string? MemberRelationship { get; set; }
}

public sealed class LoanApplicationCollateral
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ApplicationId { get; set; }
    public string AssetName { get; set; } = "";
    public string Type { get; set; } = "";
    public decimal CurrentValuation { get; set; }
    public decimal BlockAmount { get; set; }
    public string? Comment { get; set; }
    public string? Document { get; set; }
    public string? DocumentFileName { get; set; }
    public string? DocumentContentType { get; set; }
    public byte[]? DocumentData { get; set; }
}