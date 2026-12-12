using Microsoft.AspNetCore.Identity;

namespace Aimscams.Enterprise.Api.Access;

public sealed class StaffUser : IdentityUser<Guid>
{
    public Guid InstitutionId { get; set; }
    public string? FullName { get; set; }
    public string? CountryCode { get; set; }
    public string? PhoneNumberDisplay { get; set; }
    public bool IsDisabled { get; set; }
    public bool HasWBAAccess { get; set; }
    public bool IsTeller { get; set; }
    public bool AllowAdminLogin { get; set; } = true;
    public bool HasAccessToAllBranches { get; set; } = true;
}
