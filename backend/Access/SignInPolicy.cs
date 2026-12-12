namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Development-only sign-in setting. Password reset OTP is unaffected.
/// </summary>
public sealed record SignInPolicy(bool SkipSignInOtp);
