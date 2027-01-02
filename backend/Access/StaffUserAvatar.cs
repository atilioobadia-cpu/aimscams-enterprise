namespace Aimscams.Enterprise.Api.Access;

public sealed class StaffUserAvatar
{
    public Guid UserId { get; set; }
    public Guid InstitutionId { get; set; }
    public string ContentType { get; set; } = "";
    public byte[] ImageBytes { get; set; } = [];
    public DateTimeOffset UpdatedAtUtc { get; set; }
}
