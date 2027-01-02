using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.MobileMoney;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class Wave6PrivacyAndExportSecurityTests
{
    private static EnterpriseDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase($"wave6-{Guid.NewGuid():N}")
            .Options);

    // -------------------------------------------------------------------------
    // SEC-40: CRB CSV Formula Injection Neutralization
    // -------------------------------------------------------------------------

    [Theory]
    [InlineData("=CMD|' /C calc'!A0", "'=CMD|' /C calc'!A0")]
    [InlineData("+1+1", "'+1+1")]
    [InlineData("-2+3", "'-2+3")]
    [InlineData("@SUM(A1:A2)", "'@SUM(A1:A2)")]
    [InlineData("\t=1+1", "'\t=1+1")]
    [InlineData("\r=1+1", "\"'\r=1+1\"")]
    [InlineData("   =HYPERLINK(\"http://x\")", "\"'   =HYPERLINK(\"\"http://x\"\")\"")]
    [InlineData("Juma Bakari", "Juma Bakari")]
    [InlineData("Doe, John", "\"Doe, John\"")]
    public void SEC40_CrbExportService_neutralizes_spreadsheet_formulas(string input, string expected)
    {
        Assert.Equal(expected, CrbExportService.EscapeCsv(input));
    }

    // -------------------------------------------------------------------------
    // SEC-43 & SEC-44: Client Deletion Safeguards, Full PII Redaction & Export
    // -------------------------------------------------------------------------

    [Fact]
    public async Task SEC43_RequestClientDeletion_blocks_active_obligations_and_redacts_all_linked_pii()
    {
        using var db = CreateDb();
        var instId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var actorId = Guid.NewGuid();
        var scope = new BranchScope(instId, actorId, true, []);
        var privacy = new ClientPrivacyService(db, TimeProvider.System);

        var client = new Client
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            BranchId = branchId,
            FullName = "Amina Juma",
            Phone = "255712000111",
            Email = "amina@example.com",
            NationalId = "19900101-12345-00001-01",
            ProfileJson = "{\"employer\":\"Acme\"}",
            ReferenceNo = "M-100",
            Status = "ACTIVE"
        };
        var activeLoan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            BranchId = branchId,
            ClientId = client.Id,
            AccountNumber = "9532020001",
            MemberName = "Amina Juma",
            Status = "ACTIVE",
            DisbursedPrincipalMinorUnits = 50_000,
            RepaidPrincipalMinorUnits = 10_000
        };
        var savings = new SavingsAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            BranchId = branchId,
            ClientId = client.Id,
            AccountNumber = "9532030001",
            Status = "Active",
            BalanceMinorUnits = 5_000
        };
        var shares = new ShareAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            BranchId = branchId,
            ClientId = client.Id,
            AccountNumber = "9532040001",
            Status = "ACTIVE",
            Units = 2,
            TotalPaidMinorUnits = 20_000
        };
        var td = new TermDepositAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            BranchId = branchId,
            ClientId = client.Id,
            AccountNumber = "9532050001",
            Status = "ACTIVE",
            PrincipalMinorUnits = 100_000
        };
        var guarantor = new LoanGuarantor
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            LoanAccountId = Guid.NewGuid(),
            GuarantorClientId = client.Id,
            GuaranteedAmountMinorUnits = 15_000,
            Status = "ACTIVE"
        };
        var app = new LoanApplication
        {
            Id = Guid.NewGuid(),
            InstitutionId = instId,
            ClientId = client.Id,
            MemberName = "Amina Juma",
            NomineeName = "Kin Name",
            NomineePhone = "255712000222",
            NomineeEmail = "kin@example.com",
            NomineeIdNumber = "NIN-KIN",
            BankAccountName = "Amina Juma",
            BankAccountNumber = "0123456789",
            MnoWalletNumber = "255712000111",
            Status = "Closed"
        };
        db.Clients.Add(client);
        db.LoanAccounts.Add(activeLoan);
        db.SavingsAccounts.Add(savings);
        db.ShareAccounts.Add(shares);
        db.TermDepositAccounts.Add(td);
        db.LoanGuarantors.Add(guarantor);
        db.LoanApplications.Add(app);
        db.ClientNextOfKins.Add(new ClientNextOfKin
        {
            Id = Guid.NewGuid(), InstitutionId = instId, ClientId = client.Id,
            FullName = "Hassan Juma", Relationship = "Brother", Phone = "255712000333", NationalId = "NIN-B", Address = "Dar"
        });
        db.ClientDocumentVersions.Add(new ClientDocumentVersion
        {
            Id = Guid.NewGuid(), InstitutionId = instId, ClientId = client.Id,
            DocumentType = "NIDA", FileName = "amina-nida.pdf", StoragePath = "/vault/amina-nida.pdf", Notes = "Verified copy"
        });
        db.LoanApplicationDocuments.Add(new LoanApplicationDocument
        {
            Id = Guid.NewGuid(), InstitutionId = instId, ApplicationId = app.Id,
            DocumentType = "ID", FileName = "app-id.pdf", Comments = "Secret", FileData = [1, 2, 3]
        });
        db.MobileMoneyTransactions.Add(new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(), InstitutionId = instId, BranchId = branchId, SavingsAccountId = savings.Id,
            Provider = "MPESA_TZ", InternalReference = "MM-W6", PhoneNumber = "255712000111",
            AmountMinorUnits = 5_000, RawCallbackPayload = "{\"phone\":\"255712000111\"}"
        });
        db.OutboxMessages.Add(new Messaging.OutboxMessage
        {
            Id = Guid.NewGuid(), InstitutionId = instId, Channel = "EMAIL", EventType = "welcome",
            Recipient = "amina@example.com", PayloadJson = "{\"name\":\"Amina Juma\"}", IdempotencyKey = "ob-w6"
        });
        await db.SaveChangesAsync();

        // Blocked by active loan.
        var r1 = await privacy.RequestClientDeletionAsync(scope, client.Id, CancellationToken.None);
        Assert.False(r1.Success);
        Assert.Equal(409, r1.StatusCode);

        // Close loan -> blocked by savings balance.
        activeLoan.Status = "CLOSED";
        activeLoan.RepaidPrincipalMinorUnits = activeLoan.DisbursedPrincipalMinorUnits;
        await db.SaveChangesAsync();
        Assert.Equal(409, (await privacy.RequestClientDeletionAsync(scope, client.Id, CancellationToken.None)).StatusCode);

        // Clear savings -> blocked by shares.
        savings.BalanceMinorUnits = 0;
        await db.SaveChangesAsync();
        Assert.Equal(409, (await privacy.RequestClientDeletionAsync(scope, client.Id, CancellationToken.None)).StatusCode);

        // Clear shares -> blocked by active term deposit.
        shares.Units = 0;
        shares.TotalPaidMinorUnits = 0;
        await db.SaveChangesAsync();
        Assert.Equal(409, (await privacy.RequestClientDeletionAsync(scope, client.Id, CancellationToken.None)).StatusCode);

        // Settle TD -> blocked by active guarantor obligation.
        td.Status = "MATURED";
        await db.SaveChangesAsync();
        Assert.Equal(409, (await privacy.RequestClientDeletionAsync(scope, client.Id, CancellationToken.None)).StatusCode);

        // Release guarantor -> deletion succeeds & redacts ALL linked PII.
        guarantor.Status = "RELEASED";
        await db.SaveChangesAsync();
        var ok = await privacy.RequestClientDeletionAsync(scope, client.Id, CancellationToken.None);
        Assert.True(ok.Success);
        Assert.Equal(200, ok.StatusCode);

        Assert.Equal("DELETED", (await db.Clients.SingleAsync(c => c.Id == client.Id)).Status);
        Assert.Equal("[REDACTED]", (await db.Clients.SingleAsync(c => c.Id == client.Id)).FullName);
        Assert.Equal("[REDACTED]", (await db.ClientNextOfKins.SingleAsync()).FullName);
        Assert.Null((await db.ClientNextOfKins.SingleAsync()).Phone);
        Assert.Equal("[REDACTED]", (await db.LoanAccounts.SingleAsync()).MemberName);
        Assert.Equal("[REDACTED]", (await db.LoanApplications.SingleAsync()).MemberName);
        Assert.Null((await db.LoanApplications.SingleAsync()).NomineeName);
        Assert.Null((await db.LoanApplications.SingleAsync()).BankAccountNumber);
        Assert.Equal("[REDACTED]", (await db.ClientDocumentVersions.SingleAsync()).FileName);
        Assert.Null((await db.ClientDocumentVersions.SingleAsync()).StoragePath);
        Assert.Equal("[REDACTED]", (await db.LoanApplicationDocuments.SingleAsync()).FileName);
        Assert.Null((await db.LoanApplicationDocuments.SingleAsync()).FileData);
        Assert.Equal("[REDACTED]", (await db.MobileMoneyTransactions.SingleAsync()).PhoneNumber);
        Assert.Null((await db.MobileMoneyTransactions.SingleAsync()).RawCallbackPayload);
        Assert.Equal("[REDACTED]", (await db.OutboxMessages.SingleAsync()).Recipient);
        Assert.Equal("{}", (await db.OutboxMessages.SingleAsync()).PayloadJson);
        Assert.True(await db.AuditEvents.AnyAsync(a => a.Action == "client-data-deletion-requested"));
    }

    [Fact]
    public async Task SEC44_ExportClientData_includes_all_entities_omits_raw_payload_and_writes_audit_event()
    {
        using var db = CreateDb();
        var instId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var actorId = Guid.NewGuid();
        var scope = new BranchScope(instId, actorId, true, []);
        var privacy = new ClientPrivacyService(db, TimeProvider.System);

        var client = new Client { Id = Guid.NewGuid(), InstitutionId = instId, BranchId = branchId, FullName = "Juma Ally", Phone = "255712999000", ReferenceNo = "M-200", Status = "ACTIVE" };
        db.Clients.Add(client);
        db.ShareAccounts.Add(new ShareAccount { Id = Guid.NewGuid(), InstitutionId = instId, BranchId = branchId, ClientId = client.Id, AccountNumber = "9532040009", Units = 3, TotalPaidMinorUnits = 30_000, Status = "ACTIVE" });
        db.TermDepositAccounts.Add(new TermDepositAccount { Id = Guid.NewGuid(), InstitutionId = instId, BranchId = branchId, ClientId = client.Id, AccountNumber = "9532050009", PrincipalMinorUnits = 50_000, Status = "ACTIVE" });
        db.ClientNextOfKins.Add(new ClientNextOfKin { Id = Guid.NewGuid(), InstitutionId = instId, ClientId = client.Id, FullName = "Kin One", Relationship = "Spouse" });
        db.ClientDocumentVersions.Add(new ClientDocumentVersion { Id = Guid.NewGuid(), InstitutionId = instId, ClientId = client.Id, DocumentType = "NIDA", FileName = "nida.pdf" });
        db.MobileMoneyTransactions.Add(new MobileMoneyTransaction { Id = Guid.NewGuid(), InstitutionId = instId, BranchId = branchId, Provider = "MPESA_TZ", InternalReference = "MM-EXP", PhoneNumber = "255712999000", AmountMinorUnits = 2_000, RawCallbackPayload = "{\"secret\":\"omit\"}" });
        await db.SaveChangesAsync();

        var export = await privacy.ExportClientDataAsync(scope, client.Id, CancellationToken.None);
        Assert.NotNull(export);
        var json = JsonSerializer.Serialize(export);
        Assert.Contains("\"shareAccounts\"", json);
        Assert.Contains("\"termDepositAccounts\"", json);
        Assert.Contains("\"nextOfKins\"", json);
        Assert.Contains("\"documents\"", json);
        Assert.Contains("\"loanGuarantors\"", json);
        Assert.Contains("\"mobileMoneyTransactions\"", json);
        Assert.DoesNotContain("omit", json);
        Assert.True(await db.AuditEvents.AnyAsync(a => a.Action == "client-data-exported" && a.EntityId == client.Id.ToString()));
    }

    // -------------------------------------------------------------------------
    // SEC-45: ConsentRecord Validation, Audit & EF Constraints
    // -------------------------------------------------------------------------

    [Fact]
    public async Task SEC45_ConsentService_validates_type_truncates_headers_and_defines_ef_constraints()
    {
        using var db = CreateDb();
        var userId = Guid.NewGuid();
        var instId = Guid.NewGuid();
        var service = new ConsentService(db, TimeProvider.System);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.GrantAsync(userId, instId, "arbitrary-type", "1.0", "127.0.0.1", "agent", CancellationToken.None));

        var longUa = new string('A', 600);
        var longIp = new string('9', 120);
        var record = await service.GrantAsync(userId, instId, "Data-Processing", "2.0", longIp, longUa, CancellationToken.None);
        Assert.Equal("data-processing", record.ConsentType);
        Assert.Equal(64, record.IpAddress!.Length);
        Assert.Equal(256, record.UserAgent!.Length);
        Assert.True(await db.AuditEvents.AnyAsync(a => a.Action == "consent-granted"));

        Assert.True(await service.RevokeAsync(userId, record.Id, CancellationToken.None));
        Assert.True(await db.AuditEvents.AnyAsync(a => a.Action == "consent-revoked"));

        // Verify EF Core schema constraints.
        var entity = db.Model.FindEntityType(typeof(ConsentRecord))!;
        Assert.Equal(64, entity.FindProperty(nameof(ConsentRecord.ConsentType))!.GetMaxLength());
        Assert.Equal(32, entity.FindProperty(nameof(ConsentRecord.ConsentVersion))!.GetMaxLength());
        Assert.Equal(64, entity.FindProperty(nameof(ConsentRecord.IpAddress))!.GetMaxLength());
        Assert.Equal(256, entity.FindProperty(nameof(ConsentRecord.UserAgent))!.GetMaxLength());
        Assert.NotEmpty(entity.GetForeignKeys());
        Assert.NotEmpty(entity.GetIndexes());
    }
}
