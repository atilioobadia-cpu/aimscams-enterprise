namespace Aimscams.Enterprise.Api.MobileMoney;

/// <summary>
/// Abstraction over a mobile-money provider (M-Pesa, Tigo Pesa, Airtel Money, ...).
/// Implementations are responsible for provider-specific authentication, STK push /
/// collection requests, status queries and callback verification.
/// </summary>
public interface IMobileMoneyProvider
{
    /// <summary>Canonical provider name (e.g. "M-Pesa", "Tigo Pesa").</summary>
    string ProviderName { get; }

    /// <summary>Whether this provider is configured and ready to process payments.</summary>
    bool IsConfigured { get; }

    /// <summary>Whether this provider operates in sandbox/test mode rather than live production mode.</summary>
    bool IsSandbox { get; }

    /// <summary>Initiate a payment collection from a customer phone number.</summary>
    Task<MobileMoneyPaymentResult> InitiatePaymentAsync(
        MobileMoneyPaymentRequest request, CancellationToken cancellationToken);

    /// <summary>Query the status of a previously initiated payment.</summary>
    Task<MobileMoneyStatusResult> QueryStatusAsync(
        string internalReference, CancellationToken cancellationToken);

    /// <summary>Verify and normalize an inbound provider callback.</summary>
    Task<MobileMoneyCallbackResult> HandleCallbackAsync(
        MobileMoneyCallbackPayload payload, CancellationToken cancellationToken);
}