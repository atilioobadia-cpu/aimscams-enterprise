using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.Security;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.MobileMoney;

public sealed record TzMobileMoneyOptions(
    string Provider,
    bool Sandbox,
    string? BaseUrl,
    string? ApiKey,
    string? WebhookSecret,
    string? BusinessShortCode);

public sealed class TzMobileMoneyProvider : IMobileMoneyProvider
{
    private readonly TzMobileMoneyOptions _options;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly Func<Uri, CancellationToken, Task<(bool IsValid, string? Error)>> _outboundUrlValidator;

    public TzMobileMoneyProvider(
        TzMobileMoneyOptions options,
        IHttpClientFactory httpClientFactory,
        Func<Uri, CancellationToken, Task<(bool IsValid, string? Error)>>? outboundUrlValidator = null)
    {
        _options = options;
        _httpClientFactory = httpClientFactory;
        _outboundUrlValidator = outboundUrlValidator ?? OutboundUrlValidator.ValidateOutboundUriAsync;
    }

    public string ProviderName => _options.Provider;

    public bool IsSandbox => _options.Sandbox;

    public bool IsConfigured =>
        _options.Sandbox ||
        (!string.IsNullOrWhiteSpace(_options.BaseUrl) &&
         !string.IsNullOrWhiteSpace(_options.ApiKey) &&
         !string.IsNullOrWhiteSpace(_options.WebhookSecret));

    public static bool TryNormalizeTanzaniaMsisdn(string raw, out string normalized)
    {
        normalized = "";
        if (string.IsNullOrWhiteSpace(raw)) return false;
        var digits = new string(raw.Where(char.IsDigit).ToArray());
        if (digits.StartsWith("255", StringComparison.Ordinal) && digits.Length == 12)
        {
            normalized = digits;
            return true;
        }
        if (digits.StartsWith("0", StringComparison.Ordinal) && digits.Length == 10)
        {
            normalized = "255" + digits[1..];
            return true;
        }
        if (digits.Length == 9 && (digits[0] is '6' or '7'))
        {
            normalized = "255" + digits;
            return true;
        }
        return false;
    }

    public static string ComputeWebhookSignature(string secret, string rawBody)
    {
        var keyBytes = Encoding.UTF8.GetBytes(secret);
        var payloadBytes = Encoding.UTF8.GetBytes(rawBody);
        var hash = HMACSHA256.HashData(keyBytes, payloadBytes);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    public bool VerifyWebhookSignature(string rawBody, string? providedSignature)
    {
        if (string.IsNullOrWhiteSpace(_options.WebhookSecret) || string.IsNullOrWhiteSpace(providedSignature))
            return false;
        var expected = ComputeWebhookSignature(_options.WebhookSecret, rawBody);
        var expectedBytes = Encoding.UTF8.GetBytes(expected);
        var providedBytes = Encoding.UTF8.GetBytes(providedSignature.Trim().ToLowerInvariant());
        return expectedBytes.Length == providedBytes.Length &&
               CryptographicOperations.FixedTimeEquals(expectedBytes, providedBytes);
    }

    public async Task<MobileMoneyPaymentResult> InitiatePaymentAsync(
        MobileMoneyPaymentRequest request, CancellationToken cancellationToken)
    {
        if (!IsConfigured)
        {
            return new MobileMoneyPaymentResult(
                false, null, MobileMoneyPaymentStatusValue.Failed,
                $"{ProviderName} is not configured.", "PROVIDER_NOT_CONFIGURED");
        }
        if (!TryNormalizeTanzaniaMsisdn(request.PhoneNumber, out var msisdn))
        {
            return new MobileMoneyPaymentResult(
                false, null, MobileMoneyPaymentStatusValue.Failed,
                "Phone number must be a valid Tanzania MSISDN (e.g. 2557XXXXXXXX).", "INVALID_MSISDN");
        }
        if (request.AmountMinorUnits <= 0)
        {
            return new MobileMoneyPaymentResult(
                false, null, MobileMoneyPaymentStatusValue.Failed,
                "Payment amount must be positive.", "INVALID_AMOUNT");
        }

        if (_options.Sandbox)
        {
            var refTag = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(
                $"{ProviderName}:{request.InternalReference}:{msisdn}:{request.AmountMinorUnits}")))[..12];
            return new MobileMoneyPaymentResult(
                true, $"SBX-{ProviderName}-{refTag}", MobileMoneyPaymentStatusValue.Pending,
                "Sandbox collection request accepted.", null);
        }

        var endpointPath = request.IsDisbursement ? "disbursements" : "collections";
        if (!Uri.TryCreate($"{_options.BaseUrl!.TrimEnd('/')}/{endpointPath}", UriKind.Absolute, out var targetUri))
        {
            return new MobileMoneyPaymentResult(
                false, null, MobileMoneyPaymentStatusValue.Failed,
                "Configured provider endpoint URL is invalid.", "SSRF_BLOCKED");
        }
        var (uriAllowed, uriError) = await _outboundUrlValidator(targetUri, cancellationToken);
        if (!uriAllowed)
        {
            return new MobileMoneyPaymentResult(
                false, null, MobileMoneyPaymentStatusValue.Failed,
                uriError ?? "Configured provider endpoint is not an allowed public HTTPS destination.", "SSRF_BLOCKED");
        }

