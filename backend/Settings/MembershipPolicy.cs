namespace Aimscams.Enterprise.Api.Settings;

public sealed class MembershipPolicy
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string Code { get; set; } = "";
    public string? Description { get; set; }
    public string Status { get; set; } = "Active";
    public string MemberType { get; set; } = "Individual";
    public bool IsSavings { get; set; }
    public bool IsShares { get; set; }
    public bool IsFees { get; set; }
    public bool IsMemberActivation { get; set; }
    public bool SelfOnboardingPolicy { get; set; }
    public int MinNextOfKin { get; set; } = 1;
    public int MaxNextOfKin { get; set; } = 2;
    public int DormantDays { get; set; } = 365;
    public bool AllowWithdraw { get; set; } = true;
    public bool AutoActiveUponDeposit { get; set; }
    public bool EnableMemberVerification { get; set; }
    public string? VerificationType { get; set; }
    public string? ConfigurationJson { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record MembershipPolicyInput(string? Name, string? Description, string? Status, string? Code = null, string? MemberType = null, bool? IsSavings = null, bool? IsShares = null, bool? IsFees = null, bool? IsMemberActivation = null, bool? SelfOnboardingPolicy = null, int? MinNextOfKin = null, int? MaxNextOfKin = null, int? DormantDays = null, bool? AllowWithdraw = null, bool? AutoActiveUponDeposit = null, bool? EnableMemberVerification = null, string? VerificationType = null, System.Text.Json.JsonElement? Configuration = null);
public sealed record ClientBranchOption(Guid Id, string Name, bool IsDefault);
public sealed record ClientGroupOption(Guid Id, string Name);
public sealed record ClientManagerOption(Guid Id, string Name, string? Email);
public sealed record ClientRegistrationOptions(
    IReadOnlyList<ClientBranchOption> Branches,
    IReadOnlyList<MembershipPolicy> MembershipPolicies,
    IReadOnlyList<ClientGroupOption> Groups,
    IReadOnlyList<ClientManagerOption> ClientManagers,
    string NextMemberNo,
    string NextReferenceNo);

public sealed class CreditProductPolicy
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Status { get; set; } = "Draft";
    public string? Description { get; set; }
    public string? ContentJson { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record CreditProductPolicyInput(string? Code, string? Name, string? Status, string? Description, System.Text.Json.JsonElement? Content);

public sealed class Holiday
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public string Name { get; set; } = "";
    public DateOnly HolidayDate { get; set; }
    public bool IsRecurring { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record HolidayInput(string? Name, DateOnly? HolidayDate, Guid? BranchId, bool IsRecurring = false);
public sealed record HolidayBatchInput(IReadOnlyList<HolidayInput>? Holidays);
