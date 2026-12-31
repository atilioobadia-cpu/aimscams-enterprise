using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record TermDepositProductRequest(
    string Name,
    string DepositType,
    string? Description,
    long MinPrincipalMinorUnits,
    long MaxPrincipalMinorUnits,
    int MinTenureDays,
    int MaxTenureDays,
    decimal AnnualInterestRatePercent,
    decimal WithholdingTaxRatePercent,
    decimal PrematurePenaltyRatePercent,
    Guid DepositLiabilityLedgerId,
    Guid InterestExpenseLedgerId,
    Guid InterestPayableLedgerId,
    Guid? WithholdingTaxLedgerId = null,
    Guid? PenaltyIncomeLedgerId = null,
    string CompoundingFrequency = "MATURITY",
    bool IsActive = true);

public sealed record OpenTermDepositRequest(
    Guid ProductId,
    Guid ClientId,
    string AccountNumber,
    long PrincipalMinorUnits,
    int TenureDays,
    DateOnly? StartDate = null,
    Guid? BranchId = null,
    Guid? CashLedgerId = null,
    Guid? FundingSavingsAccountId = null,
    Guid? LinkedSavingsAccountId = null,
    string MaturityAction = "PAYOUT_SAVINGS",
    int RecurringInstallmentCount = 0,
    string? IdempotencyKey = null);

public sealed record TermDepositSettlementRequest(
    DateOnly? AsOfDate = null,
    Guid? PayoutCashLedgerId = null,
    Guid? PayoutSavingsAccountId = null,
    string? Reason = null);

public sealed record PayRecurringInstallmentRequest(
    int InstallmentNo,
    long AmountMinorUnits,
    Guid? CashLedgerId = null,
    Guid? FundingSavingsAccountId = null,
    DateOnly? ValueDate = null);

public sealed record TermDepositResult(
    bool Success,
    string? Error,
    int StatusCode,
    object? Data = null,
    Guid? JournalEntryId = null)
{
    public static TermDepositResult Ok(object? data = null, Guid? journalEntryId = null, int statusCode = 200) =>
        new(true, null, statusCode, data, journalEntryId);
    public static TermDepositResult Fail(string error, int statusCode = 400) =>
        new(false, error, statusCode);
}

