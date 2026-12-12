using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Backup;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Aimscams.Enterprise.Api.Tests;

public class SchedulerRegistrationTests
{
    [Fact]
    public void ArrearsSchedulerOptions_disabled_by_default()
    {
        var options = ArrearsClassificationSchedulerHostedService.ReadOptions(new ConfigurationBuilder().Build());
        Assert.False(options.Enabled);
        Assert.Equal("Africa/Dar_es_Salaam", options.TimeZoneId);
        Assert.Equal("01:00", options.RunAtLocalTime);
    }

    [Fact]
    public void BackupSchedulerOptions_disabled_by_default()
    {
        var options = BackupSchedulerHostedService.ReadOptions(new ConfigurationBuilder().Build());
        Assert.False(options.Enabled);
        Assert.Equal("Africa/Dar_es_Salaam", options.TimeZoneId);
        Assert.Equal("02:00", options.RunAtLocalTime);
    }

    [Fact]
    public void ArrearsScheduler_options_can_be_enabled()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ArrearsClassification:Enabled"] = "true",
                ["ArrearsClassification:TimeZoneId"] = "UTC",
                ["ArrearsClassification:RunAtLocalTime"] = "03:00"
            }).Build();
        var options = ArrearsClassificationSchedulerHostedService.ReadOptions(config);
        Assert.True(options.Enabled);
        Assert.Equal("UTC", options.TimeZoneId);
        Assert.Equal("03:00", options.RunAtLocalTime);
    }

    [Fact]
    public void BackupScheduler_options_can_be_enabled()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Backup:Schedule:Enabled"] = "true",
                ["Backup:Schedule:TimeZoneId"] = "UTC",
                ["Backup:Schedule:RunAtLocalTime"] = "04:00"
            }).Build();
        var options = BackupSchedulerHostedService.ReadOptions(config);
        Assert.True(options.Enabled);
        Assert.Equal("UTC", options.TimeZoneId);
        Assert.Equal("04:00", options.RunAtLocalTime);
    }
}