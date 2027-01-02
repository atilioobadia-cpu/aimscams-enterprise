using System.Text;
using Microsoft.AspNetCore.Http;

namespace Aimscams.Enterprise.Api.Security;

public sealed record UploadValidationResult(
    bool Success,
    string? Error,
    string SanitizedFileName,
    string CanonicalContentType,
    int StatusCode = 400)
{
    public static UploadValidationResult Ok(string sanitizedFileName, string canonicalContentType) =>
        new(true, null, sanitizedFileName, canonicalContentType, 200);

    public static UploadValidationResult Fail(string error, int statusCode = 400) =>
        new(false, error, "", "", statusCode);
}

public static class UploadSecurityValidator
{
    public const long MaxDocumentSizeBytes = 10L * 1024 * 1024; // 10 MB
    public const int MaxBase64Length = 14_000_000; // ~10 MB decoded upper bound
    public const long MaxCsvImportSizeBytes = 2L * 1024 * 1024; // 2 MB
    public const int MaxFileNameLength = 200;

    private static readonly Dictionary<string, string[]> MimeToExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["application/pdf"] = [".pdf"],
        ["image/jpeg"] = [".jpg", ".jpeg"],
        ["image/png"] = [".png"],
        ["image/gif"] = [".gif"],
        ["image/webp"] = [".webp"],
        ["application/msword"] = [".doc"],
        ["application/vnd.ms-excel"] = [".xls"],
        ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] = [".docx"],
        ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"] = [".xlsx"],
        ["text/plain"] = [".txt", ".tsv"],
        ["text/csv"] = [".csv"],
    };

    private static readonly Dictionary<string, string> ExtensionToMime = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png",
        [".gif"] = "image/gif",
        [".webp"] = "image/webp",
        [".doc"] = "application/msword",
        [".xls"] = "application/vnd.ms-excel",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".txt"] = "text/plain",
        [".tsv"] = "text/plain",
        [".csv"] = "text/csv",
    };

    private static readonly HashSet<string> CsvImportDeclaredMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "text/csv",
        "application/csv",
        "application/vnd.ms-excel",
        "text/plain",
        "application/octet-stream",
    };

    private static readonly string[] DisallowedTextPrefixes =
    [
        "<html",
        "<script",
        "<svg",
        "<!doctype html",
        "<?xml",
    ];

    public static bool SanitizeFileName(string? rawFileName, out string sanitized, out string? error)
    {
        sanitized = "";
        error = null;

        if (string.IsNullOrWhiteSpace(rawFileName))
        {
            error = "FileName is required.";
            return false;
        }

        var normalized = rawFileName.Trim().Replace('\\', '/');
        var lastSlash = normalized.LastIndexOf('/');
        var candidate = lastSlash >= 0 ? normalized[(lastSlash + 1)..] : normalized;
        candidate = Path.GetFileName(candidate).Trim();

        if (string.IsNullOrWhiteSpace(candidate) ||
            candidate is "." or ".." ||
            candidate.Contains("..", StringComparison.Ordinal) ||
            candidate.Length > MaxFileNameLength ||
            candidate.Any(char.IsControl) ||
            candidate.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
        {
            error = "FileName contains invalid characters.";
            return false;
        }

        sanitized = candidate;
        return true;
    }

    public static async Task<(byte[]? Bytes, string? Error, int StatusCode)> ReadBoundedFormFileAsync(
        IFormFile? file,
        long maxBytes,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
            return (null, "A file is required.", StatusCodes.Status400BadRequest);

        var maxMb = Math.Max(1, maxBytes / (1024 * 1024));
        if (file.Length > maxBytes)
            return (null, $"Document exceeds maximum allowed size of {maxMb} MB.", StatusCodes.Status413PayloadTooLarge);

        await using var stream = file.OpenReadStream();
        using var ms = new MemoryStream((int)Math.Min(file.Length, maxBytes));
        var buffer = new byte[16 * 1024];
        long totalRead = 0;

        while (true)
        {
            var remaining = maxBytes - totalRead + 1;
            var toRead = (int)Math.Min(buffer.Length, remaining);
            var read = await stream.ReadAsync(buffer.AsMemory(0, toRead), cancellationToken);
            if (read == 0) break;

            totalRead += read;
            if (totalRead > maxBytes)
                return (null, $"Document exceeds maximum allowed size of {maxMb} MB.", StatusCodes.Status413PayloadTooLarge);

            ms.Write(buffer, 0, read);
        }

        if (totalRead == 0)
            return (null, "Document content cannot be empty.", StatusCodes.Status400BadRequest);

        return (ms.ToArray(), null, StatusCodes.Status200OK);
    }

    public static UploadValidationResult ValidateDocument(
        string? rawFileName,
        string? declaredContentType,
        byte[] bytes,
        long maxBytes = MaxDocumentSizeBytes)
    {
        if (!SanitizeFileName(rawFileName, out var sanitizedFileName, out var fileNameError))
            return UploadValidationResult.Fail(fileNameError ?? "Invalid file name.");

        if (bytes.Length == 0)
            return UploadValidationResult.Fail("Document content cannot be empty.");

        var maxMb = Math.Max(1, maxBytes / (1024 * 1024));
        if (bytes.Length > maxBytes)
            return UploadValidationResult.Fail(
                $"Document exceeds maximum allowed size of {maxMb} MB.",
                StatusCodes.Status413PayloadTooLarge);

        var ext = Path.GetExtension(sanitizedFileName);
        var normalizedMime = NormalizeMimeType(declaredContentType);

        string canonicalMime;
        if (string.IsNullOrEmpty(normalizedMime) ||
            string.Equals(normalizedMime, "application/octet-stream", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrEmpty(ext) || !ExtensionToMime.TryGetValue(ext, out var inferredMime))
            {
                return UploadValidationResult.Fail(
                    "File type is not allowed. Permitted types: PDF, JPEG, PNG, GIF, WEBP, DOC, DOCX, XLS, XLSX, TXT, TSV, CSV.");
            }
            canonicalMime = inferredMime;
        }
        else if (MimeToExtensions.ContainsKey(normalizedMime))
        {
            canonicalMime = MimeToExtensions.Keys.First(k => string.Equals(k, normalizedMime, StringComparison.OrdinalIgnoreCase));
        }
        else
        {
            return UploadValidationResult.Fail(
                $"Content type '{normalizedMime}' is not allowed. Permitted types: PDF, JPEG, PNG, GIF, WEBP, DOC, DOCX, XLS, XLSX, TXT, TSV, CSV.");
        }

        if (!string.IsNullOrEmpty(ext))
        {
            if (!MimeToExtensions.TryGetValue(canonicalMime, out var allowedExts) ||
                !allowedExts.Contains(ext, StringComparer.OrdinalIgnoreCase))
            {
                return UploadValidationResult.Fail("File extension does not match the declared content type.");
            }
        }

        if (!MatchesContentSignature(bytes, canonicalMime))
            return UploadValidationResult.Fail("File content does not match the declared content type.");

        return UploadValidationResult.Ok(sanitizedFileName, canonicalMime);
    }

    public static UploadValidationResult ValidateCsvImport(
        string? rawFileName,
        string? declaredContentType,
        byte[] bytes)
    {
        if (!SanitizeFileName(rawFileName, out var sanitizedFileName, out var fileNameError))
            return UploadValidationResult.Fail(fileNameError ?? "Invalid file name.");

        if (!sanitizedFileName.EndsWith(".csv", StringComparison.OrdinalIgnoreCase))
            return UploadValidationResult.Fail("Only CSV files are supported.");

        if (bytes.Length == 0)
            return UploadValidationResult.Fail("The uploaded file is empty.");

        if (bytes.Length > MaxCsvImportSizeBytes)
            return UploadValidationResult.Fail("The uploaded file is too large.", StatusCodes.Status413PayloadTooLarge);

        var normalizedMime = NormalizeMimeType(declaredContentType);
        if (!string.IsNullOrEmpty(normalizedMime) && !CsvImportDeclaredMimeTypes.Contains(normalizedMime))
            return UploadValidationResult.Fail($"Content type '{normalizedMime}' is not allowed for CSV imports.");

        if (!IsSafeTextContent(bytes))
            return UploadValidationResult.Fail("CSV file content is invalid or contains disallowed markup.");

        return UploadValidationResult.Ok(sanitizedFileName, "text/csv");
    }

    public static string SanitizeDownloadContentType(string? storedContentType)
    {
        var normalized = NormalizeMimeType(storedContentType);
        if (!string.IsNullOrEmpty(normalized) && MimeToExtensions.ContainsKey(normalized))
            return MimeToExtensions.Keys.First(k => string.Equals(k, normalized, StringComparison.OrdinalIgnoreCase));
        return "application/octet-stream";
    }

    public static string SanitizeDownloadFileName(string? storedFileName) =>
        SanitizeFileName(storedFileName, out var sanitized, out _) ? sanitized : "document";

    private static string NormalizeMimeType(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        var semi = raw.IndexOf(';');
        var value = (semi >= 0 ? raw[..semi] : raw).Trim().ToLowerInvariant();
        return value == "application/csv" ? "text/csv" : value;
    }

    private static bool MatchesContentSignature(byte[] bytes, string canonicalMime)
    {
        if (canonicalMime is "text/plain" or "text/csv")
            return IsSafeTextContent(bytes);

        if (bytes.Length < 4) return false;

        return canonicalMime switch
        {
            // %PDF
            "application/pdf" => bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46,
            // FF D8 FF
            "image/jpeg" => bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
            // 89 50 4E 47
            "image/png" => bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
            // GIF8
            "image/gif" => bytes[0] == 0x47 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x38,
            // RIFF....WEBP
            "image/webp" => bytes.Length >= 12 &&
                            bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
                            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50,
            // OLE Compound File (D0 CF 11 E0) for legacy .doc and .xls
            "application/msword" or "application/vnd.ms-excel" =>
                bytes[0] == 0xD0 && bytes[1] == 0xCF && bytes[2] == 0x11 && bytes[3] == 0xE0,
            // ZIP container (50 4B 03 04 / 05 06 / 07 08) for OOXML .docx and .xlsx
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document" or
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" =>
                bytes[0] == 0x50 && bytes[1] == 0x4B &&
                ((bytes[2] == 0x03 && bytes[3] == 0x04) ||
                 (bytes[2] == 0x05 && bytes[3] == 0x06) ||
                 (bytes[2] == 0x07 && bytes[3] == 0x08)),
            _ => false
        };
    }

    private static bool IsSafeTextContent(byte[] bytes)
    {
        if (bytes.Length == 0) return false;
        if (bytes.Contains((byte)0x00)) return false;

        var prefixLength = Math.Min(bytes.Length, 512);
        var text = Encoding.UTF8.GetString(bytes, 0, prefixLength).TrimStart('\uFEFF', ' ', '\t', '\r', '\n');
        foreach (var disallowed in DisallowedTextPrefixes)
        {
            if (text.StartsWith(disallowed, StringComparison.OrdinalIgnoreCase))
                return false;
        }
        return true;
    }
}
