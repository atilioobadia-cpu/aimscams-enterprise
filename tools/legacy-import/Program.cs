using System.Data;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Npgsql;

namespace LegacyImport;

internal static class Program
{
    internal const string DefaultExpectedTargetDatabase = "aimscams_enterprise_dev";
    internal const string RehearsalTargetDatabase = "aimscams_enterprise_migration_rehearsal";
    internal static readonly HashSet<string> PermittedTargetDatabases =
    [
        DefaultExpectedTargetDatabase,
        RehearsalTargetDatabase,
    ];

    private static readonly string[] SourceTables =
    [
        "Clients",
        "LoanApplications",
        "LoanAccounts",
        "Transactions",
        "JournalEntries",
        "JournalLines",
        "LoanScheduleInstallments",
        "ClientKycDocuments",
        "LoanApplicationDocuments",
        "LoanProducts",
        "CoaLedgers",
        "Branches",
        "BranchScheduleDays",
        "MembershipPolicies",
        "FeePenalties",
        "AuditEvents",
    ];

    private static readonly string[] TargetBusinessTables =
    [
        "Clients",
        "LoanApplications",
        "Loans",
        "LoanAccounts",
        "LoanScheduleInstallments",
        "LoanApplicationDocuments",
        "FinancialTransactions",
        "JournalEntries",
        "JournalLines",
        "LedgerBalances",
        "UserBranchAccesses",
        "BranchScheduleDays",
        "BranchSpecialDates",
    ];

    public static async Task<int> Main(string[] args)
    {
        try
        {
            var options = RunOptions.Parse(args);
            if (options.SelfTest)
            {
                await WriteEvidenceReportAsync(options.ReportDirectory, options.ExpectedTargetDatabase);
                VerifyFifoReconstruction();
                VerifyExpectedTargetDatabaseGuard();
                Console.WriteLine($"Offline evidence report written to {options.ReportDirectory}.");
                return 0;
            }

            var sourceConnectionString = RequiredEnvironmentVariable("LEGACY_CONNECTION");
            var targetConnectionString = RequiredEnvironmentVariable("ENTERPRISE_CONNECTION");
            var report = await RunPreflightAsync(
                sourceConnectionString,
                targetConnectionString,
                options.ExpectedTargetDatabase);
            await WriteReportAsync(report, options.ReportDirectory);
            PrintSummary(report, options.ReportDirectory);

            if (options.Apply)
            {
                throw new InvalidOperationException(
                    "Apply is blocked: this utility has no verified row-level import projection. No target transaction was started.");
            }

            return report.HasBlockers ? 2 : 0;
        }
        catch (Exception exception)
        {
            Console.Error.WriteLine(exception.Message);
            return 1;
        }
    }

    private static async Task<PreflightReport> RunPreflightAsync(
        string sourceConnectionString,
        string targetConnectionString,
        string expectedTargetDatabase)
    {
        var sourceBuilder = new NpgsqlConnectionStringBuilder(sourceConnectionString);
        var targetBuilder = new NpgsqlConnectionStringBuilder(targetConnectionString);
        var report = new PreflightReport(DateTimeOffset.UtcNow)
        {
            ExpectedTargetDatabase = expectedTargetDatabase,
        };

        await using var source = new NpgsqlConnection(sourceBuilder.ConnectionString);
        await source.OpenAsync();
        await using var sourceTransaction =
            await source.BeginTransactionAsync(IsolationLevel.RepeatableRead);
        await ExecuteAsync(source, sourceTransaction, "SET TRANSACTION READ ONLY");
        report.SourceDatabase = await ReadDatabaseNameAsync(source, sourceTransaction);
        report.SourceCounts = await ReadTableCountsAsync(source, sourceTransaction, SourceTables);
        report.SourceTableNamesFound = await ReadExistingTableNamesAsync(
            source, sourceTransaction, SourceTables);
        ValidateSource(report);

        await using var target = new NpgsqlConnection(targetBuilder.ConnectionString);
        await target.OpenAsync();
        report.TargetDatabase = await ReadDatabaseNameAsync(target, transaction: null);
        report.TargetBusinessCounts = await ReadTableCountsAsync(
            target, transaction: null, TargetBusinessTables);
        report.TargetConfigurationCounts = await ReadTableCountsAsync(
            target,
            transaction: null,
            [
                "Branches",
                "MembershipPolicies",
                "LoanProducts",
                "LoanProductCharges",
                "CoaGroups",
                "CoaLedgers",
                "OrganisationSettings",
                "PenaltyPostingSettings",
                "AspNetUsers",
            ]);
        ValidateTarget(report);

        await sourceTransaction.RollbackAsync();
        return report;
    }

