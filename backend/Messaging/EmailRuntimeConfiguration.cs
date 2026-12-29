using System.ComponentModel.DataAnnotations;
using System.Net;
using Microsoft.Extensions.Configuration.Json;

namespace Aimscams.Enterprise.Api.Messaging;

public sealed record RuntimeConfigurationKeyStatus(
    string Key,
    bool Configured,
    bool Valid,
    string Provider);

public sealed record EmailRuntimeConfigurationReport(
    bool Ready,
    IReadOnlyList<RuntimeConfigurationKeyStatus> Settings);

public sealed record SmtpEmailSettings(
    string Host,
    int Port,
    string Sender,
    string Username,
    string Password);

/// <summary>Validates effective email settings without returning their values.</summary>
public static class EmailRuntimeConfiguration
{
    private static readonly IReadOnlyDictionary<string, Func<string, bool>> Validators =
        new Dictionary<string, Func<string, bool>>(StringComparer.OrdinalIgnoreCase)
        {
            ["Email:SmtpHost"] = IsValidHost,
            ["Email:SmtpPort"] = IsValidPort,
            ["Email:Sender"] = IsValidEmail,
            ["Email:Username"] = IsValidEmail,
            ["Email:Password"] = value => !string.IsNullOrWhiteSpace(value)
        };

    public static EmailRuntimeConfigurationReport Inspect(IConfiguration configuration)
    {
        var settings = Validators
            .Select(item => InspectKey(configuration, item.Key, item.Value))
            .Append(InspectKey(configuration, "EmailChallenge:VerifierKey", IsValidVerifierKey))
            .ToArray();

        return new EmailRuntimeConfigurationReport(settings.All(item => item.Valid), settings);
    }

    public static SmtpEmailSettings ReadSmtpSettings(IConfiguration configuration)
    {
        var report = Validators
            .Select(item => InspectKey(configuration, item.Key, item.Value))
            .ToArray();
        if (report.Any(item => !item.Valid))
        {
            throw new InvalidOperationException("Required SMTP configuration is missing or invalid.");
        }

        return new SmtpEmailSettings(
            configuration["Email:SmtpHost"]!.Trim(),
            int.Parse(configuration["Email:SmtpPort"]!, System.Globalization.CultureInfo.InvariantCulture),
            configuration["Email:Sender"]!.Trim(),
            configuration["Email:Username"]!.Trim(),
            configuration["Email:Password"]!);
    }

    public static string FailureCategory(Exception error) => error switch
    {
        MailKit.Security.SslHandshakeException => "tls-negotiation",
        InvalidOperationException => "configuration",
        ArgumentException => "message-validation",
        System.Security.Authentication.AuthenticationException => "authentication",
        MailKit.Security.AuthenticationException => "authentication",
        MailKit.Net.Smtp.SmtpCommandException => "smtp-rejected",
        MailKit.Net.Smtp.SmtpProtocolException => "smtp-protocol",
        System.Net.Sockets.SocketException => "network",
        TimeoutException => "timeout",
        NotSupportedException => "tls-not-supported",
        _ => "transport"
    };

    public static string FailureDetail(Exception error) => error switch
    {
        MailKit.Net.Smtp.SmtpCommandException smtp => $"smtp-status-{(int)smtp.StatusCode}",
        System.Net.Sockets.SocketException socket => $"socket-{socket.SocketErrorCode}",
        MailKit.Security.SslHandshakeException => "tls-handshake-failed",
        System.Security.Authentication.AuthenticationException => "smtp-authentication-failed",
        MailKit.Security.AuthenticationException => "smtp-authentication-failed",
        TimeoutException => "operation-timed-out",
        InvalidOperationException => "configuration-invalid",
        ArgumentException => "message-invalid",
        _ => "transport-failed"
    };

    private static RuntimeConfigurationKeyStatus InspectKey(
        IConfiguration configuration,
        string key,
        Func<string, bool> validate)
    {
        var value = configuration[key];
        var configured = !string.IsNullOrWhiteSpace(value);
        return new RuntimeConfigurationKeyStatus(
            key,
            configured,
            configured && validate(value!),
            configured ? FindProvider(configuration, key) : "missing");
    }

    private static string FindProvider(IConfiguration configuration, string key)
    {
        if (configuration is IConfigurationRoot root)
        {
            foreach (var provider in root.Providers.Reverse())
            {
                if (!provider.TryGet(key, out var value) || string.IsNullOrWhiteSpace(value))
                {
                    continue;
                }

                return provider switch
                {
                    JsonConfigurationProvider json when json.Source.Path is { } path =>
                        Path.GetFileName(path),
                    _ => provider.GetType().Name
                };
            }
        }

        return "unknown";
    }

    private static bool IsValidHost(string value) =>
        value.Length <= 253 &&
        !value.Any(char.IsWhiteSpace) &&
        Uri.CheckHostName(value) is UriHostNameType.Dns or UriHostNameType.IPv4 or UriHostNameType.IPv6;

    private static bool IsValidPort(string value) =>
        int.TryParse(value, System.Globalization.NumberStyles.None,
            System.Globalization.CultureInfo.InvariantCulture, out var port) && port is >= 1 and <= 65535;

    private static bool IsValidEmail(string value) =>
        value.Length <= 254 && new EmailAddressAttribute().IsValid(value);

    private static bool IsValidVerifierKey(string value)
    {
        try
        {
            var key = Convert.FromBase64String(value);
            return key.Length >= 32 && key.Any(byteValue => byteValue != 0);
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
