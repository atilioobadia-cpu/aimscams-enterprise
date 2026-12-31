using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public class EmailSenderRegistrationTests
{
    [Fact]
    public void Application_uses_the_smtp_sender_for_email_delivery()
    {
        using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.UseSetting("Email:Password", "synthetic-ci-smtp-password"));
        using var scope = app.Services.CreateScope();

        Assert.IsType<SmtpEmailSender>(scope.ServiceProvider.GetRequiredService<IEmailSender>());
    }

    [Fact]
    public async Task Synthetic_sender_can_replace_smtp_without_credentials()
    {
        var capture = new CapturedSender();
        using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
                services.Replace(ServiceDescriptor.Singleton<IEmailSender>(capture))));
        using var scope = app.Services.CreateScope();
        var sender = scope.ServiceProvider.GetRequiredService<IEmailSender>();

        await sender.SendAsync("synthetic@example.invalid", "Test", "Synthetic message", CancellationToken.None);

        Assert.Equal(("synthetic@example.invalid", "Test", "Synthetic message"), capture.Message);
    }

    private sealed class CapturedSender : IEmailSender
    {
        public (string Recipient, string Subject, string Body)? Message { get; private set; }

        public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken, string? htmlBody = null)
        {
            Message = (recipient, subject, body);
            return Task.CompletedTask;
        }
    }
}
