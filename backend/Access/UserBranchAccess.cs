namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Branches that a non-administrative user may access. Administrators with
/// institution-wide access do not need rows here.
/// </summary>
public sealed class UserBranchAccess
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid BranchId { get; set; }
}
