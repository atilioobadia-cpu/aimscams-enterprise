using System.Net;
using System.Text;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.MobileMoney;
using Aimscams.Enterprise.Api.Security;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class PreLiveEnhancementsTests
{
    private static EnterpriseDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase($"prelive-{Guid.NewGuid():N}")
            .Options);

    private sealed class FakeHttpClientFactory(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(new DelegateHandler(handler));

        private sealed class DelegateHandler(
            Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> fn) : HttpMessageHandler
        {
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
                fn(request, cancellationToken);
        }
    }

    [Fact]
    public async Task QueryStatusAsync_parses_completed_failed_and_blocks_ssrf_hosts()
    {
        var ssrfProvider = new TzMobileMoneyProvider(
            new TzMobileMoneyOptions("MPESA_TZ", Sandbox: false, "https://169.254.169.254/latest", "api-key", "secret", "12345"),
            new FakeHttpClientFactory((_, _) => throw new InvalidOperationException("Must not issue HTTP call to blocked host.")));
        var ssrfResult = await ssrfProvider.QueryStatusAsync("MM-SSRF-1", CancellationToken.None);
        Assert.Equal(MobileMoneyPaymentStatusValue.Failed, ssrfResult.Status);

        string? capturedPath = null;
        var completedProvider = new TzMobileMoneyProvider(
            new TzMobileMoneyOptions("MPESA_TZ", Sandbox: false, "https://payments.example.com", "api-key", "secret", "12345"),
            new FakeHttpClientFactory((req, _) =>
            {
                capturedPath = req.RequestUri?.AbsolutePath;
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(
                        "{\"status\":\"COMPLETED\",\"providerReference\":\"PROV-99\",\"amountMinorUnits\":50000}",
                        Encoding.UTF8,
                        "application/json")
                });
            }),
            outboundUrlValidator: (uri, _) => Task.FromResult(OutboundUrlValidator.ValidateProviderBaseUrl(uri.AbsoluteUri, requireHttps: true)));
        var completed = await completedProvider.QueryStatusAsync("MM-OK-1", CancellationToken.None);
        Assert.Equal("/transactions/MM-OK-1", capturedPath);
        Assert.Equal(MobileMoneyPaymentStatusValue.Completed, completed.Status);
        Assert.Equal("PROV-99", completed.ProviderReference);
        Assert.Equal(50_000, completed.AmountMinorUnits);

        var failedProvider = new TzMobileMoneyProvider(
            new TzMobileMoneyOptions("MPESA_TZ", Sandbox: false, "https://payments.example.com", "api-key", "secret", "12345"),
            new FakeHttpClientFactory((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(
                    "{\"status\":\"FAILED\",\"failureReason\":\"Insufficient funds\"}",
                    Encoding.UTF8,
                    "application/json")
            })),
            outboundUrlValidator: (uri, _) => Task.FromResult(OutboundUrlValidator.ValidateProviderBaseUrl(uri.AbsoluteUri, requireHttps: true)));
        var failed = await failedProvider.QueryStatusAsync("MM-FAIL-1", CancellationToken.None);
        Assert.Equal(MobileMoneyPaymentStatusValue.Failed, failed.Status);
        Assert.Equal("Insufficient funds", failed.FailureReason);
    }

    [Fact]
    public async Task ReconcilePendingTransactions_completes_idempotently_rejects_mismatch_and_expires_stale()
    {
        using var db = CreateDb();
        var instId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var outbox = new OutboxService(db, TimeProvider.System);
        var now = DateTimeOffset.UtcNow;

        var txOk = new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            Provider = "MPESA_TZ",
            InternalReference = "MM-POLL-OK",
            PhoneNumber = "255712000001",
            AmountMinorUnits = 25_000,
            TargetType = "SAVINGS",
            Status = "PENDING",
            RequestedByUserId = userId,
            CreatedAt = now.AddMinutes(-10),
            UpdatedAt = now.AddMinutes(-10),
        };
        var txMismatch = new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            Provider = "MPESA_TZ",
            InternalReference = "MM-POLL-BAD",
            PhoneNumber = "255712000002",
            AmountMinorUnits = 30_000,
            TargetType = "SAVINGS",
            Status = "PENDING",
            RequestedByUserId = userId,
            CreatedAt = now.AddMinutes(-10),
            UpdatedAt = now.AddMinutes(-10),
        };
        var txExpired = new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            Provider = "MPESA_TZ",
            InternalReference = "MM-POLL-EXP",
            PhoneNumber = "255712000003",
            AmountMinorUnits = 10_000,
            TargetType = "SAVINGS",
            Status = "PENDING",
            RequestedByUserId = userId,
            CreatedAt = now.AddHours(-30),
            UpdatedAt = now.AddHours(-30),
        };
        db.MobileMoneyTransactions.AddRange(txOk, txMismatch, txExpired);
        await db.SaveChangesAsync();

        var provider = new TzMobileMoneyProvider(
            new TzMobileMoneyOptions("MPESA_TZ", Sandbox: false, "https://payments.example.com", "api-key", "secret", "12345"),
            new FakeHttpClientFactory((req, _) =>
            {
                var path = req.RequestUri?.AbsolutePath ?? "";
                var json = path.EndsWith("MM-POLL-OK", StringComparison.Ordinal)
                    ? "{\"status\":\"COMPLETED\",\"providerReference\":\"PROV-OK\",\"amountMinorUnits\":25000}"
                    : path.EndsWith("MM-POLL-BAD", StringComparison.Ordinal)
                        ? "{\"status\":\"COMPLETED\",\"providerReference\":\"PROV-BAD\",\"amountMinorUnits\":19999}"
                        : "{\"status\":\"PENDING\"}";
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(json, Encoding.UTF8, "application/json")
                });
            }),
            outboundUrlValidator: (uri, _) => Task.FromResult(OutboundUrlValidator.ValidateProviderBaseUrl(uri.AbsoluteUri, requireHttps: true)));

        var service = new MobileMoneyOrchestrationService(db, provider, outbox, TimeProvider.System);
        var firstPass = await service.ReconcilePendingTransactionsAsync(batchSize: 10, minAge: TimeSpan.FromMinutes(2), expireAfter: TimeSpan.FromHours(24));
        Assert.Equal(3, firstPass);

        Assert.Equal("COMPLETED", (await db.MobileMoneyTransactions.SingleAsync(t => t.Id == txOk.Id)).Status);
        Assert.Equal("FAILED", (await db.MobileMoneyTransactions.SingleAsync(t => t.Id == txMismatch.Id)).Status);
        Assert.Equal("EXPIRED", (await db.MobileMoneyTransactions.SingleAsync(t => t.Id == txExpired.Id)).Status);

        // Idempotent second run reconciles 0 items and leaves only 1 outbox notification (for MM-POLL-OK only).
        var secondPass = await service.ReconcilePendingTransactionsAsync(batchSize: 10, minAge: TimeSpan.FromMinutes(2), expireAfter: TimeSpan.FromHours(24));
        Assert.Equal(0, secondPass);
        var outboxItems = await db.OutboxMessages.ToListAsync();
        Assert.Single(outboxItems);
        Assert.Equal("momo-completed:MM-POLL-OK", outboxItems[0].IdempotencyKey);
        Assert.Equal(3, await db.AuditEvents.CountAsync(a => a.Action == "mobile-money-reconciled"));
    }
}
