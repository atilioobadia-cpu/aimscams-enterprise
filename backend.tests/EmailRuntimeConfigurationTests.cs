using Aimscams.Enterprise.Api.Messaging;
using Microsoft.Extensions.Configuration;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class EmailRuntimeConfigurationTests
{
    [Fact]
    public void Reports_validity_and_source_without_returning_values()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:SmtpHost"] = "smtp.example.invalid",
                ["Email:SmtpPort"] = "587",
                ["Email:Sender"] = "sender@example.invalid",
                ["Email:Username"] = "sender@example.invalid",
                ["Email:Password"] = "synthetic-secret-value",
                ["EmailChallenge:VerifierKey"] = Convert.ToBase64String(Enumerable.Repeat((byte)1, 32).ToArray())
            })
            .Build();

        var report = EmailRuntimeConfiguration.Inspect(configuration);

        Assert.True(report.Ready);
        Assert.All(report.Settings, status =>
        {
            Assert.True(status.Configured);
            Assert.True(status.Valid);
            Assert.DoesNotContain("synthetic-secret-value", status.Provider, StringComparison.Ordinal);
        });
        Assert.DoesNotContain("synthetic-secret-value", System.Text.Json.JsonSerializer.Serialize(report), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("65536")]
    [InlineData("port")]
    public void Rejects_invalid_smtp_ports(string port)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:SmtpHost"] = "smtp.example.invalid",
                ["Email:SmtpPort"] = port,
                ["Email:Sender"] = "sender@example.invalid",
                ["Email:Username"] = "sender@example.invalid",
                ["Email:Password"] = "synthetic-secret-value",
                ["EmailChallenge:VerifierKey"] = Convert.ToBase64String(Enumerable.Repeat((byte)1, 32).ToArray())
            })
            .Build();

        var result = EmailRuntimeConfiguration.Inspect(configuration);
        var portStatus = Assert.Single(result.Settings, item => item.Key == "Email:SmtpPort");

        Assert.False(result.Ready);
        Assert.True(portStatus.Configured);
        Assert.False(portStatus.Valid);
    }

    [Fact]
    public void Sender_settings_are_rejected_when_incomplete()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:SmtpHost"] = "smtp.example.invalid",
                ["Email:SmtpPort"] = "587",
                ["Email:Sender"] = "sender@example.invalid",
                ["Email:Username"] = "sender@example.invalid"
            })
            .Build();

        var exception = Assert.Throws<InvalidOperationException>(() =>
            EmailRuntimeConfiguration.ReadSmtpSettings(configuration));

        Assert.DoesNotContain("synthetic", exception.Message, StringComparison.Ordinal);
        Assert.DoesNotContain("Password", exception.Message, StringComparison.OrdinalIgnoreCase);
    }
}
