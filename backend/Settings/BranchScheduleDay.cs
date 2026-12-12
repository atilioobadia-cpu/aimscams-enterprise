namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// One row per weekday. Opening and closing times are minutes from midnight so
/// no timezone conversion can shift a recorded working hour.
/// </summary>
public sealed class BranchScheduleDay
{
    public Guid Id { get; set; }
    public Guid BranchId { get; set; }
    public DayOfWeek Day { get; set; }
    public bool IsOpen { get; set; }
    public int OpenMinute { get; set; }
    public int CloseMinute { get; set; }
}
