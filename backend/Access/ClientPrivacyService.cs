using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record ClientPrivacyDeletionResult(bool Success, int StatusCode, string Message);

/// <summary>
/// Implements GDPR / Tanzania PDPA 2022 data export (completeness + audit logging)
/// and data deletion safeguards (blocks deletion when financial obligations exist;
/// atomically redacts linked PII tables otherwise).
/// </summary>
public sealed class ClientPrivacyService(EnterpriseDbContext db, TimeProvider clock)
{
    private static readonly HashSet<string> ClosedLoanStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "CLOSED",
        "WRITTEN OFF",
        "WRITTEN-OFF",
        "WRITTENOFF",
        "REJECTED",
        "CANCELLED",
        "CANCELED",
    };

    public async Task<object?> ExportClientDataAsync(
        BranchScope scope,
        Guid clientId,
        CancellationToken cancellationToken)
    {
        var client = await db.Clients.AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null || !scope.Allows(client.BranchId))
            return null;

        var savingsAccounts = await db.SavingsAccounts.AsNoTracking()
            .Where(a => a.ClientId == clientId && a.InstitutionId == scope.InstitutionId)
            .Select(a => new { a.Id, a.AccountNumber, a.ProductId, a.BalanceMinorUnits, a.BlockedAmountMinorUnits, a.Status, a.CreatedAt })
            .ToListAsync(cancellationToken);
        var savingsIds = savingsAccounts.Select(s => s.Id).ToList();

        var shareAccounts = await db.ShareAccounts.AsNoTracking()
            .Where(a => a.ClientId == clientId && a.InstitutionId == scope.InstitutionId)
            .Select(a => new { a.Id, a.AccountNumber, a.ShareProductId, a.Units, a.TotalPaidMinorUnits, a.Status, a.CreatedAt })
            .ToListAsync(cancellationToken);
        var shareIds = shareAccounts.Select(s => s.Id).ToList();

        var termDepositAccounts = await db.TermDepositAccounts.AsNoTracking()
            .Where(a => a.ClientId == clientId && a.InstitutionId == scope.InstitutionId)
            .Select(a => new { a.Id, a.AccountNumber, a.DepositType, a.PrincipalMinorUnits, a.AccruedInterestMinorUnits, a.Status, a.CreatedAt })
            .ToListAsync(cancellationToken);

        var loanAccounts = await db.LoanAccounts.AsNoTracking()
            .Where(a => a.ClientId == clientId && a.InstitutionId == scope.InstitutionId)
            .Select(a => new { a.Id, a.AccountNumber, a.ProductName, a.Status, a.LoanAmount, a.DisbursedPrincipalMinorUnits, a.RepaidPrincipalMinorUnits, a.CreatedAt })
            .ToListAsync(cancellationToken);
        var loanIds = loanAccounts.Select(l => l.Id).ToList();

        var loanApplications = await db.LoanApplications.AsNoTracking()
            .Where(a => a.ClientId == clientId && a.InstitutionId == scope.InstitutionId)
            .Select(a => new { a.Id, a.ApplicationNumber, a.ProductName, a.PrincipalAmount, a.Status, a.Stage, a.CreatedAt })
            .ToListAsync(cancellationToken);

        var nextOfKins = await db.ClientNextOfKins.AsNoTracking()
            .Where(k => k.ClientId == clientId && k.InstitutionId == scope.InstitutionId)
            .Select(k => new { k.Id, k.FullName, k.Relationship, k.Phone, k.NationalId, k.Address, k.AllocationPercent, k.IsActive })
            .ToListAsync(cancellationToken);

        var documents = await db.ClientDocumentVersions.AsNoTracking()
            .Where(d => d.ClientId == clientId && d.InstitutionId == scope.InstitutionId)
            .Select(d => new { d.Id, d.DocumentType, d.FileName, d.ContentType, d.VersionNumber, d.IsCurrent, d.VerificationStatus, d.SizeBytes, d.UploadedAt })
            .ToListAsync(cancellationToken);

        var loanGuarantors = await db.LoanGuarantors.AsNoTracking()
            .Where(g => g.InstitutionId == scope.InstitutionId &&
                        (g.GuarantorClientId == clientId || loanIds.Contains(g.LoanAccountId)))
            .Select(g => new { g.Id, g.LoanAccountId, g.GuarantorClientId, g.GuaranteedAmountMinorUnits, g.Status, g.ConsentStatus })
            .ToListAsync(cancellationToken);

        var clientPhone = client.Phone;
        var mobileMoneyTransactions = await db.MobileMoneyTransactions.AsNoTracking()
            .Where(m => m.InstitutionId == scope.InstitutionId &&
                        ((m.SavingsAccountId != null && savingsIds.Contains(m.SavingsAccountId.Value)) ||
                         (m.LoanAccountId != null && loanIds.Contains(m.LoanAccountId.Value)) ||
                         (!string.IsNullOrEmpty(clientPhone) && m.PhoneNumber == clientPhone)))
            .Select(m => new
            {
                m.Id,
                m.Provider,
                m.InternalReference,
                m.PhoneNumber,
                m.AmountMinorUnits,
                m.Currency,
                m.TargetType,
                m.Status,
                m.CreatedAt,
                m.CompletedAt
            })
            .ToListAsync(cancellationToken);

        var transactions = await db.FinancialTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == scope.InstitutionId &&
                        ((t.SavingsAccountId != null && savingsIds.Contains(t.SavingsAccountId.Value)) ||
                         (t.LoanAccountId != null && loanIds.Contains(t.LoanAccountId.Value)) ||
                         (t.ShareAccountId != null && shareIds.Contains(t.ShareAccountId.Value))))
            .Select(t => new { t.Id, t.Number, t.Type, t.AmountMinorUnits, t.Status, t.ValueDate, t.CreatedAt })
            .ToListAsync(cancellationToken);

        var now = clock.GetUtcNow();
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId,
            scope.UserId,
            "client-data-exported",
            "success",
            "client-privacy-service",
            now,
            "Client",
            client.Id.ToString(),
            $"savings={savingsAccounts.Count};loans={loanAccounts.Count};shares={shareAccounts.Count};termDeposits={termDepositAccounts.Count};docs={documents.Count};txns={transactions.Count}"));
        await db.SaveChangesAsync(cancellationToken);

        return new
        {
            exportedAt = now,
            client,
            nextOfKins,
            documents,
            savingsAccounts,
            shareAccounts,
            termDepositAccounts,
            loanAccounts,
            loanApplications,
            loanGuarantors,
            mobileMoneyTransactions,
            transactions,
        };
    }

    public async Task<ClientPrivacyDeletionResult> RequestClientDeletionAsync(
        BranchScope scope,
        Guid clientId,
        CancellationToken cancellationToken)
    {
        var client = await db.Clients
            .SingleOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null)
            return new ClientPrivacyDeletionResult(false, 404, "Client not found.");
        if (!scope.Allows(client.BranchId))
            return new ClientPrivacyDeletionResult(false, 403, "Client is outside your granted branch scope.");
        if (string.Equals(client.Status, "DELETED", StringComparison.OrdinalIgnoreCase))
            return new ClientPrivacyDeletionResult(true, 200, "Client data is already anonymized.");

        // 1. Block if any active or unpaid loan exists.
        var clientLoans = await db.LoanAccounts
            .Where(l => l.ClientId == clientId && l.InstitutionId == scope.InstitutionId)
            .ToListAsync(cancellationToken);
        var blockingLoan = clientLoans.FirstOrDefault(l =>
            !ClosedLoanStatuses.Contains(l.Status ?? "") ||
            (l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits) > 0);
        if (blockingLoan is not null)
            return new ClientPrivacyDeletionResult(false, 409, $"Cannot anonymize client while loan {blockingLoan.AccountNumber} is active or has an unpaid balance.");

        // 2. Block if any savings balance or lien exists.
        var clientSavings = await db.SavingsAccounts.AsNoTracking()
            .Where(s => s.ClientId == clientId && s.InstitutionId == scope.InstitutionId)
            .ToListAsync(cancellationToken);
        var blockingSavings = clientSavings.FirstOrDefault(s => s.BalanceMinorUnits > 0 || s.BlockedAmountMinorUnits > 0);
        if (blockingSavings is not null)
            return new ClientPrivacyDeletionResult(false, 409, $"Cannot anonymize client while savings account {blockingSavings.AccountNumber} has a non-zero or blocked balance.");

        // 3. Block if any share units or paid capital exist.
        var clientShares = await db.ShareAccounts.AsNoTracking()
            .Where(s => s.ClientId == clientId && s.InstitutionId == scope.InstitutionId)
            .ToListAsync(cancellationToken);
        var blockingShare = clientShares.FirstOrDefault(s => s.Units > 0 || s.TotalPaidMinorUnits > 0);
        if (blockingShare is not null)
            return new ClientPrivacyDeletionResult(false, 409, $"Cannot anonymize client while share account {blockingShare.AccountNumber} holds share units or paid capital.");

        // 4. Block if any active/unsettled term deposit exists.
        var clientTermDeposits = await db.TermDepositAccounts.AsNoTracking()
            .Where(t => t.ClientId == clientId && t.InstitutionId == scope.InstitutionId)
            .ToListAsync(cancellationToken);
        var blockingTd = clientTermDeposits.FirstOrDefault(t =>
            string.Equals(t.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
            (t.PrincipalMinorUnits > 0 &&
             !string.Equals(t.Status, "MATURED", StringComparison.OrdinalIgnoreCase) &&
             !string.Equals(t.Status, "CLOSED_PREMATURE", StringComparison.OrdinalIgnoreCase)));
        if (blockingTd is not null)
            return new ClientPrivacyDeletionResult(false, 409, $"Cannot anonymize client while term deposit {blockingTd.AccountNumber} is active.");

        // 5. Block if active guarantor obligation exists.
        var activeGuarantee = await db.LoanGuarantors.AsNoTracking()
            .AnyAsync(g => g.InstitutionId == scope.InstitutionId && g.GuarantorClientId == clientId && g.Status == "ACTIVE", cancellationToken);
        if (activeGuarantee)
            return new ClientPrivacyDeletionResult(false, 409, "Cannot anonymize client while active guarantor obligations exist.");

        var now = clock.GetUtcNow();
        var originalPhone = client.Phone;
        var originalEmail = client.Email;
        var savingsIds = clientSavings.Select(s => s.Id).ToList();
        var loanIds = clientLoans.Select(l => l.Id).ToList();

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;

        // Core client profile redaction.
        client.FullName = "[REDACTED]";
        client.Phone = null;
        client.Email = null;
        client.NationalId = null;
        client.ProfileJson = null;
        client.Status = "DELETED";
        client.ExitedAt = now;
        client.ExitReason = "Data deletion request (GDPR/PDPA right to erasure)";
        client.UpdatedAt = now;

        // Next of kin.
        var kins = await db.ClientNextOfKins
            .Where(k => k.ClientId == clientId && k.InstitutionId == scope.InstitutionId)
            .ToListAsync(cancellationToken);
        foreach (var kin in kins)
        {
            kin.FullName = "[REDACTED]";
            kin.Phone = null;
            kin.NationalId = null;
            kin.Address = null;
            kin.IsActive = false;
            kin.UpdatedAt = now;
        }

        // Loan accounts.
        foreach (var loan in clientLoans)
        {
            loan.MemberName = "[REDACTED]";
        }

        // Loan applications & nominee/payout PII.
        var applications = await db.LoanApplications
            .Where(a => a.ClientId == clientId && a.InstitutionId == scope.InstitutionId)
            .ToListAsync(cancellationToken);
        var applicationIds = applications.Select(a => a.Id).ToList();
        foreach (var app in applications)
        {
            app.MemberName = "[REDACTED]";
            app.NomineeName = null;
            app.NomineePhone = null;
            app.NomineeEmail = null;
            app.NomineeIdNumber = null;
            app.BankAccountName = null;
            app.BankAccountNumber = null;
            app.MnoWalletNumber = null;
            app.UpdatedAt = now;
        }

        // Client document metadata.
        var clientDocs = await db.ClientDocumentVersions
            .Where(d => d.ClientId == clientId && d.InstitutionId == scope.InstitutionId)
            .ToListAsync(cancellationToken);
        foreach (var doc in clientDocs)
        {
            doc.FileName = "[REDACTED]";
            doc.StoragePath = null;
            doc.Notes = null;
        }

        // Loan application documents.
        if (applicationIds.Count > 0)
        {
            var appDocs = await db.LoanApplicationDocuments
                .Where(d => d.InstitutionId == scope.InstitutionId && applicationIds.Contains(d.ApplicationId))
                .ToListAsync(cancellationToken);
            foreach (var doc in appDocs)
            {
                doc.FileName = "[REDACTED]";
                doc.Comments = null;
                doc.FileData = null;
            }
        }

        // Mobile money PII.
        var momoTxns = await db.MobileMoneyTransactions
            .Where(m => m.InstitutionId == scope.InstitutionId &&
                        ((m.SavingsAccountId != null && savingsIds.Contains(m.SavingsAccountId.Value)) ||
                         (m.LoanAccountId != null && loanIds.Contains(m.LoanAccountId.Value)) ||
                         (!string.IsNullOrEmpty(originalPhone) && m.PhoneNumber == originalPhone)))
            .ToListAsync(cancellationToken);
        foreach (var tx in momoTxns)
        {
            tx.PhoneNumber = "[REDACTED]";
            tx.RawCallbackPayload = null;
            tx.UpdatedAt = now;
        }

        // Outbox messages addressed to the redacted phone/email.
        var contactValues = new[] { originalPhone, originalEmail }
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Select(v => v!.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (contactValues.Count > 0)
        {
            var messages = await db.OutboxMessages
                .Where(m => m.InstitutionId == scope.InstitutionId && contactValues.Contains(m.Recipient))
                .ToListAsync(cancellationToken);
            foreach (var msg in messages)
            {
                msg.Recipient = "[REDACTED]";
                msg.PayloadJson = "{}";
                msg.UpdatedAt = now;
            }
        }

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId,
            scope.UserId,
            "client-data-deletion-requested",
            "success",
            "client-privacy-service",
            now,
            "Client",
            client.Id.ToString(),
            $"PII anonymized across client, {kins.Count} kin, {clientLoans.Count} loans, {applications.Count} apps, {clientDocs.Count} docs, {momoTxns.Count} mobile-money records."));

        await db.SaveChangesAsync(cancellationToken);
        if (dbTransaction is not null) await dbTransaction.CommitAsync(cancellationToken);

        return new ClientPrivacyDeletionResult(
            true,
            200,
            "Client data has been anonymized across profile and linked records. Financial ledgers retained per regulatory requirements.");
    }
}