        using var client = _httpClientFactory.CreateClient("MobileMoney");
        using var message = new HttpRequestMessage(HttpMethod.Post, targetUri);
        message.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", _options.ApiKey);
        message.Content = new StringContent(JsonSerializer.Serialize(new
        {
            msisdn,
            amountMinorUnits = request.AmountMinorUnits,
            currency = request.Currency,
            reference = request.InternalReference,
            description = request.Description,
            callbackUrl = request.CallbackUrl,
            shortCode = _options.BusinessShortCode
        }), Encoding.UTF8, "application/json");

        using var response = await client.SendAsync(message, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            return new MobileMoneyPaymentResult(
                false, null, MobileMoneyPaymentStatusValue.Failed,
                $"Provider returned HTTP {(int)response.StatusCode}.", "PROVIDER_HTTP_ERROR");
        }

        string? providerRef = null;
        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("providerReference", out var pr))
                providerRef = pr.GetString();
        }
        catch (JsonException) { /* provider response may omit JSON reference */ }

        return new MobileMoneyPaymentResult(
            true, providerRef ?? request.InternalReference, MobileMoneyPaymentStatusValue.Pending,
            "Collection request accepted.", null);
    }

    public async Task<MobileMoneyStatusResult> QueryStatusAsync(
        string internalReference, CancellationToken cancellationToken)
    {
        if (!IsConfigured)
        {
            return new MobileMoneyStatusResult(
                internalReference, null, MobileMoneyPaymentStatusValue.Failed, null, null,
                "Provider is not configured.");
        }
        if (string.IsNullOrWhiteSpace(internalReference))
        {
            return new MobileMoneyStatusResult(
                internalReference, null, MobileMoneyPaymentStatusValue.Failed, null, null,
                "Internal reference is required.");
        }
        if (_options.Sandbox)
        {
            return new MobileMoneyStatusResult(
                internalReference, null, MobileMoneyPaymentStatusValue.Pending, null, null, null);
        }

        var trimmedRef = internalReference.Trim();
        if (!Uri.TryCreate($"{_options.BaseUrl!.TrimEnd('/')}/transactions/{Uri.EscapeDataString(trimmedRef)}", UriKind.Absolute, out var targetUri))
        {
            return new MobileMoneyStatusResult(
                trimmedRef, null, MobileMoneyPaymentStatusValue.Failed, null, null,
                "Configured provider endpoint URL is invalid.");
        }
        var (uriAllowed, uriError) = await _outboundUrlValidator(targetUri, cancellationToken);
        if (!uriAllowed)
        {
            return new MobileMoneyStatusResult(
                trimmedRef, null, MobileMoneyPaymentStatusValue.Failed, null, null,
                uriError ?? "Configured provider endpoint is not an allowed public HTTPS destination.");
        }

        using var client = _httpClientFactory.CreateClient("MobileMoney");
        using var message = new HttpRequestMessage(HttpMethod.Get, targetUri);
        message.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", _options.ApiKey);

        using var response = await client.SendAsync(message, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var statusCode = (int)response.StatusCode;
            var transient = statusCode is 404 or 429 or >= 500;
            return new MobileMoneyStatusResult(
                trimmedRef,
                null,
                transient ? MobileMoneyPaymentStatusValue.Pending : MobileMoneyPaymentStatusValue.Failed,
                null,
                null,
                $"Provider status query returned HTTP {statusCode}.");
        }

        try
        {
            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            var rawStatus = root.TryGetProperty("status", out var st) ? (st.GetString() ?? "") : "";
            var parsedStatus = rawStatus.Trim().ToUpperInvariant() switch
            {
                "COMPLETED" or "SUCCESS" => MobileMoneyPaymentStatusValue.Completed,
                "FAILED" or "ERROR" => MobileMoneyPaymentStatusValue.Failed,
                "CANCELLED" or "CANCELED" => MobileMoneyPaymentStatusValue.Cancelled,
                "EXPIRED" or "TIMEOUT" => MobileMoneyPaymentStatusValue.Expired,
                _ => MobileMoneyPaymentStatusValue.Pending,
            };
            string? providerRef = root.TryGetProperty("providerReference", out var pr) && pr.ValueKind == JsonValueKind.String
                ? pr.GetString()
                : null;
            long? amount = root.TryGetProperty("amountMinorUnits", out var amt) && amt.ValueKind == JsonValueKind.Number && amt.TryGetInt64(out var parsedAmt)
                ? parsedAmt
                : null;
            DateTimeOffset? completedAt = root.TryGetProperty("completedAt", out var ca) && ca.ValueKind == JsonValueKind.String && DateTimeOffset.TryParse(ca.GetString(), out var parsedCa)
                ? parsedCa
                : null;
            string? failureReason = root.TryGetProperty("failureReason", out var fr) && fr.ValueKind == JsonValueKind.String
                ? fr.GetString()
                : null;
            return new MobileMoneyStatusResult(trimmedRef, providerRef, parsedStatus, amount, completedAt, failureReason);
        }
        catch (JsonException)
        {
            return new MobileMoneyStatusResult(
                trimmedRef, null, MobileMoneyPaymentStatusValue.Pending, null, null,
                "Provider status response was not valid JSON.");
        }
    }

    public Task<MobileMoneyCallbackResult> HandleCallbackAsync(
        MobileMoneyCallbackPayload payload, CancellationToken cancellationToken) =>
        Task.FromResult(new MobileMoneyCallbackResult(
            Accepted: true,
            InternalReference: payload.InternalReference,
            Status: payload.Status,
            Message: "Callback normalized."));
}