    private static void ValidateSource(PreflightReport report)
    {
        if (report.SourceDatabase != "aimscams_dev")
        {
            report.Blockers.Add("Source database name is not aimscams_dev.");
        }

        foreach (var table in SourceTables)
        {
            if (!report.SourceTableNamesFound.Contains(table))
            {
                report.Blockers.Add($"Required source table is missing: {table}.");
            }
        }

        RequireCount(report, "Clients", 1);
        RequireCount(report, "LoanApplications", 2);
        RequireCount(report, "LoanAccounts", 2);
        RequireCount(report, "Transactions", 15);
        RequireCount(report, "JournalEntries", 21);
        RequireCount(report, "JournalLines", 53);
        RequireCount(report, "LoanScheduleInstallments", 24);
        RequireCount(report, "ClientKycDocuments", 1);
        RequireCount(report, "LoanApplicationDocuments", 1);
        RequireCount(report, "AuditEvents", 154);
        RequireCount(report, "LoanProducts", 5);
        RequireCount(report, "CoaLedgers", 137);
        RequireCount(report, "Branches", 1);
        RequireCount(report, "BranchScheduleDays", 7);
        RequireCount(report, "MembershipPolicies", 2);
        RequireCount(report, "FeePenalties", 2);

        AddAdvisory(report, "inferred",
            "One loan with no product ID maps to ASSET FINANCING from 1201/4001 journal evidence.");
        AddAdvisory(report, "conflicting",
            "Source STAFF LOAN repayment journal uses 4001 while the current target product maps 4005.");
        AddAdvisory(report, "conflicting",
            "Legacy product configuration reports 0bp, but observed transaction service hardcodes a 5% disbursement fee and journals confirm 3,500,000 minor units per 70,000,000 principal.");
        AddAdvisory(report, "unmapped",
            "Legacy LOAN_PENALTY is 50bp with income 4104, but the observed repayment path does not calculate/assign penaltyMinor; cadence and receivable debit remain undefined, so target auto-penalty stays disabled.");
        AddAdvisory(report, "excluded",
            "The exact cancelling opening fixture/reversal journal pair uses group-summary codes only; both IDs are preserved below and excluded together.");
        AddAdvisory(report, "unmapped unused",
            "Legacy GL 3409 has no journal lines. Target has two 3401 entries; neither target row is changed to mimic 3409.");
        AddAdvisory(report, "conditional mapping",
            "Create inactive historical ledger 1010 only if a retained journal line needs it; never map to 1011 or 1012.");
        AddAdvisory(report, "verified",
            "Session timezone Africa/Nairobi and organisation timezone Africa/Dar_es_Salaam are both UTC+03 for this dataset.");
        AddAdvisory(report, "verified",
            "All 24 source schedule rows have PaidMinor=0; posted principal/interest splits are the approved basis for FIFO reconstruction.");
        AddAdvisory(report, "verified",
            "Approved posted transactions have NULL approvedByUserId; keep target checker null.");
        AddAdvisory(report, "verified",
            "KYC evidence is one 937,628-byte Bank Statement PDF; preserve metadata in Client.ProfileJson and duplicate the binary as linked application evidence.");
        AddAdvisory(report, "not imported",
            "Source audit event detail cannot be represented by the target audit schema.");
        report.Evidence = LegacyEvidence.Known;
        report.Mappings = CreateKnownMappings();
        report.Blockers.Add(
            "Aggregate per-loan reconciliation is verified, but exact FIFO paid allocations across the 24 individual schedule rows have not been computed from source rows.");
        report.Blockers.Add(
            "The live preflight currently checks counts only; row-level foreign keys, journal balances, ledger-code use, and current target product mappings remain unverified.");
        report.LoanReconciliations = KnownLoanReconciliations();
        report.Exceptions.Add(new ImportException(
            "excluded",
            "Opening fixture journal; exclude with its exact reversal and do not import either operationally.",
            "aaa66dc0-f4af-4366-bea5-7e82f0fab6c1"));
        report.Exceptions.Add(new ImportException(
            "excluded",
            "Exact reversal of opening fixture; exclude with its original and do not import either operationally.",
            "137ebf2f-e79c-465f-9be1-99692a7dfb44"));
    }

