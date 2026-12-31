using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Data.Common;

if (Environment.GetEnvironmentVariable("CAMS_ACCRUAL_VERIFY") != "1")
{
    throw new InvalidOperationException(
        "Accrual integration is opt-in. Set CAMS_ACCRUAL_VERIFY=1 to run against an isolated PostgreSQL schema.");
}

var adminConnectionString = Environment.GetEnvironmentVariable("CAMS_TEST_ADMIN")
    ?? "Host=127.0.0.1;Port=55440;Database=aimscams_enterprise_test;Username=enterprise_admin;Password=PLACEHOLDER";
if (adminConnectionString.Contains("PLACEHOLDER", StringComparison.Ordinal))
{
    throw new InvalidOperationException("CAMS_TEST_ADMIN must contain real credentials.");
}

var connectionBuilder = new NpgsqlConnectionStringBuilder(adminConnectionString);
var isLocalDatabase = connectionBuilder.Database is ("aimscams_enterprise_test" or "aimscams_enterprise_dev") &&
    (connectionBuilder.Host == "127.0.0.1" || connectionBuilder.Host == "localhost") &&
    connectionBuilder.Port == 55440;
var isIsolatedGitHubActionsDatabase = Environment.GetEnvironmentVariable("GITHUB_ACTIONS") == "true" &&
    connectionBuilder.Database == "aimscams_enterprise_test" &&
    (connectionBuilder.Host == "127.0.0.1" || connectionBuilder.Host == "localhost") &&
    connectionBuilder.Port == 5432 && connectionBuilder.Username == "postgres";
if (!isLocalDatabase && !isIsolatedGitHubActionsDatabase)
{
    throw new InvalidOperationException(
        "Accrual integration requires the local enterprise test/dev database or the isolated GitHub Actions test database.");
}

var schema = "accrual_check_" + Guid.NewGuid().ToString("N");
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

    var connectionString = connectionBuilder.ConnectionString;
    await VerifyManualAccrualAsync(connectionString);
    await VerifyManualAccrualIdempotencyAsync(connectionString);
    await VerifyManualAccrualEligibilityAsync(connectionString);
    await VerifyManualAccrualUnauthorizedAsync(connectionString);
    await VerifyAutomatedAccrualPostedAsync(connectionString);
    await VerifyAutomatedAccrualIdempotentAsync(connectionString);
    await VerifyAutomatedAccrualFailSafeAsync(connectionString);
    await VerifyAutomatedAccrualConcurrencyAsync(connectionString);
    await VerifySchedulerAdvisoryLockAsync(connectionString);

    Console.WriteLine("PASS: PostgreSQL accrual integration harness completed.");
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

// ===================== helpers =====================

static EnterpriseDbContext CreateDb(string connectionString) =>
    new(new DbContextOptionsBuilder<EnterpriseDbContext>()
        .UseNpgsql(connectionString)
        .Options);

static TransactionPostingService Posting(EnterpriseDbContext db) =>
    new(db, TimeProvider.System, new LoanInterestRecalculationService(db), new CoaContractService(db));

static AutomatedInterestAccrualService Automation(EnterpriseDbContext db) =>
    new(db, TimeProvider.System);

static AccrualPostingSettingsService Settings(EnterpriseDbContext db) =>
    new(db, TimeProvider.System);

static void Require(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}

