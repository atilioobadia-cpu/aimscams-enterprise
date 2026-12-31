using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddPhase3TermDepositsOutboxMobileMoneyAndCrb : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ClientDocumentVersions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClientId = table.Column<Guid>(type: "uuid", nullable: false),
                    DocumentType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    FileName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    ContentType = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    VersionNumber = table.Column<int>(type: "integer", nullable: false),
                    IsCurrent = table.Column<bool>(type: "boolean", nullable: false),
                    Sha256Checksum = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    StoragePath = table.Column<string>(type: "text", nullable: true),
                    VerificationStatus = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    VerifiedByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    VerifiedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Notes = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    UploadedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    UploadedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClientDocumentVersions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ClientNextOfKins",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClientId = table.Column<Guid>(type: "uuid", nullable: false),
                    FullName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    Relationship = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Phone = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    NationalId = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    Address = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    AllocationPercent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClientNextOfKins", x => x.Id);
                    table.CheckConstraint("CK_ClientNextOfKin_Allocation", "\"AllocationPercent\" > 0 AND \"AllocationPercent\" <= 100");
                });

            migrationBuilder.CreateTable(
                name: "CrbExportBatches",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    AsOfDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Format = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    RecordCount = table.Column<int>(type: "integer", nullable: false),
                    Sha256Checksum = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    GeneratedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    GeneratedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CrbExportBatches", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "MobileMoneyTransactions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: true),
                    Provider = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    InternalReference = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ProviderReference = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    PhoneNumber = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    AmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Currency = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    TargetType = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    SavingsAccountId = table.Column<Guid>(type: "uuid", nullable: true),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: true),
                    ClearingLedgerId = table.Column<Guid>(type: "uuid", nullable: true),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    FailureReason = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    FinancialTransactionId = table.Column<Guid>(type: "uuid", nullable: true),
                    RawCallbackPayload = table.Column<string>(type: "text", nullable: true),
                    RequestedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CompletedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MobileMoneyTransactions", x => x.Id);
                    table.CheckConstraint("CK_MobileMoneyTransaction_Amount", "\"AmountMinorUnits\" > 0");
                });

            migrationBuilder.CreateTable(
                name: "OutboxMessages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Channel = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    EventType = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Recipient = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    PayloadJson = table.Column<string>(type: "text", nullable: false),
                    IdempotencyKey = table.Column<string>(type: "character varying(192)", maxLength: 192, nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    AttemptCount = table.Column<int>(type: "integer", nullable: false),
                    MaxAttempts = table.Column<int>(type: "integer", nullable: false),
                    NextAttemptAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ProcessedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    LastError = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OutboxMessages", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "TermDepositAccounts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClientId = table.Column<Guid>(type: "uuid", nullable: false),
                    DepositType = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    AccountNumber = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    LinkedSavingsAccountId = table.Column<Guid>(type: "uuid", nullable: true),
                    PrincipalMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    TargetInstallmentMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    TenureDays = table.Column<int>(type: "integer", nullable: false),
                    AnnualInterestRatePercent = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: false),
                    WithholdingTaxRatePercent = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: false),
                    PrematurePenaltyRatePercent = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: false),
                    StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                    MaturityDate = table.Column<DateOnly>(type: "date", nullable: false),
                    AccruedInterestMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    TotalTaxWithheldMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    PenaltyChargedMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    LastAccrualDate = table.Column<DateOnly>(type: "date", nullable: true),
                    MaturityAction = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    RolloverToAccountId = table.Column<Guid>(type: "uuid", nullable: true),
                    ClosedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TermDepositAccounts", x => x.Id);
                    table.CheckConstraint("CK_TermDepositAccount_Principal", "\"PrincipalMinorUnits\" >= 0");
                });

            migrationBuilder.CreateTable(
                name: "TermDepositInstallments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    TermDepositAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    InstallmentNo = table.Column<int>(type: "integer", nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    ExpectedAmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    PaidAmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    FinancialTransactionId = table.Column<Guid>(type: "uuid", nullable: true),
                    PaidAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TermDepositInstallments", x => x.Id);
                    table.CheckConstraint("CK_TermDepositInstallment_Expected", "\"ExpectedAmountMinorUnits\" > 0");
                    table.CheckConstraint("CK_TermDepositInstallment_Paid", "\"PaidAmountMinorUnits\" >= 0");
                });

            migrationBuilder.CreateTable(
                name: "TermDepositProducts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    DepositType = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    MinPrincipalMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    MaxPrincipalMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    MinTenureDays = table.Column<int>(type: "integer", nullable: false),
                    MaxTenureDays = table.Column<int>(type: "integer", nullable: false),
                    AnnualInterestRatePercent = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: false),
                    WithholdingTaxRatePercent = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: false),
                    PrematurePenaltyRatePercent = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: false),
                    CompoundingFrequency = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    DepositLiabilityLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    InterestExpenseLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    InterestPayableLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    WithholdingTaxLedgerId = table.Column<Guid>(type: "uuid", nullable: true),
                    PenaltyIncomeLedgerId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TermDepositProducts", x => x.Id);
                    table.CheckConstraint("CK_TermDepositProduct_MaxTenure", "\"MaxTenureDays\" >= \"MinTenureDays\"");
                    table.CheckConstraint("CK_TermDepositProduct_MinTenure", "\"MinTenureDays\" > 0");
                });

            migrationBuilder.CreateIndex(
                name: "IX_ClientDocumentVersions_ClientId_DocumentType_VersionNumber",
                table: "ClientDocumentVersions",
                columns: new[] { "ClientId", "DocumentType", "VersionNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ClientDocumentVersions_InstitutionId_ClientId_IsCurrent",
                table: "ClientDocumentVersions",
                columns: new[] { "InstitutionId", "ClientId", "IsCurrent" });

            migrationBuilder.CreateIndex(
                name: "IX_ClientNextOfKins_InstitutionId_ClientId_IsActive",
                table: "ClientNextOfKins",
                columns: new[] { "InstitutionId", "ClientId", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_CrbExportBatches_InstitutionId_GeneratedAt",
                table: "CrbExportBatches",
                columns: new[] { "InstitutionId", "GeneratedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_MobileMoneyTransactions_InstitutionId_CreatedAt",
                table: "MobileMoneyTransactions",
                columns: new[] { "InstitutionId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_MobileMoneyTransactions_InternalReference",
                table: "MobileMoneyTransactions",
                column: "InternalReference",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_OutboxMessages_IdempotencyKey",
                table: "OutboxMessages",
                column: "IdempotencyKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_OutboxMessages_Status_NextAttemptAt",
                table: "OutboxMessages",
                columns: new[] { "Status", "NextAttemptAt" });

            migrationBuilder.CreateIndex(
                name: "IX_TermDepositAccounts_InstitutionId_AccountNumber",
                table: "TermDepositAccounts",
                columns: new[] { "InstitutionId", "AccountNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TermDepositAccounts_InstitutionId_Status_MaturityDate",
                table: "TermDepositAccounts",
                columns: new[] { "InstitutionId", "Status", "MaturityDate" });

            migrationBuilder.CreateIndex(
                name: "IX_TermDepositInstallments_TermDepositAccountId_InstallmentNo",
                table: "TermDepositInstallments",
                columns: new[] { "TermDepositAccountId", "InstallmentNo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TermDepositProducts_InstitutionId_Name",
                table: "TermDepositProducts",
                columns: new[] { "InstitutionId", "Name" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ClientDocumentVersions");

            migrationBuilder.DropTable(
                name: "ClientNextOfKins");

            migrationBuilder.DropTable(
                name: "CrbExportBatches");

            migrationBuilder.DropTable(
                name: "MobileMoneyTransactions");

            migrationBuilder.DropTable(
                name: "OutboxMessages");

            migrationBuilder.DropTable(
                name: "TermDepositAccounts");

            migrationBuilder.DropTable(
                name: "TermDepositInstallments");

            migrationBuilder.DropTable(
                name: "TermDepositProducts");
        }
    }
}
