namespace Aimscams.Enterprise.Api.MobileMoney;

/// <summary>Canonical status values for a mobile-money payment.</summary>
public enum MobileMoneyPaymentStatusValue
{
    Pending,
    Completed,
    Failed,
    Cancelled,
    Expired
}

/// <summary>Request to initiate a mobile-money payment (deposit, repayment, etc.).</summary>
public sealed record MobileMoneyPaymentRequest(
    string PhoneNumber,
    long AmountMinorUnits,
    string Currency,
    string InternalReference,
    string Description,
    string CallbackUrl,
    bool IsDisbursement = false);

/// <summary>Result of initiating a payment with a provider.</summary>
public sealed record MobileMoneyPaymentResult(
    bool Accepted,
    string? ProviderReference,
    MobileMoneyPaymentStatusValue Status,
    string? Message,
    string? ErrorCode);

/// <summary>Status query result.</summary>
public sealed record MobileMoneyStatusResult(
    string InternalReference,
    string? ProviderReference,
    MobileMoneyPaymentStatusValue Status,
    long? AmountMinorUnits,
    DateTimeOffset? CompletedAt,
    string? FailureReason);

/// <summary>Normalized callback payload from a provider.</summary>
public sealed record MobileMoneyCallbackPayload(
    string ProviderName,
    string? ProviderReference,
    string? InternalReference,
    MobileMoneyPaymentStatusValue Status,
    long? AmountMinorUnits,
    string? PhoneNumber,
    string? RawPayload);

/// <summary>Result of processing a callback.</summary>
public sealed record MobileMoneyCallbackResult(
    bool Accepted,
    string? InternalReference,
    MobileMoneyPaymentStatusValue Status,
    string? Message);