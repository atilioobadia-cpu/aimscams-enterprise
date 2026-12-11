namespace Aimscams.Enterprise.Api.Access;

public sealed class Client
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? MembershipPolicyId { get; set; }
    public Guid? ClientManagerUserId { get; set; }
    public string ClientType { get; set; } = "INDIVIDUAL";
    public string ReferenceNo { get; set; } = "";
    public string FullName { get; set; } = "";
    public string? Phone { get; set; }
    public bool PhoneVerified { get; set; }
    public string? Email { get; set; }
    public bool EmailVerified { get; set; }
    public string? NationalId { get; set; }
    public string Status { get; set; } = "ACTIVE";
    public DateTimeOffset? ExitedAt { get; set; }
    public string? ExitReason { get; set; }
    public string KycStatus { get; set; } = "PENDING";
    public string? MemberNo { get; set; }
    public Guid? GroupId { get; set; }
    public DateTimeOffset JoinedAt { get; set; } = DateTimeOffset.UtcNow;
    public string? ProfileJson { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
