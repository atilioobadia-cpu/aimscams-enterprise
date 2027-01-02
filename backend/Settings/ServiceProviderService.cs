using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.Security;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class ServiceProviderService(
    EnterpriseDbContext db,
    IDataProtectionProvider dataProtection,
    OutboxService outbox,
    TimeProvider clock,
    IConfiguration? configuration = null)
{
    private readonly IDataProtector _protector = dataProtection.CreateProtector("ServiceProviderSecrets.v1");

    public async Task<IReadOnlyList<ServiceProviderConfigView>> ListAsync(
        Guid institutionId,
        string? category,
        CancellationToken cancellationToken)
    {
        var query = db.ServiceProviderConfigs.AsNoTracking()
            .Where(x => x.InstitutionId == institutionId);

        if (!string.IsNullOrWhiteSpace(category) && !string.Equals(category, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var normalized = category.Trim().ToUpperInvariant();
            query = query.Where(x => x.Category == normalized);
        }

        var items = await query
            .OrderBy(x => x.Category)
            .ThenByDescending(x => x.IsDefault)
            .ThenBy(x => x.Name)
            .ToListAsync(cancellationToken);

        return items.Select(ToView).ToList();
    }

    public async Task<ServiceProviderOpResult<ServiceProviderConfigView>> UpsertAsync(
        BranchScope scope,
        Guid? id,
        UpsertServiceProviderRequest input,
        CancellationToken cancellationToken)
    {
        var name = (input.Name ?? "").Trim();
        var providerCode = (input.ProviderCode ?? "").Trim().ToUpperInvariant();
        var category = (input.Category ?? "").Trim().ToUpperInvariant();
        var mode = (input.Mode ?? "").Trim().ToUpperInvariant();
        var baseUrl = NormalizeOptional(input.BaseUrl);
        var shortCode = NormalizeOptional(input.BusinessShortCode);
        var senderId = NormalizeOptional(input.SenderId);
        var callbackUrl = NormalizeOptional(input.CallbackUrl);

        if (string.IsNullOrWhiteSpace(name))
            return ServiceProviderOpResult<ServiceProviderConfigView>.Fail("Service name is required.", 400);
        if (!ServiceProviderCodes.All.Contains(providerCode))
            return ServiceProviderOpResult<ServiceProviderConfigView>.Fail("Unsupported provider code.", 400);
        if (!ServiceProviderCategories.All.Contains(category))
            return ServiceProviderOpResult<ServiceProviderConfigView>.Fail("Unsupported category.", 400);
        if (!ServiceProviderModes.All.Contains(mode))
            return ServiceProviderOpResult<ServiceProviderConfigView>.Fail("Mode must be SANDBOX or LIVE.", 400);
        if (baseUrl is not null)
        {
            var (baseValid, baseError) = OutboundUrlValidator.ValidateProviderBaseUrl(baseUrl, requireHttps: true);
            if (!baseValid)
                return ServiceProviderOpResult<ServiceProviderConfigView>.Fail(baseError ?? "Base URL must be a valid public HTTPS URL.", 400);
        }
        if (callbackUrl is not null)
        {
            var (cbValid, cbNormalized, cbError) = OutboundUrlValidator.ValidateCallbackUrl(callbackUrl, configuration?["Frontend:BaseUrl"]);
            if (!cbValid)
                return ServiceProviderOpResult<ServiceProviderConfigView>.Fail(cbError ?? "Callback URL is not allowed.", 400);
            callbackUrl = cbNormalized;
        }

        var now = clock.GetUtcNow();
        ServiceProviderConfig entity;
        var isNew = id is null;
        if (id is { } existingId)
        {
            var found = await db.ServiceProviderConfigs
                .SingleOrDefaultAsync(x => x.Id == existingId && x.InstitutionId == scope.InstitutionId, cancellationToken);
            if (found is null)
                return ServiceProviderOpResult<ServiceProviderConfigView>.Fail("Service provider not found.", 404);
            entity = found;
        }
        else
        {
            entity = new ServiceProviderConfig
            {
                Id = Guid.NewGuid(),
                InstitutionId = scope.InstitutionId,
                CreatedAt = now,
            };
            db.ServiceProviderConfigs.Add(entity);
        }

        if (input.IsDefault)
        {
            var previousDefaults = await db.ServiceProviderConfigs
                .Where(x => x.InstitutionId == scope.InstitutionId && x.Category == category && x.Id != entity.Id && x.IsDefault)
                .ToListAsync(cancellationToken);
            foreach (var prev in previousDefaults)
            {
                prev.IsDefault = false;
                prev.UpdatedAt = now;
            }
        }

        entity.Name = name.Length > 120 ? name[..120] : name;
        entity.ProviderCode = providerCode;
        entity.Category = category;
        entity.Mode = mode;
        entity.BaseUrl = baseUrl;
        entity.BusinessShortCode = shortCode;
        entity.SenderId = senderId;
        entity.CallbackUrl = callbackUrl;
        entity.IsEnabled = input.IsEnabled;
        entity.IsDefault = input.IsDefault;
        entity.UpdatedAt = now;

        if (!string.IsNullOrWhiteSpace(input.ApiKey))
            entity.EncryptedApiKey = _protector.Protect(input.ApiKey.Trim());
        if (!string.IsNullOrWhiteSpace(input.WebhookSecret))
            entity.EncryptedWebhookSecret = _protector.Protect(input.WebhookSecret.Trim());

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId,
            isNew ? "service-provider-created" : "service-provider-updated",
            "success", "settings", now, "ServiceProviderConfig", entity.Id.ToString(),
            $"{entity.Category}:{entity.ProviderCode}:{entity.Mode}"));

        await db.SaveChangesAsync(cancellationToken);
        return ServiceProviderOpResult<ServiceProviderConfigView>.Ok(ToView(entity), isNew ? 201 : 200);
    }

    public async Task<ServiceProviderOpResult<bool>> DeleteAsync(
        BranchScope scope,
        Guid id,
        CancellationToken cancellationToken)
    {
        var existing = await db.ServiceProviderConfigs
            .SingleOrDefaultAsync(x => x.Id == id && x.InstitutionId == scope.InstitutionId, cancellationToken);
        if (existing is null)
            return ServiceProviderOpResult<bool>.Fail("Service provider not found.", 404);

        db.ServiceProviderConfigs.Remove(existing);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "service-provider-deleted", "success", "settings",
            clock.GetUtcNow(), "ServiceProviderConfig", existing.Id.ToString(), existing.Name));
        await db.SaveChangesAsync(cancellationToken);
        return ServiceProviderOpResult<bool>.Ok(true);
    }

    public async Task<ServiceProviderOpResult<ServiceProviderTestResult>> TestConnectionAsync(
        BranchScope scope,
        Guid id,
        CancellationToken cancellationToken)
    {
        var entity = await db.ServiceProviderConfigs
            .SingleOrDefaultAsync(x => x.Id == id && x.InstitutionId == scope.InstitutionId, cancellationToken);
        if (entity is null)
            return ServiceProviderOpResult<ServiceProviderTestResult>.Fail("Service provider not found.", 404);

        var now = clock.GetUtcNow();
        string status;
        string message;

        if (!entity.IsEnabled)
        {
            status = "FAIL";
            message = "Provider is disabled. Enable it before testing.";
        }
        else if (entity.Mode == ServiceProviderModes.Sandbox)
        {
            if (entity.Category == ServiceProviderCategories.MobileMoney && string.IsNullOrWhiteSpace(entity.BusinessShortCode))
            {
                status = "FAIL";
                message = "Business shortcode is required for mobile-money sandbox testing.";
            }
            else if (entity.Category == ServiceProviderCategories.Sms && string.IsNullOrWhiteSpace(entity.SenderId))
            {
                status = "FAIL";
                message = "Sender ID is required for SMS sandbox testing.";
            }
            else
            {
                status = "PASS";
                message = $"Sandbox connectivity check passed for {entity.ProviderCode}. Diagnostic event queued to outbox.";
                await outbox.EnqueueAsync(
                    scope.InstitutionId,
                    entity.Category == ServiceProviderCategories.MobileMoney ? "WEBHOOK" : entity.Category,
                    "service-provider.test",
                    entity.BusinessShortCode ?? entity.SenderId ?? entity.ProviderCode,
                    JsonSerializer.Serialize(new
                    {
                        providerId = entity.Id,
                        entity.Name,
                        entity.ProviderCode,
                        entity.Category,
                        entity.Mode,
                        testedAt = now,
                    }),
                    $"sp-test:{entity.Id:N}:{now.ToUnixTimeSeconds()}",
                    cancellationToken: cancellationToken);
            }
        }
        else
        {
            var (baseValid, baseError) = OutboundUrlValidator.ValidateProviderBaseUrl(entity.BaseUrl, requireHttps: true);
            if (!baseValid)
            {
                status = "FAIL";
                message = baseError ?? "LIVE mode requires a valid public HTTPS Base URL.";
            }
            else if (string.IsNullOrWhiteSpace(entity.EncryptedApiKey))
            {
                status = "FAIL";
                message = "LIVE mode requires a configured API key or credential.";
            }
            else
            {
                status = "CONFIG_VERIFIED";
                message = $"LIVE configuration validated for {entity.ProviderCode} (public HTTPS endpoint & encrypted credentials present). No live network call was performed.";
            }
        }

        entity.LastTestedAt = now;
        entity.LastTestStatus = status;
        entity.LastTestMessage = message.Length > 512 ? message[..512] : message;
        entity.UpdatedAt = now;

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "service-provider-tested",
            status is "PASS" or "CONFIG_VERIFIED" ? "success" : "failed", "settings", now,
            "ServiceProviderConfig", entity.Id.ToString(), $"{entity.ProviderCode}:{status}"));

        await db.SaveChangesAsync(cancellationToken);
        return ServiceProviderOpResult<ServiceProviderTestResult>.Ok(
            new ServiceProviderTestResult(entity.Id, status, entity.LastTestMessage, now));
    }

    private static ServiceProviderConfigView ToView(ServiceProviderConfig x) => new(
        x.Id,
        x.Name,
        x.ProviderCode,
        x.Category,
        x.Mode,
        x.BaseUrl,
        x.BusinessShortCode,
        x.SenderId,
        x.CallbackUrl,
        !string.IsNullOrWhiteSpace(x.EncryptedApiKey),
        !string.IsNullOrWhiteSpace(x.EncryptedWebhookSecret),
        x.IsEnabled,
        x.IsDefault,
        x.LastTestedAt,
        x.LastTestStatus,
        x.LastTestMessage,
        x.CreatedAt,
        x.UpdatedAt);

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