public sealed class TermDepositService(
    EnterpriseDbContext db,
    TimeProvider clock)
{
    public async Task<IReadOnlyList<TermDepositProduct>> ListProductsAsync(
        Guid institutionId, CancellationToken cancellationToken) =>
        await db.TermDepositProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId)
            .OrderBy(p => p.Name)
            .ToListAsync(cancellationToken);

    public async Task<TermDepositResult> CreateProductAsync(
        BranchScope scope, TermDepositProductRequest input, CancellationToken cancellationToken)
    {
        var type = (input.DepositType ?? "").Trim().ToUpperInvariant();
        if (type is not ("FIXED" or "RECURRING"))
            return TermDepositResult.Fail("DepositType must be FIXED or RECURRING.");
        if (string.IsNullOrWhiteSpace(input.Name))
            return TermDepositResult.Fail("Product name is required.");
        if (input.MinPrincipalMinorUnits < 0 || input.MaxPrincipalMinorUnits < input.MinPrincipalMinorUnits)
            return TermDepositResult.Fail("Principal limits are invalid.");
        if (input.MinTenureDays <= 0 || input.MaxTenureDays < input.MinTenureDays)
            return TermDepositResult.Fail("Tenure limits are invalid.");
        if (input.AnnualInterestRatePercent < 0 || input.WithholdingTaxRatePercent is < 0 or > 100 || input.PrematurePenaltyRatePercent is < 0 or > 100)
            return TermDepositResult.Fail("Interest, WHT, or penalty rate is out of bounds.");

        var name = input.Name.Trim();
        var duplicate = await db.TermDepositProducts.AsNoTracking()
            .AnyAsync(p => p.InstitutionId == scope.InstitutionId && p.Name == name, cancellationToken);
        if (duplicate)
            return TermDepositResult.Fail("A term deposit product with that name already exists.", 409);

        var requiredLedgers = new[] { input.DepositLiabilityLedgerId, input.InterestExpenseLedgerId, input.InterestPayableLedgerId };
        var activeLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && l.IsActive && requiredLedgers.Contains(l.Id))
            .CountAsync(cancellationToken);
        if (activeLedgers != requiredLedgers.Distinct().Count())
            return TermDepositResult.Fail("One or more required GL ledgers are missing or inactive.");

        var now = clock.GetUtcNow();
        var product = new TermDepositProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            Name = name,
            DepositType = type,
            Description = input.Description?.Trim(),
            MinPrincipalMinorUnits = input.MinPrincipalMinorUnits,
            MaxPrincipalMinorUnits = input.MaxPrincipalMinorUnits,
            MinTenureDays = input.MinTenureDays,
            MaxTenureDays = input.MaxTenureDays,
            AnnualInterestRatePercent = input.AnnualInterestRatePercent,
            WithholdingTaxRatePercent = input.WithholdingTaxRatePercent,
            PrematurePenaltyRatePercent = input.PrematurePenaltyRatePercent,
            CompoundingFrequency = string.IsNullOrWhiteSpace(input.CompoundingFrequency) ? "MATURITY" : input.CompoundingFrequency.Trim().ToUpperInvariant(),
            DepositLiabilityLedgerId = input.DepositLiabilityLedgerId,
            InterestExpenseLedgerId = input.InterestExpenseLedgerId,
            InterestPayableLedgerId = input.InterestPayableLedgerId,
            WithholdingTaxLedgerId = input.WithholdingTaxLedgerId,
            PenaltyIncomeLedgerId = input.PenaltyIncomeLedgerId,
            IsActive = input.IsActive,
            CreatedAt = now,
            UpdatedAt = now
        };
        db.TermDepositProducts.Add(product);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "term-deposit-product-created", "success", "term-deposit-service", now,
            "TermDepositProduct", product.Id.ToString(), $"{product.Name} ({product.DepositType})"));
        await db.SaveChangesAsync(cancellationToken);
        return TermDepositResult.Ok(product, statusCode: 201);
    }

    public async Task<IReadOnlyList<TermDepositAccount>> ListAccountsAsync(
        BranchScope scope, CancellationToken cancellationToken)
    {
        var accounts = await db.TermDepositAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == scope.InstitutionId)
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync(cancellationToken);
        return scope.InstitutionWide ? accounts : accounts.Where(a => scope.Allows(a.BranchId)).ToList();
    }

    public async Task<TermDepositResult> OpenAccountAsync(
        BranchScope scope, OpenTermDepositRequest input, CancellationToken cancellationToken)
    {
        var product = await db.TermDepositProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == input.ProductId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
        if (product is null)
            return TermDepositResult.Fail("Active term deposit product not found.", 404);

        var client = await db.Clients.AsNoTracking().SingleOrDefaultAsync(
            c => c.Id == input.ClientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null)
            return TermDepositResult.Fail("Client not found.", 404);

        var branchId = input.BranchId ?? client.BranchId ?? await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == scope.InstitutionId && b.IsDefault)
            .Select(b => (Guid?)b.Id)
            .FirstOrDefaultAsync(cancellationToken) ?? Guid.Empty;
        if (branchId == Guid.Empty || !scope.Allows(branchId))
            return TermDepositResult.Fail("Branch is missing or outside your granted branch scope.", 403);

        var sequences = new NumberSequenceService(db);
        var acctNo = string.IsNullOrWhiteSpace(input.AccountNumber)
            ? await sequences.NextTermDepositAccountNumberAsync(scope.InstitutionId, cancellationToken)
            : input.AccountNumber.Trim();
        if (!NumberSequenceService.IsDigitsOnly(acctNo))
            return TermDepositResult.Fail("Account number must contain numbers only (for example 9532050001).");
        if (input.PrincipalMinorUnits < product.MinPrincipalMinorUnits ||
            (product.MaxPrincipalMinorUnits > 0 && input.PrincipalMinorUnits > product.MaxPrincipalMinorUnits))
            return TermDepositResult.Fail("Principal amount is outside product limits.");
        if (input.TenureDays < product.MinTenureDays || input.TenureDays > product.MaxTenureDays)
            return TermDepositResult.Fail("Tenure days are outside product limits.");

        var exists = await db.TermDepositAccounts.AsNoTracking()
            .AnyAsync(a => a.InstitutionId == scope.InstitutionId && a.AccountNumber == acctNo, cancellationToken);
        if (exists)
            return TermDepositResult.Fail("Account number already exists.", 409);

        var maturityAction = (input.MaturityAction ?? "PAYOUT_SAVINGS").Trim().ToUpperInvariant();
        if (maturityAction is not ("PAYOUT_SAVINGS" or "ROLLOVER"))
            return TermDepositResult.Fail("MaturityAction must be PAYOUT_SAVINGS or ROLLOVER.");

        var hasCash = input.CashLedgerId.HasValue && input.CashLedgerId.Value != Guid.Empty;
        var hasSavings = input.FundingSavingsAccountId.HasValue && input.FundingSavingsAccountId.Value != Guid.Empty;
        if (hasCash == hasSavings)
            return TermDepositResult.Fail("Specify exactly one funding source: CashLedgerId or FundingSavingsAccountId.");

        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && l.IsActive)
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        Guid debitLedgerId;
        SavingsAccount? fundingSavings = null;
        if (hasSavings)
        {
            fundingSavings = await db.SavingsAccounts.SingleOrDefaultAsync(
                s => s.Id == input.FundingSavingsAccountId!.Value && s.InstitutionId == scope.InstitutionId, cancellationToken);
            if (fundingSavings is null || fundingSavings.ClientId != client.Id)
                return TermDepositResult.Fail("Funding savings account not found for this member.", 404);
            var available = fundingSavings.BalanceMinorUnits - fundingSavings.BlockedAmountMinorUnits;
            if (available < input.PrincipalMinorUnits)
                return TermDepositResult.Fail("Insufficient available balance in funding savings account.");
            var savingsProduct = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == fundingSavings.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
            var savingsLedger = savingsProduct is null ? null : ledgers.Values.FirstOrDefault(l => l.Code == savingsProduct.GeneralLedgerCode);
            if (savingsLedger is null)
                return TermDepositResult.Fail("Funding savings product lacks an active control ledger.", 409);
            debitLedgerId = savingsLedger.Id;
        }
        else
        {
            if (!ledgers.ContainsKey(input.CashLedgerId!.Value))
                return TermDepositResult.Fail("Cash/bank ledger not found or inactive.");
            debitLedgerId = input.CashLedgerId.Value;
        }

        var now = clock.GetUtcNow();
        var startDate = input.StartDate ?? DateOnly.FromDateTime(now.UtcDateTime);
        var maturityDate = startDate.AddDays(input.TenureDays);

        var initialPrincipal = product.DepositType == "FIXED" ? input.PrincipalMinorUnits : input.PrincipalMinorUnits;
        var installmentCount = product.DepositType == "RECURRING"
            ? Math.Max(1, input.RecurringInstallmentCount > 0 ? input.RecurringInstallmentCount : Math.Max(1, input.TenureDays / 30))
            : 0;

        var account = new TermDepositAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            BranchId = branchId,
            ProductId = product.Id,
            ClientId = client.Id,
            DepositType = product.DepositType,
            AccountNumber = acctNo,
            LinkedSavingsAccountId = input.LinkedSavingsAccountId ?? input.FundingSavingsAccountId,
            PrincipalMinorUnits = product.DepositType == "FIXED" ? initialPrincipal : initialPrincipal,
            TargetInstallmentMinorUnits = product.DepositType == "RECURRING" ? input.PrincipalMinorUnits : 0,
            TenureDays = input.TenureDays,
            AnnualInterestRatePercent = product.AnnualInterestRatePercent,
            WithholdingTaxRatePercent = product.WithholdingTaxRatePercent,
            PrematurePenaltyRatePercent = product.PrematurePenaltyRatePercent,
            StartDate = startDate,
            MaturityDate = maturityDate,
            MaturityAction = maturityAction,
            Status = "ACTIVE",
            CreatedAt = now,
            UpdatedAt = now
        };

        if (fundingSavings is not null)
        {
            fundingSavings.BalanceMinorUnits = checked(fundingSavings.BalanceMinorUnits - input.PrincipalMinorUnits);
            fundingSavings.LastActivityDate = startDate;
        }

        var reference = $"{account.AccountNumber}{startDate:yyyyMMdd}";
        var journalId = await PostBalancedJournalAsync(
            scope.InstitutionId, branchId, scope.UserId, startDate, now,
            "Term Deposit Opening", "Deposits", reference, $"Open {product.DepositType} deposit {account.AccountNumber}",
            new Dictionary<Guid, long> { [debitLedgerId] = input.PrincipalMinorUnits },
            new Dictionary<Guid, long> { [product.DepositLiabilityLedgerId] = input.PrincipalMinorUnits },
            ledgers, cancellationToken);

        db.TermDepositAccounts.Add(account);

        if (product.DepositType == "RECURRING")
        {
            var txId = db.JournalEntries.Local.FirstOrDefault(j => j.Id == journalId)?.TransactionId;
            for (var i = 1; i <= installmentCount; i++)
            {
                db.TermDepositInstallments.Add(new TermDepositInstallment
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = scope.InstitutionId,
                    TermDepositAccountId = account.Id,
                    InstallmentNo = i,
                    DueDate = startDate.AddMonths(i - 1),
                    ExpectedAmountMinorUnits = input.PrincipalMinorUnits,
                    PaidAmountMinorUnits = i == 1 ? input.PrincipalMinorUnits : 0,
                    Status = i == 1 ? "PAID" : "PENDING",
                    FinancialTransactionId = i == 1 ? txId : null,
                    PaidAt = i == 1 ? now : null
                });
            }
        }

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "term-deposit-opened", "success", "term-deposit-service", now,
            "TermDepositAccount", account.Id.ToString(), $"{account.AccountNumber}: {input.PrincipalMinorUnits}"));
        await db.SaveChangesAsync(cancellationToken);
        return TermDepositResult.Ok(account, journalId, 201);
    }

    public async Task<TermDepositResult> PayRecurringInstallmentAsync(
        BranchScope scope, Guid accountId, PayRecurringInstallmentRequest input, CancellationToken cancellationToken)
    {
        var account = await db.TermDepositAccounts.SingleOrDefaultAsync(
            a => a.Id == accountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null) return TermDepositResult.Fail("Term deposit account not found.", 404);
        if (!scope.Allows(account.BranchId)) return TermDepositResult.Fail("Account is outside your branch scope.", 403);
        if (account.DepositType != "RECURRING" || account.Status != "ACTIVE")
            return TermDepositResult.Fail("Installments can only be paid on active recurring deposit accounts.");
        if (input.AmountMinorUnits <= 0)
            return TermDepositResult.Fail("Amount must be positive.");

        var installment = await db.TermDepositInstallments.SingleOrDefaultAsync(
            i => i.TermDepositAccountId == account.Id && i.InstallmentNo == input.InstallmentNo && i.InstitutionId == scope.InstitutionId,
            cancellationToken);
        if (installment is null) return TermDepositResult.Fail("Installment not found.", 404);
        if (installment.Status == "PAID") return TermDepositResult.Fail("Installment is already paid.", 409);

        var product = await db.TermDepositProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == account.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null) return TermDepositResult.Fail("Term deposit product not found.", 409);

        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && l.IsActive)
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        Guid debitLedgerId;
        var hasSavings = input.FundingSavingsAccountId.HasValue && input.FundingSavingsAccountId.Value != Guid.Empty;
        if (hasSavings)
        {
            var savings = await db.SavingsAccounts.SingleOrDefaultAsync(
                s => s.Id == input.FundingSavingsAccountId!.Value && s.InstitutionId == scope.InstitutionId, cancellationToken);
            if (savings is null || savings.ClientId != account.ClientId)
                return TermDepositResult.Fail("Funding savings account not found.", 404);
            if (savings.BalanceMinorUnits - savings.BlockedAmountMinorUnits < input.AmountMinorUnits)
                return TermDepositResult.Fail("Insufficient available balance in savings account.");
            var sp = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(p => p.Id == savings.ProductId, cancellationToken);
            var sl = sp is null ? null : ledgers.Values.FirstOrDefault(l => l.Code == sp.GeneralLedgerCode);
            if (sl is null) return TermDepositResult.Fail("Savings product lacks an active control ledger.", 409);
            debitLedgerId = sl.Id;
            savings.BalanceMinorUnits = checked(savings.BalanceMinorUnits - input.AmountMinorUnits);
        }
        else if (input.CashLedgerId is { } cid && ledgers.ContainsKey(cid))
        {
            debitLedgerId = cid;
        }
        else
        {
            return TermDepositResult.Fail("Specify a valid CashLedgerId or FundingSavingsAccountId.");
        }

        var now = clock.GetUtcNow();
        var valueDate = input.ValueDate ?? DateOnly.FromDateTime(now.UtcDateTime);
        installment.PaidAmountMinorUnits = checked(installment.PaidAmountMinorUnits + input.AmountMinorUnits);
        installment.Status = installment.PaidAmountMinorUnits >= installment.ExpectedAmountMinorUnits ? "PAID" : "PARTIAL";
        installment.PaidAt = now;
        account.PrincipalMinorUnits = checked(account.PrincipalMinorUnits + input.AmountMinorUnits);
        account.UpdatedAt = now;

        var journalId = await PostBalancedJournalAsync(
            scope.InstitutionId, account.BranchId, scope.UserId, valueDate, now,
            "Recurring Deposit Installment", "Deposits",
            $"RD-INST-{account.AccountNumber}-{installment.InstallmentNo}-{Guid.NewGuid().ToString("N")[..6]}",
            $"Recurring deposit installment {installment.InstallmentNo} for {account.AccountNumber}",
            new Dictionary<Guid, long> { [debitLedgerId] = input.AmountMinorUnits },
            new Dictionary<Guid, long> { [product.DepositLiabilityLedgerId] = input.AmountMinorUnits },
            ledgers, cancellationToken);

        installment.FinancialTransactionId = db.JournalEntries.Local.FirstOrDefault(j => j.Id == journalId)?.TransactionId;
        await db.SaveChangesAsync(cancellationToken);
        return TermDepositResult.Ok(installment, journalId);
    }

    public async Task<TermDepositResult> AccrueDailyAsync(
        BranchScope scope, Guid accountId, DateOnly asOfDate, CancellationToken cancellationToken)
    {
        var account = await db.TermDepositAccounts.SingleOrDefaultAsync(
            a => a.Id == accountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null) return TermDepositResult.Fail("Term deposit account not found.", 404);
        if (!scope.Allows(account.BranchId)) return TermDepositResult.Fail("Account is outside your branch scope.", 403);
        if (account.Status != "ACTIVE") return TermDepositResult.Fail("Only active term deposits can accrue interest.");
        if (account.LastAccrualDate == asOfDate)
            return TermDepositResult.Ok(new { skipped = true, account.AccruedInterestMinorUnits });

        var product = await db.TermDepositProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == account.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null) return TermDepositResult.Fail("Term deposit product not found.", 409);

        var startDay = account.LastAccrualDate?.AddDays(1) ?? account.StartDate;
        var endDay = asOfDate > account.MaturityDate ? account.MaturityDate : asOfDate;
        var days = endDay.DayNumber - startDay.DayNumber + 1;
        if (days <= 0)
            return TermDepositResult.Ok(new { skipped = true, days = 0, account.AccruedInterestMinorUnits });

        var accrued = decimal.ToInt64(decimal.Round(
            account.PrincipalMinorUnits * (account.AnnualInterestRatePercent / 100m) * days / 365m,
            0, MidpointRounding.AwayFromZero));

        var now = clock.GetUtcNow();
        Guid? journalId = null;
        if (accrued > 0)
        {
            var ledgers = await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == scope.InstitutionId && l.IsActive)
                .ToDictionaryAsync(l => l.Id, cancellationToken);
            journalId = await PostBalancedJournalAsync(
                scope.InstitutionId, account.BranchId, scope.UserId, asOfDate, now,
                "Term Deposit Interest Accrual", "Deposits",
                $"{account.AccountNumber}{asOfDate:yyyyMMdd}01",
                $"Accrue {days} day(s) interest for {account.AccountNumber}",
                new Dictionary<Guid, long> { [product.InterestExpenseLedgerId] = accrued },
                new Dictionary<Guid, long> { [product.InterestPayableLedgerId] = accrued },
                ledgers, cancellationToken);
        }

        account.AccruedInterestMinorUnits = checked(account.AccruedInterestMinorUnits + accrued);
        account.LastAccrualDate = endDay;
        account.UpdatedAt = now;
        await db.SaveChangesAsync(cancellationToken);
        return TermDepositResult.Ok(new { days, accruedMinorUnits = accrued, totalAccruedMinorUnits = account.AccruedInterestMinorUnits }, journalId);
    }

    public async Task<TermDepositResult> MatureAsync(
        BranchScope scope, Guid accountId, TermDepositSettlementRequest input, CancellationToken cancellationToken)
    {
        var account = await db.TermDepositAccounts.SingleOrDefaultAsync(
            a => a.Id == accountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null) return TermDepositResult.Fail("Term deposit account not found.", 404);
        if (!scope.Allows(account.BranchId)) return TermDepositResult.Fail("Account is outside your branch scope.", 403);
        if (account.Status != "ACTIVE") return TermDepositResult.Fail("Only active term deposits can be matured.");

        var now = clock.GetUtcNow();
        var asOfDate = input.AsOfDate ?? DateOnly.FromDateTime(now.UtcDateTime);
        if (asOfDate < account.MaturityDate)
            return TermDepositResult.Fail("Account has not reached its maturity date. Use premature closure instead.");

        var product = await db.TermDepositProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == account.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null) return TermDepositResult.Fail("Term deposit product not found.", 409);

        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && l.IsActive)
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        var grossInterest = account.AccruedInterestMinorUnits;
        var wht = product.WithholdingTaxLedgerId.HasValue && account.WithholdingTaxRatePercent > 0 && grossInterest > 0
            ? decimal.ToInt64(decimal.Round(grossInterest * (account.WithholdingTaxRatePercent / 100m), 0, MidpointRounding.AwayFromZero))
            : 0;
        var netInterest = grossInterest - wht;
        var netPayout = checked(account.PrincipalMinorUnits + netInterest);

        var debits = new Dictionary<Guid, long> { [product.DepositLiabilityLedgerId] = account.PrincipalMinorUnits };
        if (grossInterest > 0) debits[product.InterestPayableLedgerId] = grossInterest;
        var credits = new Dictionary<Guid, long>();
        if (wht > 0 && product.WithholdingTaxLedgerId is { } whtLedger)
            credits[whtLedger] = wht;

        Guid? rolloverAccountId = null;
        if (account.MaturityAction == "ROLLOVER")
        {
            credits[product.DepositLiabilityLedgerId] = credits.GetValueOrDefault(product.DepositLiabilityLedgerId) + netPayout;
            var renewedNumber = await new NumberSequenceService(db).NextTermDepositAccountNumberAsync(account.InstitutionId, cancellationToken);
            var renewed = new TermDepositAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = account.InstitutionId,
                BranchId = account.BranchId,
                ProductId = account.ProductId,
                ClientId = account.ClientId,
                DepositType = account.DepositType,
                AccountNumber = renewedNumber,
                LinkedSavingsAccountId = account.LinkedSavingsAccountId,
                PrincipalMinorUnits = netPayout,
                TenureDays = account.TenureDays,
                AnnualInterestRatePercent = product.AnnualInterestRatePercent,
                WithholdingTaxRatePercent = product.WithholdingTaxRatePercent,
                PrematurePenaltyRatePercent = product.PrematurePenaltyRatePercent,
                StartDate = asOfDate,
                MaturityDate = asOfDate.AddDays(account.TenureDays),
                MaturityAction = "ROLLOVER",
                Status = "ACTIVE",
                CreatedAt = now,
                UpdatedAt = now
            };
            db.TermDepositAccounts.Add(renewed);
            rolloverAccountId = renewed.Id;
            account.RolloverToAccountId = renewed.Id;
            account.Status = "ROLLED_OVER";
        }
        else
        {
            var destLedgerId = await ResolvePayoutLedgerAsync(
                scope.InstitutionId, account, input, ledgers, netPayout, asOfDate, cancellationToken);
            if (destLedgerId is null)
                return TermDepositResult.Fail("Valid payout cash ledger or linked member savings account is required.");
            credits[destLedgerId.Value] = credits.GetValueOrDefault(destLedgerId.Value) + netPayout;
            account.Status = "MATURED";
        }

        account.TotalTaxWithheldMinorUnits = checked(account.TotalTaxWithheldMinorUnits + wht);
        account.ClosedAt = now;
        account.UpdatedAt = now;

        var journalId = await PostBalancedJournalAsync(
            scope.InstitutionId, account.BranchId, scope.UserId, asOfDate, now,
            "Term Deposit Maturity", "Deposits",
            $"{account.AccountNumber}{asOfDate:yyyyMMdd}02",
            $"Mature term deposit {account.AccountNumber} ({account.Status})",
            debits, credits, ledgers, cancellationToken);

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "term-deposit-matured", "success", "term-deposit-service", now,
            "TermDepositAccount", account.Id.ToString(), $"Net={netPayout}, WHT={wht}, Action={account.Status}"));
        await db.SaveChangesAsync(cancellationToken);
        return TermDepositResult.Ok(new
        {
            account.Id,
            account.Status,
            principalMinorUnits = account.PrincipalMinorUnits,
            grossInterestMinorUnits = grossInterest,
            whtMinorUnits = wht,
            netPayoutMinorUnits = netPayout,
            rolloverAccountId
        }, journalId);
    }

    public async Task<TermDepositResult> ClosePrematureAsync(
        BranchScope scope, Guid accountId, TermDepositSettlementRequest input, CancellationToken cancellationToken)
    {
        var account = await db.TermDepositAccounts.SingleOrDefaultAsync(
            a => a.Id == accountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (account is null) return TermDepositResult.Fail("Term deposit account not found.", 404);
        if (!scope.Allows(account.BranchId)) return TermDepositResult.Fail("Account is outside your branch scope.", 403);
        if (account.Status != "ACTIVE") return TermDepositResult.Fail("Only active term deposits can be closed prematurely.");

        var product = await db.TermDepositProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == account.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null) return TermDepositResult.Fail("Term deposit product not found.", 409);

        var now = clock.GetUtcNow();
        var asOfDate = input.AsOfDate ?? DateOnly.FromDateTime(now.UtcDateTime);
        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && l.IsActive)
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        var grossInterest = account.AccruedInterestMinorUnits;
        var penalty = product.PenaltyIncomeLedgerId.HasValue && account.PrematurePenaltyRatePercent > 0 && grossInterest > 0
            ? decimal.ToInt64(decimal.Round(grossInterest * (account.PrematurePenaltyRatePercent / 100m), 0, MidpointRounding.AwayFromZero))
            : 0;
        var taxableInterest = Math.Max(0, grossInterest - penalty);
        var wht = product.WithholdingTaxLedgerId.HasValue && account.WithholdingTaxRatePercent > 0 && taxableInterest > 0
            ? decimal.ToInt64(decimal.Round(taxableInterest * (account.WithholdingTaxRatePercent / 100m), 0, MidpointRounding.AwayFromZero))
            : 0;
        var netInterest = taxableInterest - wht;
        var netPayout = checked(account.PrincipalMinorUnits + netInterest);

        var destLedgerId = await ResolvePayoutLedgerAsync(
            scope.InstitutionId, account, input, ledgers, netPayout, asOfDate, cancellationToken);
        if (destLedgerId is null)
            return TermDepositResult.Fail("Valid payout cash ledger or linked member savings account is required.");

        var debits = new Dictionary<Guid, long> { [product.DepositLiabilityLedgerId] = account.PrincipalMinorUnits };
        if (grossInterest > 0) debits[product.InterestPayableLedgerId] = grossInterest;

        var credits = new Dictionary<Guid, long> { [destLedgerId.Value] = netPayout };
        if (penalty > 0 && product.PenaltyIncomeLedgerId is { } penLedger)
            credits[penLedger] = credits.GetValueOrDefault(penLedger) + penalty;
        if (wht > 0 && product.WithholdingTaxLedgerId is { } whtLedger)
            credits[whtLedger] = credits.GetValueOrDefault(whtLedger) + wht;

        account.PenaltyChargedMinorUnits = penalty;
        account.TotalTaxWithheldMinorUnits = checked(account.TotalTaxWithheldMinorUnits + wht);
        account.Status = "CLOSED_PREMATURE";
        account.ClosedAt = now;
        account.UpdatedAt = now;

        var journalId = await PostBalancedJournalAsync(
            scope.InstitutionId, account.BranchId, scope.UserId, asOfDate, now,
            "Term Deposit Premature Closure", "Deposits",
            $"{account.AccountNumber}{asOfDate:yyyyMMdd}03",
            input.Reason?.Trim() ?? $"Premature closure of {account.AccountNumber}",
            debits, credits, ledgers, cancellationToken);

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "term-deposit-closed-premature", "success", "term-deposit-service", now,
            "TermDepositAccount", account.Id.ToString(), $"Net={netPayout}, Penalty={penalty}, WHT={wht}"));
        await db.SaveChangesAsync(cancellationToken);
        return TermDepositResult.Ok(new
        {
            account.Id,
            account.Status,
            principalMinorUnits = account.PrincipalMinorUnits,
            grossInterestMinorUnits = grossInterest,
            penaltyMinorUnits = penalty,
            whtMinorUnits = wht,
            netPayoutMinorUnits = netPayout
        }, journalId);
    }

    private async Task<Guid?> ResolvePayoutLedgerAsync(
        Guid institutionId,
        TermDepositAccount account,
        TermDepositSettlementRequest input,
        Dictionary<Guid, CoaLedger> ledgers,
        long netPayout,
        DateOnly asOfDate,
        CancellationToken cancellationToken)
    {
        var savingsId = input.PayoutSavingsAccountId ?? account.LinkedSavingsAccountId;
        if (savingsId is { } sid && sid != Guid.Empty)
        {
            var savings = await db.SavingsAccounts.SingleOrDefaultAsync(
                s => s.Id == sid && s.InstitutionId == institutionId, cancellationToken);
            if (savings is null) return null;
            var sp = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(p => p.Id == savings.ProductId, cancellationToken);
            var sl = sp is null ? null : ledgers.Values.FirstOrDefault(l => l.Code == sp.GeneralLedgerCode);
            if (sl is null) return null;
            savings.BalanceMinorUnits = checked(savings.BalanceMinorUnits + netPayout);
            savings.LastActivityDate = asOfDate;
            return sl.Id;
        }
        if (input.PayoutCashLedgerId is { } cid && ledgers.ContainsKey(cid))
            return cid;
        return null;
    }

    private async Task<Guid> PostBalancedJournalAsync(
        Guid institutionId,
        Guid branchId,
        Guid actorUserId,
        DateOnly valueDate,
        DateTimeOffset now,
        string txType,
        string category,
        string reference,
        string narration,
        Dictionary<Guid, long> debits,
        Dictionary<Guid, long> credits,
        Dictionary<Guid, CoaLedger> ledgersById,
        CancellationToken cancellationToken)
    {
        var totalDebit = debits.Values.Sum();
        var totalCredit = credits.Values.Sum();
        if (totalDebit != totalCredit || totalDebit <= 0)
            throw new InvalidOperationException($"Unbalanced term deposit journal ({totalDebit} vs {totalCredit}).");

        var lines = new List<PostingLineInput>();
        foreach (var (ledgerId, amount) in debits.Where(kv => kv.Value > 0))
            lines.Add(new PostingLineInput(ledgerId, amount, 0, "TermDepositDebit"));
        foreach (var (ledgerId, amount) in credits.Where(kv => kv.Value > 0))
            lines.Add(new PostingLineInput(ledgerId, 0, amount, "TermDepositCredit"));

        var txId = Guid.NewGuid();
        var journalId = Guid.NewGuid();
        var sequences = new NumberSequenceService(db);
        var txNumber = await sequences.NextTransactionNumberAsync(institutionId, cancellationToken);
        var journalNumber = await sequences.NextJournalNumberAsync(institutionId, cancellationToken);
        db.FinancialTransactions.Add(new FinancialTransaction
        {
            Id = txId,
            InstitutionId = institutionId,
            BranchId = branchId,
            Number = txNumber,
            Type = txType,
            Category = category,
            Status = TransactionStatus.Posted,
            AmountMinorUnits = totalDebit,
            Currency = "TZS",
            Reference = reference,
            Narration = narration,
            Channel = TransactionChannelResolver.Automated,
            ValueDate = valueDate,
            SourceReference = reference,
            IdempotencyKey = reference,
            RequestFingerprint = txNumber,
            LinesJson = System.Text.Json.JsonSerializer.Serialize(lines),
            MakerUserId = actorUserId,
            CheckerUserId = actorUserId,
            PostedAt = now,
            CreatedAt = now,
            UpdatedAt = now
        });

        db.JournalEntries.Add(new JournalEntry
        {
            Id = journalId,
            InstitutionId = institutionId,
            TransactionId = txId,
            Number = journalNumber,
            PostingDate = valueDate,
            ValueDate = valueDate,
            Currency = "TZS",
            TotalDebitMinorUnits = totalDebit,
            TotalCreditMinorUnits = totalCredit,
            ActorUserId = actorUserId,
            CreatedAt = now
        });

        var lineNo = 1;
        foreach (var line in lines)
        {
            var ledger = ledgersById[line.LedgerId];
            db.JournalLines.Add(new JournalLine
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                JournalEntryId = journalId,
                LedgerId = ledger.Id,
                LedgerCode = ledger.Code,
                LedgerName = ledger.Name,
                LineNo = lineNo++,
                DebitMinorUnits = line.DebitMinorUnits,
                CreditMinorUnits = line.CreditMinorUnits,
                Component = line.Component,
                Memo = reference
            });

            var balance = db.LedgerBalances.Local.FirstOrDefault(
                b => b.InstitutionId == institutionId && b.LedgerId == ledger.Id)
                ?? await db.LedgerBalances.SingleOrDefaultAsync(
                    b => b.InstitutionId == institutionId && b.LedgerId == ledger.Id, cancellationToken);
            if (balance is null)
            {
                balance = new LedgerBalance { InstitutionId = institutionId, LedgerId = ledger.Id };
                db.LedgerBalances.Add(balance);
            }
            balance.DebitMinorUnits += line.DebitMinorUnits;
            balance.CreditMinorUnits += line.CreditMinorUnits;
            balance.UpdatedAt = now;
        }

        return journalId;
    }
}
