using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record ShareProductRequest(
    string Name,
    string? Description,
    long ParValueMinorUnits,
    long MinimumUnits,
    long MaximumUnits,
    int LockInDays,
    Guid ShareCapitalLedgerId,
    Guid? DividendPayableLedgerId,
    Guid? RetainedEarningsLedgerId,
    bool IsActive = true);

public sealed record OpenShareAccountRequest(
    Guid ClientId,
    string AccountNumber,
    Guid? ShareProductId = null,
    Guid? BranchId = null);

public sealed record SharePurchaseRequest(
    long Units,
    long AmountMinorUnits,
    Guid? CashLedgerId = null,
    Guid? SavingsAccountId = null,
    string? SourceReference = null,
    string? ValueDate = null,
    string? IdempotencyKey = null,
    string? Narration = null);

public sealed record ShareRedemptionRequest(
    long Units,
    long AmountMinorUnits,
    Guid? CashLedgerId = null,
    Guid? SavingsAccountId = null,
    string? SourceReference = null,
    string? ValueDate = null,
    string? IdempotencyKey = null,
    string? Narration = null);

public sealed record ShareTransferRequest(
    Guid TargetShareAccountId,
    long Units,
    string? Reference = null);

public sealed record ShareDividendDeclarationRequest(
    Guid ShareProductId,
    string FinancialYearLabel,
    DateOnly CutoffDate,
    decimal RatePercent,
    string? ValueDate = null,
    string? SourceReference = null,
    string? IdempotencyKey = null,
    string? Reason = null);

public sealed record ShareDividendPayoutRequest(
    Guid? CashLedgerId = null,
    Guid? SavingsAccountId = null,
    string? ValueDate = null,
    string? SourceReference = null,
    string? IdempotencyKey = null);

public sealed record ShareWorkflowResult(bool Success, string? Error, int StatusCode, Guid? TransactionId = null, object? Data = null)
{
    public static ShareWorkflowResult Ok(object? data = null, Guid? transactionId = null, int statusCode = 200) =>
        new(true, null, statusCode, transactionId, data);
    public static ShareWorkflowResult Fail(string error, int statusCode = 400) =>
        new(false, error, statusCode);
}

