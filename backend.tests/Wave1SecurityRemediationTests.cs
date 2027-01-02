using System.Net;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.MobileMoney;
using Aimscams.Enterprise.Api.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class Wave1SecurityRemediationTests
{
    private static readonly byte[] PdfBytes = [0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37];
    private static readonly byte[] PngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] JpegBytes = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10];
    private static readonly byte[] WebpBytes =
        [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20];
    private static readonly byte[] OleBytes = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
    private static readonly byte[] ZipBytes = [0x50, 0x4B, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00];

    [Theory]
    [InlineData("evil.html", "text/html", "<script>alert(1)</script>")]
    [InlineData("xss.svg", "image/svg+xml", "<svg xmlns='http://www.w3.org/2000/svg'/>")]
    [InlineData("shell.exe", "application/octet-stream", "MZ\x90\x00")]
    [InlineData("evil.html", "text/plain", "hello world")]
    [InlineData("evil.svg", "image/png", "hello world")]
    public void UploadValidator_rejects_disallowed_or_mismatched_types(string fileName, string contentType, string text)
    {
        var bytes = Encoding.UTF8.GetBytes(text);
        var result = UploadSecurityValidator.ValidateDocument(fileName, contentType, bytes);
        Assert.False(result.Success);
    }

    [Theory]
    [InlineData("../../etc/passwd.pdf")]
    [InlineData("..\\secret.pdf")]
    [InlineData("/var/log/secret.pdf")]
    public void UploadValidator_strips_path_traversal_components(string rawFileName)
    {
        var result = UploadSecurityValidator.ValidateDocument(rawFileName, "application/pdf", PdfBytes);
        Assert.True(result.Success);
        Assert.DoesNotContain("/", result.SanitizedFileName);
        Assert.DoesNotContain("\\", result.SanitizedFileName);
        Assert.DoesNotContain("..", result.SanitizedFileName);
    }

    [Fact]
    public void UploadValidator_accepts_valid_signatures_and_fixes_xls_ole_check()
    {
        Assert.True(UploadSecurityValidator.ValidateDocument("a.pdf", "application/pdf", PdfBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("b.png", "image/png", PngBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("c.jpg", "image/jpeg", JpegBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("d.webp", "image/webp", WebpBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("e.doc", "application/msword", OleBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("f.xls", "application/vnd.ms-excel", OleBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("g.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ZipBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("h.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ZipBytes).Success);
        Assert.True(UploadSecurityValidator.ValidateDocument("i.csv", "text/csv", Encoding.UTF8.GetBytes("a,b\n1,2\n")).Success);

        // Regression: .xls MUST reject ZIP header and .xlsx MUST reject OLE header.
        Assert.False(UploadSecurityValidator.ValidateDocument("fake.xls", "application/vnd.ms-excel", ZipBytes).Success);
        Assert.False(UploadSecurityValidator.ValidateDocument("fake.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", OleBytes).Success);

        // Text upload MUST reject leading HTML/SVG markup.
        Assert.False(UploadSecurityValidator.ValidateDocument("note.txt", "text/plain", Encoding.UTF8.GetBytes("  <script>alert(1)</script>")).Success);
        Assert.False(UploadSecurityValidator.ValidateDocument("pic.txt", "text/plain", Encoding.UTF8.GetBytes("<svg></svg>")).Success);
    }

    [Fact]
    public void UploadValidator_enforces_size_limit_and_download_mime_sanitization()
    {
        var oversized = new byte[UploadSecurityValidator.MaxDocumentSizeBytes + 1];
        PdfBytes.CopyTo(oversized, 0);
        var res = UploadSecurityValidator.ValidateDocument("big.pdf", "application/pdf", oversized);
        Assert.False(res.Success);
        Assert.Equal(413, res.StatusCode);

        Assert.Equal("application/octet-stream", UploadSecurityValidator.SanitizeDownloadContentType("text/html"));
        Assert.Equal("application/octet-stream", UploadSecurityValidator.SanitizeDownloadContentType("image/svg+xml"));
        Assert.Equal("application/pdf", UploadSecurityValidator.SanitizeDownloadContentType("application/pdf; charset=binary"));
    }

    [Fact]
    public async Task ClientDocumentService_rejects_oversized_base64_and_spoofed_xls_accepts_ole_xls()
    {
        var institutionId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        await using var db = CreateDb();
        db.Clients.Add(new Client { Id = clientId, InstitutionId = institutionId, BranchId = branchId, FullName = "Synthetic" });
        await db.SaveChangesAsync();

        var service = new ClientDocumentService(db, TimeProvider.System);
        var scope = new BranchScope(institutionId, userId, true, [branchId]);

        var huge = await service.UploadDocumentVersionAsync(
            scope, clientId, new UploadClientDocumentRequest("ID", "huge.pdf", new string('A', UploadSecurityValidator.MaxBase64Length + 4), "application/pdf"), CancellationToken.None);
        Assert.False(huge.Success);
        Assert.Equal(413, huge.StatusCode);

        var spoofedXls = await service.UploadDocumentVersionAsync(
            scope, clientId, new UploadClientDocumentRequest("SHEET", "fake.xls", Convert.ToBase64String(ZipBytes), "application/vnd.ms-excel"), CancellationToken.None);
        Assert.False(spoofedXls.Success);
        Assert.Equal(400, spoofedXls.StatusCode);

        var validXls = await service.UploadDocumentVersionAsync(
            scope, clientId, new UploadClientDocumentRequest("SHEET", "real.xls", Convert.ToBase64String(OleBytes), "application/vnd.ms-excel"), CancellationToken.None);
        Assert.True(validXls.Success);
        Assert.Equal(201, validXls.StatusCode);
    }

    [Fact]
    public async Task MobileMoney_blocks_sandbox_simulation_when_live_or_production()
    {
        var institutionId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        await using var db = CreateDb();
        var tx = new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Provider = "MPESA_TZ",
            InternalReference = "9532140001",
            PhoneNumber = "255712345678",
            AmountMinorUnits = 50000,
            Status = "PENDING",
            RequestedByUserId = userId
        };
        db.MobileMoneyTransactions.Add(tx);
        await db.SaveChangesAsync();

        var scope = new BranchScope(institutionId, userId, true, []);
        var outbox = new OutboxService(db, TimeProvider.System);

        // Regression: LIVE startup provider MUST NOT report IsSandbox = true.
        var liveProvider = new TzMobileMoneyProvider(new TzMobileMoneyOptions(
            "MPESA_TZ", Sandbox: false, "https://payments.example.com", "api-key", "webhook-secret", "12345"),
            new FakeHttpClientFactory((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK))));
        var liveService = new MobileMoneyOrchestrationService(db, liveProvider, outbox, TimeProvider.System);
        var liveSim = await liveService.SimulateSandboxCallbackAsync(scope, tx.Id, "COMPLETED", CancellationToken.None);
        Assert.False(liveSim.Success);
        Assert.Equal(403, liveSim.StatusCode);

        // Even with Sandbox = true, Production host environment MUST block simulation.
        var sandboxProvider = new TzMobileMoneyProvider(new TzMobileMoneyOptions(
            "MPESA_TZ", Sandbox: true, null, null, "sandbox-secret", "12345"),
            new FakeHttpClientFactory((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK))));
        var prodSandboxService = new MobileMoneyOrchestrationService(
            db, sandboxProvider, outbox, TimeProvider.System, environment: new FakeHostEnvironment(Environments.Production));
        var prodSim = await prodSandboxService.SimulateSandboxCallbackAsync(scope, tx.Id, "COMPLETED", CancellationToken.None);
        Assert.False(prodSim.Success);
        Assert.Equal(403, prodSim.StatusCode);
    }

    [Fact]
    public async Task MobileMoney_callback_binds_provider_requires_amount_and_hides_expected_amount()
    {
        var institutionId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        const string secret = "test-webhook-secret";
        await using var db = CreateDb();
        db.MobileMoneyTransactions.Add(new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Provider = "MPESA_TZ",
            InternalReference = "9532140002",
            PhoneNumber = "255712345678",
            AmountMinorUnits = 98765,
            Status = "PENDING",
            RequestedByUserId = userId
        });
        await db.SaveChangesAsync();

        var provider = new TzMobileMoneyProvider(new TzMobileMoneyOptions(
            "MPESA_TZ", Sandbox: false, "https://payments.example.com", "api-key", secret, "12345"),
            new FakeHttpClientFactory((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK))));
        var service = new MobileMoneyOrchestrationService(db, provider, new OutboxService(db, TimeProvider.System), TimeProvider.System);

        // 1. Mismatched route provider
        var missingAmtBody = JsonSerializer.Serialize(new { providerName = "MPESA_TZ", internalReference = "9532140002", status = 1 });
        var routeMismatch = await service.ReconcileCallbackAsync(
            "AIRTELMONEY_TZ", missingAmtBody, TzMobileMoneyProvider.ComputeWebhookSignature(secret, missingAmtBody), CancellationToken.None);
        Assert.False(routeMismatch.Success);
        Assert.Equal(400, routeMismatch.StatusCode);

        // 2. Mismatched payload providerName
        var payloadMismatchBody = JsonSerializer.Serialize(new { providerName = "TIGOPESA_TZ", internalReference = "9532140002", status = 1, amountMinorUnits = 98765 });
        var payloadMismatch = await service.ReconcileCallbackAsync(
            "MPESA_TZ", payloadMismatchBody, TzMobileMoneyProvider.ComputeWebhookSignature(secret, payloadMismatchBody), CancellationToken.None);
        Assert.False(payloadMismatch.Success);
        Assert.Equal(400, payloadMismatch.StatusCode);

        // 3. Missing amount on COMPLETED callback must fail 400 and leave PENDING.
        var missingAmount = await service.ReconcileCallbackAsync(
            "MPESA_TZ", missingAmtBody, TzMobileMoneyProvider.ComputeWebhookSignature(secret, missingAmtBody), CancellationToken.None);
        Assert.False(missingAmount.Success);
        Assert.Equal(400, missingAmount.StatusCode);
        Assert.Equal("PENDING", (await db.MobileMoneyTransactions.SingleAsync()).Status);

        // 4. Amount mismatch must return 409 without leaking expected amount 98765.
        var wrongAmtBody = JsonSerializer.Serialize(new { providerName = "MPESA_TZ", internalReference = "9532140002", status = 1, amountMinorUnits = 100 });
        var wrongAmt = await service.ReconcileCallbackAsync(
            "MPESA_TZ", wrongAmtBody, TzMobileMoneyProvider.ComputeWebhookSignature(secret, wrongAmtBody), CancellationToken.None);
        Assert.False(wrongAmt.Success);
        Assert.Equal(409, wrongAmt.StatusCode);
        Assert.DoesNotContain("98765", wrongAmt.Error ?? "");
    }

    [Fact]
    public async Task MobileMoney_persists_before_provider_call_and_enforces_disbursement_guards()
    {
        var institutionId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        await using var db = CreateDb();
        var savings = new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = institutionId, BranchId = branchId, AccountNumber = "9532030001", ClientId = Guid.NewGuid() };
        var closedLoan = new LoanAccount { Id = Guid.NewGuid(), InstitutionId = institutionId, BranchId = branchId, AccountNumber = "9532020001", Status = "Closed", LoanAmount = 1000m };
        var activeLoan = new LoanAccount { Id = Guid.NewGuid(), InstitutionId = institutionId, BranchId = branchId, AccountNumber = "9532020002", Status = "Approved", LoanAmount = 1000m };
        db.SavingsAccounts.Add(savings);
        db.LoanAccounts.AddRange(closedLoan, activeLoan);
        await db.SaveChangesAsync();

        var scope = new BranchScope(institutionId, userId, true, [branchId]);
        var outbox = new OutboxService(db, TimeProvider.System);

        // Throwing provider verifies row is persisted BEFORE external call and marked FAILED on exception.
        var throwingProvider = new TzMobileMoneyProvider(new TzMobileMoneyOptions(
            "MPESA_TZ", Sandbox: false, "https://payments.example.com", "api-key", "secret", "12345"),
            new FakeHttpClientFactory((_, _) => throw new HttpRequestException("simulated outage")),
            outboundUrlValidator: (uri, _) => Task.FromResult(Aimscams.Enterprise.Api.Security.OutboundUrlValidator.ValidateProviderBaseUrl(uri.AbsoluteUri, requireHttps: true)));
        var throwingService = new MobileMoneyOrchestrationService(db, throwingProvider, outbox, TimeProvider.System);

        var colResult = await throwingService.InitiateCollectionAsync(
            scope, new InitiateMobileMoneyCollectionRequest("0712345678", 50000, "SAVINGS", SavingsAccountId: savings.Id), CancellationToken.None);
        Assert.False(colResult.Success);
        Assert.Equal(502, colResult.StatusCode);
        var saved = await db.MobileMoneyTransactions.SingleAsync();
        Assert.Equal("FAILED", saved.Status);

        // Disbursement guards: closed loan (409) and amount exceeding approved loan (400).
        string? capturedPath = null;
        var okProvider = new TzMobileMoneyProvider(new TzMobileMoneyOptions(
            "MPESA_TZ", Sandbox: false, "https://payments.example.com", "api-key", "secret", "12345"),
            new FakeHttpClientFactory((req, _) =>
            {
                capturedPath = req.RequestUri?.AbsolutePath;
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent("{\"providerReference\":\"PROV-1\"}", Encoding.UTF8, "application/json")
                });
            }),
            outboundUrlValidator: (uri, _) => Task.FromResult(Aimscams.Enterprise.Api.Security.OutboundUrlValidator.ValidateProviderBaseUrl(uri.AbsoluteUri, requireHttps: true)));
        var okService = new MobileMoneyOrchestrationService(db, okProvider, outbox, TimeProvider.System);

        var closedRes = await okService.InitiateDisbursementAsync(
            scope, new InitiateMobileMoneyDisbursementRequest("0712345678", 50000, closedLoan.Id), CancellationToken.None);
        Assert.False(closedRes.Success);
        Assert.Equal(409, closedRes.StatusCode);

        var overRes = await okService.InitiateDisbursementAsync(
            scope, new InitiateMobileMoneyDisbursementRequest("0712345678", 100001, activeLoan.Id), CancellationToken.None);
        Assert.False(overRes.Success);
        Assert.Equal(400, overRes.StatusCode);

        var validRes = await okService.InitiateDisbursementAsync(
            scope, new InitiateMobileMoneyDisbursementRequest("0712345678", 100000, activeLoan.Id), CancellationToken.None);
        Assert.True(validRes.Success);
        Assert.Equal(202, validRes.StatusCode);
        Assert.Equal("/disbursements", capturedPath);
    }

    private static EnterpriseDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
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

    private sealed class FakeHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "Aimscams.Enterprise.Api.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