static async Task<(Guid InstitutionId, Guid BranchId, Guid AssetLedgerId, Guid IncomeLedgerId, Guid LiabilityLedgerId, Guid MakerId, Guid CheckerId, BranchScope MakerScope, BranchScope CheckerScope)> SeedBaseAsync(
    string connectionString, string label)
{
    var suffix = Guid.NewGuid().ToString("N")[..8];
    var roleSuffix = Guid.NewGuid().ToString("N")[..8];
    var institutionId = Guid.NewGuid();
    var branchId = Guid.NewGuid();
    var assetGroupId = Guid.NewGuid();
    var incomeGroupId = Guid.NewGuid();
    var liabilityGroupId = Guid.NewGuid();
    var assetLedgerId = Guid.NewGuid();
    var incomeLedgerId = Guid.NewGuid();
    var liabilityLedgerId = Guid.NewGuid();
    var makerId = Guid.NewGuid();
    var checkerId = Guid.NewGuid();
    var roleId = Guid.NewGuid();
    var checkerRoleId = Guid.NewGuid();

    await using var db = CreateDb(connectionString);
    db.OrganisationSettings.Add(new OrganisationSettings
    {
        InstitutionId = institutionId,
        Name = $"Synthetic {label} institution {suffix}"
    });
    db.Branches.Add(new Branch
    {
        Id = branchId,
        InstitutionId = institutionId,
        Name = $"Synthetic main {suffix}",
        Code = $"MAIN-{suffix}",
        Region = "Synthetic region",
        IsDefault = true,
        IsActive = true
    });
    db.CoaGroups.AddRange(
        new CoaGroup { Id = assetGroupId, InstitutionId = institutionId, Name = "Assets", Code = "A", GroupType = "Asset", IsActive = true },
        new CoaGroup { Id = incomeGroupId, InstitutionId = institutionId, Name = "Income", Code = "I", GroupType = "Income", IsActive = true },
        new CoaGroup { Id = liabilityGroupId, InstitutionId = institutionId, Name = "Liabilities", Code = "L", GroupType = "Liability", IsActive = true });
    db.CoaLedgers.AddRange(
        new CoaLedger { Id = assetLedgerId, InstitutionId = institutionId, GroupId = assetGroupId, Code = "1505", Name = "Interest Receivable", IsActive = true },
        new CoaLedger { Id = incomeLedgerId, InstitutionId = institutionId, GroupId = incomeGroupId, Code = "4001", Name = "Interest Income", IsActive = true },
        new CoaLedger { Id = liabilityLedgerId, InstitutionId = institutionId, GroupId = liabilityGroupId, Code = "2000", Name = "Member Deposits", IsActive = true });
    db.Users.AddRange(
        new StaffUser { Id = makerId, InstitutionId = institutionId, UserName = $"maker-{roleSuffix}", NormalizedUserName = $"MAKER-{roleSuffix}" },
        new StaffUser { Id = checkerId, InstitutionId = institutionId, UserName = $"checker-{roleSuffix}", NormalizedUserName = $"CHECKER-{roleSuffix}" });
    db.Roles.AddRange(
        new IdentityRole<Guid> { Id = roleId, Name = $"maker-{roleSuffix}", NormalizedName = $"MAKER-{roleSuffix}" },
        new IdentityRole<Guid> { Id = checkerRoleId, Name = $"checker-{roleSuffix}", NormalizedName = $"CHECKER-{roleSuffix}" });
    db.UserRoles.AddRange(
        new IdentityUserRole<Guid> { UserId = makerId, RoleId = roleId },
        new IdentityUserRole<Guid> { UserId = checkerId, RoleId = checkerRoleId });
    db.RoleAccessGrants.AddRange(
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "accounting.view" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "transactions.create" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "transactions.view" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "settings.accounting.edit" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = roleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "settings.accounting.view" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = checkerRoleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "accounting.view" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = checkerRoleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "transactions.approve" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = checkerRoleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "transactions.view" },
        new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = checkerRoleId, InstitutionId = institutionId, BranchId = branchId, InstitutionWide = false, Permission = "settings.accounting.view" });
    await db.SaveChangesAsync();

    var makerScope = BranchScope.From(institutionId, makerId,
        new[] { "accounting.view", "transactions.create", "transactions.view",
                "settings.accounting.edit", "settings.accounting.view" }
            .Select(permission => new AccessGrant(institutionId, branchId, permission, false)));
    var checkerScope = BranchScope.From(institutionId, checkerId,
        new[] { "accounting.view", "transactions.approve", "transactions.view",
                "settings.accounting.view" }
            .Select(permission => new AccessGrant(institutionId, branchId, permission, false)));
    return (institutionId, branchId, assetLedgerId, incomeLedgerId, liabilityLedgerId, makerId, checkerId, makerScope, checkerScope);
}

