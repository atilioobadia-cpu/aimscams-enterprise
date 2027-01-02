namespace Aimscams.Enterprise.Api.MobileMoney;

/// <summary>
/// No-op provider used when no real mobile-money provider is configured. Returns
/// "not configured" for every operation so callers can fail closed without
/// throwing. Replace with a real adapter (M-Pesa, Tigo Pesa, Airtel Money) by
/// implementing <see cref="IMobileMoneyProvider"/> and registering it.
/// </summary>
public sealed class StubMobileMoneyProvider : IMobileMoneyProvider
{
    public string ProviderName => "Stub (not configured)";
    public bool IsConfigured => false;
    public bool IsSandbox => false;

    public Task<MobileMoneyPaymentResult> InitiatePaymentAsync(
        MobileMoneyPaymentRequest request, CancellationToken cancellationToken) =>
        Task.FromResult(new MobileMoneyPaymentResult(
            Accepted: false,
            ProviderReference: null,
            Status: MobileMoneyPaymentStatusValue.Failed,
            Message: "No mobile-money provider is configured.",
            ErrorCode: "PROVIDER_NOT_CONFIGURED"));

    public Task<MobileMoneyStatusResult> QueryStatusAsync(
        string internalReference, CancellationToken cancellationToken) =>
        Task.FromResult(new MobileMoneyStatusResult(
            InternalReference: internalReference,
            ProviderReference: null,
            Status: MobileMoneyPaymentStatusValue.Failed,
            AmountMinorUnits: null,
            CompletedAt: null,
            FailureReason: "No mobile-money provider is configured."));

    public Task<MobileMoneyCallbackResult> HandleCallbackAsync(
        MobileMoneyCallbackPayload payload, CancellationToken cancellationToken) =>
        Task.FromResult(new MobileMoneyCallbackResult(
            Accepted: false,
            InternalReference: payload.InternalReference,
            Status: MobileMoneyPaymentStatusValue.Failed,
            Message: "No mobile-money provider is configured."));
}