    private static void ValidateTarget(PreflightReport report)
    {
        if (!TargetDatabaseMatches(report.TargetDatabase, report.ExpectedTargetDatabase))
        {
            report.Blockers.Add(
                $"Connected target database '{report.TargetDatabase}' does not exactly match expected target '{report.ExpectedTargetDatabase}'.");
        }

        foreach (var (table, count) in report.TargetBusinessCounts)
        {
            if (count != 0)
            {
                report.Blockers.Add(
                    $"Target business table {table} contains {count} rows; import requires an empty business target.");
            }
        }

        if (report.TargetConfigurationCounts.TryGetValue("LoanProducts", out var productCount) &&
            productCount != 5)
        {
            report.Blockers.Add(
                $"Expected 5 pre-seeded target loan products; found {productCount}. No target configuration will be overwritten.");
        }

        if (report.TargetConfigurationCounts.TryGetValue("CoaLedgers", out var ledgerCount) &&
            ledgerCount != 94)
        {
            report.Blockers.Add(
                $"Expected 94 current target ledgers without modifying the chart; found {ledgerCount}.");
        }

        if (report.TargetConfigurationCounts.TryGetValue("CoaGroups", out var groupCount) &&
            groupCount != 38)
        {
            report.Blockers.Add($"Expected 38 existing target COA groups; found {groupCount}.");
        }

        RequireTargetCount(report, "Branches", 0);
        RequireTargetCount(report, "MembershipPolicies", 0);
        RequireTargetCount(report, "OrganisationSettings", 0);
        RequireTargetCount(report, "LoanProductCharges", 0);
        RequireTargetCount(report, "PenaltyPostingSettings", 0);
    }

    private static void RequireCount(PreflightReport report, string table, long expected)
    {
        if (report.SourceCounts.TryGetValue(table, out var actual) && actual != expected)
        {
            report.Blockers.Add(
                $"Source count mismatch for {table}: expected {expected}, found {actual}.");
        }
    }

    private static void RequireTargetCount(PreflightReport report, string table, long expected)
    {
        if (report.TargetConfigurationCounts.TryGetValue(table, out var actual) && actual != expected)
        {
            report.Blockers.Add(
                $"Expected target configuration table {table} to contain {expected} rows, found {actual}. Preserve all existing configuration.");
        }
    }

    private static void AddAdvisory(PreflightReport report, string status, string message) =>
        report.Exceptions.Add(new ImportException(status, message));

    private static List<ImportMapping> CreateKnownMappings() =>
    [
        new(
            "Branch",
            "85e85e8c-aca6-411c-9fba-e3d389e5876b",
            CreateDeterministicId("Branch", "85e85e8c-aca6-411c-9fba-e3d389e5876b").ToString(),
            "planned",
            "Default, open MWZ branch; import seven weekly hours."),
        new("LoanAccount", "000001", "", "exact", "Source product FK maps to current STAFF LOAN."),
        new("LoanAccount", "000002", "", "inferred", "Map to current ASSET FINANCING from 1201 and 4001 journal evidence."),
        new("JournalLedger", "1002", "1002", "exact", "Target ledger code match."),
        new("JournalLedger", "1201", "1201", "exact", "Target ledger code match."),
        new("JournalLedger", "1205", "1205", "exact", "Target ledger code match."),
        new("JournalLedger", "4001", "4001", "exact", "Historical lines map by source code; target product configuration remains unchanged."),
        new("JournalLedger", "4101", "4101", "exact", "Target ledger code match."),
        new("JournalLedger", "1010", "", "conditional", "Create inactive historical ledger only if a retained line uses it; never map to 1011/1012."),
        new("JournalLedger", "3409", "", "unmapped unused", "Zero journal lines; target has two 3401 entries."),
    ];

    private static Guid CreateDeterministicId(string entityType, string sourceId)
    {
        var namespaceId = Guid.Parse("cd17fa1b-7d76-5c0b-a12c-f994a0c4a17d");
        var identity = Encoding.UTF8.GetBytes($"{namespaceId:D}:{entityType}:{sourceId}");
        var hash = SHA256.HashData(identity);
        return new Guid(hash.AsSpan(0, 16));
    }

