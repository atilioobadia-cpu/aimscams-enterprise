namespace Aimscams.Enterprise.Api.Access;

public sealed class RoleAccessGrant
{
    public Guid Id { get; set; }
    public Guid RoleId { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public string Permission { get; set; } = "";
    public bool InstitutionWide { get; set; }
}
