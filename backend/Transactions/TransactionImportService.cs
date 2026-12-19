using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Transactions;

/// <summary>
/// Parses and validates transaction CSV files against the approved chart of
/// accounts, persists row-level outcomes, and executes valid rows through the
/// same transaction engine used by the teller workspace.
/// </summary>
public sealed class TransactionImportService(
    EnterpriseDbContext db,
    TransactionPostingService posting,
    TimeProvider clock)
{
    public const string Template =
        "SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\r\n" +
        "DEMO-0001,Savings Deposit,Client Transaction,50000,TZS,1002,2201,2026-11-27,REF-0001,Sample deposit,0,0\r\n";

    private sealed record ImportRowValues(
        string SourceReference,
        string Type,
        string Category,
        long AmountMinorUnits,
        string Currency,
        string DebitLedgerCode,
        string CreditLedgerCode,
        string ValueDate,
        string Reference,
        string Narration,
        long FeeMinorUnits,
        long TaxMinorUnits);

    private static List<string> ValidateRow(
        ImportRowValues values,
        IReadOnlyDictionary<string, CoaLedger> ledgers,
        IReadOnlySet<string> knownReferences,
        bool requireNarration)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(values.SourceReference)) errors.Add("Source reference is required.");
        if (knownReferences.Contains(values.SourceReference)) errors.Add("Source reference already exists.");
        if (string.IsNullOrWhiteSpace(values.Type)) errors.Add("Type is required.");
        if (string.IsNullOrWhiteSpace(values.Category)) errors.Add("Category is required.");
        if (requireNarration && string.IsNullOrWhiteSpace(values.Narration)) errors.Add("Narration is required.");
        if (string.IsNullOrWhiteSpace(values.Currency)) errors.Add("Currency is required.");
        if (!DateOnly.TryParse(values.ValueDate, out _)) errors.Add("Value date is invalid.");
        if (values.AmountMinorUnits <= 0)
            errors.Add("Amount must be a positive whole number of minor units.");
        if (!ledgers.TryGetValue(values.DebitLedgerCode, out var debitLedger))
            errors.Add("Debit ledger code is not in the approved chart of accounts.");
        if (!ledgers.TryGetValue(values.CreditLedgerCode, out var creditLedger))
            errors.Add("Credit ledger code is not in the approved chart of accounts.");
        if (debitLedger is not null && creditLedger is not null && debitLedger.Id == creditLedger.Id)
            errors.Add("Debit and credit ledgers must differ.");
        if (values.FeeMinorUnits < 0) errors.Add("Fee must be zero or a positive whole number of minor units.");
        if (values.TaxMinorUnits < 0) errors.Add("Tax must be zero or a positive whole number of minor units.");
        if (values.FeeMinorUnits > 0)
            errors.Add("A non-zero fee needs an approved fee ledger mapping before it can be imported.");
        if (values.TaxMinorUnits > 0)
            errors.Add("A non-zero tax needs an approved tax ledger mapping before it can be imported.");
        return errors;
    }

    public async Task<(ImportBatch? Batch, string? Error)> PreviewAsync(
        BranchScope scope, Guid branchId, string fileName, byte[] content,
        CancellationToken cancellationToken)
    {
        if (!scope.Allows(branchId))
            return await FailBatchAsync(scope, "transaction-import-previewed", "The selected branch is outside your granted scope.",
                null, fileName, cancellationToken);
        var institutionId = scope.InstitutionId;
        var userId = scope.UserId;
        if (content.Length == 0)
            return await FailBatchAsync(scope, "transaction-import-previewed", "The uploaded file is empty.",
                null, fileName, cancellationToken);
        if (content.Length > 2 * 1024 * 1024)
            return await FailBatchAsync(scope, "transaction-import-previewed", "The uploaded file is too large.",
                null, fileName, cancellationToken);

        var text = Encoding.UTF8.GetString(content).TrimStart('\uFEFF');
        var records = ParseCsv(text);
        if (records.Count == 0)
            return await FailBatchAsync(scope, "transaction-import-previewed", "The file has no header row.",
                null, fileName, cancellationToken);
        var header = records[0].Select(cell => cell.Trim()).ToList();
        var required = new[]
        {
            "SourceReference", "Type", "AmountMinorUnits", "Currency",
            "DebitLedgerCode", "CreditLedgerCode", "ValueDate"
        };
        var missing = required.Where(column => !header.Contains(column, StringComparer.OrdinalIgnoreCase)).ToList();
        if (missing.Count > 0)
            return await FailBatchAsync(scope, "transaction-import-previewed", $"Missing required columns: {string.Join(", ", missing)}.",
                null, fileName, cancellationToken);
        if (records.Count < 2)
            return await FailBatchAsync(scope, "transaction-import-previewed", "The file has no transaction rows.",
                null, fileName, cancellationToken);

        var index = header.ToDictionary(column => column, column => header.FindIndex(
            candidate => string.Equals(candidate, column, StringComparison.OrdinalIgnoreCase)), StringComparer.OrdinalIgnoreCase);
        string Cell(IReadOnlyList<string> row, string name) =>
            index.TryGetValue(name, out var position) && position >= 0 && position < row.Count ? row[position].Trim() : "";

        var (ledgers, duplicateCodes) = await LoadActiveLedgersAsync(institutionId, cancellationToken);
        if (duplicateCodes.Count > 0)
            return await FailBatchAsync(scope, "transaction-import-previewed",
                DuplicateLedgerCodeError(duplicateCodes), null, fileName, cancellationToken);
        var existingReferences = await db.FinancialTransactions.AsNoTracking()
            .Where(transaction => transaction.InstitutionId == institutionId)
            .Select(transaction => transaction.SourceReference)
            .ToListAsync(cancellationToken);
        var knownReferences = new HashSet<string>(existingReferences, StringComparer.Ordinal);

        var now = clock.GetUtcNow();
        var batch = new ImportBatch
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BranchId = branchId,
            FileName = Path.GetFileName(fileName),
            Reference = $"IMP-{(await db.ImportBatches.CountAsync(item => item.InstitutionId == institutionId, cancellationToken) + 1):D6}",
            Status = ImportStatus.Preview,
            TotalRows = records.Count - 1,
            UploadedByUserId = userId,
            CreatedAt = now
        };
        db.ImportBatches.Add(batch);

        for (var rowIndex = 1; rowIndex < records.Count; rowIndex++)
        {
            var row = records[rowIndex];
            var sourceReference = Cell(row, "SourceReference");
            var type = Cell(row, "Type");
            var categoryCell = Cell(row, "Category");
            var category = string.IsNullOrWhiteSpace(categoryCell) ? "Client Transaction" : categoryCell;
            var currency = Cell(row, "Currency");
            var valueDate = Cell(row, "ValueDate");
            var debitCode = Cell(row, "DebitLedgerCode");
            var creditCode = Cell(row, "CreditLedgerCode");
            var reference = Cell(row, "Reference");
            var narrationCell = Cell(row, "Narration");
            var narration = string.IsNullOrWhiteSpace(narrationCell) ? reference : narrationCell;
            var amount = long.TryParse(Cell(row, "AmountMinorUnits"), out var parsedAmount) ? parsedAmount : 0;
            var feeCell = Cell(row, "FeeMinorUnits");
            var taxCell = Cell(row, "TaxMinorUnits");
            var fee = string.IsNullOrWhiteSpace(feeCell)
                ? 0
                : long.TryParse(feeCell, out var parsedFee) ? parsedFee : -1;
            var tax = string.IsNullOrWhiteSpace(taxCell)
                ? 0
                : long.TryParse(taxCell, out var parsedTax) ? parsedTax : -1;

            var errors = ValidateRow(
                new ImportRowValues(
                    sourceReference, type, category, amount, currency, debitCode, creditCode,
                    valueDate, reference, narration, fee, tax),
                ledgers, knownReferences, requireNarration: false);

            knownReferences.Add(sourceReference);
            db.ImportRows.Add(new ImportRow
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                BatchId = batch.Id,
                RowNumber = rowIndex,
                SourceReference = sourceReference,
                Type = type,
                Category = category,
                AmountMinorUnits = amount,
                Currency = currency,
                DebitLedgerCode = debitCode,
                CreditLedgerCode = creditCode,
                ValueDate = valueDate,
                Reference = reference,
                Narration = narration,
                FeeMinorUnits = fee,
                TaxMinorUnits = tax,
                Status = errors.Count == 0 ? "VALID" : "INVALID",
                ErrorsJson = JsonSerializer.Serialize(errors),
                TransactionId = null
            });
            if (errors.Count == 0) batch.ValidRows++;
            else batch.InvalidRows++;
        }

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "transaction-import-previewed", "success", "import-service", now,
            "ImportBatch", batch.Id.ToString(), batch.Reference));
        await db.SaveChangesAsync(cancellationToken);
        return (batch, null);
    }

    public async Task<(ImportBatchView? Batch, string? Error, int StatusCode)> UpdateRowAsync(
        BranchScope scope, Guid batchId, Guid rowId,
        UpdateImportRowRequest request, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var batch = await InScope(db.ImportBatches, scope)
            .SingleOrDefaultAsync(item => item.Id == batchId, cancellationToken);
        if (batch is null)
            return await FailRowAsync(scope, "transaction-import-row-corrected", "Import batch not found.", 404,
                "ImportBatch", batchId.ToString(), null, cancellationToken);
        if (batch.Status != ImportStatus.Preview)
            return await FailRowAsync(scope, "transaction-import-row-corrected", "Only rows in a preview batch can be corrected.", 409,
                "ImportBatch", batch.Id.ToString(), batch.Reference, cancellationToken);

        var rows = await db.ImportRows
            .Where(item => item.BatchId == batchId && item.InstitutionId == institutionId)
            .OrderBy(item => item.RowNumber).ToListAsync(cancellationToken);
        var row = rows.SingleOrDefault(item => item.Id == rowId);
        if (row is null)
            return await FailRowAsync(scope, "transaction-import-row-corrected", "Import row not found.", 404,
                "ImportRow", rowId.ToString(), batch.Id.ToString(), cancellationToken);
        if (row.Status == "IMPORTED")
            return await FailRowAsync(scope, "transaction-import-row-corrected", "Imported rows cannot be corrected.", 409,
                "ImportRow", row.Id.ToString(), batch.Id.ToString(), cancellationToken);

        row.SourceReference = request.SourceReference?.Trim() ?? row.SourceReference;
        row.Type = request.Type?.Trim() ?? row.Type;
        row.Category = request.Category?.Trim() ?? row.Category;
        row.AmountMinorUnits = request.AmountMinorUnits ?? row.AmountMinorUnits;
        row.Currency = request.Currency?.Trim() ?? row.Currency;
        row.DebitLedgerCode = request.DebitLedgerCode?.Trim() ?? row.DebitLedgerCode;
        row.CreditLedgerCode = request.CreditLedgerCode?.Trim() ?? row.CreditLedgerCode;
        row.ValueDate = request.ValueDate?.Trim() ?? row.ValueDate;
        row.Reference = request.Reference?.Trim() ?? row.Reference;
        row.Narration = request.Narration?.Trim() ?? row.Narration;
        row.FeeMinorUnits = request.FeeMinorUnits ?? row.FeeMinorUnits;
        row.TaxMinorUnits = request.TaxMinorUnits ?? row.TaxMinorUnits;

        var (ledgers, duplicateCodes) = await LoadActiveLedgersAsync(institutionId, cancellationToken);
        if (duplicateCodes.Count > 0)
            return await FailRowAsync(scope, "transaction-import-row-corrected",
                DuplicateLedgerCodeError(duplicateCodes), 409,
                "ImportBatch", batch.Id.ToString(), batch.Reference, cancellationToken);
        var otherReferences = rows.Where(item => item.Id != rowId)
            .Select(item => item.SourceReference);
        var registeredReferences = await db.FinancialTransactions.AsNoTracking()
            .Where(transaction => transaction.InstitutionId == institutionId &&
                transaction.SourceReference == row.SourceReference)
            .Select(transaction => transaction.SourceReference)
            .ToListAsync(cancellationToken);
        var knownReferences = new HashSet<string>(otherReferences, StringComparer.Ordinal);
        foreach (var reference in registeredReferences) knownReferences.Add(reference);

        var errors = ValidateRow(
            new ImportRowValues(
                row.SourceReference, row.Type, row.Category, row.AmountMinorUnits, row.Currency,
                row.DebitLedgerCode, row.CreditLedgerCode, row.ValueDate, row.Reference,
                row.Narration, row.FeeMinorUnits, row.TaxMinorUnits),
            ledgers, knownReferences, requireNarration: true);
        row.Status = errors.Count == 0 ? "VALID" : "INVALID";
        row.ErrorsJson = JsonSerializer.Serialize(errors);
        batch.ValidRows = rows.Count(item => item.Status == "VALID");
        batch.InvalidRows = rows.Count(item => item.Status == "INVALID");

        var now = clock.GetUtcNow();
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, scope.UserId, "transaction-import-row-corrected", "success", "import-service", now,
            "ImportRow", row.Id.ToString(), batch.Id.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        var view = await GetAsync(scope, batchId, cancellationToken);
        return (view, null, 200);
    }

    public async Task<(ImportBatch? Batch, string? Error)> ExecuteAsync(
        BranchScope scope, Guid batchId, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var userId = scope.UserId;
        var batch = await InScope(db.ImportBatches, scope)
            .SingleOrDefaultAsync(item => item.Id == batchId, cancellationToken);
        if (batch is null)
            return await FailBatchAsync(scope, "transaction-import-executed", "Import batch not found.",
                null, batchId.ToString(), cancellationToken, "not-found");
        if (batch.Status == ImportStatus.Completed || batch.Status == ImportStatus.PartiallyCompleted)
            return (batch, null);

        var rows = await db.ImportRows
            .Where(row => row.BatchId == batch.Id && row.InstitutionId == institutionId)
            .OrderBy(row => row.RowNumber).ToListAsync(cancellationToken);
        var validRows = rows.Where(row => row.Status == "VALID").ToList();
        if (validRows.Count == 0)
            return await FailBatchAsync(scope, "transaction-import-executed", "Correct invalid rows before execution.",
                batch, batch.Reference, cancellationToken);

        var duplicateReferences = rows
            .Where(row => !string.IsNullOrWhiteSpace(row.SourceReference))
            .GroupBy(row => row.SourceReference.Trim(), StringComparer.Ordinal)
            .Where(group => group.Count() > 1)
            .Select(group => group.Key)
            .ToHashSet(StringComparer.Ordinal);
        if (duplicateReferences.Count > 0)
            return await FailBatchAsync(scope, "transaction-import-executed", "Duplicate source references must be corrected before execution.",
                batch, batch.Reference, cancellationToken, "conflict");

        var (ledgers, duplicateCodes) = await LoadActiveLedgersAsync(institutionId, cancellationToken);
        if (duplicateCodes.Count > 0)
            return await FailBatchAsync(scope, "transaction-import-executed",
                DuplicateLedgerCodeError(duplicateCodes), batch, batch.Reference,
                cancellationToken, "conflict");

        var batchErrors = new List<string>();
        foreach (var row in validRows)
        {
            if (!ledgers.TryGetValue(row.DebitLedgerCode, out var debitLedger) ||
                !ledgers.TryGetValue(row.CreditLedgerCode, out var creditLedger))
            {
                row.Status = "INVALID";
                row.ErrorsJson = JsonSerializer.Serialize(new[] { "A posting ledger is no longer available." });
                batch.InvalidRows++;
                batch.ValidRows--;
                continue;
            }

            var request = new CreateTransactionRequest(
                row.Type, row.Category, row.AmountMinorUnits, row.Currency,
                row.FeeMinorUnits, row.TaxMinorUnits, row.Reference, row.Narration,
                row.ValueDate, row.SourceReference, $"import:{row.SourceReference}",
                new[]
                {
                    new PostingLineInput(debitLedger.Id, row.AmountMinorUnits, 0),
                    new PostingLineInput(creditLedger.Id, 0, row.AmountMinorUnits)
                }, null, null, TransactionChannelResolver.BulkImport);

            var created = await posting.CreateAsync(scope, batch.BranchId, request, cancellationToken);
            if (created.Transaction is null)
            {
                row.Status = "FAILED";
                row.ErrorsJson = JsonSerializer.Serialize(new[] { created.Error ?? "Import failed." });
                batchErrors.Add($"Row {row.RowNumber}: {created.Error}");
                continue;
            }

            var submitted = await posting.SubmitAsync(scope, created.Transaction.Id, cancellationToken);
            if (submitted.Transaction is null)
            {
                row.Status = "FAILED";
                row.ErrorsJson = JsonSerializer.Serialize(new[] { submitted.Error ?? "Submission failed." });
                batchErrors.Add($"Row {row.RowNumber}: {submitted.Error}");
                continue;
            }

            row.TransactionId = created.Transaction.Id;
            row.Status = "IMPORTED";
            batch.ImportedRows++;
        }

        batch.Status = batch.ImportedRows == 0
            ? ImportStatus.Failed
            : batch.InvalidRows == 0 && batchErrors.Count == 0
                ? ImportStatus.Completed
                : ImportStatus.PartiallyCompleted;
        batch.CompletedAt = clock.GetUtcNow();
        batch.ErrorsJson = JsonSerializer.Serialize(batchErrors);
        var outcome = batch.Status switch
        {
            ImportStatus.Completed => "success",
            ImportStatus.PartiallyCompleted => "partial",
            ImportStatus.Failed => "failed",
            _ => "success"
        };
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "transaction-import-executed", outcome, "import-service", batch.CompletedAt.Value,
            "ImportBatch", batch.Id.ToString(), batch.Reference));
        await db.SaveChangesAsync(cancellationToken);
        return (batch, null);
    }

    public async Task<IReadOnlyList<ImportBatchView>> ListAsync(
        BranchScope scope, string? status, int take, CancellationToken cancellationToken)
    {
        var query = InScope(db.ImportBatches.AsNoTracking(), scope);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(batch => batch.Status == status.Trim().ToUpperInvariant());
        var batches = await query.OrderByDescending(batch => batch.CreatedAt)
            .Take(Math.Clamp(take, 1, 200)).ToListAsync(cancellationToken);
        var result = new List<ImportBatchView>();
        foreach (var batch in batches)
        {
            var rows = await db.ImportRows.AsNoTracking()
                .Where(row => row.BatchId == batch.Id)
                .OrderBy(row => row.RowNumber)
                .ToListAsync(cancellationToken);
            result.Add(ToView(batch, rows));
        }
        return result;
    }

    public async Task<ImportBatchView?> GetAsync(
        BranchScope scope, Guid batchId, CancellationToken cancellationToken)
    {
        var batch = await InScope(db.ImportBatches.AsNoTracking(), scope)
            .SingleOrDefaultAsync(item => item.Id == batchId, cancellationToken);
        if (batch is null) return null;
        var rows = await db.ImportRows.AsNoTracking()
            .Where(row => row.BatchId == batch.Id)
            .OrderBy(row => row.RowNumber)
            .ToListAsync(cancellationToken);
        return ToView(batch, rows);
    }

    private async Task<(ImportBatch? Batch, string? Error)> FailBatchAsync(
        BranchScope scope, string action, string error, ImportBatch? batch,
        string? correlationId, CancellationToken cancellationToken, string outcome = "failed")
    {
        await RecordFailureAsync(scope, action, outcome, "ImportBatch", batch?.Id.ToString(),
            correlationId, cancellationToken);
        return (batch, error);
    }

    private async Task<(ImportBatchView? Batch, string? Error, int StatusCode)> FailRowAsync(
        BranchScope scope, string action, string error, int statusCode,
        string? entityType, string? entityId, string? correlationId,
        CancellationToken cancellationToken)
    {
        var outcome = statusCode switch
        {
            403 => "denied",
            404 => "not-found",
            409 => "conflict",
            _ => "failed"
        };
        await RecordFailureAsync(scope, action, outcome, entityType, entityId,
            correlationId, cancellationToken);
        return (null, error, statusCode);
    }

    private async Task RecordFailureAsync(
        BranchScope scope, string action, string outcome, string? entityType,
        string? entityId, string? correlationId, CancellationToken cancellationToken)
    {
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, action, outcome, "import-service", clock.GetUtcNow(),
            Trim(entityType, 64), Trim(entityId, 64), Trim(correlationId, 128)));
        await db.SaveChangesAsync(cancellationToken);
    }

    private static string? Trim(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }

    private async Task<(Dictionary<string, CoaLedger> Ledgers, IReadOnlyList<string> DuplicateCodes)>
        LoadActiveLedgersAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var activeLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(ledger => ledger.InstitutionId == institutionId && ledger.IsActive &&
                db.CoaGroups.Any(group => group.Id == ledger.GroupId &&
                    group.InstitutionId == institutionId && group.IsActive))
            .OrderBy(ledger => ledger.Code)
            .ThenBy(ledger => ledger.CreatedAt)
            .ThenBy(ledger => ledger.Id)
            .ToListAsync(cancellationToken);

        var duplicateCodes = activeLedgers
            .GroupBy(ledger => ledger.Code, StringComparer.Ordinal)
            .Where(group => group.Count() > 1)
            .Select(group => group.Key)
            .OrderBy(code => code, StringComparer.Ordinal)
            .ToArray();
        var ledgers = activeLedgers
            .GroupBy(ledger => ledger.Code, StringComparer.Ordinal)
            .ToDictionary(group => group.Key, group => group.First(), StringComparer.Ordinal);
        return (ledgers, duplicateCodes);
    }

    private static string DuplicateLedgerCodeError(IReadOnlyList<string> duplicateCodes)
    {
        var shown = duplicateCodes.Take(5).ToArray();
        var suffix = duplicateCodes.Count > shown.Length
            ? $" and {duplicateCodes.Count - shown.Length} more"
            : "";
        return $"Active ledger codes are configured more than once: {string.Join(", ", shown)}{suffix}. Resolve the configuration before importing.";
    }

    private static IQueryable<ImportBatch> InScope(IQueryable<ImportBatch> query, BranchScope scope) =>
        scope.InstitutionWide
            ? query.Where(batch => batch.InstitutionId == scope.InstitutionId)
            : query.Where(batch => batch.InstitutionId == scope.InstitutionId &&
                scope.BranchIds.Contains(batch.BranchId));

    private static ImportBatchView ToView(ImportBatch batch, IReadOnlyList<ImportRow> rows) => new(
        batch.Id, batch.FileName, batch.Reference, batch.Status, batch.TotalRows,
        batch.ValidRows, batch.InvalidRows, batch.ImportedRows, batch.CreatedAt, batch.CompletedAt,
        JsonSerializer.Deserialize<List<string>>(batch.ErrorsJson) ?? [],
        rows.Select(row => new ImportRowView(
            row.Id, row.RowNumber, row.SourceReference, row.Type, row.Category, row.AmountMinorUnits,
            row.Currency, row.DebitLedgerCode, row.CreditLedgerCode, row.ValueDate, row.Reference,
            row.Narration, row.FeeMinorUnits, row.TaxMinorUnits, row.Status,
            JsonSerializer.Deserialize<List<string>>(row.ErrorsJson) ?? [], row.TransactionId)).ToList());

    private static List<List<string>> ParseCsv(string text)
    {
        var rows = new List<List<string>>();
        var row = new List<string>();
        var field = new StringBuilder();
        var quoted = false;
        for (var index = 0; index < text.Length; index++)
        {
            var character = text[index];
            if (quoted)
            {
                if (character == '"' && index + 1 < text.Length && text[index + 1] == '"')
                {
                    field.Append('"');
                    index++;
                }
                else if (character == '"') quoted = false;
                else field.Append(character);
                continue;
            }

            switch (character)
            {
                case '"': quoted = true; break;
                case ',':
                    row.Add(field.ToString());
                    field.Clear();
                    break;
                case '\r':
                    break;
                case '\n':
                    row.Add(field.ToString());
                    rows.Add(row);
                    row = new List<string>();
                    field.Clear();
                    break;
                default:
                    field.Append(character);
                    break;
            }
        }
        if (field.Length > 0 || row.Count > 0)
        {
            row.Add(field.ToString());
            rows.Add(row);
        }
        return rows.Where(candidate => candidate.Any(cell => cell.Trim().Length > 0)).ToList();
    }
}