    private static async Task<string> ReadDatabaseNameAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction? transaction)
    {
        await using var command = new NpgsqlCommand("SELECT current_database()", connection, transaction);
        return (string)(await command.ExecuteScalarAsync()
            ?? throw new InvalidOperationException("Database name could not be read."));
    }

    private static async Task<Dictionary<string, long>> ReadTableCountsAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction? transaction,
        IEnumerable<string> tables)
    {
        var counts = new Dictionary<string, long>(StringComparer.Ordinal);
        foreach (var table in tables)
        {
            if (!await TableExistsAsync(connection, transaction, table))
            {
                counts[table] = -1;
                continue;
            }

            await using var command = new NpgsqlCommand(
                $"SELECT count(*) FROM public.{QuoteIdentifier(table)}",
                connection,
                transaction);
            counts[table] = (long)(await command.ExecuteScalarAsync()
                ?? throw new InvalidOperationException($"Could not count table {table}."));
        }

        return counts;
    }

    private static async Task<HashSet<string>> ReadExistingTableNamesAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction transaction,
        IEnumerable<string> tables)
    {
        var found = new HashSet<string>(StringComparer.Ordinal);
        foreach (var table in tables)
        {
            if (await TableExistsAsync(connection, transaction, table))
            {
                found.Add(table);
            }
        }

        return found;
    }

    private static async Task<bool> TableExistsAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction? transaction,
        string table)
    {
        await using var command = new NpgsqlCommand(
            """
            SELECT EXISTS (
                SELECT 1
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_name = @table_name
            )
            """,
            connection,
            transaction);
        command.Parameters.AddWithValue("table_name", table);
        return (bool)(await command.ExecuteScalarAsync()
            ?? throw new InvalidOperationException("Could not inspect database tables."));
    }

    private static async Task ExecuteAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction transaction,
        string sql)
    {
        await using var command = new NpgsqlCommand(sql, connection, transaction);
        await command.ExecuteNonQueryAsync();
    }

    private static string QuoteIdentifier(string identifier)
    {
        if (identifier.Length == 0 || identifier.Any(character =>
                !char.IsAsciiLetterOrDigit(character) && character != '_'))
        {
            throw new ArgumentException("Invalid SQL identifier.");
        }

        return $"\"{identifier}\"";
    }

    private static string RequiredEnvironmentVariable(string name) =>
        Environment.GetEnvironmentVariable(name) is { Length: > 0 } value
            ? value
            : throw new InvalidOperationException($"Required environment variable {name} is not set.");

    private static async Task WriteReportAsync(PreflightReport report, string reportDirectory)
    {
        Directory.CreateDirectory(reportDirectory);
        var jsonPath = Path.Combine(reportDirectory, "legacy-import-report.json");
        var csvPath = Path.Combine(reportDirectory, "legacy-import-mapping-exceptions.csv");
        await File.WriteAllTextAsync(
            jsonPath,
            JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
        await WriteMappingExceptionCsvAsync(report, csvPath);
    }

    private static async Task WriteEvidenceReportAsync(
        string reportDirectory,
        string expectedTargetDatabase)
    {
        var report = new PreflightReport(DateTimeOffset.UtcNow)
        {
            SourceDatabase = "aimscams_dev (evidence only; no connection made)",
            TargetDatabase = "aimscams_enterprise_dev (evidence only; no connection made)",
            ExpectedTargetDatabase = expectedTargetDatabase,
            SourceCounts = new Dictionary<string, long>
            {
                ["Clients"] = 1,
                ["LoanApplications"] = 2,
                ["LoanAccounts"] = 2,
                ["Transactions"] = 15,
                ["JournalEntries"] = 21,
                ["JournalLines"] = 53,
                ["LoanScheduleInstallments"] = 24,
                ["ClientKycDocuments"] = 1,
                ["LoanApplicationDocuments"] = 1,
                ["AuditEvents"] = 154,
                ["LoanProducts"] = 5,
                ["CoaLedgers"] = 137,
                ["Branches"] = 1,
                ["BranchScheduleDays"] = 7,
                ["MembershipPolicies"] = 2,
                ["FeePenalties"] = 2,
            },
            Exceptions =
            [
                new("inferred", "Null-product loan maps to ASSET FINANCING from 1201 and 4001 journal evidence."),
                new("conflicting", "Historical STAFF LOAN repayment uses 4001; target current mapping remains 4005."),
                new("conflicting", "Legacy product config is 0bp, but observed transactions.service.ts hardcodes 5% disbursement fee; journals confirm 3,500,000 minor units per 70,000,000 principal. Keep target 5% configuration unchanged."),
                new("unmapped", "Legacy LOAN_PENALTY is 50bp with income 4104, but observed repayment code does not calculate/assign penaltyMinor; cadence and receivable debit remain undefined, so target auto-penalty stays disabled."),
                new("excluded", "Opening fixture journal; exclude with its exact reversal and do not import either operationally.", "aaa66dc0-f4af-4366-bea5-7e82f0fab6c1"),
                new("excluded", "Exact reversal of opening fixture; exclude with its original and do not import either operationally.", "137ebf2f-e79c-465f-9be1-99692a7dfb44"),
                new("unmapped unused", "GL 3409 has no journal lines. Target has two 3401 entries; neither target row is changed to mimic 3409."),
                new("conditional mapping", "Create inactive historical ledger 1010 only if a retained journal line needs it; never map to 1011 or 1012."),
                new("verified", "Session timezone Africa/Nairobi and organisation timezone Africa/Dar_es_Salaam are both UTC+03 for this dataset."),
                new("verified", "All 24 source schedule rows have PaidMinor=0; posted principal/interest splits are the approved basis for FIFO reconstruction."),
                new("verified", "Approved posted transactions have NULL approvedByUserId; keep target checker null."),
                new("verified", "One Bank Statement PDF KYC item is 937,628 bytes; preserve metadata in Client.ProfileJson and copy to linked application evidence."),
                new("not imported", "154 legacy audit events are retained in source; details are not imported."),
            ],
            Evidence = LegacyEvidence.Known,
            Mappings = CreateKnownMappings(),
            Blockers =
            {
                "Aggregate per-loan reconciliation is verified, but exact FIFO paid allocations across the 24 individual schedule rows have not been computed from source rows.",
                "The offline report did not re-read row-level foreign keys, journal balances, ledger-code use, or current target product mappings from either database.",
            },
            LoanReconciliations = KnownLoanReconciliations(),
        };
        await WriteReportAsync(report, reportDirectory);
    }

    private static List<LoanReconciliationEvidence> KnownLoanReconciliations() =>
    [
        new(
            "000001",
            "f5678826-339e-4a31-b749-615df584a5f8",
            "STAFF LOAN",
            70_000_000,
            60_412_400,
            9_587_600,
            12_578_428,
            3_500_000,
            70_000_000,
            16_926_517),
        new(
            "000002",
            "2a4809b0-fb8d-47e6-9ff9-ef639b13f32c",
            "ASSET FINANCING (inferred from 1201 / 4001)",
            70_000_000,
            65_206_124,
            4_793_876,
            2_522_438,
            3_500_000,
            70_000_000,
            16_926_517),
    ];

    private static async Task WriteMappingExceptionCsvAsync(
        PreflightReport report,
        string path)
    {
        var csv = new StringBuilder("row_type,entity,source_id,target_id,status,detail\n");
        foreach (var mapping in report.Mappings)
        {
            csv.Append(CsvRow(
                "mapping",
                mapping.Entity,
                mapping.SourceId,
                mapping.TargetId,
                mapping.Status,
                mapping.Details));
        }
        foreach (var exception in report.Exceptions)
        {
            csv.Append(CsvRow("exception", "", exception.SourceId ?? "", "", exception.Status, exception.Message));
        }

        await File.WriteAllTextAsync(path, csv.ToString(), new UTF8Encoding(false));
    }

    private static string CsvField(string value) =>
        $"\"{value.Replace("\"", "\"\"", StringComparison.Ordinal)}\"";

    private static string CsvRow(params string[] fields) =>
        string.Join(',', fields.Select(CsvField)) + Environment.NewLine;

    private static void PrintSummary(PreflightReport report, string reportDirectory)
    {
        Console.WriteLine($"Source: {report.SourceDatabase}");
        Console.WriteLine($"Target: {report.TargetDatabase}");
        Console.WriteLine($"Expected target: {report.ExpectedTargetDatabase}");
        Console.WriteLine($"Source table counts checked: {report.SourceCounts.Count}");
        Console.WriteLine($"Target business tables checked: {report.TargetBusinessCounts.Count}");
        Console.WriteLine($"Preflight blockers: {report.Blockers.Count}");
        Console.WriteLine($"Report artifacts: {reportDirectory}");
        foreach (var blocker in report.Blockers)
        {
            Console.WriteLine($"Blocker: {blocker}");
        }
    }

    private static void VerifyFifoReconstruction()
    {
        var allocations = ScheduleFifoReconstructor.Reconstruct(
            [
                new(1, 100, 25),
                new(2, 100, 25),
            ],
            [new(150, 40)],
            sourceOutstandingPrincipalMinorUnits: 50);
        if (allocations[0] != new SchedulePaidAllocation(1, 100, 25) ||
            allocations[1] != new SchedulePaidAllocation(2, 50, 15))
        {
            throw new InvalidOperationException("Offline FIFO reconstruction check failed.");
        }

        try
        {
            _ = ScheduleFifoReconstructor.Reconstruct(
                [new(1, 100, 25)],
                [new(150, 40)],
                sourceOutstandingPrincipalMinorUnits: 0);
        }
        catch (InvalidOperationException)
        {
            return;
        }

        throw new InvalidOperationException("Offline invalid-balance check failed.");
    }

    private static void VerifyExpectedTargetDatabaseGuard()
    {
        var defaultApplyRejected = RejectsApplyTarget(DefaultExpectedTargetDatabase);
        var arbitraryTargetRejected = RejectsTarget("arbitrary_database");
        var rehearsalOptions = RunOptions.Parse(
            ["--apply", "--target-database-name", RehearsalTargetDatabase]);
        if (!defaultApplyRejected ||
            !arbitraryTargetRejected ||
            !TargetDatabaseMatches(RehearsalTargetDatabase, RehearsalTargetDatabase) ||
            TargetDatabaseMatches(DefaultExpectedTargetDatabase, RehearsalTargetDatabase) ||
            rehearsalOptions.ExpectedTargetDatabase != RehearsalTargetDatabase)
        {
            throw new InvalidOperationException("Offline expected-target allowlist check failed.");
        }
    }

    private static bool TargetDatabaseMatches(string actualDatabase, string expectedDatabase) =>
        PermittedTargetDatabases.Contains(expectedDatabase) &&
        string.Equals(actualDatabase, expectedDatabase, StringComparison.Ordinal);

    private static bool RejectsApplyTarget(string targetDatabase)
    {
        try
        {
            _ = RunOptions.Parse(["--apply", "--target-database-name", targetDatabase]);
            return false;
        }
        catch (ArgumentException)
        {
            return true;
        }
    }

    private static bool RejectsTarget(string targetDatabase)
    {
        try
        {
            _ = RunOptions.Parse(["--target-database-name", targetDatabase]);
            return false;
        }
        catch (ArgumentException)
        {
            return true;
        }
    }
}

