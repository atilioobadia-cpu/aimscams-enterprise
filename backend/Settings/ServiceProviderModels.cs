namespace Aimscams.Enterprise.Api.Settings;

public sealed class ServiceProviderConfig
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string ProviderCode { get; set; } = "";
    public string Category { get; set; } = ServiceProviderCategories.MobileMoney;
    public string Mode { get; set; } = ServiceProviderModes.Sandbox;
    public string? BaseUrl { get; set; }
    public string? BusinessShortCode { get; set; }
    public string? SenderId { get; set; }
    public string? CallbackUrl { get; set; }
    public string? EncryptedApiKey { get; set; }
    public string? EncryptedWebhookSecret { get; set; }
    public bool IsEnabled { get; set; } = true;
    public bool IsDefault { get; set; }
    public DateTimeOffset? LastTestedAt { get; set; }
    public string? LastTestStatus { get; set; }
    public string? LastTestMessage { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class ServiceProviderCategories
{
    public const string MobileMoney = "MOBILE_MONEY";
    public const string Sms = "SMS";
    public const string Email = "EMAIL";
    public const string Webhook = "WEBHOOK";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        MobileMoney, Sms, Email, Webhook,
    };
}

public static class ServiceProviderModes
{
    public const string Sandbox = "SANDBOX";
    public const string Live = "LIVE";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Sandbox, Live,
    };
}

public static class ServiceProviderCodes
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "MPESA_TZ",
        "TIGOPESA_TZ",
        "AIRTELMONEY_TZ",
        "SMS_AFRICASTALKING",
        "SMS_BEEM",
        "SMS_NEXTSMS",
        "SMTP_RELAY",
        "WEBHOOK_GENERIC",
    };
}

public sealed record ServiceProviderConfigView(
    Guid Id,
    string Name,
    string ProviderCode,
    string Category,
    string Mode,
    string? BaseUrl,
    string? BusinessShortCode,
    string? SenderId,
    string? CallbackUrl,
    bool HasApiKey,
    bool HasWebhookSecret,
    bool IsEnabled,
    bool IsDefault,
    DateTimeOffset? LastTestedAt,
    string? LastTestStatus,
    string? LastTestMessage,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record UpsertServiceProviderRequest(
    string Name,
    string ProviderCode,
    string Category,
    string Mode,
    string? BaseUrl,
    string? BusinessShortCode,
    string? SenderId,
    string? CallbackUrl,
    string? ApiKey,
    string? WebhookSecret,
    bool IsEnabled,
    bool IsDefault);

public sealed record ServiceProviderTestResult(
    Guid Id,
    string Status,
    string Message,
    DateTimeOffset TestedAt);

public sealed record ServiceProviderOpResult<T>(bool Success, T? Data, string? Error, int StatusCode = 200)
{
    public static ServiceProviderOpResult<T> Ok(T data, int statusCode = 200) => new(true, data, null, statusCode);
    public static ServiceProviderOpResult<T> Fail(string error, int statusCode = 400) => new(false, default, error, statusCode);
}
