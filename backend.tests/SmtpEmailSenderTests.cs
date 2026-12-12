using Aimscams.Enterprise.Api.Messaging;
using Microsoft.Extensions.Configuration;
using System.Net;
using System.Net.Sockets;

namespace Aimscams.Enterprise.Api.Tests;

public class SmtpEmailSenderTests
{
    [Fact]
    public async Task Missing_credentials_fail_before_connecting()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Email:SmtpHost"] = "server169.web-hosting.com",
            ["Email:SmtpPort"] = "587",
            ["Email:Sender"] = "donotreply@mfsl.co.tz",
            ["Email:Username"] = "donotreply@mfsl.co.tz"
        }).Build();
        var sender = new SmtpEmailSender(configuration);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            sender.SendAsync("test@example.invalid", "Verification", "Synthetic content", CancellationToken.None));
    }

    [Fact]
    public async Task Invalid_recipient_is_rejected_before_connecting()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Email:SmtpHost"] = "server169.web-hosting.com",
            ["Email:SmtpPort"] = "587",
            ["Email:Sender"] = "donotreply@mfsl.co.tz",
            ["Email:Username"] = "donotreply@mfsl.co.tz",
            ["Email:Password"] = "synthetic-not-a-real-credential"
        }).Build();
        var sender = new SmtpEmailSender(configuration);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            sender.SendAsync("not-an-email", "Verification", "Synthetic content", CancellationToken.None));
    }

    [Fact]
    public async Task Server_without_starttls_is_rejected_before_authentication()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        var server = CapturePlaintextConversation(listener, timeout.Token);
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Email:SmtpHost"] = "127.0.0.1",
            ["Email:SmtpPort"] = port.ToString(),
            ["Email:Sender"] = "sender@example.invalid",
            ["Email:Username"] = "sender@example.invalid",
            ["Email:Password"] = "synthetic-not-a-real-credential"
        }).Build();

        await Assert.ThrowsAsync<NotSupportedException>(() =>
            new SmtpEmailSender(configuration).SendAsync(
                "test@example.invalid", "Verification", "Synthetic content", timeout.Token));
        var conversation = await server;

        Assert.DoesNotContain(conversation, line => line.StartsWith("AUTH", StringComparison.OrdinalIgnoreCase));
    }

    private static async Task<List<string>> CapturePlaintextConversation(
        TcpListener listener, CancellationToken cancellationToken)
    {
        using var connection = await listener.AcceptTcpClientAsync(cancellationToken);
        await using var stream = connection.GetStream();
        using var reader = new StreamReader(stream, leaveOpen: true);
        await using var writer = new StreamWriter(stream, leaveOpen: true) { NewLine = "\r\n", AutoFlush = true };
        await writer.WriteLineAsync("220 localhost ready");
        var commands = new List<string>();
        var greeting = await reader.ReadLineAsync(cancellationToken);
        if (greeting is not null) commands.Add(greeting);
        await writer.WriteLineAsync("250 localhost");
        while (await reader.ReadLineAsync(cancellationToken) is { } command)
        {
            commands.Add(command);
        }
        return commands;
    }
}