internal sealed class PreflightReport(DateTimeOffset generatedAt)
{
    public DateTimeOffset GeneratedAt { get; } = generatedAt;
    public string SourceDatabase { get; set; } = "";
    public string TargetDatabase { get; set; } = "";
    public string ExpectedTargetDatabase { get; set; } = Program.DefaultExpectedTargetDatabase;
    public Dictionary<string, long> SourceCounts { get; set; } = new(StringComparer.Ordinal);
    public Dictionary<string, long> TargetBusinessCounts { get; set; } = new(StringComparer.Ordinal);
    public Dictionary<string, long> TargetConfigurationCounts { get; set; } = new(StringComparer.Ordinal);
    public HashSet<string> SourceTableNamesFound { get; set; } = new(StringComparer.Ordinal);
    public LegacyEvidence Evidence { get; set; } = LegacyEvidence.Known;
    public List<ImportMapping> Mappings { get; set; } = [];
    public List<string> Blockers { get; } = [];
    public List<ImportException> Exceptions { get; set; } = [];
    public List<LoanReconciliationEvidence> LoanReconciliations { get; set; } = [];
    public bool HasBlockers => Blockers.Count > 0;
}

internal sealed record ImportException(string Status, string Message, string? SourceId = null);
internal sealed record LoanReconciliationEvidence(
    string LoanNumber,
    string SourceLoanId,
    string ProductMapping,
    long PrincipalMinorUnits,
    long OutstandingPrincipalMinorUnits,
    long JournalPrincipalCreditsMinorUnits,
    long JournalInterestCreditsMinorUnits,
    long HistoricalFeeCreditsMinorUnits,
    long SchedulePrincipalDueMinorUnits,
    long ScheduleInterestDueMinorUnits)
{
    public bool PrincipalReconciles =>
        OutstandingPrincipalMinorUnits + JournalPrincipalCreditsMinorUnits == PrincipalMinorUnits &&
        SchedulePrincipalDueMinorUnits == PrincipalMinorUnits;
    public bool InterestCreditsFitSchedule =>
        JournalInterestCreditsMinorUnits <= ScheduleInterestDueMinorUnits;
    public long ScheduleInterestRemainingMinorUnits =>
        ScheduleInterestDueMinorUnits - JournalInterestCreditsMinorUnits;
}
internal sealed record ImportMapping(
    string Entity,
    string SourceId,
    string TargetId,
    string Status,
    string Details);

