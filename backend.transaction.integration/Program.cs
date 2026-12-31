using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Npgsql;
using System.Text;

if (Environment.GetEnvironmentVariable("GITHUB_ACTIONS") != "true" ||
    Environment.GetEnvironmentVariable("CI") != "true")
{
    throw new InvalidOperationException(
        "Transaction integration is restricted to disposable GitHub Actions databases.");
}

var adminConnectionString = Environment.GetEnvironmentVariable("CAMS_TEST_ADMIN")
    ?? throw new InvalidOperationException("CAMS_TEST_ADMIN is required.");
var connectionBuilder = new NpgsqlConnectionStringBuilder(adminConnectionString);
if (connectionBuilder.Database != "aimscams_enterprise_test" ||
    (connectionBuilder.Host != "127.0.0.1" && connectionBuilder.Host != "localhost") ||
    connectionBuilder.Port != 5432)
{
    throw new InvalidOperationException(
        "Transaction integration requires the local disposable enterprise test database.");
}

var schema = "transaction_check_" + Guid.NewGuid().ToString("N");
await using (var connection = new NpgsqlConnection(adminConnectionString))
{
    await connection.OpenAsync();
    await using var command = connection.CreateCommand();
    command.CommandText = $"CREATE SCHEMA \"{schema}\"";
    await command.ExecuteNonQueryAsync();
}

