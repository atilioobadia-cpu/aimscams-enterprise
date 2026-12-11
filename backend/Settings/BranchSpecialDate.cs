namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// A dated exception that overrides the weekly schedule, such as a public
/// holiday or an office closure.
/// </summary>
public sealed class BranchSpecialDate
{
    public Guid Id { get; set; }
    public Guid BranchId { get; set; }
    public DateOnly Date { get; set; }
    public string Name { get; set; } = "";
    public bool IsClosed { get; set; }
    public int? OpenMinute { get; set; }
    public int? CloseMinute { get; set; }
}