internal sealed record LegacyEvidence(
    string SourceSessionTimezone,
    string OrganisationTimezone,
    string UtcOffset,
    LegacyBranchEvidence Branch,
    IReadOnlyList<LegacyScheduleEvidence> WeeklySchedule,
    int ProductCount,
    int GeneralLedgerCount,
    int PostableLedgerCount,
    IReadOnlyList<string> JournalPostableCodes,
    IReadOnlyList<string> ExactTargetLedgerCodes,
    IReadOnlyList<string> GroupOnlyFixtureCodes,
    IReadOnlyList<string> TargetCurrentFeeInterestCodes,
    string ExactProductLoan,
    string NullProductLoanMapping,
    string PenaltyDisposition,
    string SchedulePaidAmountDisposition,
    string TargetBaseline,
    string TransactionStatusEvidence,
    string ScheduleStatusEvidence,
    string JournalImportDisposition,
    string ManagementFeeBehavior,
    string PenaltyBehavior,
    string OpeningPairIdsStatus,
    string PerLoanReconciliationStatus)
{
    public static LegacyEvidence Known { get; } = new(
        "Africa/Nairobi",
        "Africa/Dar_es_Salaam",
        "UTC+03",
        new LegacyBranchEvidence("MWZ", IsDefault: true, IsOpen: true, NumberOfEmployees: 12),
        [
            new(1, "Monday", "08:00", "17:00", IsOpen: true),
            new(2, "Tuesday", "08:00", "17:00", IsOpen: true),
            new(3, "Wednesday", "08:00", "17:00", IsOpen: true),
            new(4, "Thursday", "08:00", "17:00", IsOpen: true),
            new(5, "Friday", "08:00", "17:00", IsOpen: true),
            new(6, "Saturday", "08:00", "13:00", IsOpen: true),
            new(7, "Sunday", null, null, IsOpen: false),
        ],
        ProductCount: 5,
        GeneralLedgerCount: 137,
        PostableLedgerCount: 94,
        JournalPostableCodes: ["1002", "1010", "1201", "1205", "4001", "4101"],
        ExactTargetLedgerCodes: ["1002", "1201", "1205", "4001", "4101"],
        GroupOnlyFixtureCodes: ["1", "2", "3", "4", "5", "1000"],
        TargetCurrentFeeInterestCodes: ["4001", "4002", "4003", "4004", "4005"],
        ExactProductLoan: "Loan 000001 maps by source product FK to STAFF LOAN.",
        NullProductLoanMapping: "Loan 000002 and its application map to current ASSET FINANCING, inferred from 1201/4001 journal evidence.",
        PenaltyDisposition: "Keep global 50bp LOAN_PENALTY and income code 4104 unmapped; cadence and receivable debit are undefined.",
        SchedulePaidAmountDisposition: "Reconstruct FIFO from posted journal principal/interest splits; fail if schedule or loan balances do not reconcile.",
        TargetBaseline: "Target starts with 0 branches, 0 membership policies, 0 OrganisationSettings, 0 product charges, 0 PenaltyPostingSettings, 5 products, 38 COA groups and 94 ledgers. Existing product/fee/interest mappings are immutable.",
        TransactionStatusEvidence: "15 transactions: 14 APPROVED/POSTED and 1 SUBMITTED/FAILED without a journal; approvedByUserId is NULL on posted source transactions.",
        ScheduleStatusEvidence: "24 source schedule rows all have PaidMinor=0; one PAID and two PARTIAL status values are not trusted as paid amount evidence.",
        JournalImportDisposition: "Import 14 transaction-linked posted journals and 5 additional postable non-transaction journals with deterministic historical transaction wrappers; exclude the exact net-zero opening fixture/reversal pair.",
        ManagementFeeBehavior: "Observed aimscams-source/apps/api/src/transactions/transactions.service.ts hardcodes disbursement feeMinor = principalMinor * 500 / 10000 (5%); fallback income lookup uses active LOAN MANAGEMENT FEE. Historical 0bp product setting is contradicted by observed runtime behavior and journal evidence.",
        PenaltyBehavior: "Observed repayment flow posts penaltyMinor, but the service contains no assignment/calculation for penaltyMinor. The 50bp global config is not active in this observed transaction path; keep target auto-penalty disabled because cadence and debit receivable mapping are undefined.",
        OpeningPairIdsStatus: "Opening fixture aaa66dc0-f4af-4366-bea5-7e82f0fab6c1 and exact reversal 137ebf2f-e79c-465f-9be1-99692a7dfb44 are listed separately in the exception report.",
        PerLoanReconciliationStatus: "Per-loan aggregate totals are included and principal equations pass; per-installment FIFO allocation still requires row-level schedule data.");
}