connectionBuilder.SearchPath = schema;
Exception? harnessFailure = null;
try
{
    await using (var migrationDb = new EnterpriseDbContext(
        new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql(connectionBuilder.ConnectionString)
            .Options))
    {
        await migrationDb.Database.MigrateAsync();
    }

    await TransactionHarness.RunAsync(connectionBuilder.ConnectionString);
    Console.WriteLine("PASS: PostgreSQL transaction integration harness completed.");
}
catch (Exception error)
{
    harnessFailure = error;
    throw;
}
finally
{
    try
    {
        await using var connection = new NpgsqlConnection(adminConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = $"DROP SCHEMA \"{schema}\" CASCADE";
        await command.ExecuteNonQueryAsync();
    }
    catch (Exception cleanupError)
    {
        Console.Error.WriteLine($"Schema cleanup failed: {cleanupError.Message}");
        if (harnessFailure is null) throw;
    }
}

internal static class TransactionHarness
{
    public static async Task RunAsync(string connectionString)
    {
        await VerifyLifecycleAsync(connectionString);
        await VerifyNumberingAsync(connectionString);
        await VerifyConcurrentNumberingAsync(connectionString);
        await VerifyPostedApprovalConflictAsync(connectionString);
        await VerifySelfApprovalDenialAsync(connectionString);
        await VerifyReversalAsync(connectionString);
        await VerifyBranchScopeDenialAsync(connectionString);
        await VerifyIdempotencyAsync(connectionString);
        await VerifyConcurrencyTokenAsync(connectionString);
        await VerifyImportAsync(connectionString);
    }

    private static async Task VerifyLifecycleAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "lifecycle");
        var draftSource = Unique(fixture, "LIFECYCLE-DRAFT");
        Guid draftId;

        await using (var db = CreateDb(connectionString))
        {
            var created = await Posting(db).CreateAsync(
                fixture.MakerScope, fixture.MainBranchId, Request(fixture, draftSource), default);
            Require(created.Transaction is not null && created.StatusCode == 200,
                $"Draft creation failed for {draftSource}: {created.Error}");
            draftId = created.Transaction!.Id;
        }

        await using (var db = CreateDb(connectionString))
        {
            var stored = await GetTransactionAsync(db, draftId);
            Require(stored.Status == TransactionStatus.Draft, $"Draft status was {stored.Status}.");
            Require(!await db.JournalEntries.AnyAsync(entry => entry.TransactionId == draftId),
                "A draft transaction created a journal entry.");
            Require(!await db.TransactionApprovals.AnyAsync(approval => approval.TransactionId == draftId),
                "A draft transaction created an approval record.");
            Require(!await db.LedgerBalances.AnyAsync(balance => balance.InstitutionId == fixture.InstitutionId),
                "A draft transaction created a ledger balance.");
        }

        var rejectedSource = Unique(fixture, "LIFECYCLE-REJECT");
        var rejectedId = await CreateAndSubmitAsync(connectionString, fixture, rejectedSource);
        await using (var db = CreateDb(connectionString))
        {
            var pending = await GetTransactionAsync(db, rejectedId);
            Require(pending.Status == TransactionStatus.PendingApproval,
                $"Submitted rejectable transaction status was {pending.Status}.");
            Require(!await db.JournalEntries.AnyAsync(entry => entry.TransactionId == rejectedId),
                "A submitted transaction created a journal before approval.");
        }

        var rejectionReason = "Synthetic rejection for PostgreSQL verification.";
        await using (var db = CreateDb(connectionString))
        {
            var rejected = await Posting(db).RejectAsync(
                fixture.CheckerScope, rejectedId, rejectionReason, default);
            Require(rejected.Transaction is not null && rejected.StatusCode == 200,
                $"Rejection failed: {rejected.Error}");
        }

        await using (var db = CreateDb(connectionString))
        {
            var stored = await GetTransactionAsync(db, rejectedId);
            Require(stored.Status == TransactionStatus.Rejected, $"Rejected status was {stored.Status}.");
            Require(stored.CheckerUserId == fixture.CheckerId, "Rejection did not record the checker.");
            Require(await db.TransactionApprovals.AnyAsync(approval =>
                    approval.TransactionId == rejectedId &&
                    approval.Decision == "REJECTED" &&
                    approval.Reason == rejectionReason &&
                    approval.ActorUserId == fixture.CheckerId),
                "The rejection decision was not persisted.");
            Require(!await db.JournalEntries.AnyAsync(entry => entry.TransactionId == rejectedId),
                "A rejected transaction created a journal entry.");
            Require(!await db.LedgerBalances.AnyAsync(balance => balance.InstitutionId == fixture.InstitutionId),
                "A rejected transaction created a ledger balance.");
        }

        var approvedSource = Unique(fixture, "LIFECYCLE-APPROVE");
        var approvedId = await CreateAndSubmitAsync(connectionString, fixture, approvedSource);
        var approved = await ApproveAsync(connectionString, fixture, approvedId, "Synthetic approval for PostgreSQL verification.");
        Require(approved.Transaction is not null && approved.StatusCode == 200,
            $"Approval failed: {approved.Error}");

        await using (var db = CreateDb(connectionString))
        {
            var stored = await GetTransactionAsync(db, approvedId);
            Require(stored.Status == TransactionStatus.Posted, $"Posted status was {stored.Status}.");
            Require(stored.CheckerUserId == fixture.CheckerId, "Posting did not record the checker.");
            Require(stored.PostedAt is not null, "Posting did not record a posted timestamp.");

            var entries = await db.JournalEntries
                .Where(entry => entry.TransactionId == approvedId)
                .ToListAsync();
            Require(entries.Count == 1, $"Expected one journal entry, found {entries.Count}.");
            Require(entries[0].TotalDebitMinorUnits == 10_000 &&
                    entries[0].TotalCreditMinorUnits == 10_000,
                "Journal entry totals were not balanced at 10,000 minor units.");

            var lines = await JournalLinesAsync(db, approvedId);
            Require(lines.Count == 2, $"Expected two journal lines, found {lines.Count}.");
            Require(lines.Sum(line => line.DebitMinorUnits) == 10_000 &&
                    lines.Sum(line => line.CreditMinorUnits) == 10_000,
                "Journal lines were not balanced at 10,000 minor units.");

            var balances = await db.LedgerBalances
                .Where(balance => balance.InstitutionId == fixture.InstitutionId)
                .ToListAsync();
            Require(balances.Count == 2, $"Expected two ledger balances, found {balances.Count}.");
            Require(balances.Any(balance => balance.LedgerId == fixture.DebitLedgerId &&
                    balance.DebitMinorUnits == 10_000 && balance.CreditMinorUnits == 0),
                "Debit ledger balance was not persisted.");
            Require(balances.Any(balance => balance.LedgerId == fixture.CreditLedgerId &&
                    balance.DebitMinorUnits == 0 && balance.CreditMinorUnits == 10_000),
                "Credit ledger balance was not persisted.");
            Require((await Posting(db).GetReconciliationAsync(fixture.InstitutionId, default))
                    .All(balance => balance.VarianceMinorUnits == 0),
                "Reconciliation variance was not zero after posting.");
            Require(await db.TransactionApprovals.AnyAsync(approval =>
                    approval.TransactionId == approvedId && approval.Decision == "APPROVED"),
                "The approval decision was not persisted.");
        }

        Console.WriteLine("PASS: Draft/submit/approve/reject verified against PostgreSQL.");
    }

    private static async Task VerifyNumberingAsync(string connectionString)
    {
        await using (var modelDb = CreateDb(connectionString))
        {
            var transactionType = modelDb.Model.FindEntityType(typeof(FinancialTransaction))
                ?? throw new InvalidOperationException("FinancialTransaction is missing from the EF model.");
            var transactionIndex = transactionType.GetIndexes().SingleOrDefault(index =>
                index.Properties.Select(property => property.Name)
                    .SequenceEqual(new[] { nameof(FinancialTransaction.InstitutionId), nameof(FinancialTransaction.Number) }));
            Require(transactionIndex is not null && transactionIndex.IsUnique,
                "FinancialTransaction institution/number index is missing or not unique.");

            var journalType = modelDb.Model.FindEntityType(typeof(JournalEntry))
                ?? throw new InvalidOperationException("JournalEntry is missing from the EF model.");
            var journalIndex = journalType.GetIndexes().SingleOrDefault(index =>
                index.Properties.Select(property => property.Name)
                    .SequenceEqual(new[] { nameof(JournalEntry.InstitutionId), nameof(JournalEntry.Number) }));
            Require(journalIndex is not null && journalIndex.IsUnique,
                "JournalEntry institution/number index is missing or not unique.");
        }

        var fixture = await NewFixtureAsync(connectionString, "numbering");
        var firstSource = Unique(fixture, "NUMBER-FIRST");
        var secondSource = Unique(fixture, "NUMBER-SECOND");
        var firstId = await CreateAndSubmitAsync(connectionString, fixture, firstSource);
        var secondId = await CreateAndSubmitAsync(connectionString, fixture, secondSource);

        string firstNumber;
        string secondNumber;
        await using (var db = CreateDb(connectionString))
        {
            var transactions = await db.FinancialTransactions
                .Where(transaction => transaction.InstitutionId == fixture.InstitutionId)
                .OrderBy(transaction => transaction.Number)
                .ToListAsync();
            Require(transactions.Count == 2, $"Expected two numbering fixtures, found {transactions.Count}.");
            firstNumber = transactions[0].Number;
            secondNumber = transactions[1].Number;
            Require(firstNumber == "000001" && secondNumber == "000002",
                $"Transaction numbers were {firstNumber} and {secondNumber} instead of 000001 and 000002.");
        }

        Require((await ApproveAsync(connectionString, fixture, firstId, "First numbering synthetic approval.")).StatusCode == 200,
            "First numbering approval failed.");
        Require((await ApproveAsync(connectionString, fixture, secondId, "Second numbering synthetic approval.")).StatusCode == 200,
            "Second numbering approval failed.");

        FinancialTransaction transactionTemplate;
        JournalEntry journalTemplate;
        await using (var verify = CreateDb(connectionString))
        {
            var journalNumbers = await verify.JournalEntries
                .Where(entry => entry.InstitutionId == fixture.InstitutionId)
                .OrderBy(entry => entry.Number)
                .Select(entry => entry.Number)
                .ToListAsync();
            Require(journalNumbers.SequenceEqual(new[] { "30953200000001", "30953200000002" }),
                $"Journal numbers were {string.Join(", ", journalNumbers)} instead of 30953200000001 and 30953200000002.");
            transactionTemplate = await verify.FinancialTransactions
                .AsNoTracking()
                .SingleAsync(transaction => transaction.Id == firstId);
            journalTemplate = await verify.JournalEntries
                .AsNoTracking()
                .SingleAsync(entry => entry.TransactionId == firstId);
        }

        await using (var db = CreateDb(connectionString))
        {
            db.FinancialTransactions.Add(new FinancialTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = fixture.InstitutionId,
                BranchId = transactionTemplate.BranchId,
                Number = transactionTemplate.Number,
                Type = transactionTemplate.Type,
                Category = transactionTemplate.Category,
                Status = transactionTemplate.Status,
                AmountMinorUnits = transactionTemplate.AmountMinorUnits,
                Currency = transactionTemplate.Currency,
                FeeMinorUnits = transactionTemplate.FeeMinorUnits,
                TaxMinorUnits = transactionTemplate.TaxMinorUnits,
                Reference = Unique(fixture, "COLLISION-REFERENCE"),
                Narration = "Synthetic duplicate transaction number collision.",
                ValueDate = transactionTemplate.ValueDate,
                SourceReference = Unique(fixture, "COLLISION-SOURCE"),
                IdempotencyKey = Unique(fixture, "COLLISION-IDEMPOTENCY"),
                RequestFingerprint = "synthetic-collision-fingerprint",
                LinesJson = transactionTemplate.LinesJson,
                MakerUserId = fixture.MakerId,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            });
            var rejected = false;
            try
            {
                await db.SaveChangesAsync();
            }
            catch (DbUpdateException error)
            {
                RequireUniqueViolation(error, "Duplicate transaction number");
                rejected = true;
            }
            Require(rejected, "A duplicate transaction number was accepted by PostgreSQL.");
        }

        await using (var db = CreateDb(connectionString))
        {
            db.JournalEntries.Add(new JournalEntry
            {
                Id = Guid.NewGuid(),
                InstitutionId = fixture.InstitutionId,
                TransactionId = secondId,
                Number = journalTemplate.Number,
                PostingDate = journalTemplate.PostingDate,
                ValueDate = journalTemplate.ValueDate,
                Currency = journalTemplate.Currency,
                TotalDebitMinorUnits = journalTemplate.TotalDebitMinorUnits,
                TotalCreditMinorUnits = journalTemplate.TotalCreditMinorUnits,
                ActorUserId = fixture.CheckerId,
                CreatedAt = DateTimeOffset.UtcNow
            });
            var rejected = false;
            try
            {
                await db.SaveChangesAsync();
            }
            catch (DbUpdateException error)
            {
                RequireUniqueViolation(error, "Duplicate journal number");
                rejected = true;
            }
            Require(rejected, "A duplicate journal number was accepted by PostgreSQL.");
        }

        Console.WriteLine("PASS: Transaction and journal numbering uniqueness verified against PostgreSQL.");
    }

    private static async Task VerifyConcurrentNumberingAsync(string connectionString)
    {
        const int attempts = 8;
        var fixture = await NewFixtureAsync(connectionString, "concurrent-numbering");

        var tasks = Enumerable.Range(0, attempts).Select(async index =>
        {
            await using var db = CreateDb(connectionString);
            try
            {
                var created = await Posting(db).CreateAsync(
                    fixture.MakerScope,
                    fixture.MainBranchId,
                    Request(fixture, Unique(fixture, $"CONCURRENT-{index}")),
                    default);
                return (Number: created.Transaction?.Number, Failure: (string?)null);
            }
            catch (DbUpdateException error)
            {
                return (
                    Number: (string?)null,
                    Failure: (string?)(error.InnerException as PostgresException)?.SqlState);
            }
        }).ToArray();

        var outcomes = await Task.WhenAll(tasks);
        var accepted = outcomes
            .Where(outcome => outcome.Number is not null)
            .Select(outcome => outcome.Number!)
            .ToList();
        var rejected = outcomes.Where(outcome => outcome.Number is null).ToList();

        Require(accepted.Count > 0, "No concurrent transaction-number allocation succeeded.");
        Require(rejected.All(outcome => outcome.Failure == "23505"),
            "A concurrent allocation failed for a reason other than a PostgreSQL unique violation.");
        Require(accepted.Distinct().Count() == accepted.Count,
            "Two concurrent allocations returned the same transaction number.");

        await using var verify = CreateDb(connectionString);
        var persistedNumbers = await verify.FinancialTransactions
            .Where(transaction => transaction.InstitutionId == fixture.InstitutionId)
            .OrderBy(transaction => transaction.Number)
            .Select(transaction => transaction.Number)
            .ToListAsync();
        Require(persistedNumbers.Count == accepted.Count,
            $"Concurrent allocation persisted {persistedNumbers.Count} transactions but returned {accepted.Count} successes.");
        Require(persistedNumbers.Distinct().Count() == persistedNumbers.Count,
            "PostgreSQL persisted duplicate transaction numbers under concurrent allocation.");
        Require(persistedNumbers.SequenceEqual(accepted.OrderBy(number => number)),
            "Persisted concurrent transaction numbers did not match the accepted numbers.");
        Require(!await verify.JournalEntries.AnyAsync(entry => entry.InstitutionId == fixture.InstitutionId),
            "Concurrent draft allocation created a journal entry.");

        Console.WriteLine(
            $"PASS: {attempts} simultaneous transaction-number allocations produced no duplicate numbers " +
            $"against PostgreSQL ({accepted.Count} accepted, {rejected.Count} unique-constraint rejections).");
    }

    private static async Task VerifyPostedApprovalConflictAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "posted-conflict");
        var id = await CreateAndSubmitAsync(connectionString, fixture, Unique(fixture, "POSTED-CONFLICT"));
        var firstApproval = await ApproveAsync(connectionString, fixture, id, "First synthetic approval.");
        Require(firstApproval.Transaction is not null && firstApproval.StatusCode == 200,
            $"Initial approval failed: {firstApproval.Error}");
        DateTimeOffset? postedAt;
        Guid? checkerId;
        // Compare persisted values from two fresh reads. PostgreSQL timestamptz has
        // microsecond precision while TimeProvider.System produces 100ns ticks, so an
        // in-memory value will not compare equal to its database round-tripped form.
        await using (var initialDb = CreateDb(connectionString))
        {
            var initial = await GetTransactionAsync(initialDb, id);
            postedAt = initial.PostedAt;
            checkerId = initial.CheckerUserId;
        }

        var duplicate = await ApproveAsync(connectionString, fixture, id, "Duplicate synthetic approval.");
        Require(duplicate.StatusCode == 409,
            $"Approving a posted transaction returned {duplicate.StatusCode} instead of conflict.");

        await using var db = CreateDb(connectionString);
        var stored = await GetTransactionAsync(db, id);
        Require(stored.Status == TransactionStatus.Posted, "Conflict approval changed posted status.");
        Require(stored.CheckerUserId == checkerId, "Conflict approval changed the checker.");
        Require(stored.PostedAt == postedAt, "Conflict approval changed the posted timestamp.");
        Require(await db.JournalEntries.CountAsync(entry => entry.TransactionId == id) == 1,
            "Conflict approval created a second journal entry.");
        Require(await db.TransactionApprovals.CountAsync(approval => approval.TransactionId == id) == 1,
            "Conflict approval created a second successful approval.");
        Require(await db.AuditEvents.CountAsync(audit =>
                audit.Action == "transaction-approved" &&
                audit.EntityId == id.ToString() &&
                audit.Outcome == "success") == 1,
            "Expected exactly one successful approval audit event.");
        Require(await db.AuditEvents.CountAsync(audit =>
                audit.Action == "transaction-approved" &&
                audit.EntityId == id.ToString() &&
                audit.Outcome == "conflict") == 1,
            "Expected exactly one conflict approval audit event.");

        Console.WriteLine("PASS: Posted-approval conflict verified against PostgreSQL.");
    }

    private static async Task VerifySelfApprovalDenialAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "self-approval");
        var id = await CreateAndSubmitAsync(connectionString, fixture, Unique(fixture, "SELF-APPROVAL"));
        var makerApprovalScope = BranchScope.From(
            fixture.InstitutionId,
            fixture.MakerId,
            new[]
            {
                new AccessGrant(fixture.InstitutionId, fixture.MainBranchId, TransactionPermissions.Approve, false)
            });

        var result = await ApproveAsync(
            connectionString, fixture, id, "Synthetic maker self-approval attempt.", makerApprovalScope);
        Require(result.StatusCode == 403,
            $"Maker self-approval returned {result.StatusCode} instead of denial.");

        await using var db = CreateDb(connectionString);
        var stored = await GetTransactionAsync(db, id);
        Require(stored.Status == TransactionStatus.PendingApproval,
            "Denied self-approval changed the transaction status.");
        Require(!await db.JournalEntries.AnyAsync(entry => entry.TransactionId == id),
            "Denied self-approval created a journal entry.");
        Require(!await db.TransactionApprovals.AnyAsync(approval => approval.TransactionId == id),
            "Denied self-approval created an approval record.");
        Require(await db.AuditEvents.AnyAsync(audit =>
                audit.Action == "transaction-approved" &&
                audit.Outcome == "denied" &&
                audit.EntityId == id.ToString()),
            "Denied self-approval did not produce a denied audit event.");

        Console.WriteLine("PASS: Maker self-approval denial verified against PostgreSQL.");
    }

    private static async Task VerifyReversalAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "reversal");
        Require(fixture.CheckerId != fixture.MakerId, "Reversal checker must differ from the maker.");
        var originalId = await CreateAndSubmitAsync(connectionString, fixture, Unique(fixture, "REVERSAL-SOURCE"));
        var posted = await ApproveAsync(connectionString, fixture, originalId, "Synthetic original approval.");
        Require(posted.Transaction is not null && posted.StatusCode == 200,
            $"Original approval failed: {posted.Error}");

        var reversalReason = "Synthetic reversal requested after PostgreSQL approval.";
        var reversalKey = $"rev-{Unique(fixture, "REVERSAL-KEY")}";
        Guid reversalId;

        await using (var db = CreateDb(connectionString))
        {
            var requested = await Posting(db).ReverseAsync(
                fixture.MakerScope, originalId, reversalReason, reversalKey, default);
            Require(requested.Transaction is not null && requested.StatusCode == 200,
                $"Reversal request failed: {requested.Error}");
            reversalId = requested.Transaction!.Id;
            Require(requested.Transaction.Status == TransactionStatus.PendingApproval,
                "Reversal request was not pending approval.");
            Require(requested.Transaction.ReversalOfId == originalId,
                "Reversal request did not point to the original transaction.");
            Require(requested.Transaction.CheckerUserId is null,
                "Reversal request already had a checker.");
            Require(requested.Transaction.PostedAt is null,
                "Reversal request already had a posted timestamp.");
        }

        await using (var db = CreateDb(connectionString))
        {
            var original = await GetTransactionAsync(db, originalId);
            Require(original.Status == TransactionStatus.Posted, "Reversal request changed the original status.");
            Require(original.ReversedById is null, "Reversal request marked the original as reversed.");
            Require(!await db.JournalEntries.AnyAsync(entry => entry.TransactionId == reversalId),
                "Reversal request created a journal entry.");
        }

        await using (var db = CreateDb(connectionString))
        {
            var secondRequest = await Posting(db).ReverseAsync(
                fixture.MakerScope, originalId, "Second synthetic reversal request.",
                $"{reversalKey}-second", default);
            Require(secondRequest.StatusCode == 409,
                $"Second reversal request returned {secondRequest.StatusCode} instead of conflict.");
            Require(await db.FinancialTransactions.CountAsync(transaction =>
                    transaction.ReversalOfId == originalId) == 1,
                "Second reversal request created a duplicate reversal.");
            Require(await db.JournalEntries.CountAsync(entry => entry.TransactionId == originalId) == 1,
                "Second reversal request changed the original journal.");
        }

        var reversalApproval = await ApproveAsync(
            connectionString, fixture, reversalId, "Synthetic reversal approval by separate checker.");
        Require(reversalApproval.Transaction is not null && reversalApproval.StatusCode == 200,
            $"Reversal approval failed: {reversalApproval.Error}");

        await using (var db = CreateDb(connectionString))
        {
            var original = await GetTransactionAsync(db, originalId);
            var reversal = await GetTransactionAsync(db, reversalId);
            Require(original.Status == TransactionStatus.Reversed, $"Original status was {original.Status}.");
            Require(original.ReversedById == reversalId, "Original did not point to its reversal.");
            Require(reversal.Status == TransactionStatus.Posted, $"Reversal status was {reversal.Status}.");
            Require(await db.TransactionApprovals.AnyAsync(approval =>
                    approval.TransactionId == reversalId && approval.Decision == "REVERSED"),
                "Reversal decision was not persisted.");

            var entries = await db.JournalEntries
                .Where(entry => entry.TransactionId == originalId || entry.TransactionId == reversalId)
                .ToListAsync();
            Require(entries.Count == 2, $"Expected two journal entries, found {entries.Count}.");
            var entryById = entries.ToDictionary(entry => entry.Id);

            var lines = await JournalLinesAsync(db, originalId, reversalId);
            Require(lines.Count == 4, $"Expected four journal lines, found {lines.Count}.");
            var originalLines = lines
                .Where(line => entryById[line.JournalEntryId].TransactionId == originalId)
                .ToDictionary(line => line.LedgerCode);
            var reversalLines = lines
                .Where(line => entryById[line.JournalEntryId].TransactionId == reversalId)
                .ToDictionary(line => line.LedgerCode);
            Require(originalLines["1000"].DebitMinorUnits == 10_000 &&
                    originalLines["1000"].CreditMinorUnits == 0,
                "Original cash line was not a 10,000 debit.");
            Require(reversalLines["1000"].DebitMinorUnits == 0 &&
                    reversalLines["1000"].CreditMinorUnits == 10_000,
                "Reversal cash line did not swap to a 10,000 credit.");
            Require(originalLines["2000"].CreditMinorUnits == 10_000 &&
                    originalLines["2000"].DebitMinorUnits == 0,
                "Original capital line was not a 10,000 credit.");
            Require(reversalLines["2000"].DebitMinorUnits == 10_000 &&
                    reversalLines["2000"].CreditMinorUnits == 0,
                "Reversal capital line did not swap to a 10,000 debit.");

            var balances = await db.LedgerBalances
                .Where(balance => balance.InstitutionId == fixture.InstitutionId)
                .ToListAsync();
            Require(balances.Count == 2, $"Expected two ledger balances, found {balances.Count}.");
            Require(balances.All(balance => balance.NetMinorUnits == 0),
                "Reversal did not net ledger balances to zero.");
            Require((await Posting(db).GetReconciliationAsync(fixture.InstitutionId, default))
                    .All(balance => balance.VarianceMinorUnits == 0),
                "Reconciliation variance was not zero after reversal.");
        }

        Console.WriteLine("PASS: Two-step reversal verified against PostgreSQL.");
    }

    private static async Task VerifyBranchScopeDenialAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "branch-scope");

        var deniedSource = Unique(fixture, "SCOPE-CREATE");
        await using (var db = CreateDb(connectionString))
        {
            var created = await Posting(db).CreateAsync(
                fixture.OtherScope, fixture.MainBranchId, Request(fixture, deniedSource), default);
            Require(created.StatusCode == 403,
                $"Cross-branch create returned {created.StatusCode} instead of denial.");
        }

        var pendingId = await CreateAndSubmitAsync(connectionString, fixture, Unique(fixture, "SCOPE-PENDING"));
        await using (var db = CreateDb(connectionString))
        {
            var approval = await Posting(db).ApproveAsync(
                fixture.OtherScope, pendingId, "Synthetic cross-branch approval.", default);
            Require(approval.StatusCode == 403,
                $"Cross-branch approval returned {approval.StatusCode} instead of denial.");
        }
        await using (var db = CreateDb(connectionString))
        {
            var rejection = await Posting(db).RejectAsync(
                fixture.OtherScope, pendingId, "Synthetic cross-branch rejection.", default);
            Require(rejection.StatusCode == 403,
                $"Cross-branch rejection returned {rejection.StatusCode} instead of denial.");
        }

        var postedId = await CreateAndSubmitAsync(connectionString, fixture, Unique(fixture, "SCOPE-POSTED"));
        var approved = await ApproveAsync(connectionString, fixture, postedId, "Synthetic in-branch approval.");
        Require(approved.StatusCode == 200, $"In-branch approval failed: {approved.Error}");
        await using (var db = CreateDb(connectionString))
        {
            var reversal = await Posting(db).ReverseAsync(
                fixture.OtherScope, postedId, "Synthetic cross-branch reversal.",
                $"rev-{Unique(fixture, "SCOPE-REVERSAL")}", default);
            Require(reversal.StatusCode == 403,
                $"Cross-branch reversal returned {reversal.StatusCode} instead of denial.");
        }

        await using var verify = CreateDb(connectionString);
        Require(!await verify.FinancialTransactions.AnyAsync(transaction =>
                transaction.SourceReference == deniedSource),
            "Denied cross-branch create persisted a transaction.");
        var pending = await GetTransactionAsync(verify, pendingId);
        Require(pending.Status == TransactionStatus.PendingApproval,
            "Denied cross-branch approval or rejection changed the pending status.");
        var posted = await GetTransactionAsync(verify, postedId);
        Require(posted.Status == TransactionStatus.Posted && posted.ReversedById is null,
            "Denied cross-branch reversal changed the posted transaction.");
        Require(!await verify.JournalEntries.AnyAsync(entry => entry.TransactionId == pendingId),
            "Denied cross-branch approval or rejection created a journal.");
        Require(await verify.JournalEntries.CountAsync(entry => entry.TransactionId == postedId) == 1,
            "Denied cross-branch reversal changed the original journal.");
        Require(!await verify.FinancialTransactions.AnyAsync(transaction => transaction.ReversalOfId == postedId),
            "Denied cross-branch reversal created a reversal transaction.");
        Require(await verify.AuditEvents.AnyAsync(audit =>
                audit.Action == "transaction-created" &&
                audit.Outcome == "denied" &&
                audit.CorrelationId == deniedSource),
            "Denied cross-branch create did not produce a denied audit event.");
        Require(await verify.AuditEvents.AnyAsync(audit =>
                audit.Action == "transaction-approved" &&
                audit.Outcome == "denied" &&
                audit.EntityId == pendingId.ToString()),
            "Denied cross-branch approval did not produce a denied audit event.");
        Require(await verify.AuditEvents.AnyAsync(audit =>
                audit.Action == "transaction-rejected" &&
                audit.Outcome == "denied" &&
                audit.EntityId == pendingId.ToString()),
            "Denied cross-branch rejection did not produce a denied audit event.");
        Require(await verify.AuditEvents.AnyAsync(audit =>
                audit.Action == "transaction-reversal-requested" &&
                audit.Outcome == "denied" &&
                audit.EntityId == postedId.ToString()),
            "Denied cross-branch reversal did not produce a denied audit event.");

        Console.WriteLine("PASS: Branch-scope denial verified against PostgreSQL.");
    }

    private static async Task VerifyIdempotencyAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "idempotency");
        var source = Unique(fixture, "IDEMPOTENCY");
        var request = Request(fixture, source);
        Guid firstId;

        await using (var db = CreateDb(connectionString))
        {
            var first = await Posting(db).CreateAsync(
                fixture.MakerScope, fixture.MainBranchId, request, default);
            Require(first.Transaction is not null && first.StatusCode == 200,
                $"Initial idempotent create failed: {first.Error}");
            firstId = first.Transaction!.Id;
        }

        await using (var db = CreateDb(connectionString))
        {
            var repeated = await Posting(db).CreateAsync(
                fixture.MakerScope, fixture.MainBranchId, request, default);
            Require(repeated.Transaction is not null && repeated.StatusCode == 200,
                $"Repeated idempotent create failed: {repeated.Error}");
            Require(repeated.Transaction!.Id == firstId,
                "Repeated idempotent create returned a different transaction.");
            Require(await db.FinancialTransactions.CountAsync(transaction =>
                    transaction.IdempotencyKey == request.IdempotencyKey) == 1,
                "Repeated idempotent create persisted a duplicate row.");
        }

        var differentRequest = request with
        {
            SourceReference = Unique(fixture, "IDEMPOTENCY-OTHER"),
            Reference = "Different synthetic reference"
        };
        await using (var db = CreateDb(connectionString))
        {
            var reusedKey = await Posting(db).CreateAsync(
                fixture.MakerScope, fixture.MainBranchId, differentRequest, default);
            Require(reusedKey.StatusCode == 409,
                $"Reusing an idempotency key for a different request returned {reusedKey.StatusCode}.");
        }

        var sameSource = request with { IdempotencyKey = $"idem-alt-{source}" };
        await using (var db = CreateDb(connectionString))
        {
            var reusedSource = await Posting(db).CreateAsync(
                fixture.MakerScope, fixture.MainBranchId, sameSource, default);
            Require(reusedSource.StatusCode == 409,
                $"Reusing a source reference with a new idempotency key returned {reusedSource.StatusCode}.");
        }

        var reversalSource = Unique(fixture, "IDEMPOTENCY-REVERSAL");
        var originalId = await CreateAndSubmitAsync(connectionString, fixture, reversalSource);
        var posted = await ApproveAsync(connectionString, fixture, originalId, "Synthetic reversal source approval.");
        Require(posted.StatusCode == 200, $"Reversal source approval failed: {posted.Error}");

        var reversalReason = "Synthetic reversal with a stable idempotency key.";
        var reversalKey = $"rev-{Unique(fixture, "IDEMPOTENCY-REVERSAL-KEY")}";
        Guid reversalId;
        await using (var db = CreateDb(connectionString))
        {
            var requested = await Posting(db).ReverseAsync(
                fixture.MakerScope, originalId, reversalReason, reversalKey, default);
            Require(requested.Transaction is not null && requested.StatusCode == 200,
                $"Initial reversal idempotency request failed: {requested.Error}");
            reversalId = requested.Transaction!.Id;
        }

        await using (var db = CreateDb(connectionString))
        {
            var repeatedReversal = await Posting(db).ReverseAsync(
                fixture.MakerScope, originalId, reversalReason, reversalKey, default);
            Require(repeatedReversal.Transaction is not null && repeatedReversal.StatusCode == 200,
                $"Repeated reversal idempotency request failed: {repeatedReversal.Error}");
            Require(repeatedReversal.Transaction!.Id == reversalId,
                "Repeated reversal idempotency request returned a different reversal.");
            Require(await db.FinancialTransactions.CountAsync(transaction =>
                    transaction.ReversalOfId == originalId) == 1,
                "Repeated reversal idempotency request persisted a duplicate reversal.");
        }

        await using (var db = CreateDb(connectionString))
        {
            var conflictingReversal = await Posting(db).ReverseAsync(
                fixture.MakerScope, originalId, "Different synthetic reversal reason.", reversalKey, default);
            Require(conflictingReversal.StatusCode == 409,
                $"Reusing a reversal idempotency key for a different request returned {conflictingReversal.StatusCode}.");
            Require(await db.FinancialTransactions.CountAsync(transaction =>
                    transaction.ReversalOfId == originalId) == 1,
                "Conflicting reversal idempotency request persisted a duplicate reversal.");
        }

        Console.WriteLine("PASS: Create and reversal idempotency verified against PostgreSQL.");
    }

    private static async Task VerifyConcurrencyTokenAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "xmin");
        var id = await CreateAndSubmitAsync(connectionString, fixture, Unique(fixture, "XMIN"));
        await using (var modelDb = CreateDb(connectionString))
        {
            var entityType = modelDb.Model.FindEntityType(typeof(FinancialTransaction))
                ?? throw new InvalidOperationException("FinancialTransaction is missing from the EF model.");
            var version = entityType.FindProperty(nameof(FinancialTransaction.Version))
                ?? throw new InvalidOperationException("FinancialTransaction.Version is missing from the EF model.");
            Require(version.IsConcurrencyToken, "FinancialTransaction.Version is not a concurrency token.");
            Require(version.GetColumnName() == "xmin",
                $"FinancialTransaction.Version maps to {version.GetColumnName()} instead of xmin.");
            Require(version.GetColumnType() == "xid",
                $"FinancialTransaction.Version column type is {version.GetColumnType()} instead of xid.");
            Require(version.ValueGenerated == ValueGenerated.OnAddOrUpdate,
                "FinancialTransaction.Version is not generated on add or update.");
        }

        await using var first = CreateDb(connectionString);
        await using var second = CreateDb(connectionString);
        var firstTransaction = await first.FinancialTransactions.SingleAsync(transaction => transaction.Id == id);
        var secondTransaction = await second.FinancialTransactions.SingleAsync(transaction => transaction.Id == id);

        firstTransaction.Narration = "Synthetic xmin update from the first context.";
        firstTransaction.UpdatedAt = DateTimeOffset.UtcNow;
        await first.SaveChangesAsync();

        secondTransaction.Narration = "Synthetic xmin update from the second context.";
        secondTransaction.UpdatedAt = DateTimeOffset.UtcNow;
        var concurrencyConflictObserved = false;
        try
        {
            await second.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            concurrencyConflictObserved = true;
        }
        Require(concurrencyConflictObserved,
            "The second PostgreSQL context did not raise DbUpdateConcurrencyException.");

        await using var verify = CreateDb(connectionString);
        var persisted = await GetTransactionAsync(verify, id);
        Require(persisted.Narration == firstTransaction.Narration,
            "The stale PostgreSQL context overwrote the winning update.");

        Console.WriteLine("PASS: PostgreSQL xmin concurrency token verified.");
    }

    private static async Task VerifyImportAsync(string connectionString)
    {
        var fixture = await NewFixtureAsync(connectionString, "import");
        var validSource = Unique(fixture, "IMPORT-VALID");
        var invalidSource = Unique(fixture, "IMPORT-INVALID");
        var csv =
            "SourceReference,Type,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration\n" +
            $"{validSource},Cash Deposit,10000,TZS,1000,2000,2026-11-27,{validSource}-REF,Valid synthetic import row\n" +
            $"{invalidSource},Cash Deposit,5000,TZS,9999,2000,2026-11-27,{invalidSource}-REF,Invalid synthetic import row\n";

        Guid batchId;
        Guid invalidRowId;
        await using (var db = CreateDb(connectionString))
        {
            var preview = await Imports(db, Posting(db)).PreviewAsync(
                fixture.UploaderScope, fixture.MainBranchId, "transactions.csv",
                Encoding.UTF8.GetBytes(csv), default);
            Require(preview.Batch is not null && preview.Error is null,
                $"Import preview failed: {preview.Error}");
            batchId = preview.Batch!.Id;
        }

        await using (var db = CreateDb(connectionString))
        {
            var batch = await db.ImportBatches.SingleAsync(item => item.Id == batchId);
            Require(batch.Status == ImportStatus.Preview, $"Preview batch status was {batch.Status}.");
            Require(batch.TotalRows == 2, $"Preview total rows was {batch.TotalRows}.");
            Require(batch.ValidRows == 1, $"Preview valid rows was {batch.ValidRows}.");
            Require(batch.InvalidRows == 1, $"Preview invalid rows was {batch.InvalidRows}.");
            var rows = await db.ImportRows
                .Where(row => row.BatchId == batchId)
                .OrderBy(row => row.RowNumber)
                .ToListAsync();
            Require(rows.Count == 2, $"Preview persisted {rows.Count} rows.");
            Require(rows[0].Status == "VALID", $"Valid preview row status was {rows[0].Status}.");
            Require(rows[1].Status == "INVALID", $"Invalid preview row status was {rows[1].Status}.");
            invalidRowId = rows[1].Id;
        }

        await using (var db = CreateDb(connectionString))
        {
            var corrected = await Imports(db, Posting(db)).UpdateRowAsync(
                fixture.UploaderScope, batchId, invalidRowId,
                new UpdateImportRowRequest(null, null, null, null, "1000", null, null, null), default);
            Require(corrected.Batch is not null && corrected.Error is null && corrected.StatusCode == 200,
                $"Import row correction failed: {corrected.Error}");
        }

        await using (var db = CreateDb(connectionString))
        {
            var batch = await db.ImportBatches.SingleAsync(item => item.Id == batchId);
            Require(batch.ValidRows == 2, $"Corrected valid rows was {batch.ValidRows}.");
            Require(batch.InvalidRows == 0, $"Corrected invalid rows was {batch.InvalidRows}.");
            var correctedRow = await db.ImportRows.SingleAsync(row => row.Id == invalidRowId);
            Require(correctedRow.Status == "VALID", $"Corrected row status was {correctedRow.Status}.");
            Require(correctedRow.ErrorsJson == "[]", "Corrected row retained validation errors.");
        }

        await using (var db = CreateDb(connectionString))
        {
            Require(!await db.JournalEntries.AnyAsync(entry => entry.InstitutionId == fixture.InstitutionId),
                "Import execution created a journal before approval.");
            Require(!await db.LedgerBalances.AnyAsync(balance => balance.InstitutionId == fixture.InstitutionId),
                "Import execution created a ledger balance before approval.");
        }

        var importedIds = new List<Guid>();
        await using (var db = CreateDb(connectionString))
        {
            var executed = await Imports(db, Posting(db)).ExecuteAsync(
                fixture.UploaderScope, batchId, default);
            Require(executed.Batch is not null && executed.Error is null,
                $"Import execution failed: {executed.Error}");
            Require(executed.Batch!.Status == ImportStatus.Completed,
                $"Import execution batch status was {executed.Batch.Status}.");
            Require(executed.Batch.ImportedRows == 2,
                $"Import execution imported {executed.Batch.ImportedRows} rows.");
            var rows = await db.ImportRows
                .Where(row => row.BatchId == batchId)
                .OrderBy(row => row.RowNumber)
                .ToListAsync();
            Require(rows.All(row => row.Status == "IMPORTED" && row.TransactionId is not null),
                "Import execution did not mark both rows with transaction IDs.");
            importedIds.AddRange(rows.Select(row => row.TransactionId!.Value));
        }

        await using (var db = CreateDb(connectionString))
        {
            var transactions = await db.FinancialTransactions
                .Where(transaction => importedIds.Contains(transaction.Id))
                .ToListAsync();
            Require(transactions.Count == 2, $"Import execution created {transactions.Count} transactions.");
            Require(transactions.All(transaction => transaction.Status == TransactionStatus.PendingApproval),
                "An imported transaction was not pending approval.");
            Require(transactions.All(transaction => transaction.MakerUserId == fixture.UploaderId),
                "An imported transaction did not record the uploader as maker.");
            Require(!await db.JournalEntries.AnyAsync(entry => importedIds.Contains(entry.TransactionId)),
                "An imported transaction created a journal before approval.");
            Require(!await db.LedgerBalances.AnyAsync(balance => balance.InstitutionId == fixture.InstitutionId),
                "Import execution created a ledger balance before approval.");
        }

        foreach (var transactionId in importedIds)
        {
            var approval = await ApproveAsync(
                connectionString, fixture, transactionId, "Synthetic imported transaction approval.");
            Require(approval.StatusCode == 200,
                $"Approval of imported transaction {transactionId} failed: {approval.Error}");
        }

        await using (var db = CreateDb(connectionString))
        {
            Require(await db.JournalEntries.CountAsync(entry => importedIds.Contains(entry.TransactionId)) == 2,
                "Approved imports did not create exactly two journal entries.");
            var lines = await JournalLinesAsync(db, importedIds.ToArray());
            Require(lines.Count == 4, $"Approved imports created {lines.Count} journal lines.");
            Require(lines.Sum(line => line.DebitMinorUnits) == 15_000 &&
                    lines.Sum(line => line.CreditMinorUnits) == 15_000,
                "Approved import journal lines were not balanced.");
            var balances = await db.LedgerBalances
                .Where(balance => balance.InstitutionId == fixture.InstitutionId)
                .ToListAsync();
            Require(balances.Count == 2, $"Approved imports created {balances.Count} ledger balances.");
            Require(balances.Sum(balance => balance.NetMinorUnits) == 0,
                "Approved imports did not net ledger balances to zero.");
            Require((await Posting(db).GetReconciliationAsync(fixture.InstitutionId, default))
                    .All(balance => balance.VarianceMinorUnits == 0),
                "Reconciliation variance was not zero after imported transactions were approved.");
        }

        Console.WriteLine("PASS: A-06 preview/correction/execution through A-02 verified against PostgreSQL.");
    }

    private static EnterpriseDbContext CreateDb(string connectionString) =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql(connectionString)
            .Options);

    private static TransactionPostingService Posting(EnterpriseDbContext db) =>
        new(db, TimeProvider.System, new LoanInterestRecalculationService(db), new CoaContractService(db));

    private static TransactionImportService Imports(EnterpriseDbContext db, TransactionPostingService posting) =>
        new(db, posting, TimeProvider.System);

    private static async Task<Fixture> NewFixtureAsync(string connectionString, string label)
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var institutionId = Guid.NewGuid();
        var mainBranchId = Guid.NewGuid();
        var otherBranchId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var debitLedgerId = Guid.NewGuid();
        var creditLedgerId = Guid.NewGuid();
        var makerId = Guid.NewGuid();
        var checkerId = Guid.NewGuid();
        var uploaderId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();

        BranchScope MainScope(Guid userId, params string[] permissions) =>
            BranchScope.From(institutionId, userId, permissions.Select(permission =>
                new AccessGrant(institutionId, mainBranchId, permission, false)));
        BranchScope OtherScope(Guid userId, params string[] permissions) =>
            BranchScope.From(institutionId, userId, permissions.Select(permission =>
                new AccessGrant(institutionId, otherBranchId, permission, false)));

        await using var db = CreateDb(connectionString);
        db.OrganisationSettings.Add(new OrganisationSettings
        {
            InstitutionId = institutionId,
            Name = $"Synthetic {label} institution {suffix}"
        });
        db.Branches.AddRange(
            new Branch
            {
                Id = mainBranchId,
                InstitutionId = institutionId,
                Name = $"Synthetic main {suffix}",
                Code = $"MAIN-{suffix}",
                Region = "Synthetic region",
                IsDefault = true,
                IsActive = true
            },
            new Branch
            {
                Id = otherBranchId,
                InstitutionId = institutionId,
                Name = $"Synthetic other {suffix}",
                Code = $"OTHER-{suffix}",
                Region = "Synthetic region",
                IsActive = true
            });
        db.CoaGroups.Add(new CoaGroup
        {
            Id = groupId,
            InstitutionId = institutionId,
            Name = $"Synthetic {label} group {suffix}",
            Code = $"GRP-{suffix}",
            GroupType = "Asset",
            IsActive = true
        });
        db.CoaLedgers.AddRange(
            new CoaLedger
            {
                Id = debitLedgerId,
                InstitutionId = institutionId,
                GroupId = groupId,
                Name = "Synthetic cash",
                Code = "1000",
                IsActive = true
            },
            new CoaLedger
            {
                Id = creditLedgerId,
                InstitutionId = institutionId,
                GroupId = groupId,
                Name = "Synthetic capital",
                Code = "2000",
                IsActive = true
            });
        await db.SaveChangesAsync();

        return new Fixture(
            suffix, institutionId, mainBranchId, otherBranchId, debitLedgerId, creditLedgerId,
            makerId, checkerId, uploaderId, otherUserId,
            MainScope(makerId, TransactionPermissions.Create, TransactionPermissions.View, TransactionPermissions.Reverse),
            MainScope(checkerId, TransactionPermissions.Approve, TransactionPermissions.View),
            MainScope(uploaderId, TransactionPermissions.ImportCreate, TransactionPermissions.ImportExecute,
                TransactionPermissions.ImportView, TransactionPermissions.View),
            OtherScope(otherUserId, TransactionPermissions.Create, TransactionPermissions.Approve,
                TransactionPermissions.Reverse, TransactionPermissions.View));
    }

    private static async Task<Guid> CreateAndSubmitAsync(string connectionString, Fixture fixture, string source)
    {
        await using var createDb = CreateDb(connectionString);
        var created = await Posting(createDb).CreateAsync(
            fixture.MakerScope, fixture.MainBranchId, Request(fixture, source), default);
        Require(created.Transaction is not null && created.StatusCode == 200,
            $"Create failed for {source}: {created.Error}");
        var id = created.Transaction!.Id;

        await using var submitDb = CreateDb(connectionString);
        var submitted = await Posting(submitDb).SubmitAsync(fixture.MakerScope, id, default);
        Require(submitted.Transaction is not null && submitted.StatusCode == 200,
            $"Submit failed for {source}: {submitted.Error}");
        return id;
    }

    private static async Task<TransactionResult> ApproveAsync(
        string connectionString, Fixture fixture, Guid id, string reason, BranchScope? scope = null)
    {
        await using var db = CreateDb(connectionString);
        return await Posting(db).ApproveAsync(scope ?? fixture.CheckerScope, id, reason, default);
    }

    private static async Task<FinancialTransaction> GetTransactionAsync(EnterpriseDbContext db, Guid id) =>
        await db.FinancialTransactions.SingleAsync(transaction => transaction.Id == id);

    private static async Task<List<JournalLine>> JournalLinesAsync(
        EnterpriseDbContext db, params Guid[] transactionIds)
    {
        var ids = transactionIds.ToHashSet();
        return await (from line in db.JournalLines
                      join entry in db.JournalEntries on line.JournalEntryId equals entry.Id
                      where ids.Contains(entry.TransactionId)
                      select line).ToListAsync();
    }

    private static CreateTransactionRequest Request(Fixture fixture, string source, long amount = 10_000) =>
        new(
            "Cash Deposit",
            "Client Transaction",
            amount,
            "TZS",
            0,
            0,
            $"REF-{source}",
            "Synthetic transaction for PostgreSQL verification.",
            "2026-11-27",
            source,
            $"idem-{source}",
            new[]
            {
                new PostingLineInput(fixture.DebitLedgerId, amount, 0),
                new PostingLineInput(fixture.CreditLedgerId, 0, amount)
            });

    private static string Unique(Fixture fixture, string prefix) =>
        $"{prefix}-{fixture.Suffix}-{Guid.NewGuid().ToString("N")[..8]}";

    private static void Require(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException(message);
    }

    private static void RequireUniqueViolation(DbUpdateException error, string subject)
    {
        Require(error.InnerException is PostgresException { SqlState: "23505" },
            $"{subject} was not rejected by a PostgreSQL unique constraint: " +
            $"{error.InnerException?.Message ?? error.Message}");
    }

    private sealed record Fixture(
        string Suffix,
        Guid InstitutionId,
        Guid MainBranchId,
        Guid OtherBranchId,
        Guid DebitLedgerId,
        Guid CreditLedgerId,
        Guid MakerId,
        Guid CheckerId,
        Guid UploaderId,
        Guid OtherUserId,
        BranchScope MakerScope,
        BranchScope CheckerScope,
        BranchScope UploaderScope,
        BranchScope OtherScope);
}