public sealed record InitiateMobileMoneyCollectionRequest(
    string PhoneNumber,
    long AmountMinorUnits,
    string TargetType, // SAVINGS | LOAN
    Guid? SavingsAccountId = null,
    Guid? LoanAccountId = null,
    Guid? ClearingLedgerId = null,
    string? Description = null,
    string? CallbackUrl = null);

public sealed record InitiateMobileMoneyDisbursementRequest(
    string PhoneNumber,
    long AmountMinorUnits,
    Guid LoanAccountId,
    string? Description = null);

public sealed record SimulateMobileMoneyCallbackRequest(string Status);

public sealed record MobileMoneyOrchestrationResult(
    bool Success,
    string? Error,
    int StatusCode,
    MobileMoneyTransaction? Transaction = null,
    bool AlreadyProcessed = false);

public sealed record MobileMoneyTransactionSummaryView(
    Guid Id,
    Guid InstitutionId,
    Guid? BranchId,
    string Provider,
    string InternalReference,
    string? ProviderReference,
    string PhoneNumber,
    long AmountMinorUnits,
    string Currency,
    string TargetType,
    Guid? SavingsAccountId,
    Guid? LoanAccountId,
    Guid? ClearingLedgerId,
    string Status,
    string? FailureReason,
    Guid? FinancialTransactionId,
    bool HasCallbackPayload,
    Guid RequestedByUserId,
    DateTimeOffset CreatedAt,
    DateTimeOffset? CompletedAt,
    DateTimeOffset UpdatedAt)
{
    public static MobileMoneyTransactionSummaryView From(MobileMoneyTransaction tx) => new(
        tx.Id, tx.InstitutionId, tx.BranchId, tx.Provider, tx.InternalReference, tx.ProviderReference,
        tx.PhoneNumber, tx.AmountMinorUnits, tx.Currency, tx.TargetType, tx.SavingsAccountId,
        tx.LoanAccountId, tx.ClearingLedgerId, tx.Status, tx.FailureReason, tx.FinancialTransactionId,
        !string.IsNullOrEmpty(tx.RawCallbackPayload), tx.RequestedByUserId, tx.CreatedAt, tx.CompletedAt, tx.UpdatedAt);
}