public sealed class ShareAccountService(
    EnterpriseDbContext db,
    TransactionPostingService transactions,
    TimeProvider clock)
{
    public async Task<IReadOnlyList<ShareProduct>> ListProductsAsync(Guid institutionId, CancellationToken cancellationToken) =>
        await db.ShareProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId)
            .OrderBy(p => p.Name)
            .ToListAsync(cancellationToken);

    public async Task<ShareWorkflowResult> CreateProductAsync(
        BranchScope scope, ShareProductRequest input, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input.Name))
            return ShareWorkflowResult.Fail("Share product name is required.");
        if (input.ParValueMinorUnits <= 0)
            return ShareWorkflowResult.Fail("Par value must be greater than zero.");
        if (input.MinimumUnits < 0 || input.MaximumUnits < 0)
            return ShareWorkflowResult.Fail("Share unit limits cannot be negative.");
        if (input.MaximumUnits > 0 && input.MaximumUnits < input.MinimumUnits)
            return ShareWorkflowResult.Fail("Maximum units cannot be less than minimum units.");
        if (input.LockInDays < 0)
            return ShareWorkflowResult.Fail("Lock-in days cannot be negative.");

        var name = input.Name.Trim();
        var duplicate = await db.ShareProducts.AsNoTracking().AnyAsync(
            p => p.InstitutionId == scope.InstitutionId && p.Name == name, cancellationToken);
        if (duplicate)
            return ShareWorkflowResult.Fail("A share product with that name already exists.", 409);

        var ledgerError = await ValidateProductLedgersAsync(scope.InstitutionId, input, cancellationToken);
        if (ledgerError is not null)
            return ShareWorkflowResult.Fail(ledgerError);

        var now = clock.GetUtcNow();
        var product = new ShareProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            Name = name,
            Description = input.Description?.Trim(),
            ParValueMinorUnits = input.ParValueMinorUnits,
            MinimumUnits = input.MinimumUnits,
            MaximumUnits = input.MaximumUnits,
            LockInDays = input.LockInDays,
            ShareCapitalLedgerId = input.ShareCapitalLedgerId,
            DividendPayableLedgerId = input.DividendPayableLedgerId,
            RetainedEarningsLedgerId = input.RetainedEarningsLedgerId,
            IsActive = input.IsActive,
            CreatedAt = now,
            UpdatedAt = now
        };
        db.ShareProducts.Add(product);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "share-product-created", "success", "share-service", now,
            "ShareProduct", product.Id.ToString(), product.Name));
        await db.SaveChangesAsync(cancellationToken);
        return ShareWorkflowResult.Ok(product, statusCode: 201);
    }

    public async Task<ShareWorkflowResult> UpdateProductAsync(
        BranchScope scope, Guid id, ShareProductRequest input, CancellationToken cancellationToken)
    {
        var product = await db.ShareProducts.SingleOrDefaultAsync(
            p => p.Id == id && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null)
            return ShareWorkflowResult.Fail("Share product not found.", 404);
        if (string.IsNullOrWhiteSpace(input.Name) || input.ParValueMinorUnits <= 0 || input.MinimumUnits < 0 ||
            input.MaximumUnits < 0 || (input.MaximumUnits > 0 && input.MaximumUnits < input.MinimumUnits) || input.LockInDays < 0)
            return ShareWorkflowResult.Fail("Share product terms are invalid.");

        var ledgerError = await ValidateProductLedgersAsync(scope.InstitutionId, input, cancellationToken);
        if (ledgerError is not null)
            return ShareWorkflowResult.Fail(ledgerError);

        var name = input.Name.Trim();
        var duplicate = await db.ShareProducts.AsNoTracking().AnyAsync(
            p => p.InstitutionId == scope.InstitutionId && p.Id != id && p.Name == name, cancellationToken);
        if (duplicate)
            return ShareWorkflowResult.Fail("A share product with that name already exists.", 409);

        product.Name = name;
        product.Description = input.Description?.Trim();
        product.ParValueMinorUnits = input.ParValueMinorUnits;
        product.MinimumUnits = input.MinimumUnits;
        product.MaximumUnits = input.MaximumUnits;
        product.LockInDays = input.LockInDays;
        product.ShareCapitalLedgerId = input.ShareCapitalLedgerId;
        product.DividendPayableLedgerId = input.DividendPayableLedgerId;
        product.RetainedEarningsLedgerId = input.RetainedEarningsLedgerId;
        product.IsActive = input.IsActive;
        product.UpdatedAt = clock.GetUtcNow();
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "share-product-updated", "success", "share-service", product.UpdatedAt,
            "ShareProduct", product.Id.ToString(), product.Name));
        await db.SaveChangesAsync(cancellationToken);
        return ShareWorkflowResult.Ok(product);
    }

    public async Task<ShareWorkflowResult> OpenAsync(
        BranchScope scope, OpenShareAccountRequest input, CancellationToken cancellationToken)
    {
        if (input.ClientId == Guid.Empty)
            return ShareWorkflowResult.Fail("Select a member before opening a share account.");

        var client = await db.Clients.AsNoTracking().SingleOrDefaultAsync(
            c => c.Id == input.ClientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null)
            return ShareWorkflowResult.Fail("Member not found in this institution.", 404);
        var branchId = input.BranchId ?? client.BranchId;
        if (branchId is not { } resolvedBranch || !scope.Allows(resolvedBranch))
            return ShareWorkflowResult.Fail("The member or selected branch is outside your granted branch scope.", 403);
        if (client.BranchId is { } clientBranch && clientBranch != resolvedBranch)
            return ShareWorkflowResult.Fail("Share account branch must match the member's branch.");

        if (input.ShareProductId is { } productId)
        {
            var productActive = await db.ShareProducts.AsNoTracking().AnyAsync(
                p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
            if (!productActive)
                return ShareWorkflowResult.Fail("The selected share product is missing or inactive.");
        }

        var number = string.IsNullOrWhiteSpace(input.AccountNumber)
            ? await new NumberSequenceService(db).NextShareAccountNumberAsync(scope.InstitutionId, cancellationToken)
            : input.AccountNumber.Trim();
        if (!NumberSequenceService.IsDigitsOnly(number))
            return ShareWorkflowResult.Fail("Share account number must contain numbers only (for example 9532040001).");
        var duplicate = await db.ShareAccounts.AsNoTracking().AnyAsync(
            a => a.InstitutionId == scope.InstitutionId && a.AccountNumber == number, cancellationToken);
        if (duplicate)
            return ShareWorkflowResult.Fail("A share account with that number already exists.", 409);

        var now = clock.GetUtcNow();
        var account = new ShareAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            BranchId = resolvedBranch,
            ShareProductId = input.ShareProductId,
            ClientId = client.Id,
            AccountNumber = number,
            Units = 0,
            TotalPaidMinorUnits = 0,
            Status = "ACTIVE",
            CreatedAt = now,
            UpdatedAt = now
        };
        db.ShareAccounts.Add(account);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "share-account-opened", "success", "share-service", now,
            "ShareAccount", account.Id.ToString(), account.AccountNumber));
        await db.SaveChangesAsync(cancellationToken);
        return ShareWorkflowResult.Ok(account, statusCode: 201);
    }

    public async Task<ShareWorkflowResult> RequestPurchaseAsync(
        BranchScope scope, Guid shareAccountId, SharePurchaseRequest input, CancellationToken cancellationToken)
    {
        if (input.Units <= 0)
            return ShareWorkflowResult.Fail("Share units must be greater than zero.");
        if ((input.CashLedgerId is null) == (input.SavingsAccountId is null))
            return ShareWorkflowResult.Fail("Choose either a cash/bank ledger or a member savings account to fund the share purchase.");

        var account = await db.ShareAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == shareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null)
            return ShareWorkflowResult.Fail("Share account not found.", 404);
        if (account.BranchId is not { } branchId || !scope.Allows(branchId))
            return ShareWorkflowResult.Fail("Share account is outside your granted branch scope.", 403);
        if (!string.Equals(account.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            return ShareWorkflowResult.Fail("Only an active share account can purchase shares.", 409);
        if (account.ShareProductId is not { } productId)
            return ShareWorkflowResult.Fail("Link this share account to an active share product before purchasing shares.", 409);

        var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
        if (product is null)
            return ShareWorkflowResult.Fail("The linked share product is missing or inactive.", 409);

        long expectedAmount;
        try { expectedAmount = checked(input.Units * product.ParValueMinorUnits); }
        catch (OverflowException) { return ShareWorkflowResult.Fail("Share purchase amount exceeds the supported range."); }

        if (input.AmountMinorUnits < 0)
            return ShareWorkflowResult.Fail("Share purchase amount cannot be negative.");
        if (input.AmountMinorUnits > 0 && input.AmountMinorUnits != expectedAmount)
            return ShareWorkflowResult.Fail($"Share purchase amount must equal {input.Units} x {product.ParValueMinorUnits} ({expectedAmount} minor units).");

        var (fundingLedgerId, fundingComponent, fundingError) =
            await ResolveFundingLedgerAsync(scope, account.ClientId, input.CashLedgerId, input.SavingsAccountId, cancellationToken);
        if (fundingError is not null || fundingLedgerId is not { } debitLedgerId)
            return ShareWorkflowResult.Fail(fundingError ?? "Funding ledger is unavailable.");

        var now = clock.GetUtcNow();
        var idempotencyKey = string.IsNullOrWhiteSpace(input.IdempotencyKey)
            ? $"share-purchase-{shareAccountId:N}-{Guid.NewGuid():N}"
            : input.IdempotencyKey.Trim();
        var sourceReference = string.IsNullOrWhiteSpace(input.SourceReference)
            ? $"SHR-BUY-{account.AccountNumber}-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6]}"
            : input.SourceReference.Trim();
        var valueDate = string.IsNullOrWhiteSpace(input.ValueDate)
            ? DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd")
            : input.ValueDate.Trim();

        var request = new CreateTransactionRequest(
            "Share Purchase",
            "Shares",
            expectedAmount,
            "TZS",
            0,
            0,
            $"Share purchase {account.AccountNumber} ({input.Units} units)",
            string.IsNullOrWhiteSpace(input.Narration) ? $"Purchase of {input.Units} share unit(s) for {account.AccountNumber}." : input.Narration.Trim(),
            valueDate,
            sourceReference,
            idempotencyKey,
            [
                new PostingLineInput(debitLedgerId, expectedAmount, 0, fundingComponent),
                new PostingLineInput(product.ShareCapitalLedgerId, 0, expectedAmount, "Shares")
            ],
            LoanPosting: null,
            SavingsAccountId: input.SavingsAccountId,
            Channel: input.SavingsAccountId.HasValue ? TransactionChannelResolver.InternalTransfer : "",
            SharePosting: new SharePostingInput(account.Id, "PURCHASE", input.Units));

        var created = await transactions.CreateAsync(scope, branchId, request, cancellationToken);
        if (created.Transaction is null)
            return ShareWorkflowResult.Fail(created.Error ?? "Share purchase transaction could not be created.", created.StatusCode);

        var submitted = created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
            : created;
        if (submitted.Transaction is null)
            return ShareWorkflowResult.Fail(submitted.Error ?? "Share purchase transaction could not be submitted.", submitted.StatusCode);

        return ShareWorkflowResult.Ok(
            new { transactionId = submitted.Transaction.Id, status = submitted.Transaction.Status, amountMinorUnits = expectedAmount },
            submitted.Transaction.Id,
            202);
    }

    public async Task<ShareWorkflowResult> RequestRedemptionAsync(
        BranchScope scope, Guid shareAccountId, ShareRedemptionRequest input, CancellationToken cancellationToken)
    {
        if (input.Units <= 0)
            return ShareWorkflowResult.Fail("Share units to redeem must be greater than zero.");
        if ((input.CashLedgerId is null) == (input.SavingsAccountId is null))
            return ShareWorkflowResult.Fail("Choose either a cash/bank ledger or a member savings account to settle the share redemption.");

        var account = await db.ShareAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == shareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null)
            return ShareWorkflowResult.Fail("Share account not found.", 404);
        if (account.BranchId is not { } branchId || !scope.Allows(branchId))
            return ShareWorkflowResult.Fail("Share account is outside your granted branch scope.", 403);
        if (!string.Equals(account.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            return ShareWorkflowResult.Fail("Only an active share account can redeem shares.", 409);
        if (account.ShareProductId is not { } productId)
            return ShareWorkflowResult.Fail("Link this share account to an active share product before redeeming shares.", 409);

        var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
        if (product is null)
            return ShareWorkflowResult.Fail("The linked share product is missing or inactive.", 409);

        long expectedAmount;
        try { expectedAmount = checked(input.Units * product.ParValueMinorUnits); }
        catch (OverflowException) { return ShareWorkflowResult.Fail("Share redemption amount exceeds the supported range."); }

        if (input.AmountMinorUnits < 0)
            return ShareWorkflowResult.Fail("Share redemption amount cannot be negative.");
        if (input.AmountMinorUnits > 0 && input.AmountMinorUnits != expectedAmount)
            return ShareWorkflowResult.Fail($"Share redemption amount must equal {input.Units} x {product.ParValueMinorUnits} ({expectedAmount} minor units).");

        var (settlementLedgerId, settlementComponent, settlementError) =
            await ResolveFundingLedgerAsync(scope, account.ClientId, input.CashLedgerId, input.SavingsAccountId, cancellationToken);
        if (settlementError is not null || settlementLedgerId is not { } creditLedgerId)
            return ShareWorkflowResult.Fail(settlementError ?? "Settlement ledger is unavailable.");

        var now = clock.GetUtcNow();
        var idempotencyKey = string.IsNullOrWhiteSpace(input.IdempotencyKey)
            ? $"share-redemption-{shareAccountId:N}-{Guid.NewGuid():N}"
            : input.IdempotencyKey.Trim();
        var sourceReference = string.IsNullOrWhiteSpace(input.SourceReference)
            ? $"SHR-RED-{account.AccountNumber}-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6]}"
            : input.SourceReference.Trim();
        var valueDate = string.IsNullOrWhiteSpace(input.ValueDate)
            ? DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd")
            : input.ValueDate.Trim();

        var request = new CreateTransactionRequest(
            "Share Redemption",
            "Shares",
            expectedAmount,
            "TZS",
            0,
            0,
            $"Share redemption {account.AccountNumber} ({input.Units} units)",
            string.IsNullOrWhiteSpace(input.Narration) ? $"Redemption of {input.Units} share unit(s) from {account.AccountNumber}." : input.Narration.Trim(),
            valueDate,
            sourceReference,
            idempotencyKey,
            [
                new PostingLineInput(product.ShareCapitalLedgerId, expectedAmount, 0, "Shares"),
                new PostingLineInput(creditLedgerId, 0, expectedAmount, settlementComponent)
            ],
            LoanPosting: null,
            SavingsAccountId: input.SavingsAccountId,
            Channel: input.SavingsAccountId.HasValue ? TransactionChannelResolver.InternalTransfer : "",
            SharePosting: new SharePostingInput(account.Id, "REDEMPTION", input.Units));

        var created = await transactions.CreateAsync(scope, branchId, request, cancellationToken);
        if (created.Transaction is null)
            return ShareWorkflowResult.Fail(created.Error ?? "Share redemption transaction could not be created.", created.StatusCode);

        var submitted = created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
            : created;
        if (submitted.Transaction is null)
            return ShareWorkflowResult.Fail(submitted.Error ?? "Share redemption transaction could not be submitted.", submitted.StatusCode);

        return ShareWorkflowResult.Ok(
            new { transactionId = submitted.Transaction.Id, status = submitted.Transaction.Status, amountMinorUnits = expectedAmount },
            submitted.Transaction.Id,
            202);
    }

    public async Task<ShareWorkflowResult> TransferAsync(
        BranchScope scope, Guid sourceShareAccountId, ShareTransferRequest input, CancellationToken cancellationToken)
    {
        if (input.Units <= 0)
            return ShareWorkflowResult.Fail("Transfer units must be greater than zero.");
        if (input.TargetShareAccountId == Guid.Empty || input.TargetShareAccountId == sourceShareAccountId)
            return ShareWorkflowResult.Fail("Select a different target share account.");

        var source = await db.ShareAccounts.SingleOrDefaultAsync(
            a => a.Id == sourceShareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        var target = await db.ShareAccounts.SingleOrDefaultAsync(
            a => a.Id == input.TargetShareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (source is null || target is null)
            return ShareWorkflowResult.Fail("Source or target share account was not found.", 404);
        if (source.BranchId is null || !scope.Allows(source.BranchId) || target.BranchId is null || !scope.Allows(target.BranchId))
            return ShareWorkflowResult.Fail("Both share accounts must be within your granted branch scope.", 403);
        if (!string.Equals(source.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(target.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            return ShareWorkflowResult.Fail("Both share accounts must be active.", 409);
        if (source.ShareProductId is not { } productId || source.ShareProductId != target.ShareProductId)
            return ShareWorkflowResult.Fail("Share transfers require both accounts to use the same share product.", 409);

        var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
        if (product is null)
            return ShareWorkflowResult.Fail("The linked share product is missing or inactive.", 409);

        var now = clock.GetUtcNow();
        if (product.LockInDays > 0 && now < source.CreatedAt.AddDays(product.LockInDays))
        {
            var unlockDate = source.CreatedAt.AddDays(product.LockInDays);
            return ShareWorkflowResult.Fail($"Share account is within its {product.LockInDays}-day lock-in period until {unlockDate:yyyy-MM-dd}.", 409);
        }
        if (input.Units > source.Units)
            return ShareWorkflowResult.Fail("Insufficient share units to transfer.", 409);
        if (source.Units - input.Units < product.MinimumUnits)
            return ShareWorkflowResult.Fail($"Transfer would reduce the source account below the minimum of {product.MinimumUnits} units.", 409);
        if (product.MaximumUnits > 0 && target.Units + input.Units > product.MaximumUnits)
            return ShareWorkflowResult.Fail($"Transfer would exceed the target account maximum of {product.MaximumUnits} units.", 409);

        long amountMinorUnits;
        try { amountMinorUnits = checked(input.Units * product.ParValueMinorUnits); }
        catch (OverflowException) { return ShareWorkflowResult.Fail("Transfer amount exceeds the supported range."); }

        if (amountMinorUnits > source.TotalPaidMinorUnits)
            return ShareWorkflowResult.Fail("Source share account paid balance is insufficient for this transfer.", 409);

        var coverError = await CheckLoanShareCoverAsync(db, scope.InstitutionId, source.ClientId, source.Id, amountMinorUnits, cancellationToken);
        if (coverError is not null)
            return ShareWorkflowResult.Fail(coverError, 409);

        var valueDate = DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd");
        var reference = string.IsNullOrWhiteSpace(input.Reference)
            ? $"SHR-XFER-{source.AccountNumber}-{target.AccountNumber}-{now:yyyyMMddHHmmss}"
            : input.Reference.Trim();
        var idempotencyKey = $"share-transfer-{source.Id:N}-{target.Id:N}-{Guid.NewGuid():N}";

        var request = new CreateTransactionRequest(
            "Share Transfer",
            "Shares",
            amountMinorUnits,
            "TZS",
            0,
            0,
            reference,
            $"Share transfer of {input.Units} unit(s) from {source.AccountNumber} to {target.AccountNumber}.",
            valueDate,
            reference,
            idempotencyKey,
            [
                new PostingLineInput(product.ShareCapitalLedgerId, amountMinorUnits, 0, "ShareTransferOut"),
                new PostingLineInput(product.ShareCapitalLedgerId, 0, amountMinorUnits, "ShareTransferIn")
            ],
            Channel: TransactionChannelResolver.InternalTransfer,
            SharePosting: new SharePostingInput(source.Id, "TRANSFER", input.Units, CounterpartyShareAccountId: target.Id));

        var created = await transactions.CreateAsync(scope, source.BranchId.Value, request, cancellationToken);
        if (created.Transaction is null)
            return ShareWorkflowResult.Fail(created.Error ?? "Share transfer transaction could not be created.", created.StatusCode);

        var submitted = created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
            : created;
        if (submitted.Transaction is null)
            return ShareWorkflowResult.Fail(submitted.Error ?? "Share transfer transaction could not be submitted.", submitted.StatusCode);

        return ShareWorkflowResult.Ok(
            new { transactionId = submitted.Transaction.Id, status = submitted.Transaction.Status, reference, units = input.Units, amountMinorUnits },
            submitted.Transaction.Id,
            202);
    }

    public async Task<ShareWorkflowResult> DeclareDividendAsync(
        BranchScope scope, ShareDividendDeclarationRequest input, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input.FinancialYearLabel))
            return ShareWorkflowResult.Fail("Financial year label is required.");
        if (input.RatePercent <= 0 || input.RatePercent > 100m)
            return ShareWorkflowResult.Fail("Dividend rate must be greater than 0 and at most 100%.");

        var yearLabel = input.FinancialYearLabel.Trim();
        var duplicateExists = await db.ShareDividendDeclarations.AsNoTracking().AnyAsync(
            d => d.InstitutionId == scope.InstitutionId &&
                 d.ShareProductId == input.ShareProductId &&
                 d.FinancialYearLabel == yearLabel &&
                 d.Status != "REJECTED", cancellationToken);
        if (duplicateExists)
            return ShareWorkflowResult.Fail($"A dividend declaration already exists for {yearLabel} on this share product.", 409);

        var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == input.ShareProductId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
        if (product is null)
            return ShareWorkflowResult.Fail("Share product not found or inactive.", 404);
        if (product.DividendPayableLedgerId is not { } dividendPayableLedgerId ||
            product.RetainedEarningsLedgerId is not { } retainedEarningsLedgerId)
            return ShareWorkflowResult.Fail("Configure both Retained Earnings and Dividend Payable COA ledgers on the share product before declaring dividends.", 409);

        var cutoffEnd = input.CutoffDate.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);
        var eligibleAccounts = await db.ShareAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == scope.InstitutionId &&
                a.ShareProductId == product.Id &&
                a.Status == "ACTIVE" &&
                a.Units > 0 &&
                a.TotalPaidMinorUnits > 0 &&
                a.CreatedAt <= cutoffEnd)
            .ToListAsync(cancellationToken);
        if (!scope.InstitutionWide)
            eligibleAccounts = eligibleAccounts.Where(a => scope.Allows(a.BranchId)).ToList();

        var declarationId = Guid.NewGuid();
        var payouts = new List<ShareDividendPayout>();
        long totalPayout = 0;
        try
        {
            foreach (var account in eligibleAccounts)
            {
                var amount = decimal.ToInt64(decimal.Round(
                    account.TotalPaidMinorUnits * input.RatePercent / 100m, 0, MidpointRounding.AwayFromZero));
                if (amount <= 0) continue;
                totalPayout = checked(totalPayout + amount);
                payouts.Add(new ShareDividendPayout
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = scope.InstitutionId,
                    DeclarationId = declarationId,
                    ShareAccountId = account.Id,
                    ClientId = account.ClientId,
                    EligibleUnits = account.Units,
                    AmountMinorUnits = amount,
                    Status = "PENDING"
                });
            }
        }
        catch (OverflowException)
        {
            return ShareWorkflowResult.Fail("Calculated dividend payout exceeds the supported amount range.");
        }

        if (payouts.Count == 0)
            return ShareWorkflowResult.Fail("No eligible share accounts have positive dividend payouts for the selected cutoff date and rate.", 409);

        var branchId = scope.InstitutionWide
            ? (eligibleAccounts.FirstOrDefault(a => a.BranchId.HasValue)?.BranchId
                ?? await db.Branches.AsNoTracking().Where(b => b.InstitutionId == scope.InstitutionId).Select(b => (Guid?)b.Id).FirstOrDefaultAsync(cancellationToken))
            : scope.BranchIds.FirstOrDefault();
        if (branchId is not { } postingBranchId || !scope.Allows(postingBranchId))
            return ShareWorkflowResult.Fail("No authorized branch is available for posting the dividend declaration.", 403);

        var now = clock.GetUtcNow();
        var declaration = new ShareDividendDeclaration
        {
            Id = declarationId,
            InstitutionId = scope.InstitutionId,
            BranchId = postingBranchId,
            ShareProductId = product.Id,
            FinancialYearLabel = yearLabel,
            CutoffDate = input.CutoffDate,
            RatePercent = input.RatePercent,
            TotalPayoutMinorUnits = totalPayout,
            Status = "PENDING_APPROVAL",
            MakerUserId = scope.UserId,
            Reason = input.Reason?.Trim(),
            CreatedAt = now
        };

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;
        db.ShareDividendDeclarations.Add(declaration);
        db.ShareDividendPayouts.AddRange(payouts);
        await db.SaveChangesAsync(cancellationToken);

        var sourceReference = string.IsNullOrWhiteSpace(input.SourceReference)
            ? $"SHR-DIV-DECL-{declarationId:N}"[..Math.Min(44, $"SHR-DIV-DECL-{declarationId:N}".Length)]
            : input.SourceReference.Trim();
        var idempotencyKey = string.IsNullOrWhiteSpace(input.IdempotencyKey)
            ? $"share-dividend-decl-{declarationId:N}"
            : input.IdempotencyKey.Trim();
        var valueDate = string.IsNullOrWhiteSpace(input.ValueDate)
            ? input.CutoffDate.ToString("yyyy-MM-dd")
            : input.ValueDate.Trim();

        var request = new CreateTransactionRequest(
            "Share Dividend Declaration",
            "Shares",
            totalPayout,
            "TZS",
            0,
            0,
            $"Dividend declaration {declaration.FinancialYearLabel} ({input.RatePercent}%)",
            input.Reason?.Trim() ?? $"Declared share dividend for {product.Name} ({declaration.FinancialYearLabel}).",
            valueDate,
            sourceReference,
            idempotencyKey,
            [
                new PostingLineInput(retainedEarningsLedgerId, totalPayout, 0, "RetainedEarnings"),
                new PostingLineInput(dividendPayableLedgerId, 0, totalPayout, "DividendPayable")
            ],
            SharePosting: new SharePostingInput(null, "DIVIDEND_DECLARATION", 0, declaration.Id));

        var created = await transactions.CreateAsync(scope, postingBranchId, request, cancellationToken);
        if (created.Transaction is null)
        {
            if (dbTransaction is not null)
            {
                await dbTransaction.RollbackAsync(cancellationToken);
                db.ChangeTracker.Clear();
            }
            else
            {
                db.ShareDividendPayouts.RemoveRange(payouts);
                db.ShareDividendDeclarations.Remove(declaration);
                await db.SaveChangesAsync(cancellationToken);
            }
            return ShareWorkflowResult.Fail(created.Error ?? "Dividend declaration journal could not be created.", created.StatusCode);
        }

        var submitted = created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
            : created;
        if (submitted.Transaction is null)
        {
            if (dbTransaction is not null)
            {
                await dbTransaction.RollbackAsync(cancellationToken);
                db.ChangeTracker.Clear();
            }
            else
            {
                db.FinancialTransactions.Remove(created.Transaction);
                db.ShareDividendPayouts.RemoveRange(payouts);
                db.ShareDividendDeclarations.Remove(declaration);
                await db.SaveChangesAsync(cancellationToken);
            }
            return ShareWorkflowResult.Fail(submitted.Error ?? "Dividend declaration journal could not be submitted.", submitted.StatusCode);
        }

        declaration.DeclarationTransactionId = submitted.Transaction.Id;
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "share-dividend-declared", "success", "share-service", now,
            "ShareDividendDeclaration", declaration.Id.ToString(), $"{declaration.FinancialYearLabel} ({totalPayout})"));
        await db.SaveChangesAsync(cancellationToken);
        if (dbTransaction is not null) await dbTransaction.CommitAsync(cancellationToken);
        return ShareWorkflowResult.Ok(new { declaration, payoutCount = payouts.Count, transactionId = submitted.Transaction.Id }, submitted.Transaction.Id, 202);
    }

    public async Task<ShareWorkflowResult> RequestDividendPayoutAsync(
        BranchScope scope, Guid declarationId, Guid payoutId, ShareDividendPayoutRequest input, CancellationToken cancellationToken)
    {
        if ((input.CashLedgerId is null) == (input.SavingsAccountId is null))
            return ShareWorkflowResult.Fail("Choose either a cash/bank ledger or the member's savings account for dividend payout.");

        var declaration = await db.ShareDividendDeclarations.AsNoTracking().SingleOrDefaultAsync(
            d => d.Id == declarationId && d.InstitutionId == scope.InstitutionId, cancellationToken);
        if (declaration is null)
            return ShareWorkflowResult.Fail("Dividend declaration not found.", 404);
        if (declaration.Status != "APPROVED")
            return ShareWorkflowResult.Fail("Only an approved dividend declaration can be paid out.", 409);

        var payout = await db.ShareDividendPayouts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == payoutId && p.DeclarationId == declarationId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (payout is null)
            return ShareWorkflowResult.Fail("Dividend payout record not found.", 404);
        if (payout.Status != "PENDING")
            return ShareWorkflowResult.Fail("This dividend payout has already been processed.", 409);

        var shareAccount = await db.ShareAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == payout.ShareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (shareAccount is null)
            return ShareWorkflowResult.Fail("Linked share account not found.", 404);
        if (shareAccount.BranchId is not { } branchId || !scope.Allows(branchId))
            return ShareWorkflowResult.Fail("Share account is outside your granted branch scope.", 403);

        var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == declaration.ShareProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product?.DividendPayableLedgerId is not { } dividendPayableLedgerId)
            return ShareWorkflowResult.Fail("Share product is missing its Dividend Payable ledger.", 409);

        var (settlementLedgerId, settlementComponent, settlementError) =
            await ResolveFundingLedgerAsync(scope, payout.ClientId, input.CashLedgerId, input.SavingsAccountId, cancellationToken);
        if (settlementError is not null || settlementLedgerId is not { } creditLedgerId)
            return ShareWorkflowResult.Fail(settlementError ?? "Settlement ledger is unavailable.");

        var now = clock.GetUtcNow();
        var sourceReference = string.IsNullOrWhiteSpace(input.SourceReference)
            ? $"SHR-DIV-PAY-{payout.Id:N}"[..Math.Min(44, $"SHR-DIV-PAY-{payout.Id:N}".Length)]
            : input.SourceReference.Trim();
        var idempotencyKey = string.IsNullOrWhiteSpace(input.IdempotencyKey)
            ? $"share-dividend-pay-{payout.Id:N}"
            : input.IdempotencyKey.Trim();
        var valueDate = string.IsNullOrWhiteSpace(input.ValueDate)
            ? DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd")
            : input.ValueDate.Trim();

        var request = new CreateTransactionRequest(
            "Share Dividend Payout",
            "Shares",
            payout.AmountMinorUnits,
            "TZS",
            0,
            0,
            $"Dividend payout {declaration.FinancialYearLabel} - {shareAccount.AccountNumber}",
            $"Dividend payout for share account {shareAccount.AccountNumber} ({declaration.FinancialYearLabel}).",
            valueDate,
            sourceReference,
            idempotencyKey,
            [
                new PostingLineInput(dividendPayableLedgerId, payout.AmountMinorUnits, 0, "DividendPayable"),
                new PostingLineInput(creditLedgerId, 0, payout.AmountMinorUnits, settlementComponent)
            ],
            SavingsAccountId: input.SavingsAccountId,
            Channel: input.SavingsAccountId.HasValue ? TransactionChannelResolver.InternalTransfer : "",
            SharePosting: new SharePostingInput(shareAccount.Id, "DIVIDEND_PAYOUT", 0, declaration.Id, payout.Id));

        var created = await transactions.CreateAsync(scope, branchId, request, cancellationToken);
        if (created.Transaction is null)
            return ShareWorkflowResult.Fail(created.Error ?? "Dividend payout transaction could not be created.", created.StatusCode);

        var submitted = created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
            : created;
        if (submitted.Transaction is null)
            return ShareWorkflowResult.Fail(submitted.Error ?? "Dividend payout transaction could not be submitted.", submitted.StatusCode);

        return ShareWorkflowResult.Ok(
            new { transactionId = submitted.Transaction.Id, status = submitted.Transaction.Status, amountMinorUnits = payout.AmountMinorUnits },
            submitted.Transaction.Id,
            202);
    }

    public async Task<IReadOnlyList<ShareAccount>> ListAsync(BranchScope scope, CancellationToken cancellationToken)
    {
        var accounts = await db.ShareAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == scope.InstitutionId)
            .OrderBy(a => a.AccountNumber)
            .ToListAsync(cancellationToken);
        return scope.InstitutionWide ? accounts : accounts.Where(a => scope.Allows(a.BranchId)).ToList();
    }

    public async Task<IReadOnlyList<ShareTransaction>?> GetTransactionsAsync(
        BranchScope scope, Guid shareAccountId, CancellationToken cancellationToken)
    {
        var account = await db.ShareAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == shareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null || (!scope.InstitutionWide && !scope.Allows(account.BranchId)))
            return null;
        return await db.ShareTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == scope.InstitutionId && t.ShareAccountId == shareAccountId)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ShareDividendDeclaration>> ListDividendsAsync(
        BranchScope scope, CancellationToken cancellationToken)
    {
        var items = await db.ShareDividendDeclarations.AsNoTracking()
            .Where(d => d.InstitutionId == scope.InstitutionId)
            .OrderByDescending(d => d.CreatedAt)
            .ToListAsync(cancellationToken);
        return scope.InstitutionWide ? items : items.Where(d => d.BranchId is null || scope.Allows(d.BranchId)).ToList();
    }

    public async Task<IReadOnlyList<ShareDividendPayout>> ListDividendPayoutsAsync(
        BranchScope scope, Guid declarationId, CancellationToken cancellationToken)
    {
        var payouts = await db.ShareDividendPayouts.AsNoTracking()
            .Where(p => p.InstitutionId == scope.InstitutionId && p.DeclarationId == declarationId)
            .OrderBy(p => p.ShareAccountId)
            .ToListAsync(cancellationToken);
        if (scope.InstitutionWide) return payouts;
        var allowedAccountIds = (await db.ShareAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == scope.InstitutionId)
            .Select(a => new { a.Id, a.BranchId })
            .ToListAsync(cancellationToken))
            .Where(a => scope.Allows(a.BranchId))
            .Select(a => a.Id)
            .ToHashSet();
        return payouts.Where(p => allowedAccountIds.Contains(p.ShareAccountId)).ToList();
    }

    internal static async Task<string?> CheckLoanShareCoverAsync(
        EnterpriseDbContext db, Guid institutionId, Guid clientId, Guid shareAccountId, long redeemingMinorUnits,
        CancellationToken cancellationToken)
    {
        var openLoans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.ClientId == clientId &&
                (l.Status == "ACTIVE" || l.Status == "DISBURSED" || l.Status == "DELINQUENT"))
            .ToListAsync(cancellationToken);
        if (openLoans.Count == 0) return null;

        var totalShareValue = await db.ShareAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == institutionId && a.ClientId == clientId && a.Status == "ACTIVE")
            .SumAsync(a => a.TotalPaidMinorUnits, cancellationToken);
        var remainingShareValue = Math.Max(0, totalShareValue - redeemingMinorUnits);

        foreach (var loan in openLoans.Where(l => l.MultiplierOnShares > 0))
        {
            var outstanding = Math.Max(0, loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits);
            if (outstanding <= 0) continue;
            var requiredCover = (long)Math.Ceiling(outstanding / (decimal)loan.MultiplierOnShares);
            if (remainingShareValue < requiredCover)
                return $"Share reduction would breach the required share cover for open loan {loan.AccountNumber}.";
        }
        return null;
    }

    private async Task<string?> ValidateProductLedgersAsync(
        Guid institutionId, ShareProductRequest input, CancellationToken cancellationToken)
    {
        var requiredIds = new List<Guid> { input.ShareCapitalLedgerId };
        if (input.DividendPayableLedgerId is { } divId) requiredIds.Add(divId);
        if (input.RetainedEarningsLedgerId is { } reId) requiredIds.Add(reId);

        var activeCount = await db.CoaLedgers.AsNoTracking().CountAsync(
            l => l.InstitutionId == institutionId && l.IsActive && requiredIds.Contains(l.Id), cancellationToken);
        return activeCount == requiredIds.Distinct().Count()
            ? null
            : "Every configured share product ledger must be an active ledger in the approved chart of accounts.";
    }

    private async Task<(Guid? LedgerId, string Component, string? Error)> ResolveFundingLedgerAsync(
        BranchScope scope, Guid expectedClientId, Guid? cashLedgerId, Guid? savingsAccountId,
        CancellationToken cancellationToken)
    {
        if (cashLedgerId is { } cashId)
        {
            var match = await (from l in db.CoaLedgers.AsNoTracking()
                               join g in db.CoaGroups.AsNoTracking() on l.GroupId equals g.Id
                               where l.InstitutionId == scope.InstitutionId && g.InstitutionId == scope.InstitutionId &&
                                     l.Id == cashId && l.IsActive && g.IsActive
                               select new { l.Id, g.GroupType }).SingleOrDefaultAsync(cancellationToken);
            var isAsset = match is not null &&
                (string.Equals(match.GroupType, "Asset", StringComparison.OrdinalIgnoreCase) ||
                 string.Equals(match.GroupType, "Assets", StringComparison.OrdinalIgnoreCase));
            return isAsset
                ? (cashId, "Cash", null)
                : (null, "Cash", "Selected cash or bank ledger must be an active asset ledger.");
        }

        if (savingsAccountId is { } savingsId)
        {
            var savings = await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(
                a => a.Id == savingsId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            if (savings is null) return (null, "Savings", "Savings account not found.");
            if (savings.ClientId != expectedClientId)
                return (null, "Savings", "Selected savings account must belong to the same member.");
            if (!string.Equals(savings.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return (null, "Savings", "Selected savings account is not active.");
            var product = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == savings.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
            if (product is null || string.IsNullOrWhiteSpace(product.GeneralLedgerCode))
                return (null, "Savings", "Savings product is missing its approved control ledger code.");
            var ledger = await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(
                l => l.InstitutionId == scope.InstitutionId && l.Code == product.GeneralLedgerCode && l.IsActive, cancellationToken);
            return ledger is not null
                ? (ledger.Id, "Savings", null)
                : (null, "Savings", "Savings product control ledger is missing or inactive.");
        }

        return (null, "", "A funding ledger or savings account is required.");
    }
}