internal sealed record LegacyBranchEvidence(
    string Code,
    bool IsDefault,
    bool IsOpen,
    int NumberOfEmployees);

internal sealed record LegacyScheduleEvidence(
    int Day,
    string Label,
    string? OpensAt,
    string? ClosesAt,
    bool IsOpen);

internal sealed record ScheduleInstallmentInput(
    int Sequence,
    long PrincipalDueMinorUnits,
    long InterestDueMinorUnits);

internal sealed record JournalComponentSplit(long PrincipalMinorUnits, long InterestMinorUnits);

internal sealed record SchedulePaidAllocation(
    int Sequence,
    long PrincipalPaidMinorUnits,
    long InterestPaidMinorUnits);

internal static class ScheduleFifoReconstructor
{
    public static IReadOnlyList<SchedulePaidAllocation> Reconstruct(
        IReadOnlyList<ScheduleInstallmentInput> installments,
        IReadOnlyList<JournalComponentSplit> postedComponents,
        long sourceOutstandingPrincipalMinorUnits)
    {
        if (installments.Count == 0 || installments.Any(item =>
                item.Sequence <= 0 ||
                item.PrincipalDueMinorUnits < 0 ||
                item.InterestDueMinorUnits < 0))
        {
            throw new InvalidOperationException("Schedule installments contain invalid amounts or sequence.");
        }

        if (sourceOutstandingPrincipalMinorUnits < 0 ||
            postedComponents.Any(item => item.PrincipalMinorUnits < 0 || item.InterestMinorUnits < 0))
        {
            throw new InvalidOperationException("Source outstanding or journal components are negative.");
        }

        var ordered = installments.OrderBy(item => item.Sequence).ToArray();
        if (ordered.Select(item => item.Sequence).Distinct().Count() != ordered.Length)
        {
            throw new InvalidOperationException("Schedule sequence values are not unique.");
        }

        var principalPaid = postedComponents.Sum(item => item.PrincipalMinorUnits);
        var interestPaid = postedComponents.Sum(item => item.InterestMinorUnits);
        var scheduledPrincipal = ordered.Sum(item => item.PrincipalDueMinorUnits);
        if (scheduledPrincipal - principalPaid != sourceOutstandingPrincipalMinorUnits)
        {
            throw new InvalidOperationException(
                $"Principal reconciliation failed: scheduled due {scheduledPrincipal}, journal paid {principalPaid}, source outstanding {sourceOutstandingPrincipalMinorUnits}.");
        }

        if (principalPaid > scheduledPrincipal ||
            interestPaid > ordered.Sum(item => item.InterestDueMinorUnits))
        {
            throw new InvalidOperationException("Journal components exceed the available schedule due amounts.");
        }

        var remainingPrincipal = principalPaid;
        var remainingInterest = interestPaid;
        var allocations = new List<SchedulePaidAllocation>(ordered.Length);
        foreach (var installment in ordered)
        {
            var principalAllocation = Math.Min(installment.PrincipalDueMinorUnits, remainingPrincipal);
            var interestAllocation = Math.Min(installment.InterestDueMinorUnits, remainingInterest);
            remainingPrincipal -= principalAllocation;
            remainingInterest -= interestAllocation;
            allocations.Add(new SchedulePaidAllocation(
                installment.Sequence,
                principalAllocation,
                interestAllocation));
        }

        if (remainingPrincipal != 0 || remainingInterest != 0)
        {
            throw new InvalidOperationException("Journal components could not be fully allocated to the schedule.");
        }

        return allocations;
    }
}

