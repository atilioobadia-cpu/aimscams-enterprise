using Aimscams.Enterprise.Api.Transactions;
using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class TellerCashCloseRecord
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid TellerUserId { get; set; }
    public Guid BranchId { get; set; }
    public Guid TellerLedgerId { get; set; }
    public Guid OverageLedgerId { get; set; }
    public Guid ShortageLedgerId { get; set; }
    public long ExpectedCashMinorUnits { get; set; }
    public long CountedCashMinorUnits { get; set; }
    public long VarianceMinorUnits { get; set; }
    public DateOnly ValueDate { get; set; }
    public Guid? TransactionId { get; set; }
    public string Status { get; set; } = "PendingApproval";
    public string SourceReference { get; set; } = "";
    public string IdempotencyKey { get; set; } = "";
    public string RequestFingerprint { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record TellerCashCloseQuote(
    Guid TellerUserId,
    string TellerName,
    Guid BranchId,
    long ExpectedCashMinorUnits,
    string Currency);

public sealed record TellerCashCloseRequest(
    long CountedCashMinorUnits,
    DateOnly ValueDate,
    string Reference,
    string SourceReference,
    string IdempotencyKey);

public sealed record TellerCashCloseView(
    Guid Id,
    Guid TellerUserId,
    string TellerName,
    Guid BranchId,
    long ExpectedCashMinorUnits,
    long CountedCashMinorUnits,
    long VarianceMinorUnits,
    DateOnly ValueDate,
    Guid? TransactionId,
    string Status);

public sealed record TellerCashCloseResult(TellerCashCloseView? Close, string? Error, int StatusCode)
{
    public static TellerCashCloseResult Ok(TellerCashCloseView close) => new(close, null, 200);
    public static TellerCashCloseResult Fail(string error, int statusCode = 400) => new(null, error, statusCode);
}

public static class TellerCashBalance
{
    public static long Calculate(CoaLedger ledger, LedgerBalance? balance)
    {
        var opening = ledger.OpeningBalanceMinorUnits ?? 0;
        if (string.Equals(ledger.OpeningBalanceDc, "Credit", StringComparison.OrdinalIgnoreCase))
            opening = checked(-opening);
        return checked(opening + (balance?.NetMinorUnits ?? 0));
    }
}

public static class TellerCashClosePosting
{
    public static PostingLineInput[] CreateLines(Guid tellerLedgerId, Guid overageLedgerId, Guid shortageLedgerId, long varianceMinorUnits)
    {
        if (varianceMinorUnits == 0 || varianceMinorUnits == long.MinValue)
            throw new ArgumentOutOfRangeException(nameof(varianceMinorUnits));
        var amount = Math.Abs(varianceMinorUnits);
        return varianceMinorUnits > 0
            ?
            [
                new PostingLineInput(tellerLedgerId, amount, 0, "TellerCash"),
                new PostingLineInput(overageLedgerId, 0, amount, "TellerOverage"),
            ]
            :
            [
                new PostingLineInput(shortageLedgerId, amount, 0, "TellerShortage"),
                new PostingLineInput(tellerLedgerId, 0, amount, "TellerCash"),
            ];
    }
}

public sealed class TellerCashCloseService(
    EnterpriseDbContext db,
    TransactionPostingService transactions,
    TimeProvider clock)
{
    internal static async Task<string?> ValidateCloseBalanceAsync(
        EnterpriseDbContext db,
        TellerCashCloseRecord close,
        CancellationToken cancellationToken)
    {
        var ledger = await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
            item.InstitutionId == close.InstitutionId && item.Id == close.TellerLedgerId && item.IsActive, cancellationToken);
        if (ledger is null) return "The teller cash ledger is no longer available.";
        var balance = await db.LedgerBalances.AsNoTracking().SingleOrDefaultAsync(item =>
            item.InstitutionId == close.InstitutionId && item.LedgerId == ledger.Id, cancellationToken);
        try
        {
            var currentExpected = TellerCashBalance.Calculate(ledger, balance);
            return currentExpected == close.ExpectedCashMinorUnits
                ? null
                : "The teller book balance changed after the cash count. Create a new till close using the current balance.";
        }
        catch (OverflowException)
        {
            return "The teller cash book balance is outside the supported amount range.";
        }
    }

    public async Task<string?> ValidateForApprovalAsync(
        Guid institutionId,
        Guid transactionId,
        CancellationToken cancellationToken)
    {
        var close = await db.TellerCashCloseRecords.SingleOrDefaultAsync(item =>
            item.InstitutionId == institutionId && item.TransactionId == transactionId, cancellationToken);
        if (close is null) return null;
        return await ValidateCloseBalanceAsync(db, close, cancellationToken);
    }

    public async Task<(TellerCashCloseQuote? Quote, string? Error)> GetQuoteAsync(
        BranchScope scope,
        CancellationToken cancellationToken)
    {
        var teller = await db.TellerInfos.AsNoTracking()
            .SingleOrDefaultAsync(item => item.InstitutionId == scope.InstitutionId && item.UserId == scope.UserId, cancellationToken);
        if (teller is null) return (null, "Teller access is not configured for this user.");
        if (!scope.Allows(teller.BranchId)) return (null, "The configured teller branch is outside your access.");

        var ledger = await db.CoaLedgers.AsNoTracking()
            .SingleOrDefaultAsync(item => item.InstitutionId == scope.InstitutionId && item.Id == teller.GeneralLedgerId && item.IsActive, cancellationToken);
        if (ledger is null) return (null, "The teller cash ledger is unavailable.");

        try
        {
            var balance = await db.LedgerBalances.AsNoTracking()
                .SingleOrDefaultAsync(item => item.InstitutionId == scope.InstitutionId && item.LedgerId == ledger.Id, cancellationToken);
            var expected = TellerCashBalance.Calculate(ledger, balance);
            if (expected < 0) return (null, "The teller cash ledger has a negative book balance and cannot be closed.");
            return (new TellerCashCloseQuote(teller.UserId, teller.TellerName, teller.BranchId, expected, "TZS"), null);
        }
        catch (OverflowException)
        {
            return (null, "The teller cash book balance is outside the supported amount range.");
        }
    }

    public async Task<TellerCashCloseResult> CreateAsync(
        BranchScope scope,
        TellerCashCloseRequest request,
        CancellationToken cancellationToken)
    {
        if (request.CountedCashMinorUnits < 0) return TellerCashCloseResult.Fail("Counted cash cannot be negative.");
        if (string.IsNullOrWhiteSpace(request.SourceReference) || request.SourceReference.Trim().Length > 128)
            return TellerCashCloseResult.Fail("Enter a source reference up to 128 characters.");
        if (string.IsNullOrWhiteSpace(request.IdempotencyKey) || request.IdempotencyKey.Trim().Length > 128)
            return TellerCashCloseResult.Fail("Enter an idempotency key up to 128 characters.");
        if (request.Reference?.Trim().Length > 128) return TellerCashCloseResult.Fail("The reference cannot exceed 128 characters.");

        var key = request.IdempotencyKey.Trim();
        var fingerprint = $"{request.CountedCashMinorUnits}|{request.ValueDate:yyyy-MM-dd}|{request.SourceReference.Trim()}|{request.Reference?.Trim()}";
        var existing = await db.TellerCashCloseRecords.AsNoTracking()
            .SingleOrDefaultAsync(item => item.InstitutionId == scope.InstitutionId && item.IdempotencyKey == key, cancellationToken);
        if (existing is not null)
            return existing.RequestFingerprint == fingerprint
                ? TellerCashCloseResult.Ok(ToView(existing, await GetTellerNameAsync(scope, cancellationToken)))
                : TellerCashCloseResult.Fail("The idempotency key was already used for a different cash count.", 409);

        var quoteResult = await GetQuoteAsync(scope, cancellationToken);
        if (quoteResult.Quote is null) return TellerCashCloseResult.Fail(quoteResult.Error ?? "Teller cash balance is unavailable.", 409);
        var quote = quoteResult.Quote;

        var hasPendingClose = await db.TellerCashCloseRecords.AsNoTracking().AnyAsync(item =>
            item.InstitutionId == scope.InstitutionId && item.TellerUserId == scope.UserId && item.Status == "PendingApproval", cancellationToken);
        if (hasPendingClose) return TellerCashCloseResult.Fail("A teller cash close is already awaiting approval.", 409);

        var teller = await db.TellerInfos.AsNoTracking()
            .SingleAsync(item => item.InstitutionId == scope.InstitutionId && item.UserId == scope.UserId, cancellationToken);
        var variance = request.CountedCashMinorUnits - quote.ExpectedCashMinorUnits;
        if (variance == long.MinValue) return TellerCashCloseResult.Fail("The cash variance is outside the supported amount range.");
        var closeId = Guid.NewGuid();
        var now = clock.GetUtcNow();
        var close = new TellerCashCloseRecord
        {
            Id = closeId,
            InstitutionId = scope.InstitutionId,
            TellerUserId = scope.UserId,
            BranchId = quote.BranchId,
            TellerLedgerId = teller.GeneralLedgerId,
            OverageLedgerId = teller.OverageLedgerId,
            ShortageLedgerId = teller.ShortageLedgerId,
            ExpectedCashMinorUnits = quote.ExpectedCashMinorUnits,
            CountedCashMinorUnits = request.CountedCashMinorUnits,
            VarianceMinorUnits = variance,
            ValueDate = request.ValueDate,
            SourceReference = request.SourceReference.Trim(),
            IdempotencyKey = key,
            RequestFingerprint = fingerprint,
            Status = variance == 0 ? "Balanced" : "PendingApproval",
            CreatedAt = now,
            UpdatedAt = now,
        };

        if (variance == 0)
        {
            db.TellerCashCloseRecords.Add(close);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (IsUniqueViolation(ex))
            {
                db.ChangeTracker.Clear();
                return TellerCashCloseResult.Fail("A teller cash close is already awaiting approval.", 409);
            }
            return TellerCashCloseResult.Ok(ToView(close, quote.TellerName));
        }

        var absVariance = Math.Abs(variance);
        var ledgerIds = new[] { teller.GeneralLedgerId, teller.OverageLedgerId, teller.ShortageLedgerId }.Distinct().ToList();
        if (ledgerIds.Count != 3 || ledgerIds.Contains(Guid.Empty))
            return TellerCashCloseResult.Fail("The teller cash, overage, and shortage ledgers must be configured as separate accounts.", 409);
        var availableLedgerIds = await db.CoaLedgers.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.IsActive && ledgerIds.Contains(item.Id))
            .Select(item => item.Id)
            .ToListAsync(cancellationToken);
        if (availableLedgerIds.Count != 3)
            return TellerCashCloseResult.Fail("A teller close ledger is no longer available in the approved chart of accounts.", 409);

        var lines = TellerCashClosePosting.CreateLines(teller.GeneralLedgerId, teller.OverageLedgerId, teller.ShortageLedgerId, variance);
        var transactionRequest = new CreateTransactionRequest(
            "Till Closing",
            "Till Administration",
            absVariance,
            quote.Currency,
            0,
            0,
            string.IsNullOrWhiteSpace(request.Reference) ? quote.TellerName : request.Reference.Trim(),
            $"Teller cash close: expected {quote.ExpectedCashMinorUnits}; counted {request.CountedCashMinorUnits}; variance {variance} minor units.",
            request.ValueDate.ToString("yyyy-MM-dd"),
            request.SourceReference.Trim(),
            key,
            lines,
            Channel: TransactionChannelResolver.Teller);

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var created = await transactions.CreateAsync(scope, quote.BranchId, transactionRequest, cancellationToken);
        if (created.Transaction is null)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return TellerCashCloseResult.Fail(created.Error ?? "The teller cash adjustment could not be created.", created.StatusCode);
        }
        var submitted = await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken);
        if (submitted.Transaction is null)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return TellerCashCloseResult.Fail(submitted.Error ?? "The teller cash adjustment could not be submitted.", submitted.StatusCode);
        }

        close.TransactionId = submitted.Transaction.Id;
        db.TellerCashCloseRecords.Add(close);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            if (dbTransaction is not null) await dbTransaction.CommitAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return TellerCashCloseResult.Fail("A teller cash close is already awaiting approval.", 409);
        }
        return TellerCashCloseResult.Ok(ToView(close, quote.TellerName));
    }

    private static bool IsUniqueViolation(DbUpdateException exception)
    {
        for (var current = exception as Exception; current is not null; current = current.InnerException)
        {
            if (current is Npgsql.PostgresException { SqlState: "23505" }) return true;
        }
        return false;
    }

    private async Task<string> GetTellerNameAsync(BranchScope scope, CancellationToken cancellationToken) =>
        await db.TellerInfos.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.UserId == scope.UserId)
            .Select(item => item.TellerName)
            .FirstOrDefaultAsync(cancellationToken) ?? "Teller";

    private static TellerCashCloseView ToView(TellerCashCloseRecord close, string tellerName) => new(
        close.Id,
        close.TellerUserId,
        tellerName,
        close.BranchId,
        close.ExpectedCashMinorUnits,
        close.CountedCashMinorUnits,
        close.VarianceMinorUnits,
        close.ValueDate,
        close.TransactionId,
        close.Status);
}