public sealed class MobileMoneyOrchestrationService(
    EnterpriseDbContext db,
    IMobileMoneyProvider provider,
    OutboxService outbox,
    TimeProvider clock,
    IHttpClientFactory? httpClientFactory = null,
    IHostEnvironment? environment = null,
    IConfiguration? configuration = null,
    IDataProtectionProvider? dataProtection = null)
{
    private static readonly HashSet<string> IneligibleDisbursementLoanStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Closed",
        "Written off",
        "Written-off",
        "WrittenOff",
        "Rejected",
        "Cancelled",
        "Canceled",
    };

    private async Task<(IMobileMoneyProvider Provider, bool IsSandbox)> ResolveActiveProviderAsync(
        Guid institutionId,
        CancellationToken cancellationToken)
    {
        if (provider.IsConfigured)
            return (provider, provider.IsSandbox);

        var config = await db.ServiceProviderConfigs.AsNoTracking()
            .Where(x => x.InstitutionId == institutionId &&
                        x.Category == Aimscams.Enterprise.Api.Settings.ServiceProviderCategories.MobileMoney &&
                        x.IsEnabled)
            .OrderByDescending(x => x.IsDefault)
            .ThenByDescending(x => x.UpdatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (config is not null && httpClientFactory is not null)
        {
            if (string.Equals(config.Mode, Aimscams.Enterprise.Api.Settings.ServiceProviderModes.Sandbox, StringComparison.OrdinalIgnoreCase))
            {
                var sandbox = new TzMobileMoneyProvider(new TzMobileMoneyOptions(
                    Provider: config.ProviderCode,
                    Sandbox: true,
                    BaseUrl: config.BaseUrl,
                    ApiKey: null,
                    WebhookSecret: "sandbox-test-secret",
                    BusinessShortCode: config.BusinessShortCode), httpClientFactory);
                return (sandbox, true);
            }

            if (string.Equals(config.Mode, Aimscams.Enterprise.Api.Settings.ServiceProviderModes.Live, StringComparison.OrdinalIgnoreCase) &&
                dataProtection is not null &&
                !string.IsNullOrWhiteSpace(config.BaseUrl) &&
                !string.IsNullOrWhiteSpace(config.EncryptedApiKey) &&
                !string.IsNullOrWhiteSpace(config.EncryptedWebhookSecret) &&
                OutboundUrlValidator.ValidateProviderBaseUrl(config.BaseUrl, requireHttps: true).IsValid)
            {
                try
                {
                    var protector = dataProtection.CreateProtector("ServiceProviderSecrets.v1");
                    var apiKey = protector.Unprotect(config.EncryptedApiKey);
                    var webhookSecret = protector.Unprotect(config.EncryptedWebhookSecret);
                    var live = new TzMobileMoneyProvider(new TzMobileMoneyOptions(
                        Provider: config.ProviderCode,
                        Sandbox: false,
                        BaseUrl: config.BaseUrl,
                        ApiKey: apiKey,
                        WebhookSecret: webhookSecret,
                        BusinessShortCode: config.BusinessShortCode), httpClientFactory);
                    return (live, false);
                }
                catch (CryptographicException)
                {
                    return (provider, false);
                }
            }
        }

        return (provider, false);
    }

    public async Task<MobileMoneyOrchestrationResult> InitiateCollectionAsync(
        BranchScope scope, InitiateMobileMoneyCollectionRequest input, CancellationToken cancellationToken)
    {
        var (activeProvider, _) = await ResolveActiveProviderAsync(scope.InstitutionId, cancellationToken);
        if (!activeProvider.IsConfigured)
            return new MobileMoneyOrchestrationResult(false, "Mobile-money provider is not configured. Enable a MOBILE_MONEY provider in Settings > Services.", 503);
        if (!TzMobileMoneyProvider.TryNormalizeTanzaniaMsisdn(input.PhoneNumber, out var msisdn))
            return new MobileMoneyOrchestrationResult(false, "Invalid Tanzania mobile number.", 400);
        if (input.AmountMinorUnits <= 0)
            return new MobileMoneyOrchestrationResult(false, "Amount must be positive.", 400);

        var (callbackValid, normalizedCallbackUrl, callbackError) =
            OutboundUrlValidator.ValidateCallbackUrl(input.CallbackUrl, configuration?["Frontend:BaseUrl"]);
        if (!callbackValid)
            return new MobileMoneyOrchestrationResult(false, callbackError ?? "Invalid callback URL.", 400);

        var targetType = (input.TargetType ?? "").Trim().ToUpperInvariant();
        if (targetType is not ("SAVINGS" or "LOAN"))
            return new MobileMoneyOrchestrationResult(false, "TargetType must be SAVINGS or LOAN.", 400);

        Guid? branchId = null;
        if (targetType == "SAVINGS")
        {
            var savings = input.SavingsAccountId.HasValue
                ? await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(
                    s => s.Id == input.SavingsAccountId.Value && s.InstitutionId == scope.InstitutionId, cancellationToken)
                : null;
            if (savings is null) return new MobileMoneyOrchestrationResult(false, "Savings account not found.", 404);
            branchId = savings.BranchId;
        }
        else
        {
            var loan = input.LoanAccountId.HasValue
                ? await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
                    l => l.Id == input.LoanAccountId.Value && l.InstitutionId == scope.InstitutionId, cancellationToken)
                : null;
            if (loan is null) return new MobileMoneyOrchestrationResult(false, "Loan account not found.", 404);
            branchId = loan.BranchId;
        }

        if (branchId is { } bid && !scope.Allows(bid))
            return new MobileMoneyOrchestrationResult(false, "Target account is outside your branch scope.", 403);

        // Duplicate payment prevention: check for an in-flight transaction with the same
        // phone, amount, target type, and target account within the last 5 minutes.
        var duplicateWindow = clock.GetUtcNow().AddMinutes(-5);
        var duplicateExists = await db.MobileMoneyTransactions.AsNoTracking().AnyAsync(
            t => t.InstitutionId == scope.InstitutionId &&
                 t.PhoneNumber == msisdn &&
                 t.AmountMinorUnits == input.AmountMinorUnits &&
                 t.TargetType == targetType &&
                 t.SavingsAccountId == input.SavingsAccountId &&
                 t.LoanAccountId == input.LoanAccountId &&
                 (t.Status == "INITIATING" || t.Status == "PENDING") &&
                 t.CreatedAt >= duplicateWindow, cancellationToken);
        if (duplicateExists)
            return new MobileMoneyOrchestrationResult(false, "A pending payment for the same amount and phone number already exists. Please wait for it to complete or expire.", 409);

        var now = clock.GetUtcNow();
        var internalRef = await new NumberSequenceService(db).NextMobileMoneyReferenceAsync(scope.InstitutionId, cancellationToken);
        var tx = new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            BranchId = branchId,
            Provider = activeProvider.ProviderName,
            InternalReference = internalRef,
            PhoneNumber = msisdn,
            AmountMinorUnits = input.AmountMinorUnits,
            Currency = "TZS",
            TargetType = targetType,
            SavingsAccountId = input.SavingsAccountId,
            LoanAccountId = input.LoanAccountId,
            ClearingLedgerId = input.ClearingLedgerId,
            Status = "INITIATING",
            RequestedByUserId = scope.UserId,
            CreatedAt = now,
            UpdatedAt = now
        };
        // Persist durable intent before calling the external provider so callbacks and recovery never orphan a live transfer.
        db.MobileMoneyTransactions.Add(tx);
        await db.SaveChangesAsync(cancellationToken);

        MobileMoneyPaymentResult result;
        try
        {
            result = await activeProvider.InitiatePaymentAsync(new MobileMoneyPaymentRequest(
                msisdn, input.AmountMinorUnits, "TZS", internalRef,
                input.Description?.Trim() ?? $"AIMSCAMS {targetType} collection",
                normalizedCallbackUrl ?? "/api/mobile-money/callbacks/" + activeProvider.ProviderName.ToLowerInvariant()),
                cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            var failedAt = clock.GetUtcNow();
            tx.Status = "FAILED";
            tx.FailureReason = "Provider communication error.";
            tx.UpdatedAt = failedAt;
            db.AuditEvents.Add(AuditEvent.Record(
                scope.InstitutionId, scope.UserId, "mobile-money-initiated", "failed",
                "mobile-money-service", failedAt, "MobileMoneyTransaction", tx.Id.ToString(), $"{tx.Provider} {internalRef} err={ex.GetType().Name}"));
            await db.SaveChangesAsync(cancellationToken);
            return new MobileMoneyOrchestrationResult(false, "Provider communication error.", 502, tx);
        }

        var updatedAt = clock.GetUtcNow();
        tx.ProviderReference = result.ProviderReference;
        tx.Status = result.Accepted ? "PENDING" : "FAILED";
        tx.FailureReason = result.Accepted ? null : (result.ErrorCode ?? "Provider rejected request.");
        tx.UpdatedAt = updatedAt;
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "mobile-money-initiated", result.Accepted ? "success" : "failed",
            "mobile-money-service", updatedAt, "MobileMoneyTransaction", tx.Id.ToString(), $"{tx.Provider} {internalRef}"));
        await db.SaveChangesAsync(cancellationToken);

        if (!result.Accepted)
            return new MobileMoneyOrchestrationResult(false, result.Message ?? "Collection rejected.", 502, tx);

        return new MobileMoneyOrchestrationResult(true, null, 202, tx);
    }

    public async Task<MobileMoneyOrchestrationResult> ReconcileCallbackAsync(
        string providerName,
        string rawBody,
        string? signature,
        CancellationToken cancellationToken)
    {
        if (provider is not TzMobileMoneyProvider tzProvider || !tzProvider.IsConfigured)
            return new MobileMoneyOrchestrationResult(false, "Mobile-money provider is not configured.", 503);

        if (string.IsNullOrWhiteSpace(providerName) ||
            !string.Equals(providerName.Trim(), tzProvider.ProviderName, StringComparison.OrdinalIgnoreCase))
            return new MobileMoneyOrchestrationResult(false, "Unknown or mismatched payment provider.", 400);

        if (!tzProvider.VerifyWebhookSignature(rawBody, signature))
            return new MobileMoneyOrchestrationResult(false, "Invalid webhook signature.", 401);

        MobileMoneyCallbackPayload? payload;
        try
        {
            payload = JsonSerializer.Deserialize<MobileMoneyCallbackPayload>(
                rawBody, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        }
        catch (JsonException)
        {
            return new MobileMoneyOrchestrationResult(false, "Invalid callback payload.", 400);
        }

        if (payload is null || string.IsNullOrWhiteSpace(payload.InternalReference))
            return new MobileMoneyOrchestrationResult(false, "InternalReference is required.", 400);

        if (!string.IsNullOrWhiteSpace(payload.ProviderName) &&
            !string.Equals(payload.ProviderName.Trim(), tzProvider.ProviderName, StringComparison.OrdinalIgnoreCase))
            return new MobileMoneyOrchestrationResult(false, "Callback provider mismatch.", 400);

        var tx = await db.MobileMoneyTransactions.SingleOrDefaultAsync(
            t => t.InternalReference == payload.InternalReference.Trim(), cancellationToken);
        if (tx is null)
            return new MobileMoneyOrchestrationResult(false, "Mobile-money transaction not found.", 404);

        if (!string.Equals(tx.Provider, tzProvider.ProviderName, StringComparison.OrdinalIgnoreCase))
            return new MobileMoneyOrchestrationResult(false, "Transaction provider mismatch.", 409);

        // Idempotent replay: terminal transactions return immediately without re-posting.
        if (tx.Status is "COMPLETED" or "FAILED" or "CANCELLED" or "EXPIRED")
            return new MobileMoneyOrchestrationResult(true, null, 200, tx, AlreadyProcessed: true);

        var now = clock.GetUtcNow();
        if (payload.Status == MobileMoneyPaymentStatusValue.Completed)
        {
            if (payload.AmountMinorUnits is not { } paid || paid <= 0)
                return new MobileMoneyOrchestrationResult(false, "Callback amount is required for completed payments.", 400);

            tx.RawCallbackPayload = rawBody.Length > 4096 ? rawBody[..4096] : rawBody;
            if (!string.IsNullOrWhiteSpace(payload.ProviderReference))
                tx.ProviderReference = payload.ProviderReference.Trim();
            tx.UpdatedAt = now;

            if (paid != tx.AmountMinorUnits)
            {
                tx.Status = "FAILED";
                tx.FailureReason = "Callback amount mismatch.";
                try
                {
                    await db.SaveChangesAsync(cancellationToken);
                }
                catch (DbUpdateConcurrencyException)
                {
                    return await HandleCallbackConcurrencyConflictAsync(tx.Id, cancellationToken);
                }
                return new MobileMoneyOrchestrationResult(false, "Callback amount mismatch.", 409, tx);
            }

            tx.Status = "COMPLETED";
            tx.CompletedAt = now;
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                return await HandleCallbackConcurrencyConflictAsync(tx.Id, cancellationToken);
            }

            await outbox.EnqueueAsync(
                tx.InstitutionId,
                channel: "SMS",
                eventType: "mobile-money.completed",
                recipient: tx.PhoneNumber,
                payloadJson: JsonSerializer.Serialize(new
                {
                    tx.InternalReference,
                    tx.ProviderReference,
                    tx.AmountMinorUnits,
                    tx.Currency,
                    tx.TargetType,
                    provider = tzProvider.ProviderName
                }),
                idempotencyKey: $"momo-completed:{tx.InternalReference}",
                cancellationToken: cancellationToken);
        }
        else
        {
            tx.RawCallbackPayload = rawBody.Length > 4096 ? rawBody[..4096] : rawBody;
            if (!string.IsNullOrWhiteSpace(payload.ProviderReference))
                tx.ProviderReference = payload.ProviderReference.Trim();
            tx.UpdatedAt = now;
            tx.Status = payload.Status.ToString().ToUpperInvariant();
            tx.FailureReason = $"Provider reported status {tx.Status}.";
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                return await HandleCallbackConcurrencyConflictAsync(tx.Id, cancellationToken);
            }
        }

        return new MobileMoneyOrchestrationResult(true, null, 200, tx);
    }

    private async Task<MobileMoneyOrchestrationResult> HandleCallbackConcurrencyConflictAsync(
        Guid txId, CancellationToken cancellationToken)
    {
        var latest = await db.MobileMoneyTransactions.AsNoTracking()
            .SingleOrDefaultAsync(t => t.Id == txId, cancellationToken);
        if (latest is not null && latest.Status is "COMPLETED" or "FAILED" or "CANCELLED" or "EXPIRED")
            return new MobileMoneyOrchestrationResult(true, null, 200, latest, AlreadyProcessed: true);
        return new MobileMoneyOrchestrationResult(false, "Concurrent callback conflict.", 409, latest);
    }

    public async Task<MobileMoneyOrchestrationResult> InitiateDisbursementAsync(
        BranchScope scope, InitiateMobileMoneyDisbursementRequest input, CancellationToken cancellationToken)
    {
        var (activeProvider, _) = await ResolveActiveProviderAsync(scope.InstitutionId, cancellationToken);
        if (!activeProvider.IsConfigured)
            return new MobileMoneyOrchestrationResult(false, "Mobile-money provider is not configured. Enable a MOBILE_MONEY provider in Settings > Services.", 503);
        if (!TzMobileMoneyProvider.TryNormalizeTanzaniaMsisdn(input.PhoneNumber, out var msisdn))
            return new MobileMoneyOrchestrationResult(false, "Invalid Tanzania mobile number.", 400);
        if (input.AmountMinorUnits <= 0)
            return new MobileMoneyOrchestrationResult(false, "Amount must be positive.", 400);

        var loan = await db.LoanAccounts.AsNoTracking()
            .SingleOrDefaultAsync(l => l.Id == input.LoanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null)
            return new MobileMoneyOrchestrationResult(false, "Loan account not found.", 404);
        if (loan.BranchId is { } bid && !scope.Allows(bid))
            return new MobileMoneyOrchestrationResult(false, "Target loan is outside your branch scope.", 403);
        if (IneligibleDisbursementLoanStatuses.Contains(loan.Status?.Trim() ?? ""))
            return new MobileMoneyOrchestrationResult(false, $"Cannot disburse loan in status '{loan.Status}'.", 409);

        var maxApprovedMinorUnits = (long)Math.Round(loan.LoanAmount * 100m, MidpointRounding.AwayFromZero);
        if (loan.LoanAmount <= 0 || input.AmountMinorUnits > maxApprovedMinorUnits)
            return new MobileMoneyOrchestrationResult(false, "Disbursement amount exceeds the approved loan amount.", 400);

        var duplicateWindow = clock.GetUtcNow().AddMinutes(-5);
        var duplicateExists = await db.MobileMoneyTransactions.AsNoTracking().AnyAsync(
            t => t.InstitutionId == scope.InstitutionId &&
                 t.LoanAccountId == loan.Id &&
                 t.PhoneNumber == msisdn &&
                 t.AmountMinorUnits == input.AmountMinorUnits &&
                 t.TargetType == "DISBURSEMENT" &&
                 (t.Status == "INITIATING" || t.Status == "PENDING") &&
                 t.CreatedAt >= duplicateWindow, cancellationToken);
        if (duplicateExists)
            return new MobileMoneyOrchestrationResult(false, "A pending disbursement for the same loan, amount, and phone number already exists.", 409);

        var now = clock.GetUtcNow();
        var internalRef = await new NumberSequenceService(db).NextMobileMoneyReferenceAsync(scope.InstitutionId, cancellationToken);
        var tx = new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            BranchId = loan.BranchId,
            Provider = activeProvider.ProviderName,
            InternalReference = internalRef,
            PhoneNumber = msisdn,
            AmountMinorUnits = input.AmountMinorUnits,
            Currency = "TZS",
            TargetType = "DISBURSEMENT",
            LoanAccountId = loan.Id,
            Status = "INITIATING",
            RequestedByUserId = scope.UserId,
            CreatedAt = now,
            UpdatedAt = now
        };
        db.MobileMoneyTransactions.Add(tx);
        await db.SaveChangesAsync(cancellationToken);

        MobileMoneyPaymentResult result;
        try
        {
            result = await activeProvider.InitiatePaymentAsync(new MobileMoneyPaymentRequest(
                msisdn, input.AmountMinorUnits, "TZS", internalRef,
                input.Description?.Trim() ?? $"Loan disbursement payout {loan.AccountNumber}",
                "/api/mobile-money/callbacks/" + activeProvider.ProviderName.ToLowerInvariant(),
                IsDisbursement: true),
                cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            var failedAt = clock.GetUtcNow();
            tx.Status = "FAILED";
            tx.FailureReason = "Provider communication error.";
            tx.UpdatedAt = failedAt;
            db.AuditEvents.Add(AuditEvent.Record(
                scope.InstitutionId, scope.UserId, "mobile-money-disbursement-initiated", "failed",
                "mobile-money-service", failedAt, "MobileMoneyTransaction", tx.Id.ToString(), $"{tx.Provider} {internalRef} err={ex.GetType().Name}"));
            await db.SaveChangesAsync(cancellationToken);
            return new MobileMoneyOrchestrationResult(false, "Provider communication error.", 502, tx);
        }

        var updatedAt = clock.GetUtcNow();
        tx.ProviderReference = result.ProviderReference;
        tx.Status = result.Accepted ? "PENDING" : "FAILED";
        tx.FailureReason = result.Accepted ? null : (result.ErrorCode ?? "Provider rejected request.");
        tx.UpdatedAt = updatedAt;
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "mobile-money-disbursement-initiated", result.Accepted ? "success" : "failed",
            "mobile-money-service", updatedAt, "MobileMoneyTransaction", tx.Id.ToString(), $"{tx.Provider} {internalRef}"));
        await db.SaveChangesAsync(cancellationToken);

        return result.Accepted
            ? new MobileMoneyOrchestrationResult(true, null, 202, tx)
            : new MobileMoneyOrchestrationResult(false, result.Message ?? "Disbursement rejected.", 502, tx);
    }

    public async Task<MobileMoneyOrchestrationResult> SimulateSandboxCallbackAsync(
        BranchScope scope, Guid txId, string status, CancellationToken cancellationToken)
    {
        if (environment is not null && environment.IsProduction())
            return new MobileMoneyOrchestrationResult(false, "Webhook simulation is disabled in Production.", 403);

        var (_, isSandbox) = await ResolveActiveProviderAsync(scope.InstitutionId, cancellationToken);
        if (!isSandbox)
            return new MobileMoneyOrchestrationResult(false, "Webhook simulation is only allowed in SANDBOX mode.", 403);

        var tx = await db.MobileMoneyTransactions
            .SingleOrDefaultAsync(t => t.Id == txId && t.InstitutionId == scope.InstitutionId, cancellationToken);
        if (tx is null)
            return new MobileMoneyOrchestrationResult(false, "Mobile-money transaction not found.", 404);
        if (tx.BranchId is { } bid && !scope.Allows(bid))
            return new MobileMoneyOrchestrationResult(false, "Transaction is outside your branch scope.", 403);
        if (tx.Status is "COMPLETED" or "FAILED" or "CANCELLED" or "EXPIRED")
            return new MobileMoneyOrchestrationResult(true, null, 200, tx, AlreadyProcessed: true);

        var normalized = (status ?? "").Trim().ToUpperInvariant();
        if (normalized is not ("COMPLETED" or "FAILED"))
            return new MobileMoneyOrchestrationResult(false, "Status must be COMPLETED or FAILED.", 400);

        var now = clock.GetUtcNow();
        tx.Status = normalized;
        tx.UpdatedAt = now;
        tx.RawCallbackPayload = JsonSerializer.Serialize(new
        {
            simulated = true,
            internalReference = tx.InternalReference,
            providerReference = tx.ProviderReference,
            status = normalized,
            amountMinorUnits = tx.AmountMinorUnits,
            timestamp = now,
        });

        if (normalized == "COMPLETED")
        {
            tx.CompletedAt = now;
            await db.SaveChangesAsync(cancellationToken);
            var eventType = tx.TargetType == "DISBURSEMENT"
                ? "mobile-money.disbursement.completed"
                : "mobile-money.completed";
            await outbox.EnqueueAsync(
                tx.InstitutionId,
                channel: "SMS",
                eventType: eventType,
                recipient: tx.PhoneNumber,
                payloadJson: tx.RawCallbackPayload,
                idempotencyKey: $"momo-completed:{tx.InternalReference}",
                cancellationToken: cancellationToken);
        }
        else
        {
            tx.FailureReason = "Simulated sandbox callback reported FAILED.";
            await db.SaveChangesAsync(cancellationToken);
        }

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "mobile-money-sandbox-callback", normalized == "COMPLETED" ? "success" : "failed",
            "mobile-money-service", now, "MobileMoneyTransaction", tx.Id.ToString(), $"{tx.InternalReference}:{normalized}"));
        await db.SaveChangesAsync(cancellationToken);
        return new MobileMoneyOrchestrationResult(true, null, 200, tx);
    }

    public async Task<int> ReconcilePendingTransactionsAsync(
        int batchSize = 25,
        TimeSpan? minAge = null,
        TimeSpan? expireAfter = null,
        CancellationToken cancellationToken = default)
    {
        var now = clock.GetUtcNow();
        var minCreatedBefore = now - (minAge ?? TimeSpan.FromMinutes(2));
        var expiryCutoff = now - (expireAfter ?? TimeSpan.FromHours(24));

        var pending = await db.MobileMoneyTransactions
            .Where(t => (t.Status == "INITIATING" || t.Status == "PENDING") && t.CreatedAt <= minCreatedBefore)
            .OrderBy(t => t.CreatedAt)
            .Take(Math.Clamp(batchSize, 1, 200))
            .ToListAsync(cancellationToken);

        var reconciled = 0;
        foreach (var tx in pending)
        {
            var (activeProvider, _) = await ResolveActiveProviderAsync(tx.InstitutionId, cancellationToken);
            if (!activeProvider.IsConfigured)
            {
                if (tx.CreatedAt <= expiryCutoff)
                {
                    tx.Status = "EXPIRED";
                    tx.FailureReason = "Payment expired while awaiting reconciliation.";
                    tx.UpdatedAt = now;
                    db.AuditEvents.Add(AuditEvent.Record(
                        tx.InstitutionId, tx.RequestedByUserId, "mobile-money-reconciled", "failed",
                        "mobile-money-reconciler", now, "MobileMoneyTransaction", tx.Id.ToString(),
                        $"{tx.InternalReference}:EXPIRED:unconfigured"));
                    if (await TrySaveReconciliationAsync(tx, cancellationToken))
                        reconciled++;
                }
                continue;
            }

            MobileMoneyStatusResult status;
            try
            {
                status = await activeProvider.QueryStatusAsync(tx.InternalReference, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                continue;
            }

            var updatedAt = clock.GetUtcNow();
            if (status.Status == MobileMoneyPaymentStatusValue.Completed)
            {
                if (!string.IsNullOrWhiteSpace(status.ProviderReference))
                    tx.ProviderReference = status.ProviderReference.Trim();
                tx.UpdatedAt = updatedAt;

                if (status.AmountMinorUnits is not { } paid || paid <= 0 || paid != tx.AmountMinorUnits)
                {
                    tx.Status = "FAILED";
                    tx.FailureReason = "Reconciliation amount mismatch.";
                    db.AuditEvents.Add(AuditEvent.Record(
                        tx.InstitutionId, tx.RequestedByUserId, "mobile-money-reconciled", "failed",
                        "mobile-money-reconciler", updatedAt, "MobileMoneyTransaction", tx.Id.ToString(),
                        $"{tx.InternalReference}:FAILED:amount-mismatch"));
                    if (await TrySaveReconciliationAsync(tx, cancellationToken))
                        reconciled++;
                    continue;
                }

                tx.Status = "COMPLETED";
                tx.CompletedAt = status.CompletedAt ?? updatedAt;
                db.AuditEvents.Add(AuditEvent.Record(
                    tx.InstitutionId, tx.RequestedByUserId, "mobile-money-reconciled", "success",
                    "mobile-money-reconciler", updatedAt, "MobileMoneyTransaction", tx.Id.ToString(),
                    $"{tx.InternalReference}:COMPLETED"));
                if (await TrySaveReconciliationAsync(tx, cancellationToken))
                {
                    var eventType = tx.TargetType == "DISBURSEMENT"
                        ? "mobile-money.disbursement.completed"
                        : "mobile-money.completed";
                    await outbox.EnqueueAsync(
                        tx.InstitutionId,
                        channel: "SMS",
                        eventType: eventType,
                        recipient: tx.PhoneNumber,
                        payloadJson: JsonSerializer.Serialize(new
                        {
                            tx.InternalReference,
                            tx.ProviderReference,
                            tx.AmountMinorUnits,
                            tx.Currency,
                            tx.TargetType,
                            provider = activeProvider.ProviderName
                        }),
                        idempotencyKey: $"momo-completed:{tx.InternalReference}",
                        cancellationToken: cancellationToken);
                    reconciled++;
                }
            }
            else if (status.Status is MobileMoneyPaymentStatusValue.Failed or MobileMoneyPaymentStatusValue.Cancelled or MobileMoneyPaymentStatusValue.Expired)
            {
                tx.Status = status.Status.ToString().ToUpperInvariant();
                tx.FailureReason = status.FailureReason ?? $"Provider status poll reported {tx.Status}.";
                tx.UpdatedAt = updatedAt;
                db.AuditEvents.Add(AuditEvent.Record(
                    tx.InstitutionId, tx.RequestedByUserId, "mobile-money-reconciled", "failed",
                    "mobile-money-reconciler", updatedAt, "MobileMoneyTransaction", tx.Id.ToString(),
                    $"{tx.InternalReference}:{tx.Status}"));
                if (await TrySaveReconciliationAsync(tx, cancellationToken))
                    reconciled++;
            }
            else if (tx.CreatedAt <= expiryCutoff)
            {
                tx.Status = "EXPIRED";
                tx.FailureReason = "Payment timed out awaiting provider confirmation.";
                tx.UpdatedAt = updatedAt;
                db.AuditEvents.Add(AuditEvent.Record(
                    tx.InstitutionId, tx.RequestedByUserId, "mobile-money-reconciled", "failed",
                    "mobile-money-reconciler", updatedAt, "MobileMoneyTransaction", tx.Id.ToString(),
                    $"{tx.InternalReference}:EXPIRED:timeout"));
                if (await TrySaveReconciliationAsync(tx, cancellationToken))
                    reconciled++;
            }
        }

        return reconciled;
    }

    private async Task<bool> TrySaveReconciliationAsync(MobileMoneyTransaction tx, CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            db.Entry(tx).State = EntityState.Detached;
            return false;
        }
    }

    public async Task<IReadOnlyList<MobileMoneyTransaction>> ListAsync(
        BranchScope scope, int limit, CancellationToken cancellationToken)
    {
        var items = await db.MobileMoneyTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == scope.InstitutionId)
            .OrderByDescending(t => t.CreatedAt)
            .Take(Math.Clamp(limit, 1, 200))
            .ToListAsync(cancellationToken);
        return scope.InstitutionWide
            ? items
            : items.Where(t => t.BranchId is { } b && scope.Allows(b)).ToList();
    }
}
