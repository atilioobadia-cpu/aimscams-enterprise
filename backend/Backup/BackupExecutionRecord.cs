namespace Aimscams.Enterprise.Api.Backup;

public sealed class BackupExecutionRecord
{
    public Guid Id { get; set; }
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public string DatabaseName { get; set; } = "";
    public string Status { get; set; } = "Running"; // Running/Succeeded/Failed
    public string? FilePath { get; set; }
    public long? FileSizeBytes { get; set; }
    public string? Sha256 { get; set; }
    public string? Error { get; set; }
    public Guid? TriggeredByUserId { get; set; }
    public string TriggerSource { get; set; } = "Manual";
}