internal sealed record RunOptions(
    bool Apply,
    bool SelfTest,
    string ReportDirectory,
    string ExpectedTargetDatabase)
{
    public static RunOptions Parse(string[] args)
    {
        var apply = false;
        var selfTest = false;
        var reportDirectory = Path.Combine(AppContext.BaseDirectory, "artifacts");
        var expectedTargetDatabase =
            Environment.GetEnvironmentVariable("EXPECTED_TARGET_DATABASE") ??
            Program.DefaultExpectedTargetDatabase;
        for (var index = 0; index < args.Length; index++)
        {
            switch (args[index])
            {
                case "--apply":
                    apply = true;
                    break;
                case "--self-test":
                    selfTest = true;
                    break;
                case "--report-dir" when index + 1 < args.Length:
                    reportDirectory = args[++index];
                    break;
                case "--target-database-name" when index + 1 < args.Length:
                    expectedTargetDatabase = args[++index];
                    break;
                case "--dry-run":
                    break;
                default:
                    throw new ArgumentException($"Unsupported argument: {args[index]}");
            }
        }

        if (apply && selfTest)
        {
            throw new ArgumentException("--apply cannot be combined with --self-test.");
        }

        if (!Program.PermittedTargetDatabases.Contains(expectedTargetDatabase))
        {
            throw new ArgumentException(
                $"Expected target database must be one of: {string.Join(", ", Program.PermittedTargetDatabases)}.");
        }

        if (apply && !string.Equals(
                expectedTargetDatabase,
                Program.RehearsalTargetDatabase,
                StringComparison.Ordinal))
        {
            throw new ArgumentException(
                $"Apply is permitted only for the restored rehearsal clone '{Program.RehearsalTargetDatabase}'.");
        }

        return new RunOptions(apply, selfTest, reportDirectory, expectedTargetDatabase);
    }
}