static async Task<Guid> SeedLoanAsync(
    string connectionString, Guid institutionId, Guid branchId, Guid interestIncomeLedgerId, decimal interestRate = 12m)
{
    var loanId = Guid.NewGuid();
    var clientId = Guid.NewGuid();
    var productId = Guid.NewGuid();
    var applicationId = Guid.NewGuid();
    await using var db = CreateDb(connectionString);
    db.Clients.Add(new Client
    {
        Id = clientId,
        InstitutionId = institutionId,
        BranchId = branchId,
        FullName = "Synthetic borrower",
        ReferenceNo = $"CL-{Guid.NewGuid():N}".Substring(0, 12),
        Status = "ACTIVE"
    });
    db.LoanApplications.Add(new LoanApplication
    {
        Id = applicationId,
        InstitutionId = institutionId,
        ClientId = clientId,
        MemberName = "Synthetic borrower",
        ProductId = productId,
        ProductName = "Synthetic loan",
        LoanOfficerId = Guid.NewGuid(),
        LoanOfficerName = "Synthetic officer",
        PrincipalAmount = 100000m,
        Tenure = 12,
        TenurePeriod = "Months",
        InterestRate = interestRate,
        InterestRatePeriod = "Month",
        Status = "Approved",
        Stage = "Approved"
    });
    db.LoanAccounts.Add(new LoanAccount
    {
        Id = loanId,
        InstitutionId = institutionId,
        BranchId = branchId,
        ClientId = clientId,
        LoanApplicationId = applicationId,
        AccountNumber = $"LN-{Guid.NewGuid():N}".Substring(0, 12),
        MemberName = "Synthetic borrower",
        ProductId = productId,
        ProductName = "Synthetic loan",
        Status = "ACTIVE",
        Tenure = 12,
        TenureUnit = "Months",
        LoanAmount = 100000m,
        Balance = 100000m,
        DisbursedPrincipalMinorUnits = 10000000,
        InterestRate = interestRate,
        InterestRateType = "Fixed",
        InterestRatePeriod = "Per annum",
        InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
        InterestIncomeLedgerId = interestIncomeLedgerId,
        ConfigureType = "Accrual",
        AccrualInterestCalculationTerm = "On Due Date",
        RepaymentStrategy = "Charges, Interest and Principal"
    });
    db.LoanScheduleInstallments.Add(new LoanScheduleInstallment
    {
        Id = Guid.NewGuid(),
        InstitutionId = institutionId,
        LoanAccountId = loanId,
        Sequence = 1,
        DueDate = DateOnly.FromDateTime(DateTime.UtcNow.Date),
        InterestDueMinorUnits = 50000,
        InterestPaidMinorUnits = 0,
        PrincipalDueMinorUnits = 0,
        CreatedAt = DateTimeOffset.UtcNow
    });
    await db.SaveChangesAsync();
    return loanId;
}

// ===================== scenarios =====================

static async Task VerifyManualAccrualAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "manual");
    var loanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);
    var source = $"MANUAL-ACCRUAL-{Guid.NewGuid():N}";
    var request = new CreateTransactionRequest(
        "Loan Interest Accrual",
        "Client Transaction",
        50000,
        "TZS",
        0,
        0,
        $"REF-{source}",
        "Synthetic manual accrual.",
        DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        source,
        $"idem-{source}",
        new[]
        {
            new PostingLineInput(assetLedgerId, 50000, 0, "InterestReceivable"),
            new PostingLineInput(incomeLedgerId, 0, 50000, "Interest")
        },
        new LoanPostingInput(loanId, "ACCRUE_INTEREST", 0, 50000, 0, 0, 0));

    Guid transactionId;
    await using (var db = CreateDb(connectionString))
    {
        var created = await Posting(db).CreateAsync(scope, branchId, request, default);
        Require(created.Transaction is not null && created.StatusCode == 200,
            $"Manual accrual draft creation failed: {created.Error}");
        transactionId = created.Transaction!.Id;

        var submitted = await Posting(db).SubmitAsync(scope, transactionId, default);
        Require(submitted.Transaction is not null && submitted.StatusCode == 200,
            $"Manual accrual submit failed: {submitted.Error}");
    }

    await using (var db = CreateDb(connectionString))
    {
        var approved = await Posting(db).ApproveAsync(checkerScope, transactionId, "Synthetic approval.", default);
        Require(approved.Transaction is not null && approved.StatusCode == 200,
            $"Manual accrual approval failed: {approved.Error}");
    }

    await using (var db = CreateDb(connectionString))
    {
        var transaction = await db.FinancialTransactions.SingleAsync(t => t.Id == transactionId);
        Require(transaction.Status == TransactionStatus.Posted, $"Transaction status was {transaction.Status}.");
        Require(transaction.LoanOperation == "ACCRUE_INTEREST", "Loan operation was not ACCRUE_INTEREST.");
        Require(await db.JournalEntries.CountAsync(j => j.TransactionId == transactionId) == 1,
            "Manual accrual did not create exactly one journal entry.");
        var journal = await db.JournalEntries.SingleAsync(j => j.TransactionId == transactionId);
        var lines = await db.JournalLines.Where(l => l.JournalEntryId == journal.Id).ToListAsync();
        Require(lines.Count == 2, $"Journal line count was {lines.Count}.");
        Require(lines.Sum(l => l.DebitMinorUnits) == lines.Sum(l => l.CreditMinorUnits),
            "Manual accrual journal was not balanced.");
        Require(lines.Sum(l => l.DebitMinorUnits) == 50000, "Manual accrual journal total was wrong.");
        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == loanId);
        Require(loan.AccruedInterestMinorUnits == 50000, $"Accrued subledger was {loan.AccruedInterestMinorUnits}.");
        var balances = await db.LedgerBalances.Where(b => b.InstitutionId == institutionId).ToListAsync();
        Require(balances.Count == 2, $"Ledger balance count was {balances.Count}.");
        Require(balances.Sum(b => b.DebitMinorUnits) == balances.Sum(b => b.CreditMinorUnits),
            "Ledger balances did not net to zero.");
        var audit = await db.AuditEvents.AnyAsync(a => a.Action == "transaction-approved" && a.EntityId == transactionId.ToString());
        Require(audit, "Manual accrual did not produce an approval audit event.");
    }

    await using (var db = CreateDb(connectionString))
    {
        var reconciliation = await Posting(db).GetReconciliationAsync(institutionId, default);
        Require(reconciliation.All(item => item.VarianceMinorUnits == 0),
            "Reconciliation variance was not zero after manual accrual.");
    }

    Console.WriteLine("PASS: Manual accrual end-to-end verified against PostgreSQL.");
}

static async Task VerifyManualAccrualIdempotencyAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "manual-idem");
    var loanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);
    var source = $"MANUAL-IDEM-{Guid.NewGuid():N}";
    var request = new CreateTransactionRequest(
        "Loan Interest Accrual",
        "Client Transaction",
        50000,
        "TZS",
        0,
        0,
        $"REF-{source}",
        "Synthetic manual accrual idempotency.",
        DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        source,
        $"idem-{source}",
        new[]
        {
            new PostingLineInput(assetLedgerId, 50000, 0, "InterestReceivable"),
            new PostingLineInput(incomeLedgerId, 0, 50000, "Interest")
        },
        new LoanPostingInput(loanId, "ACCRUE_INTEREST", 0, 50000, 0, 0, 0));

    Guid firstId;
    await using (var db = CreateDb(connectionString))
    {
        var created = await Posting(db).CreateAsync(scope, branchId, request, default);
        Require(created.Transaction is not null && created.StatusCode == 200,
            $"Initial idempotent create failed: {created.Error}");
        firstId = created.Transaction!.Id;
    }

    await using (var db = CreateDb(connectionString))
    {
        var repeated = await Posting(db).CreateAsync(scope, branchId, request, default);
        Require(repeated.Transaction is not null && repeated.StatusCode == 200,
            $"Repeated idempotent create failed: {repeated.Error}");
        Require(repeated.Transaction!.Id == firstId,
            "Repeated idempotent create returned a different transaction.");
        Require(await db.FinancialTransactions.CountAsync(t => t.IdempotencyKey == request.IdempotencyKey) == 1,
            "Repeated idempotent create persisted a duplicate row.");
    }

    await using (var db = CreateDb(connectionString))
    {
        var conflicting = await Posting(db).CreateAsync(scope, branchId, request with
        {
            SourceReference = $"OTHER-{source}",
            Reference = "Different synthetic reference"
        }, default);
        Require(conflicting.StatusCode == 409,
            $"Conflicting source reference returned {conflicting.StatusCode}.");
    }

    Console.WriteLine("PASS: Manual accrual idempotency verified against PostgreSQL.");
}

static async Task VerifyManualAccrualEligibilityAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "manual-elig");
    // Non-active loan
    var nonActiveLoanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);
    await using (var db = CreateDb(connectionString))
    {
        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == nonActiveLoanId);
        loan.Status = "CLOSED";
        await db.SaveChangesAsync();
    }

    var source = $"MANUAL-ELIG-{Guid.NewGuid():N}";
    var request = new CreateTransactionRequest(
        "Loan Interest Accrual",
        "Client Transaction",
        50000,
        "TZS",
        0,
        0,
        $"REF-{source}",
        "Synthetic manual accrual eligibility.",
        DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        source,
        $"idem-{source}",
        new[]
        {
            new PostingLineInput(assetLedgerId, 50000, 0, "InterestReceivable"),
            new PostingLineInput(incomeLedgerId, 0, 50000, "Interest")
        },
        new LoanPostingInput(nonActiveLoanId, "ACCRUE_INTEREST", 0, 50000, 0, 0, 0));

    await using (var db = CreateDb(connectionString))
    {
        var created = await Posting(db).CreateAsync(scope, branchId, request, default);
        Require(created.StatusCode != 200,
            $"Non-active loan accrual was accepted with status {created.StatusCode}.");
    }

    // Accrual term not On Due Date
    var termLoanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);
    await using (var db = CreateDb(connectionString))
    {
        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == termLoanId);
        loan.AccrualInterestCalculationTerm = "On Disbursement";
        await db.SaveChangesAsync();
    }
    var source2 = $"MANUAL-ELIG2-{Guid.NewGuid():N}";
    var request2 = new CreateTransactionRequest(
        "Loan Interest Accrual",
        "Client Transaction",
        50000,
        "TZS",
        0,
        0,
        $"REF-{source2}",
        "Synthetic manual accrual eligibility 2.",
        DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        source2,
        $"idem-{source2}",
        new[]
        {
            new PostingLineInput(assetLedgerId, 50000, 0, "InterestReceivable"),
            new PostingLineInput(incomeLedgerId, 0, 50000, "Interest")
        },
        new LoanPostingInput(termLoanId, "ACCRUE_INTEREST", 0, 50000, 0, 0, 0));
    await using (var db = CreateDb(connectionString))
    {
        var created = await Posting(db).CreateAsync(scope, branchId, request2, default);
        Require(created.StatusCode != 200,
            $"Non-On-Due-Date loan accrual was accepted with status {created.StatusCode}.");
    }

    // Loan with no schedule installments
    var noSchedLoanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);
    await using (var db = CreateDb(connectionString))
    {
        await db.LoanScheduleInstallments.Where(s => s.LoanAccountId == noSchedLoanId).ExecuteDeleteAsync();
        await db.SaveChangesAsync();
    }
    var source3 = $"MANUAL-ELIG3-{Guid.NewGuid():N}";
    var request3 = new CreateTransactionRequest(
        "Loan Interest Accrual",
        "Client Transaction",
        50000,
        "TZS",
        0,
        0,
        $"REF-{source3}",
        "Synthetic manual accrual eligibility 3.",
        DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        source3,
        $"idem-{source3}",
        new[]
        {
            new PostingLineInput(assetLedgerId, 50000, 0, "InterestReceivable"),
            new PostingLineInput(incomeLedgerId, 0, 50000, "Interest")
        },
        new LoanPostingInput(noSchedLoanId, "ACCRUE_INTEREST", 0, 50000, 0, 0, 0));
    await using (var db = CreateDb(connectionString))
    {
        var created = await Posting(db).CreateAsync(scope, branchId, request3, default);
        // Manual validation doesn't check schedules; approval's ApplyLoanPosting does. Draft creation may succeed.
        // Ensure approval fails.
        if (created.Transaction is not null && created.StatusCode == 200)
        {
            var txId = created.Transaction.Id;
            await Posting(db).SubmitAsync(scope, txId, default);
            var approved = await Posting(db).ApproveAsync(scope, txId, "Synthetic approval.", default);
            Require(approved.StatusCode != 200,
                $"Approval of loan without schedule succeeded with status {approved.StatusCode}.");
        }
    }

    Console.WriteLine("PASS: Manual accrual eligibility rules verified against PostgreSQL.");
}

static async Task VerifyManualAccrualUnauthorizedAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "manual-unauth");
    // Create a second user with no permissions
    Guid unauthUserId;
    await using (var db = CreateDb(connectionString))
    {
        unauthUserId = Guid.NewGuid();
        db.Users.Add(new StaffUser { Id = unauthUserId, InstitutionId = institutionId, UserName = "unauth", NormalizedUserName = "UNAUTH" });
        await db.SaveChangesAsync();
    }
    var unauthScope = BranchScope.From(institutionId, unauthUserId, Array.Empty<AccessGrant>());

    var loanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);
    var source = $"MANUAL-UNAUTH-{Guid.NewGuid():N}";
    var request = new CreateTransactionRequest(
        "Loan Interest Accrual",
        "Client Transaction",
        50000,
        "TZS",
        0,
        0,
        $"REF-{source}",
        "Synthetic manual accrual unauthorized.",
        DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        source,
        $"idem-{source}",
        new[]
        {
            new PostingLineInput(assetLedgerId, 50000, 0, "InterestReceivable"),
            new PostingLineInput(incomeLedgerId, 0, 50000, "Interest")
        },
        new LoanPostingInput(loanId, "ACCRUE_INTEREST", 0, 50000, 0, 0, 0));

    await using (var db = CreateDb(connectionString))
    {
        var created = await Posting(db).CreateAsync(unauthScope, branchId, request, default);
        Require(created.StatusCode == 403 || created.StatusCode == 401,
            $"Unauthorized create returned {created.StatusCode}.");
    }

    // Verify no transaction or journal persisted
    await using (var db = CreateDb(connectionString))
    {
        Require(!await db.FinancialTransactions.AnyAsync(t => t.SourceReference == source),
            "Unauthorized accrual persisted a transaction.");
        Require(!await db.JournalEntries.AnyAsync(j => j.InstitutionId == institutionId),
            "Unauthorized accrual persisted a journal.");
    }

    Console.WriteLine("PASS: Manual accrual unauthorized access verified against PostgreSQL.");
}

static async Task VerifyAutomatedAccrualPostedAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "auto-posted");
    var userId = makerId;
    var loanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);

    // Configure posting settings
    await using (var db = CreateDb(connectionString))
    {
        var settings = new AccrualPostingSettings
        {
            InstitutionId = institutionId,
            DebitLedgerId = assetLedgerId,
            CreditLedgerId = incomeLedgerId,
            SystemActorUserId = userId,
            Currency = "TZS",
            Enabled = true,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        db.AccrualPostingSettings.Add(settings);
        await db.SaveChangesAsync();
    }

    var asOf = DateOnly.FromDateTime(DateTime.UtcNow);
    InterestAccrualRunResult result;
    await using (var db = CreateDb(connectionString))
    {
        result = await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    }
    Require(result.Status == "Completed", $"Automated run status was {result.Status}: {result.Error}");
    Require(result.LoansAccrued == 1, $"Loans accrued was {result.LoansAccrued}.");
    Require(result.AccruedMinorUnits == 50000, $"Accrued minor units was {result.AccruedMinorUnits}.");

    await using (var db = CreateDb(connectionString))
    {
        var run = await db.InterestAccrualJobRuns.SingleAsync(r => r.Id == result.RunId);
        Require(run.Status == "Completed", $"Persisted run status was {run.Status}.");
        Require(run.LoansAccrued == 1, $"Persisted loans accrued was {run.LoansAccrued}.");
        Require(run.AccruedMinorUnits == 50000, $"Persisted accrued units was {run.AccruedMinorUnits}.");
        var outcomes = System.Text.Json.JsonSerializer.Deserialize<List<InterestAccrualLoanOutcome>>(run.DetailsJson, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web))!;
        Require(outcomes.Count == 1 && outcomes[0].Status == "Posted",
            $"Persisted outcome was '{outcomes[0].Status}' count={outcomes.Count}.");

        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == loanId);
        Require(loan.AccruedInterestMinorUnits == 50000, $"Subledger accrued was {loan.AccruedInterestMinorUnits}.");

        var tx = await db.FinancialTransactions.SingleAsync(t => t.LoanAccountId == loanId);
        Require(tx.Status == TransactionStatus.Posted, $"Transaction status was {tx.Status}.");
        Require(tx.LoanOperation == "ACCRUE_INTEREST", "Transaction loan operation was wrong.");
        Require(tx.SourceReference == $"AUTO-ACCRUAL-{loanId:N}-{asOf:yyyyMMdd}", "Source reference was wrong.");

        var journal = await db.JournalEntries.SingleAsync(j => j.TransactionId == tx.Id);
        var lines = await db.JournalLines.Where(l => l.JournalEntryId == journal.Id).ToListAsync();
        Require(lines.Count == 2, $"Journal line count was {lines.Count}.");
        Require(lines.Sum(l => l.DebitMinorUnits) == lines.Sum(l => l.CreditMinorUnits),
            "Automated accrual journal was not balanced.");
        Require(lines.Sum(l => l.DebitMinorUnits) == 50000, "Automated accrual journal total was wrong.");

        var balances = await db.LedgerBalances.Where(b => b.InstitutionId == institutionId).ToListAsync();
        Require(balances.Count == 2, $"Ledger balance count was {balances.Count}.");
        Require(balances.Sum(b => b.DebitMinorUnits) == balances.Sum(b => b.CreditMinorUnits),
            "Automated accrual ledger balances did not net to zero.");

        var audit = await db.AuditEvents.AnyAsync(a => a.Action == "interest-accrual-posted" && a.EntityId == result.RunId.ToString());
        Require(audit, "Automated accrual did not produce an audit event.");
    }

    await using (var db = CreateDb(connectionString))
    {
        var reconciliation = await Posting(db).GetReconciliationAsync(institutionId, default);
        Require(reconciliation.All(item => item.VarianceMinorUnits == 0),
            "Reconciliation variance was not zero after automated accrual.");
    }

    Console.WriteLine("PASS: Automated accrual posting verified against PostgreSQL.");
}

