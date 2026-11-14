using Microsoft.AspNetCore.Identity;

namespace Aimscams.Enterprise.Api.Access;

public sealed class StaffUser : IdentityUser<Guid>
{
    public Guid InstitutionId { get; set; }
    public bool IsDisabled { get; set; }
}
