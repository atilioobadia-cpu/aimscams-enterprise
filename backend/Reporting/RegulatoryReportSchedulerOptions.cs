namespace Aimscams.Enterprise.Api.Reporting;

public sealed class RegulatoryReportSchedulerOptions
{
    public bool Enabled { get; set; }
    public string TimeZoneId { get; set; } = "Africa/Dar_es_Salaam";
    public string RunAtLocalTime { get; set; } = "02:00";
    public string[] ReportCodes { get; set; } = ["MSP01"];
}