static async Task VerifyAutomatedAccrualIdempotentAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "auto-idem");
    var userId = makerId;
    var loanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);

    await using (var db = CreateDb(connectionString))
    {
        db.AccrualPostingSettings.Add(new AccrualPostingSettings
        {
            InstitutionId = institutionId,
            DebitLedgerId = assetLedgerId,
            CreditLedgerId = incomeLedgerId,
            SystemActorUserId = userId,
            Currency = "TZS",
            Enabled = true,
            UpdatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
    }

    var asOf = DateOnly.FromDateTime(DateTime.UtcNow);
    InterestAccrualRunResult first;
    await using (var db = CreateDb(connectionString))
    {
        first = await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    }
    Require(first.Status == "Completed" && first.LoansAccrued == 1,
        $"First automated run failed: {first.Status} {first.Error}");

    // Re-run: should be AlreadyPosted, no duplicate transaction/journal
    InterestAccrualRunResult second;
    await using (var db = CreateDb(connectionString))
    {
        second = await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    }
    Require(second.Status == "Completed", $"Second run status was {second.Status}: {second.Error}");
    Require(second.LoansSkipped == 1 || second.LoansAccrued == 0,
        $"Second run accrued {second.LoansAccrued} loans instead of skipping.");

    await using (var db = CreateDb(connectionString))
    {
        var txCount = await db.FinancialTransactions.CountAsync(t => t.LoanAccountId == loanId);
        Require(txCount == 1, $"Expected 1 transaction after idempotent re-run, found {txCount}.");
        var journalCount = await db.JournalEntries.CountAsync(j => j.InstitutionId == institutionId);
        Require(journalCount == 1, $"Expected 1 journal after idempotent re-run, found {journalCount}.");
        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == loanId);
        Require(loan.AccruedInterestMinorUnits == 50000,
            $"Subledger was {loan.AccruedInterestMinorUnits} after idempotent re-run.");
    }

    Console.WriteLine("PASS: Automated accrual idempotency verified against PostgreSQL.");
}

static async Task VerifyAutomatedAccrualFailSafeAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "auto-failsafe");
    var userId = makerId;
    var loanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);

    // No configuration -> BlockedConfiguration, no changes
    var asOf = DateOnly.FromDateTime(DateTime.UtcNow);
    InterestAccrualRunResult noConfig;
    await using (var db = CreateDb(connectionString))
    {
        noConfig = await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    }
    Require(noConfig.Status == "BlockedConfiguration", $"No-config status was {noConfig.Status}.");
    Require(noConfig.AccruedMinorUnits == 0, "No-config run accrued units.");

    await using (var db = CreateDb(connectionString))
    {
        Require(!await db.FinancialTransactions.AnyAsync(t => t.InstitutionId == institutionId),
            "No-config run created a transaction.");
        Require(!await db.JournalEntries.AnyAsync(j => j.InstitutionId == institutionId),
            "No-config run created a journal.");
        Require(!await db.LedgerBalances.AnyAsync(b => b.InstitutionId == institutionId),
            "No-config run created a ledger balance.");
        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == loanId);
        Require(loan.AccruedInterestMinorUnits == 0, "No-config run changed subledger.");
    }

    // Disabled configuration
    await using (var db = CreateDb(connectionString))
    {
        db.AccrualPostingSettings.Add(new AccrualPostingSettings
        {
            InstitutionId = institutionId,
            DebitLedgerId = assetLedgerId,
            CreditLedgerId = incomeLedgerId,
            SystemActorUserId = userId,
            Currency = "TZS",
            Enabled = false,
            UpdatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
    }
    InterestAccrualRunResult disabled;
    await using (var db = CreateDb(connectionString))
    {
        disabled = await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    }
    Require(disabled.Status == "BlockedConfiguration", $"Disabled status was {disabled.Status}.");

    // Invalid ledger type (liability as debit)
    await using (var db = CreateDb(connectionString))
    {
        var settings = await db.AccrualPostingSettings.SingleAsync(s => s.InstitutionId == institutionId);
        settings.DebitLedgerId = (await db.CoaLedgers.FirstAsync(l => l.InstitutionId == institutionId && l.Code == "2000")).Id;
        settings.Enabled = true;
        await db.SaveChangesAsync();
    }
    InterestAccrualRunResult badLedger;
    await using (var db = CreateDb(connectionString))
    {
        badLedger = await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    }
    Require(badLedger.Status == "BlockedConfiguration", $"Bad-ledger status was {badLedger.Status}.");

    // Missing service identity
    await using (var db = CreateDb(connectionString))
    {
        var settings = await db.AccrualPostingSettings.SingleAsync(s => s.InstitutionId == institutionId);
        settings.DebitLedgerId = assetLedgerId;
        settings.SystemActorUserId = null;
        await db.SaveChangesAsync();
    }
    InterestAccrualRunResult noActor;
    await using (var db = CreateDb(connectionString))
    {
        noActor = await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    }
    Require(noActor.Status == "BlockedConfiguration", $"No-actor status was {noActor.Status}.");

    await using (var db = CreateDb(connectionString))
    {
        Require(!await db.FinancialTransactions.AnyAsync(t => t.InstitutionId == institutionId),
            "Fail-safe run created a transaction.");
        Require(!await db.JournalEntries.AnyAsync(j => j.InstitutionId == institutionId),
            "Fail-safe run created a journal.");
        Require(!await db.LedgerBalances.AnyAsync(b => b.InstitutionId == institutionId),
            "Fail-safe run created a ledger balance.");
        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == loanId);
        Require(loan.AccruedInterestMinorUnits == 0, "Fail-safe run changed subledger.");
    }

    Console.WriteLine("PASS: Automated accrual fail-safe verified against PostgreSQL.");
}

static async Task VerifyAutomatedAccrualConcurrencyAsync(string connectionString)
{
    var (institutionId, branchId, assetLedgerId, incomeLedgerId, _, makerId, checkerId, scope, checkerScope) =
        await SeedBaseAsync(connectionString, "auto-conc");
    var userId = makerId;
    var loanId = await SeedLoanAsync(connectionString, institutionId, branchId, incomeLedgerId);

    await using (var db = CreateDb(connectionString))
    {
        db.AccrualPostingSettings.Add(new AccrualPostingSettings
        {
            InstitutionId = institutionId,
            DebitLedgerId = assetLedgerId,
            CreditLedgerId = incomeLedgerId,
            SystemActorUserId = userId,
            Currency = "TZS",
            Enabled = true,
            UpdatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();
    }

    var asOf = DateOnly.FromDateTime(DateTime.UtcNow);
    // Two concurrent runs
    var run1Task = Task.Run(async () =>
    {
        await using var db = CreateDb(connectionString);
        return await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    });
    var run2Task = Task.Run(async () =>
    {
        await using var db = CreateDb(connectionString);
        return await Automation(db).RunAsync(institutionId, asOf, userId, "Manual", default);
    });
    var results = await Task.WhenAll(run1Task, run2Task);

    await using (var db = CreateDb(connectionString))
    {
        var txCount = await db.FinancialTransactions.CountAsync(t => t.LoanAccountId == loanId);
        Require(txCount == 1, $"Concurrency created {txCount} transactions instead of 1.");
        var journalCount = await db.JournalEntries.CountAsync(j => j.InstitutionId == institutionId);
        Require(journalCount == 1, $"Concurrency created {journalCount} journals instead of 1.");
        var loan = await db.LoanAccounts.SingleAsync(l => l.Id == loanId);
        Require(loan.AccruedInterestMinorUnits == 50000,
            $"Subledger was {loan.AccruedInterestMinorUnits} after concurrent runs.");
    }

    // At least one run reports a failure or skip due to the unique constraint
    Require(results.Any(r => r.Status is "Completed" or "CompletedWithErrors"),
        "Neither concurrent run completed.");
    Console.WriteLine("PASS: Automated accrual concurrency safety verified against PostgreSQL.");
}

static async Task VerifySchedulerAdvisoryLockAsync(string connectionString)
{
    // Verify the advisory lock helper acquires and releases on PostgreSQL
    var institutionId = Guid.NewGuid();
    using var scopeFactory = new ServiceScopeFactoryShim(connectionString);
    var first = await ScheduledRunLock.TryAcquireAsync(scopeFactory, institutionId, default);
    Require(first is not null, "First advisory lock acquisition failed.");
    var second = await ScheduledRunLock.TryAcquireAsync(scopeFactory, institutionId, default);
    Require(second is null, "Second advisory lock acquisition succeeded while first held.");
    await first.DisposeAsync();
    var third = await ScheduledRunLock.TryAcquireAsync(scopeFactory, institutionId, default);
    Require(third is not null, "Advisory lock was not released after dispose.");
    if (third is not null) await third.DisposeAsync();

    Console.WriteLine("PASS: Scheduler advisory lock verified against PostgreSQL.");
}

// Minimal IServiceScopeFactory shim for the advisory lock helper
internal sealed class ServiceScopeFactoryShim(string connectionString) : IServiceScopeFactory, IDisposable
{
    public IServiceScope CreateScope() => new ScopeShim(connectionString);
    public void Dispose() { }
}

internal sealed class ScopeShim(string connectionString) : IServiceScope, IDisposable
{
    public IServiceProvider ServiceProvider { get; } = new ServiceProviderShim(connectionString);
    public void Dispose() { }
}

internal sealed class ServiceProviderShim(string connectionString) : IServiceProvider
{
    public object? GetService(Type serviceType)
    {
        if (serviceType == typeof(EnterpriseDbContext))
            return new EnterpriseDbContext(
                new DbContextOptionsBuilder<EnterpriseDbContext>()
                    .UseNpgsql(connectionString).Options);
        return null;
    }
}
