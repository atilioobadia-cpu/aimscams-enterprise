using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Backup;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.MobileMoney;
using Aimscams.Enterprise.Api.Security;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api;

public sealed class EnterpriseDbContext(DbContextOptions<EnterpriseDbContext> options)
    : IdentityDbContext<StaffUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<BootstrapRecord> BootstrapRecords => Set<BootstrapRecord>();
    public DbSet<ConsentRecord> ConsentRecords => Set<ConsentRecord>();
    public DbSet<EmailChallenge> EmailChallenges => Set<EmailChallenge>();
    public DbSet<AccountSecurityState> AccountSecurityStates => Set<AccountSecurityState>();
    public DbSet<StaffSession> StaffSessions => Set<StaffSession>();
    public DbSet<StaffUserAvatar> StaffUserAvatars => Set<StaffUserAvatar>();
    public DbSet<PasswordResetGrant> PasswordResetGrants => Set<PasswordResetGrant>();
    public DbSet<AuditEvent> AuditEvents => Set<AuditEvent>();
    public DbSet<Client> Clients => Set<Client>();
    public DbSet<MemberGroup> MemberGroups => Set<MemberGroup>();
    public DbSet<GroupMember> GroupMembers => Set<GroupMember>();
    public DbSet<MembershipPolicy> MembershipPolicies => Set<MembershipPolicy>();
    public DbSet<CreditProductPolicy> CreditProductPolicies => Set<CreditProductPolicy>();
    public DbSet<Holiday> Holidays => Set<Holiday>();
    public DbSet<SavingsAccount> SavingsAccounts => Set<SavingsAccount>();
    public DbSet<SavingsInterestRun> SavingsInterestRuns => Set<SavingsInterestRun>();
    public DbSet<InstitutionBusinessDate> InstitutionBusinessDates => Set<InstitutionBusinessDate>();
    public DbSet<CobExecutionRun> CobExecutionRuns => Set<CobExecutionRun>();
    public DbSet<CobStepRun> CobStepRuns => Set<CobStepRun>();
    public DbSet<CollectionSheetBatch> CollectionSheetBatches => Set<CollectionSheetBatch>();
    public DbSet<Loan> Loans => Set<Loan>();
    public DbSet<LoanApplication> LoanApplications => Set<LoanApplication>();
    public DbSet<LoanApplicationDocument> LoanApplicationDocuments => Set<LoanApplicationDocument>();
    public DbSet<LoanApplicationGuarantor> LoanApplicationGuarantors => Set<LoanApplicationGuarantor>();
    public DbSet<LoanApplicationCollateral> LoanApplicationCollaterals => Set<LoanApplicationCollateral>();
    public DbSet<LoanApplicationCollateralDocumentVersion> LoanApplicationCollateralDocumentVersions => Set<LoanApplicationCollateralDocumentVersion>();
    public DbSet<LoanApplicationNote> LoanApplicationNotes => Set<LoanApplicationNote>();
    public DbSet<LoanApplicationStageHistory> LoanApplicationStageHistories => Set<LoanApplicationStageHistory>();
    public DbSet<LoanAccount> LoanAccounts => Set<LoanAccount>();
    public DbSet<ShareProduct> ShareProducts => Set<ShareProduct>();
    public DbSet<ShareAccount> ShareAccounts => Set<ShareAccount>();
    public DbSet<ShareTransaction> ShareTransactions => Set<ShareTransaction>();
    public DbSet<ShareDividendDeclaration> ShareDividendDeclarations => Set<ShareDividendDeclaration>();
    public DbSet<ShareDividendPayout> ShareDividendPayouts => Set<ShareDividendPayout>();
    public DbSet<TermDepositProduct> TermDepositProducts => Set<TermDepositProduct>();
    public DbSet<TermDepositAccount> TermDepositAccounts => Set<TermDepositAccount>();
    public DbSet<TermDepositInstallment> TermDepositInstallments => Set<TermDepositInstallment>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();
    public DbSet<MobileMoneyTransaction> MobileMoneyTransactions => Set<MobileMoneyTransaction>();
    public DbSet<ClientDocumentVersion> ClientDocumentVersions => Set<ClientDocumentVersion>();
    public DbSet<ClientNextOfKin> ClientNextOfKins => Set<ClientNextOfKin>();
    public DbSet<CrbExportBatch> CrbExportBatches => Set<CrbExportBatch>();
    public DbSet<CollectionCase> CollectionCases => Set<CollectionCase>();
    public DbSet<CollectionPromiseToPay> CollectionPromisesToPay => Set<CollectionPromiseToPay>();
    public DbSet<CollectionActivityLog> CollectionActivityLogs => Set<CollectionActivityLog>();
    public DbSet<DunningRule> DunningRules => Set<DunningRule>();
    public DbSet<ServiceProviderConfig> ServiceProviderConfigs => Set<ServiceProviderConfig>();
    public DbSet<LoanGuarantor> LoanGuarantors => Set<LoanGuarantor>();
    public DbSet<LoanAccountCharge> LoanAccountCharges => Set<LoanAccountCharge>();
    public DbSet<LoanScheduleInstallment> LoanScheduleInstallments => Set<LoanScheduleInstallment>();
    public DbSet<LoanInterestRecalculationDetails> LoanInterestRecalculationDetails => Set<LoanInterestRecalculationDetails>();
    public DbSet<LoanScheduleRevision> LoanScheduleRevisions => Set<LoanScheduleRevision>();
    public DbSet<LoanDisbursementDetail> LoanDisbursementDetails => Set<LoanDisbursementDetail>();
    public DbSet<LoanOfficerAssignmentHistory> LoanOfficerAssignmentHistories => Set<LoanOfficerAssignmentHistory>();
    public DbSet<LoanCollateral> LoanCollaterals => Set<LoanCollateral>();
    public DbSet<StandingInstruction> StandingInstructions => Set<StandingInstruction>();
    public DbSet<LoanRecoveryNotice> LoanRecoveryNotices => Set<LoanRecoveryNotice>();
    public DbSet<InterestAccrualJobRun> InterestAccrualJobRuns => Set<InterestAccrualJobRun>();
    public DbSet<AccrualPostingSettings> AccrualPostingSettings => Set<AccrualPostingSettings>();
    public DbSet<PenaltyPostingSettings> PenaltyPostingSettings => Set<PenaltyPostingSettings>();
    public DbSet<DistributedRateLimitEntry> DistributedRateLimitEntries => Set<DistributedRateLimitEntry>();
    public DbSet<BackupExecutionRecord> BackupExecutionRecords => Set<BackupExecutionRecord>();
    public DbSet<PenaltyAccrualRun> PenaltyAccrualRuns => Set<PenaltyAccrualRun>();
    public DbSet<OverpaymentRecord> OverpaymentRecords => Set<OverpaymentRecord>();
    public DbSet<RestructuringApplication> RestructuringApplications => Set<RestructuringApplication>();
    public DbSet<ArrearsClassificationRecord> ArrearsClassificationRecords => Set<ArrearsClassificationRecord>();
    public DbSet<LoanProvisioningRule> LoanProvisioningRules => Set<LoanProvisioningRule>();
    public DbSet<LoanProvisioningCriterion> LoanProvisioningCriteria => Set<LoanProvisioningCriterion>();
    public DbSet<RoleAccessGrant> RoleAccessGrants => Set<RoleAccessGrant>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<BranchScheduleDay> BranchScheduleDays => Set<BranchScheduleDay>();
    public DbSet<BranchSpecialDate> BranchSpecialDates => Set<BranchSpecialDate>();
    public DbSet<OrganisationSettings> OrganisationSettings => Set<OrganisationSettings>();
    public DbSet<InstitutionRegulatoryFact> InstitutionRegulatoryFacts => Set<InstitutionRegulatoryFact>();
    public DbSet<CoaGroup> CoaGroups => Set<CoaGroup>();
    public DbSet<CoaLedger> CoaLedgers => Set<CoaLedger>();
    public DbSet<FinancialYear> FinancialYears => Set<FinancialYear>();
    public DbSet<AccountingCategory> AccountingCategories => Set<AccountingCategory>();
    public DbSet<CashBankAccount> CashBankAccounts => Set<CashBankAccount>();
    public DbSet<BankStatementLine> BankStatementLines => Set<BankStatementLine>();
    public DbSet<BankReconciliationMatch> BankReconciliationMatches => Set<BankReconciliationMatch>();
    public DbSet<TaxRate> TaxRates => Set<TaxRate>();
    public DbSet<TaxComponent> TaxComponents => Set<TaxComponent>();
    public DbSet<AccountingSettings> AccountingSettings => Set<AccountingSettings>();
    public DbSet<LoanProduct> LoanProducts => Set<LoanProduct>();
    public DbSet<LoanProductCharge> LoanProductCharges => Set<LoanProductCharge>();
    public DbSet<ManagementFeeConfiguration> ManagementFeeConfigurations => Set<ManagementFeeConfiguration>();
    public DbSet<SavingsProduct> SavingsProducts => Set<SavingsProduct>();
    public DbSet<SavingsProductCharge> SavingsProductCharges => Set<SavingsProductCharge>();
    public DbSet<InterestRate> InterestRates => Set<InterestRate>();
    public DbSet<UserInvitation> UserInvitations => Set<UserInvitation>();
    public DbSet<UserBranchAccess> UserBranchAccesses => Set<UserBranchAccess>();
    public DbSet<TellerInfo> TellerInfos => Set<TellerInfo>();
    public DbSet<TellerCashCloseRecord> TellerCashCloseRecords => Set<TellerCashCloseRecord>();
    public DbSet<FinancialTransaction> FinancialTransactions => Set<FinancialTransaction>();
    public DbSet<JournalEntry> JournalEntries => Set<JournalEntry>();
    public DbSet<JournalLine> JournalLines => Set<JournalLine>();
    public DbSet<LedgerBalance> LedgerBalances => Set<LedgerBalance>();
    public DbSet<FixedAsset> FixedAssets => Set<FixedAsset>();
    public DbSet<TransactionApproval> TransactionApprovals => Set<TransactionApproval>();
    public DbSet<ImportBatch> ImportBatches => Set<ImportBatch>();
    public DbSet<ImportRow> ImportRows => Set<ImportRow>();


    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<RoleAccessGrant>(entity =>
        {
            entity.HasKey(grant => grant.Id);
            entity.Property(grant => grant.Permission).HasMaxLength(128).IsRequired();
            entity.HasIndex(grant => new { grant.InstitutionId, grant.RoleId, grant.Permission });
            entity.HasOne<IdentityRole<Guid>>().WithMany().HasForeignKey(grant => grant.RoleId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_RoleAccessGrant_Institution",
                    "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'");
                table.HasCheckConstraint("CK_RoleAccessGrant_Scope",
                    "(\"InstitutionWide\" AND \"BranchId\" IS NULL) OR (NOT \"InstitutionWide\" AND \"BranchId\" IS NOT NULL AND \"BranchId\" <> '00000000-0000-0000-0000-000000000000')");
                table.HasCheckConstraint("CK_RoleAccessGrant_Permission",
                    "length(trim(\"Permission\")) > 0");
            });
        });

        builder.Entity<Branch>(entity =>
        {
            entity.HasKey(branch => branch.Id);
            entity.Property(branch => branch.Name).HasMaxLength(64).IsRequired();
            entity.Property(branch => branch.Code).HasMaxLength(15).IsRequired();
            entity.Property(branch => branch.AddressLine).HasMaxLength(256);
            entity.Property(branch => branch.Region).HasMaxLength(64).IsRequired();
            entity.Property(branch => branch.District).HasMaxLength(64);
            entity.Property(branch => branch.Ward).HasMaxLength(64);
            entity.Property(branch => branch.LedgerCode).HasMaxLength(64);
            entity.HasIndex(branch => new { branch.InstitutionId, branch.Name }).IsUnique();
            entity.HasIndex(branch => new { branch.InstitutionId, branch.Code });
            entity.HasIndex(branch => new { branch.InstitutionId, branch.IsActive });
            entity.HasMany(branch => branch.WeeklySchedule).WithOne().HasForeignKey(day => day.BranchId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(branch => branch.SpecialDates).WithOne().HasForeignKey(date => date.BranchId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_Branch_Institution", "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'");
                table.HasCheckConstraint("CK_Branch_Employees", "\"NumberOfEmployees\" >= 0");
            });
        });
        builder.Entity<BranchScheduleDay>(entity =>
        {
            entity.HasKey(day => day.Id);
            entity.HasIndex(day => new { day.BranchId, day.Day }).IsUnique();
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_BranchScheduleDay_Hours",
                "NOT \"IsOpen\" OR (\"OpenMinute\" >= 0 AND \"CloseMinute\" <= 1440 AND \"CloseMinute\" > \"OpenMinute\")"));
        });
        builder.Entity<BranchSpecialDate>(entity =>
        {
            entity.HasKey(date => date.Id);
            entity.Property(date => date.Name).HasMaxLength(64).IsRequired();
            entity.HasIndex(date => new { date.BranchId, date.Date }).IsUnique();
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_BranchSpecialDate_Hours",
                "\"IsClosed\" OR (\"OpenMinute\" IS NOT NULL AND \"CloseMinute\" IS NOT NULL AND \"CloseMinute\" > \"OpenMinute\")"));
        });
        builder.Entity<OrganisationSettings>(entity =>
        {
            entity.HasKey(settings => settings.InstitutionId);
            entity.Property(settings => settings.Name).HasMaxLength(128).IsRequired();
            entity.Property(settings => settings.Description).HasMaxLength(512);
            entity.Property(settings => settings.Address).HasMaxLength(256);
            entity.Property(settings => settings.RegistrationNumber).HasMaxLength(64);
            entity.Property(settings => settings.LicenceNumber).HasMaxLength(64);
            entity.Property(settings => settings.TaxNumber).HasMaxLength(64);
            entity.Property(settings => settings.ModuleTypeName).HasMaxLength(64);
            entity.Property(settings => settings.Mode).HasMaxLength(32);
            entity.Property(settings => settings.WakandiId).HasMaxLength(64);
            entity.Property(settings => settings.Mpin).HasMaxLength(64);
        });
        builder.Entity<InstitutionRegulatoryFact>(entity =>
        {
            entity.HasKey(fact => fact.Id);
            entity.Property(fact => fact.AttributeCode).HasMaxLength(48).IsRequired();
            entity.Property(fact => fact.Value).HasMaxLength(256).IsRequired();
            entity.Property(fact => fact.EvidenceTitle).HasMaxLength(256).IsRequired();
            entity.Property(fact => fact.EvidenceReference).HasMaxLength(512).IsRequired();
            entity.Property(fact => fact.Status).HasMaxLength(24).IsRequired();
            entity.Property(fact => fact.VerificationNote).HasMaxLength(512);
            entity.Property(fact => fact.Version).IsConcurrencyToken();
            entity.HasIndex(fact => new { fact.InstitutionId, fact.AttributeCode }).IsUnique();
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(fact => fact.SubmittedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(fact => fact.VerifiedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_InstitutionRegulatoryFacts_Institution",
                    "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'");
                table.HasCheckConstraint("CK_InstitutionRegulatoryFacts_Status",
                    "(\"Status\" = 'EvidenceSubmitted' AND \"VerifiedByUserId\" IS NULL AND \"VerifiedAt\" IS NULL) OR (\"Status\" = 'Verified' AND \"VerifiedByUserId\" IS NOT NULL AND \"VerifiedAt\" IS NOT NULL AND \"VerifiedByUserId\" <> \"SubmittedByUserId\")");
                table.HasCheckConstraint("CK_InstitutionRegulatoryFacts_Values",
                    "length(trim(\"Value\")) > 0 AND length(trim(\"EvidenceTitle\")) > 0 AND length(trim(\"EvidenceReference\")) > 0");
            });
        });
        builder.Entity<InterestRate>(entity =>
        {
            entity.HasKey(r => r.Id);
            entity.Property(r => r.Name).HasMaxLength(128).IsRequired();
            entity.Property(r => r.Description).HasMaxLength(512);
            entity.Property(r => r.FrequencyType).HasMaxLength(32).IsRequired();
            entity.Property(r => r.InterestRateType).HasMaxLength(16).IsRequired();
            entity.HasIndex(r => new { r.InstitutionId, r.Name }).IsUnique();
        });
        builder.Entity<SavingsProduct>(entity =>
        {
            entity.HasKey(p => p.Id);
            entity.Property(p => p.Name).HasMaxLength(128).IsRequired();
            entity.Property(p => p.Type).HasMaxLength(32).IsRequired();
            entity.Property(p => p.Description).HasMaxLength(512);
            entity.Property(p => p.Permission).HasMaxLength(128);
            entity.Property(p => p.AccountNumber).HasMaxLength(32);
            entity.Property(p => p.AccountName).HasMaxLength(128).IsRequired();
            entity.Property(p => p.GeneralLedgerCode).HasMaxLength(64).IsRequired();
            entity.Property(p => p.InterestPayoutAccountName).HasMaxLength(128);
            entity.Property(p => p.InterestPayoutGeneralLedgerCode).HasMaxLength(64);
            entity.Property(p => p.InterestPostingFrequency).HasMaxLength(16);
            entity.Property(p => p.InterestRatePercent).HasPrecision(9, 4);
            entity.Property(p => p.WithholdingTaxRatePercent).HasPrecision(9, 4);
            entity.HasMany(p => p.Charges).WithOne(c => c.SavingsProduct)
                .HasForeignKey(c => c.SavingsProductId).OnDelete(DeleteBehavior.Cascade);
            entity.HasIndex(p => new { p.InstitutionId, p.Name }).IsUnique();
            entity.HasIndex(p => new { p.InstitutionId, p.AccountNumber }).IsUnique();
        });
        builder.Entity<SavingsProductCharge>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.TransactionType).HasMaxLength(32).IsRequired();
            entity.Property(c => c.ChargeName).HasMaxLength(128).IsRequired();
            entity.Property(c => c.Occurance).HasMaxLength(32).IsRequired();
            entity.Property(c => c.ChargeFeeType).HasMaxLength(32).IsRequired();
            entity.Property(c => c.ComponentType).HasMaxLength(32).IsRequired();
            entity.Property(c => c.Value).HasMaxLength(64).IsRequired();
            entity.HasIndex(c => new { c.InstitutionId, c.SavingsProductId, c.SortOrder });
        });
        builder.Entity<LoanProduct>(entity =>
        {
            entity.HasKey(p => p.Id);
            entity.Property(p => p.Name).HasMaxLength(128).IsRequired();
            entity.Property(p => p.Status).HasMaxLength(16).IsRequired();
            entity.Property(p => p.LoanType).HasMaxLength(64);
            entity.Property(p => p.ManagementFeeRatePercent).IsConcurrencyToken();
            entity.Property(p => p.ManagementFeeLedgerId).IsConcurrencyToken();
            entity.Property(p => p.InterestIncomeLedgerId).IsConcurrencyToken();
            entity.Property(p => p.UpdatedAt).IsConcurrencyToken();
            entity.Property(p => p.TenureUnit).HasMaxLength(16);
            entity.Property(p => p.InterestRateType).HasMaxLength(16);
            entity.Property(p => p.InterestRatePeriod).HasMaxLength(16);
            entity.Property(p => p.InterestRateCalculationMethod).HasMaxLength(64);
            entity.Property(p => p.ConfigureType).HasMaxLength(32);
            entity.Property(p => p.AccrualInterestCalculationTerm).HasMaxLength(32);
            entity.Property(p => p.RepaymentStrategy).HasMaxLength(64);
            entity.Property(p => p.AdvancePaymentsAdjustment).HasMaxLength(64);
            entity.Property(p => p.Guarantors).HasMaxLength(32);
            entity.Property(p => p.CollateralType).HasMaxLength(32);
            entity.HasMany(p => p.Charges).WithOne(c => c.LoanProduct).HasForeignKey(c => c.LoanProductId).OnDelete(DeleteBehavior.Cascade);
            entity.HasIndex(p => new { p.InstitutionId, p.Name }).IsUnique();
        });
        builder.Entity<LoanProductCharge>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.AccountNumber).HasMaxLength(32).IsRequired();
            entity.HasIndex(c => c.AccountNumber);
            entity.Property(c => c.ChargeName).HasMaxLength(128).IsRequired();
            entity.Property(c => c.ChargeFeeType).HasMaxLength(32);
            entity.Property(c => c.Component).HasMaxLength(64);
            entity.Property(c => c.PaymentMode).HasMaxLength(64);
        });
        builder.Entity<ManagementFeeConfiguration>(entity =>
        {
            entity.HasKey(configuration => configuration.Id);
            entity.HasIndex(configuration => new
            {
                configuration.InstitutionId,
                configuration.LoanProductId,
                configuration.OccurredAt
            });
        });
        builder.Entity<LoanAccountCharge>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.ChargeName).HasMaxLength(128).IsRequired();
            entity.Property(c => c.ChargeFeeType).HasMaxLength(32);
            entity.Property(c => c.Component).HasMaxLength(64);
            entity.Property(c => c.PaymentMode).HasMaxLength(64);
            entity.Property(c => c.WaiverReason).HasMaxLength(512);
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(c => c.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LoanApplication>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.Property(a => a.ApplicationNumber).HasMaxLength(32).IsRequired().HasDefaultValue("");
            entity.Property(a => a.MemberName).HasMaxLength(256).IsRequired();
            entity.Property(a => a.ProductName).HasMaxLength(128).IsRequired();
            entity.Property(a => a.LoanOfficerName).HasMaxLength(128);
            entity.Property(a => a.TenurePeriod).HasMaxLength(16).IsRequired();
            entity.Property(a => a.InterestRatePeriod).HasMaxLength(32);
            entity.Property(a => a.InterestCalculationMethod).HasMaxLength(64);
            entity.Property(a => a.Stage).HasMaxLength(64).IsRequired();
            entity.Property(a => a.Status).HasMaxLength(16).IsRequired();
            entity.HasIndex(a => new { a.InstitutionId, a.Status });
            entity.HasIndex(a => new { a.InstitutionId, a.ApplicationNumber });
        });
        builder.Entity<LoanApplicationDocument>(entity =>
        {
            entity.HasKey(document => document.Id);
            entity.Property(document => document.DocumentType).IsRequired();
            entity.Property(document => document.FileName).IsRequired();
            entity.Property(document => document.Sha256).HasMaxLength(64);
            entity.Property(document => document.Version).HasDefaultValue(1);
            entity.HasIndex(document => new { document.InstitutionId, document.ApplicationId });
        });
        builder.Entity<LoanApplicationCollateral>(entity =>
        {
            entity.HasKey(collateral => collateral.Id);
            entity.Property(collateral => collateral.DocumentSha256).HasMaxLength(64);
            entity.Property(collateral => collateral.DocumentVersion).HasDefaultValue(1);
        });
        builder.Entity<LoanApplicationCollateralDocumentVersion>(entity =>
        {
            entity.HasKey(version => version.Id);
            entity.Property(version => version.FileName).HasMaxLength(512).IsRequired();
            entity.Property(version => version.Sha256).HasMaxLength(64).IsRequired();
            entity.HasIndex(version => new { version.InstitutionId, version.CollateralId, version.Version }).IsUnique();
            entity.HasOne<LoanApplicationCollateral>()
                .WithMany()
                .HasForeignKey(version => version.CollateralId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LoanAccount>(entity =>
        {
            entity.HasKey(l => l.Id);
            entity.Property(l => l.AccountNumber).HasMaxLength(32).IsRequired();
            entity.Property(l => l.MemberName).HasMaxLength(256).IsRequired();
            entity.Property(l => l.ProductName).HasMaxLength(128).IsRequired();
            entity.Property(l => l.LoanOfficerName).HasMaxLength(128);
            entity.Property(l => l.Status).HasMaxLength(32).IsRequired();
            entity.Property(l => l.TenureUnit).HasMaxLength(16);
            entity.Property(l => l.InterestRatePeriod).HasMaxLength(16);
            entity.Property(l => l.ProvisioningStatus).HasMaxLength(32);
            entity.Property(l => l.Version).ValueGeneratedOnAddOrUpdate().IsConcurrencyToken()
                .HasColumnType("xid").HasColumnName("xmin");
            entity.HasIndex(l => new { l.InstitutionId, l.AccountNumber }).IsUnique();
            entity.HasIndex(l => new { l.InstitutionId, l.LoanApplicationId }).IsUnique();
            entity.HasIndex(l => new { l.InstitutionId, l.BranchId });
            entity.HasOne<Branch>().WithMany().HasForeignKey(l => l.BranchId).OnDelete(DeleteBehavior.Restrict);
            entity.HasMany(l => l.Charges).WithOne().HasForeignKey(c => c.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LoanScheduleInstallment>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.HasIndex(item => new { item.InstitutionId, item.LoanAccountId, item.Sequence }).IsUnique();
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(item => item.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
            entity.Property(item => item.Version).ValueGeneratedOnAddOrUpdate().IsConcurrencyToken()
                .HasColumnType("xid").HasColumnName("xmin");
        });

        builder.Entity<LoanInterestRecalculationDetails>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.HasIndex(item => item.LoanAccountId).IsUnique();
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(item => item.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<LoanScheduleRevision>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.HasIndex(item => new { item.InstitutionId, item.LoanAccountId, item.RevisionNumber }).IsUnique();
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(item => item.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LoanDisbursementDetail>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.HasIndex(item => item.FinancialTransactionId).IsUnique();
            entity.HasIndex(item => new { item.InstitutionId, item.LoanAccountId });
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(item => item.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LoanOfficerAssignmentHistory>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.HasIndex(item => new { item.InstitutionId, item.LoanAccountId });
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(item => item.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LoanCollateral>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.HasIndex(item => new { item.InstitutionId, item.LoanAccountId });
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(item => item.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<StandingInstruction>(entity =>
        {
            entity.HasKey(item => item.Id);
            entity.Property(item => item.Frequency).HasMaxLength(16).IsRequired();
            entity.Property(item => item.ConsentReference).HasMaxLength(256).IsRequired();
            entity.Property(item => item.LastExecutionIdempotencyKey).HasMaxLength(160).IsRequired();

            entity.HasIndex(item => new { item.InstitutionId, item.LoanAccountId });
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(item => item.LoanAccountId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LoanRecoveryNotice>(entity =>
        {
            entity.HasKey(notice => notice.Id);
            entity.Property(notice => notice.DeliveryMethod).HasMaxLength(32).IsRequired();
            entity.Property(notice => notice.EvidenceReference).HasMaxLength(256).IsRequired();
            entity.Property(notice => notice.Status).HasMaxLength(16).IsRequired();
            entity.HasIndex(notice => new { notice.InstitutionId, notice.LoanAccountId, notice.IssuedOn });
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(notice => notice.LoanAccountId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<LoanProvisioningRule>(entity =>
        {
            entity.HasKey(rule => rule.Id);
            entity.Property(rule => rule.Code).HasMaxLength(64).IsRequired();
            entity.Property(rule => rule.Name).HasMaxLength(128).IsRequired();
            entity.Property(rule => rule.Status).HasMaxLength(16).IsRequired();
            entity.Property(rule => rule.Description).HasMaxLength(512);
            entity.Property(rule => rule.MeasurementBasis).HasMaxLength(64);
            entity.HasIndex(rule => new { rule.InstitutionId, rule.Code }).IsUnique();
            entity.HasIndex(rule => new { rule.InstitutionId, rule.Status });
            entity.HasMany(rule => rule.Criteria).WithOne().HasForeignKey(criterion => criterion.RuleId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.ToTable(table => table.HasCheckConstraint("CK_LoanProvisioningRule_Status",
                "\"Status\" IN ('ACTIVE', 'INACTIVE')"));
        });
        builder.Entity<LoanProvisioningCriterion>(entity =>
        {
            entity.HasKey(criterion => criterion.Id);
            entity.Property(criterion => criterion.Category).HasMaxLength(64).IsRequired();
            entity.HasIndex(criterion => new { criterion.InstitutionId, criterion.RuleId, criterion.DaysFrom }).IsUnique();
            entity.HasOne<CoaLedger>().WithMany().HasForeignKey(criterion => criterion.LiabilityLedgerId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<CoaLedger>().WithMany().HasForeignKey(criterion => criterion.ExpenseLedgerId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<CoaLedger>().WithMany().HasForeignKey(criterion => criterion.IncomeLedgerId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_LoanProvisioningCriterion_Range",
                    "\"DaysFrom\" >= 0 AND (\"DaysTo\" IS NULL OR \"DaysTo\" >= \"DaysFrom\")");
                table.HasCheckConstraint("CK_LoanProvisioningCriterion_Rate",
                    "\"RateBasisPoints\" >= 0 AND \"RateBasisPoints\" <= 10000");
            });
        });
        builder.Entity<SavingsAccount>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.Property(a => a.AccountNumber).HasMaxLength(32).IsRequired();
            entity.Property(a => a.AccountName).HasMaxLength(128);
            entity.Property(a => a.Type).HasMaxLength(32).IsRequired();
            entity.Property(a => a.Status).HasMaxLength(16).IsRequired();
            entity.Property(a => a.DormancyStatus).HasMaxLength(16).IsRequired();
            entity.HasIndex(a => new { a.InstitutionId, a.AccountNumber }).IsUnique();
            entity.HasOne<Client>().WithMany().HasForeignKey(a => a.ClientId).OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<Client>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.ClientType).HasMaxLength(16).IsRequired();
            entity.Property(c => c.ReferenceNo).HasMaxLength(64).IsRequired();
            entity.Property(c => c.FullName).HasMaxLength(256).IsRequired();
            entity.Property(c => c.Status).HasMaxLength(16).IsRequired();
            entity.Property(c => c.KycStatus).HasMaxLength(16).IsRequired();
            entity.HasIndex(c => new { c.InstitutionId, c.ReferenceNo }).IsUnique();
            entity.HasIndex(c => new { c.InstitutionId, c.MemberNo }).IsUnique();
            entity.HasIndex(c => new { c.InstitutionId, c.Status });
            entity.HasIndex(c => new { c.InstitutionId, c.ClientType });
            entity.HasOne<MembershipPolicy>().WithMany().HasForeignKey(c => c.MembershipPolicyId).OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<MembershipPolicy>(entity =>
        {
            entity.HasKey(policy => policy.Id);
            entity.Property(policy => policy.Name).HasMaxLength(128).IsRequired();
            entity.Property(policy => policy.Code).HasMaxLength(64).IsRequired();
            entity.Property(policy => policy.Description).HasMaxLength(512);
            entity.Property(policy => policy.Status).HasMaxLength(16).IsRequired();
            entity.Property(policy => policy.MemberType).HasMaxLength(24).IsRequired();
            entity.Property(policy => policy.VerificationType).HasMaxLength(64);
            entity.Property(policy => policy.ConfigurationJson).HasColumnType("jsonb");
            entity.HasIndex(policy => new { policy.InstitutionId, policy.Code }).IsUnique();
            entity.HasIndex(policy => new { policy.InstitutionId, policy.Name }).IsUnique();
        });
        builder.Entity<CreditProductPolicy>(entity =>
        {
            entity.HasKey(policy => policy.Id);
            entity.Property(policy => policy.Code).HasMaxLength(64).IsRequired();
            entity.Property(policy => policy.Name).HasMaxLength(128).IsRequired();
            entity.Property(policy => policy.Status).HasMaxLength(16).IsRequired();
            entity.Property(policy => policy.Description).HasMaxLength(512);
            entity.Property(policy => policy.ContentJson).HasColumnType("jsonb");
            entity.HasIndex(policy => new { policy.InstitutionId, policy.Code }).IsUnique();
            entity.HasIndex(policy => new { policy.InstitutionId, policy.Status });
        });
        builder.Entity<Holiday>(entity =>
        {
            entity.HasKey(holiday => holiday.Id);
            entity.Property(holiday => holiday.Name).HasMaxLength(128).IsRequired();
            entity.HasIndex(holiday => new { holiday.InstitutionId, holiday.HolidayDate });
            entity.HasOne<Branch>().WithMany().HasForeignKey(holiday => holiday.BranchId).OnDelete(DeleteBehavior.SetNull);
        });
        builder.Entity<AuditEvent>(entity =>
        {
            entity.HasKey(entry => entry.Id);
            entity.Property(entry => entry.DatabaseOperator).HasMaxLength(128).IsRequired();
            entity.Property(entry => entry.Action).HasMaxLength(64).IsRequired();
            entity.Property(entry => entry.Outcome).HasMaxLength(32).IsRequired();
            entity.Property(entry => entry.EntityType).HasMaxLength(64);
            entity.Property(entry => entry.EntityId).HasMaxLength(64);
            entity.Property(entry => entry.CorrelationId).HasMaxLength(128);
            entity.HasIndex(entry => new { entry.InstitutionId, entry.OccurredAt });
        });
        builder.Entity<EmailChallenge>(entity =>
        {
            entity.HasKey(challenge => challenge.Id);
            entity.Property(challenge => challenge.Purpose).HasMaxLength(32).IsRequired();
            entity.Property(challenge => challenge.Verifier).IsRequired();
            entity.Property(challenge => challenge.CreatedAt).IsRequired();
            entity.Property(challenge => challenge.Version).IsConcurrencyToken();
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(challenge => challenge.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<AccountSecurityState>(entity =>
        {
            entity.HasKey(state => state.UserId);
            entity.Property(state => state.Version).IsConcurrencyToken();
        });
        builder.Entity<PasswordResetGrant>(entity =>
        {
            entity.Property(grant => grant.Version).IsConcurrencyToken();
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(grant => grant.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<StaffSession>(entity =>
        {
            entity.HasKey(session => session.Id);
            entity.Property(session => session.Version).IsConcurrencyToken();
            entity.HasIndex(session => new { session.UserId, session.Revoked });
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(session => session.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<UserBranchAccess>(entity =>
        {
            entity.HasKey(access => access.Id);
            entity.HasIndex(access => new { access.UserId, access.BranchId }).IsUnique();
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(access => access.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<Branch>().WithMany().HasForeignKey(access => access.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<TellerInfo>(entity =>
        {
            entity.HasKey(teller => teller.Id);
            entity.HasIndex(teller => teller.UserId).IsUnique();
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(teller => teller.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<Branch>().WithMany().HasForeignKey(teller => teller.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<TellerCashCloseRecord>(entity =>
        {
            entity.HasKey(close => close.Id);
            entity.Property(close => close.Status).HasMaxLength(32).IsRequired();
            entity.Property(close => close.SourceReference).HasMaxLength(128).IsRequired();
            entity.Property(close => close.IdempotencyKey).HasMaxLength(128).IsRequired();
            entity.Property(close => close.RequestFingerprint).HasMaxLength(256).IsRequired();
            entity.HasIndex(close => new { close.InstitutionId, close.IdempotencyKey }).IsUnique();
            entity.HasIndex(close => close.TransactionId).IsUnique();
            entity.HasIndex(close => new { close.InstitutionId, close.TellerUserId, close.Status });
            entity.HasIndex(close => new { close.InstitutionId, close.TellerUserId })
                .IsUnique()
                .HasFilter("\"Status\" = 'PendingApproval'")
                .HasDatabaseName("IX_TellerCashCloseRecords_OnePendingPerTeller");
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(close => close.TellerUserId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<Branch>().WithMany().HasForeignKey(close => close.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<FinancialTransaction>().WithMany().HasForeignKey(close => close.TransactionId)
                .OnDelete(DeleteBehavior.Restrict);
        });


        builder.Entity<FinancialTransaction>(entity =>
        {
            entity.HasKey(transaction => transaction.Id);
            entity.Property(transaction => transaction.Number).HasMaxLength(32).IsRequired();
            entity.Property(transaction => transaction.Type).HasMaxLength(64).IsRequired();
            entity.Property(transaction => transaction.Category).HasMaxLength(64).IsRequired();
            entity.Property(transaction => transaction.Status).HasMaxLength(32).IsRequired();
            entity.Property(transaction => transaction.Currency).HasMaxLength(8).IsRequired();
            entity.Property(transaction => transaction.Reference).HasMaxLength(128);
            entity.Property(transaction => transaction.Narration).HasMaxLength(512);
            entity.Property(transaction => transaction.SourceReference).HasMaxLength(128).IsRequired();
            entity.Property(transaction => transaction.IdempotencyKey).HasMaxLength(128).IsRequired();
            entity.Property(transaction => transaction.RequestFingerprint).HasMaxLength(64).IsRequired();
            entity.Property(transaction => transaction.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
            entity.HasIndex(transaction => new { transaction.InstitutionId, transaction.Number }).IsUnique();
            entity.HasIndex(transaction => new { transaction.InstitutionId, transaction.IdempotencyKey }).IsUnique();
            entity.HasIndex(transaction => new { transaction.InstitutionId, transaction.SourceReference }).IsUnique();
            entity.HasIndex(transaction => new { transaction.InstitutionId, transaction.BranchId });
            entity.HasIndex(transaction => new { transaction.InstitutionId, transaction.Status });
            entity.HasIndex(transaction => new { transaction.InstitutionId, transaction.ReversalOfId })
                .IsUnique()
                .HasFilter("\"ReversalOfId\" IS NOT NULL AND \"Status\" IN ('PENDING_APPROVAL', 'POSTED')")
                .HasDatabaseName("IX_FinancialTransactions_OneActiveReversal");
            entity.HasIndex(transaction => transaction.LoanDisbursementDetailId);
            entity.HasOne<LoanAccount>().WithMany().HasForeignKey(transaction => transaction.LoanAccountId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_FinancialTransaction_Amount", "\"AmountMinorUnits\" > 0"));
        });
        builder.Entity<JournalEntry>(entity =>
        {
            entity.HasKey(entry => entry.Id);
            entity.Property(entry => entry.Number).HasMaxLength(32).IsRequired();
            entity.Property(entry => entry.Currency).HasMaxLength(8).IsRequired();
            entity.HasIndex(entry => new { entry.InstitutionId, entry.Number }).IsUnique();
            entity.HasIndex(entry => new { entry.InstitutionId, entry.TransactionId }).IsUnique();
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_JournalEntry_BalancedTotals",
                "\"TotalDebitMinorUnits\" > 0 AND \"TotalDebitMinorUnits\" = \"TotalCreditMinorUnits\""));
        });
        builder.Entity<JournalLine>(entity =>
        {
            entity.HasKey(line => line.Id);
            entity.Property(line => line.LedgerCode).HasMaxLength(32).IsRequired();
            entity.Property(line => line.LedgerName).HasMaxLength(128).IsRequired();
            entity.Property(line => line.Component).HasMaxLength(32);
            entity.Property(line => line.Memo).HasMaxLength(128);
            entity.HasIndex(line => new { line.InstitutionId, line.JournalEntryId });
            entity.HasIndex(line => new { line.InstitutionId, line.LedgerId });
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_JournalLine_OneNonnegativeSide",
                "\"DebitMinorUnits\" >= 0 AND \"CreditMinorUnits\" >= 0 AND " +
                "((\"DebitMinorUnits\" > 0 AND \"CreditMinorUnits\" = 0) OR " +
                "(\"CreditMinorUnits\" > 0 AND \"DebitMinorUnits\" = 0))"));
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_JournalLine_PositiveLineNumber", "\"LineNo\" > 0"));
            entity.HasOne<JournalEntry>().WithMany().HasForeignKey(line => line.JournalEntryId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<LedgerBalance>(entity =>
        {
            entity.HasKey(balance => new { balance.InstitutionId, balance.LedgerId });
            entity.Property(balance => balance.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
        });
        builder.Entity<TransactionApproval>(entity =>
        {
            entity.HasKey(approval => approval.Id);
            entity.Property(approval => approval.Decision).HasMaxLength(16).IsRequired();
            entity.Property(approval => approval.Reason).HasMaxLength(512);
            entity.HasIndex(approval => new { approval.InstitutionId, approval.TransactionId });
        });
        builder.Entity<ImportBatch>(entity =>
        {
            entity.HasKey(batch => batch.Id);
            entity.Property(batch => batch.BranchId).IsRequired();
            entity.Property(batch => batch.FileName).HasMaxLength(256).IsRequired();
            entity.Property(batch => batch.Reference).HasMaxLength(32).IsRequired();
            entity.Property(batch => batch.Status).HasMaxLength(32).IsRequired();
            entity.HasIndex(batch => new { batch.InstitutionId, batch.Reference }).IsUnique();
            entity.HasIndex(batch => new { batch.InstitutionId, batch.BranchId });
            entity.HasIndex(batch => new { batch.InstitutionId, batch.Status });
        });
        builder.Entity<ImportRow>(entity =>
        {
            entity.HasKey(row => row.Id);
            entity.Property(row => row.SourceReference).HasMaxLength(128);
            entity.Property(row => row.Type).HasMaxLength(64);
            entity.Property(row => row.Category).HasMaxLength(64).IsRequired();
            entity.Property(row => row.Currency).HasMaxLength(8);
            entity.Property(row => row.DebitLedgerCode).HasMaxLength(32);
            entity.Property(row => row.CreditLedgerCode).HasMaxLength(32);
            entity.Property(row => row.ValueDate).HasMaxLength(16);
            entity.Property(row => row.Reference).HasMaxLength(128).IsRequired();
            entity.Property(row => row.Narration).HasMaxLength(512);
            entity.Property(row => row.Status).HasMaxLength(16).IsRequired();
            entity.HasIndex(row => new { row.BatchId, row.RowNumber }).IsUnique();
        });

        builder.Entity<StaffUser>(entity =>
        {
            entity.Property(user => user.NormalizedUserName).IsRequired();
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_StaffUser_InstitutionId",
                "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'"));
        });
        builder.Entity<StaffUserAvatar>(entity =>
        {
            entity.HasKey(avatar => avatar.UserId);
            entity.Property(avatar => avatar.ContentType).HasMaxLength(64).IsRequired();
            entity.Property(avatar => avatar.ImageBytes).IsRequired();
            entity.HasIndex(avatar => avatar.InstitutionId);
            entity.HasOne<StaffUser>().WithOne().HasForeignKey<StaffUserAvatar>(avatar => avatar.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<Client>(entity =>
        {
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(client => client.ClientManagerUserId)
                .OnDelete(DeleteBehavior.SetNull);
        });
        builder.Entity<BootstrapRecord>(entity =>
        {
            entity.HasKey(record => record.Id);
            entity.Property(record => record.Id).ValueGeneratedNever();
            entity.Property(record => record.DatabaseOperator).HasMaxLength(128).IsRequired();
            entity.ToTable(table => table.HasCheckConstraint("CK_BootstrapRecord_Singleton", "\"Id\" = 1"));
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(record => record.AdministratorId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<CoaGroup>(entity =>
        {
            entity.HasKey(group => group.Id);
            entity.Property(group => group.Name).HasMaxLength(128).IsRequired();
            entity.Property(group => group.Code).HasMaxLength(32).IsRequired();
            entity.Property(group => group.GroupType).HasMaxLength(32).IsRequired();
            entity.HasIndex(group => new { group.InstitutionId, group.Code });
            entity.HasIndex(group => new { group.InstitutionId, group.ParentGroupId });
            entity.HasOne<CoaGroup>().WithMany().HasForeignKey(group => group.ParentGroupId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<CoaLedger>(entity =>
        {
            entity.HasKey(ledger => ledger.Id);
            entity.Property(ledger => ledger.Name).HasMaxLength(128).IsRequired();
            entity.Property(ledger => ledger.Code).HasMaxLength(32).IsRequired();
            entity.Property(ledger => ledger.Description).HasMaxLength(512);
            entity.Property(ledger => ledger.OpeningBalanceDc).HasMaxLength(8).IsRequired();
            entity.Property(ledger => ledger.Notes).HasMaxLength(2048);
            entity.HasIndex(ledger => new { ledger.InstitutionId, ledger.Code });
            entity.HasIndex(ledger => new { ledger.InstitutionId, ledger.GroupId });
            entity.HasOne<CoaGroup>().WithMany().HasForeignKey(ledger => ledger.GroupId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<CashBankAccount>().WithMany().HasForeignKey(ledger => ledger.BankCashAccountId)
                .OnDelete(DeleteBehavior.SetNull);
            entity.HasOne<AccountingCategory>().WithMany().HasForeignKey(ledger => ledger.CategoryId)
                .OnDelete(DeleteBehavior.SetNull);
        });
        builder.Entity<FixedAsset>(entity =>
        {
            entity.HasKey(asset => asset.Id);
            entity.Property(asset => asset.Name).HasMaxLength(128).IsRequired();
            entity.Property(asset => asset.AssetNumber).HasMaxLength(64).IsRequired();
            entity.Property(asset => asset.AssetType).HasMaxLength(128).IsRequired();
            entity.Property(asset => asset.Status).HasMaxLength(16).IsRequired();
            entity.Property(asset => asset.Description).HasMaxLength(2048);
            entity.Property(asset => asset.SerialNumber).HasMaxLength(128);
            entity.Property(asset => asset.PaymentMethod).HasMaxLength(16).IsRequired();
            entity.Property(asset => asset.DepreciationMethod).HasMaxLength(32).IsRequired();
            entity.Property(asset => asset.AveragingMethod).HasMaxLength(16).IsRequired();
            entity.Property(asset => asset.SupplierName).HasMaxLength(128);
            entity.Property(asset => asset.SupplierCompany).HasMaxLength(128);
            entity.Property(asset => asset.SupplierAddress).HasMaxLength(512);
            entity.HasIndex(asset => new { asset.InstitutionId, asset.AssetNumber }).IsUnique();
            entity.HasIndex(asset => new { asset.InstitutionId, asset.Status, asset.PurchaseDate });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_FixedAsset_Amounts",
                    "\"AssetValueMinorUnits\" >= 0 AND \"IncreaseInValueMinorUnits\" >= 0 AND \"DepreciationDuringYearMinorUnits\" >= 0 AND \"AccumulatedDepreciationMinorUnits\" >= 0 AND (\"FairBookValueMinorUnits\" IS NULL OR \"FairBookValueMinorUnits\" >= 0)");
                table.HasCheckConstraint("CK_FixedAsset_Status", "\"Status\" IN ('PURCHASED', 'FIXED_GRANT')");
            });
        });
        builder.Entity<FinancialYear>(entity =>
        {
            entity.HasKey(fy => fy.Id);
            entity.Property(fy => fy.Label).HasMaxLength(64).IsRequired();
            entity.Property(fy => fy.Prefix).HasMaxLength(32);
            entity.Property(fy => fy.TenantId).HasMaxLength(64);
            entity.HasIndex(fy => new { fy.InstitutionId, fy.Label });
            entity.HasIndex(fy => new { fy.InstitutionId, fy.IsActive });
            entity.HasIndex(fy => new { fy.InstitutionId, fy.FyStart, fy.FyEnd });
        });
        builder.Entity<AccountingCategory>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.Name).HasMaxLength(128).IsRequired();
            entity.Property(c => c.Code).HasMaxLength(32);
            entity.Property(c => c.TenantId).HasMaxLength(64);
            entity.HasIndex(c => new { c.InstitutionId, c.Name });
            entity.HasOne<AccountingCategory>().WithMany().HasForeignKey(c => c.ParentId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<CashBankAccount>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.Property(a => a.AccountNumber).HasMaxLength(32).IsRequired();
            entity.Property(a => a.Name).HasMaxLength(128).IsRequired();
            entity.Property(a => a.Type).HasMaxLength(16).IsRequired();
            entity.Property(a => a.AccountCode).HasMaxLength(32).IsRequired();
            entity.HasIndex(a => new { a.InstitutionId, a.AccountNumber }).IsUnique();
        });
        builder.Entity<BankStatementLine>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Reference).HasMaxLength(128).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(512);
            entity.Property(x => x.Status).HasMaxLength(16).IsRequired();
            entity.Property(x => x.ExceptionReason).HasMaxLength(512);
            entity.HasIndex(x => new { x.InstitutionId, x.CashBankAccountId, x.ValueDate });
            entity.HasIndex(x => new { x.InstitutionId, x.Reference });
        });
        builder.Entity<BankReconciliationMatch>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.MatchType).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Notes).HasMaxLength(512);
            entity.HasIndex(x => x.BankStatementLineId);
            entity.HasIndex(x => new { x.InstitutionId, x.BankStatementLineId });
        });
        builder.Entity<InterestAccrualJobRun>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.TriggerSource).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Error).HasMaxLength(1024);
            entity.Property(x => x.DetailsJson).HasColumnType("text");
            entity.HasIndex(x => new { x.InstitutionId, x.StartedAt });
        });
        builder.Entity<AccrualPostingSettings>(entity =>
        {
            entity.HasKey(x => x.InstitutionId);
            entity.Property(x => x.Currency).HasMaxLength(8).IsRequired();
            entity.Property(x => x.UpdatedAt).IsRequired();
        });
        builder.Entity<PenaltyPostingSettings>(entity =>
        {
            entity.HasKey(x => x.InstitutionId);
            entity.Property(x => x.Currency).HasMaxLength(8).IsRequired();
            entity.Property(x => x.UpdatedAt).IsRequired();
        });
        builder.Entity<DistributedRateLimitEntry>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Policy).HasMaxLength(64).IsRequired();
            entity.Property(x => x.PartitionKey).HasMaxLength(256).IsRequired();
            entity.HasIndex(x => new { x.Policy, x.PartitionKey, x.WindowStart }).IsUnique();
        });
        builder.Entity<BackupExecutionRecord>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.DatabaseName).HasMaxLength(128).IsRequired();
            entity.Property(x => x.TriggerSource).HasMaxLength(32).IsRequired();
            entity.HasIndex(x => x.StartedAt);
        });
        builder.Entity<PenaltyAccrualRun>(entity => { entity.HasKey(x => x.Id); entity.Property(x => x.Status).HasMaxLength(32); entity.Property(x => x.TriggerSource).HasMaxLength(32); });
        builder.Entity<OverpaymentRecord>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(32);
            entity.Property(x => x.Currency).HasMaxLength(8);
            entity.Property(x => x.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
            entity.HasIndex(x => new { x.InstitutionId, x.TransactionId }).IsUnique();
            entity.HasIndex(x => new { x.InstitutionId, x.ResolutionTransactionId }).IsUnique();
        });
        builder.Entity<RestructuringApplication>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(32);
            entity.Property(x => x.Reason).HasMaxLength(512);
            entity.Property(x => x.TenureUnit).HasMaxLength(16);
            entity.Property(x => x.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
        });
        builder.Entity<ArrearsClassificationRecord>(entity => { entity.HasKey(x => x.Id); entity.Property(x => x.Classification).HasMaxLength(32); });
        builder.Entity<LoanGuarantor>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(16).IsRequired();
            entity.Property(x => x.ConsentStatus).HasMaxLength(16).IsRequired();
            entity.HasIndex(x => new { x.InstitutionId, x.LoanAccountId });
            entity.HasIndex(x => new { x.InstitutionId, x.GuarantorClientId });
        });
        builder.Entity<SavingsInterestRun>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.RunType).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(16).IsRequired();
            entity.HasIndex(x => new { x.InstitutionId, x.AsOfDate, x.RunType }).IsUnique();
        });
        builder.Entity<InstitutionBusinessDate>(entity =>
        {
            entity.HasKey(x => x.InstitutionId);
            entity.Property(x => x.CobStatus).HasMaxLength(16).IsRequired();
        });
        builder.Entity<CobExecutionRun>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(16).IsRequired();
            entity.Property(x => x.TriggerSource).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Error).HasMaxLength(1024);
            entity.HasIndex(x => new { x.InstitutionId, x.StartedAt });
        });
        builder.Entity<CobStepRun>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.StepName).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Summary).HasMaxLength(512);
            entity.Property(x => x.Error).HasMaxLength(1024);
            entity.HasIndex(x => new { x.InstitutionId, x.BusinessDate, x.StepName }).IsUnique();
        });
        builder.Entity<CollectionSheetBatch>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.IdempotencyKey).HasMaxLength(128);
            entity.HasIndex(x => new { x.InstitutionId, x.GroupId, x.MeetingDate });
            entity.HasIndex(x => new { x.InstitutionId, x.IdempotencyKey })
                .IsUnique()
                .HasFilter("\"IdempotencyKey\" IS NOT NULL")
                .HasDatabaseName("IX_CollectionSheetBatches_IdempotencyKey");
        });
        builder.Entity<TaxRate>(entity =>
        {
            entity.HasKey(t => t.Id);
            entity.Property(t => t.Name).HasMaxLength(128).IsRequired();
            entity.Property(t => t.Code).HasMaxLength(32).IsRequired();
            entity.Property(t => t.Description).HasMaxLength(512);
            entity.HasIndex(t => new { t.InstitutionId, t.Code });
            entity.HasMany(t => t.Components).WithOne().HasForeignKey(c => c.TaxRateId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<TaxComponent>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.Name).HasMaxLength(128).IsRequired();
            entity.Property(c => c.Code).HasMaxLength(32).IsRequired();
            entity.Property(c => c.LedgerCode).HasMaxLength(32).IsRequired();
        });
        builder.Entity<AccountingSettings>(entity =>
        {
            entity.HasKey(s => s.InstitutionId);
            entity.Property(s => s.Name).HasMaxLength(128).IsRequired();
            entity.Property(s => s.Address).HasMaxLength(256);
            entity.Property(s => s.Email).HasMaxLength(256);
            entity.Property(s => s.CurrencySymbol).HasMaxLength(16);
            entity.Property(s => s.CurrencyFormat).HasMaxLength(32);
            entity.Property(s => s.DateFormat).HasMaxLength(32);
            entity.Property(s => s.Timezone).HasMaxLength(64);
            entity.Property(s => s.InterBranchLedgerId);
        });
        builder.Entity<MemberGroup>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(128).IsRequired();
            entity.HasIndex(x => new { x.InstitutionId, x.Name }).IsUnique();
        });
        builder.Entity<GroupMember>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => new { x.InstitutionId, x.GroupId, x.ClientId }).IsUnique();
        });
        builder.Entity<ShareProduct>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(128).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(512);
            entity.HasIndex(x => new { x.InstitutionId, x.Name }).IsUnique();
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_ShareProduct_ParValue", "\"ParValueMinorUnits\" > 0");
                table.HasCheckConstraint("CK_ShareProduct_Units", "\"MinimumUnits\" >= 0 AND \"MaximumUnits\" >= 0 AND (\"MaximumUnits\" = 0 OR \"MaximumUnits\" >= \"MinimumUnits\")");
                table.HasCheckConstraint("CK_ShareProduct_LockIn", "\"LockInDays\" >= 0");
            });
        });
        builder.Entity<ShareAccount>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.AccountNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
            entity.HasIndex(x => new { x.InstitutionId, x.AccountNumber }).IsUnique();
            entity.HasIndex(x => new { x.InstitutionId, x.BranchId });
            entity.HasIndex(x => new { x.InstitutionId, x.ShareProductId });
            entity.HasIndex(x => new { x.InstitutionId, x.ClientId });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_ShareAccount_Units", "\"Units\" >= 0");
                table.HasCheckConstraint("CK_ShareAccount_TotalPaid", "\"TotalPaidMinorUnits\" >= 0");
            });
        });
        builder.Entity<ShareTransaction>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Type).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Reference).HasMaxLength(128);
            entity.HasIndex(x => new { x.InstitutionId, x.ShareAccountId, x.CreatedAt });
            entity.HasIndex(x => x.FinancialTransactionId);
        });
        builder.Entity<ShareDividendDeclaration>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.FinancialYearLabel).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Reason).HasMaxLength(512);
            entity.Property(x => x.RatePercent).HasPrecision(9, 4);
            entity.HasIndex(x => new { x.InstitutionId, x.ShareProductId, x.CutoffDate });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_ShareDividendDeclaration_Rate", "\"RatePercent\" > 0");
                table.HasCheckConstraint("CK_ShareDividendDeclaration_Total", "\"TotalPayoutMinorUnits\" > 0");
            });
        });
        builder.Entity<ShareDividendPayout>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.HasIndex(x => new { x.DeclarationId, x.ShareAccountId }).IsUnique();
            entity.HasIndex(x => new { x.InstitutionId, x.Status });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_ShareDividendPayout_Amount", "\"AmountMinorUnits\" > 0");
            });
        });
        builder.Entity<TermDepositProduct>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(128).IsRequired();
            entity.Property(x => x.DepositType).HasMaxLength(16).IsRequired();
            entity.Property(x => x.CompoundingFrequency).HasMaxLength(16).IsRequired();
            entity.Property(x => x.AnnualInterestRatePercent).HasPrecision(9, 4);
            entity.Property(x => x.WithholdingTaxRatePercent).HasPrecision(9, 4);
            entity.Property(x => x.PrematurePenaltyRatePercent).HasPrecision(9, 4);
            entity.HasIndex(x => new { x.InstitutionId, x.Name }).IsUnique();
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_TermDepositProduct_MinTenure", "\"MinTenureDays\" > 0");
                table.HasCheckConstraint("CK_TermDepositProduct_MaxTenure", "\"MaxTenureDays\" >= \"MinTenureDays\"");
            });
        });
        builder.Entity<TermDepositAccount>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.DepositType).HasMaxLength(16).IsRequired();
            entity.Property(x => x.AccountNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.MaturityAction).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.AnnualInterestRatePercent).HasPrecision(9, 4);
            entity.Property(x => x.WithholdingTaxRatePercent).HasPrecision(9, 4);
            entity.Property(x => x.PrematurePenaltyRatePercent).HasPrecision(9, 4);
            entity.Property(x => x.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
            entity.HasIndex(x => new { x.InstitutionId, x.AccountNumber }).IsUnique();
            entity.HasIndex(x => new { x.InstitutionId, x.Status, x.MaturityDate });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_TermDepositAccount_Principal", "\"PrincipalMinorUnits\" >= 0");
            });
        });
        builder.Entity<TermDepositInstallment>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(16).IsRequired();
            entity.HasIndex(x => new { x.TermDepositAccountId, x.InstallmentNo }).IsUnique();
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_TermDepositInstallment_Expected", "\"ExpectedAmountMinorUnits\" > 0");
                table.HasCheckConstraint("CK_TermDepositInstallment_Paid", "\"PaidAmountMinorUnits\" >= 0");
            });
        });
        builder.Entity<OutboxMessage>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Channel).HasMaxLength(24).IsRequired();
            entity.Property(x => x.EventType).HasMaxLength(128).IsRequired();
            entity.Property(x => x.Recipient).HasMaxLength(256).IsRequired();
            entity.Property(x => x.IdempotencyKey).HasMaxLength(192).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.LastError).HasMaxLength(1024);
            entity.HasIndex(x => x.IdempotencyKey).IsUnique();
            entity.HasIndex(x => new { x.Status, x.NextAttemptAt });
        });
        builder.Entity<MobileMoneyTransaction>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Provider).HasMaxLength(32).IsRequired();
            entity.Property(x => x.InternalReference).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ProviderReference).HasMaxLength(128);
            entity.Property(x => x.PhoneNumber).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Currency).HasMaxLength(8).IsRequired();
            entity.Property(x => x.TargetType).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.FailureReason).HasMaxLength(512);
            entity.Property(x => x.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
            entity.HasIndex(x => x.InternalReference).IsUnique();
            entity.HasIndex(x => new { x.InstitutionId, x.CreatedAt });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_MobileMoneyTransaction_Amount", "\"AmountMinorUnits\" > 0");
            });
        });
        builder.Entity<ClientDocumentVersion>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.DocumentType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.FileName).HasMaxLength(256).IsRequired();
            entity.Property(x => x.ContentType).HasMaxLength(128).IsRequired();
            entity.Property(x => x.Sha256Checksum).HasMaxLength(64).IsRequired();
            entity.Property(x => x.VerificationStatus).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Notes).HasMaxLength(512);
            entity.HasIndex(x => new { x.ClientId, x.DocumentType, x.VersionNumber }).IsUnique();
            entity.HasIndex(x => new { x.InstitutionId, x.ClientId, x.IsCurrent });
        });
        builder.Entity<ClientNextOfKin>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.FullName).HasMaxLength(160).IsRequired();
            entity.Property(x => x.Relationship).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Phone).HasMaxLength(32);
            entity.Property(x => x.NationalId).HasMaxLength(64);
            entity.Property(x => x.Address).HasMaxLength(256);
            entity.Property(x => x.AllocationPercent).HasPrecision(5, 2);
            entity.HasIndex(x => new { x.InstitutionId, x.ClientId, x.IsActive });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_ClientNextOfKin_Allocation", "\"AllocationPercent\" > 0 AND \"AllocationPercent\" <= 100");
            });
        });
        builder.Entity<CrbExportBatch>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Format).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Sha256Checksum).HasMaxLength(64).IsRequired();
            entity.HasIndex(x => new { x.InstitutionId, x.GeneratedAt });
        });
        builder.Entity<CollectionCase>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.CaseNumber).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Priority).HasMaxLength(16).IsRequired();
            entity.Property(x => x.AgingBucket).HasMaxLength(16).IsRequired();
            entity.Property(x => x.AssignedOfficerName).HasMaxLength(160);
            entity.Property(x => x.Summary).HasMaxLength(1000);
            entity.Property(x => x.Version)
                .ValueGeneratedOnAddOrUpdate()
                .IsConcurrencyToken()
                .HasColumnType("xid")
                .HasColumnName("xmin");
            entity.HasIndex(x => new { x.InstitutionId, x.CaseNumber }).IsUnique();
            entity.HasIndex(x => new { x.InstitutionId, x.Status, x.Priority });
            entity.HasIndex(x => new { x.InstitutionId, x.LoanAccountId });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_CollectionCase_DaysPastDue", "\"DaysPastDue\" >= 0");
                table.HasCheckConstraint("CK_CollectionCase_Overdue", "\"OverdueAmountMinorUnits\" >= 0");
            });
        });
        builder.Entity<CollectionPromiseToPay>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Notes).HasMaxLength(512);
            entity.HasIndex(x => new { x.InstitutionId, x.Status, x.PromisedDate });
            entity.HasIndex(x => new { x.InstitutionId, x.CollectionCaseId });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_CollectionPromise_Amount", "\"PromisedAmountMinorUnits\" > 0");
                table.HasCheckConstraint("CK_CollectionPromise_Paid", "\"ActualPaidMinorUnits\" >= 0");
            });
        });
        builder.Entity<CollectionActivityLog>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Channel).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Outcome).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Notes).HasMaxLength(1000).IsRequired();
            entity.Property(x => x.ActorName).HasMaxLength(160);
            entity.HasIndex(x => new { x.InstitutionId, x.CollectionCaseId, x.LoggedAt });
        });
        builder.Entity<DunningRule>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Channel).HasMaxLength(16).IsRequired();
            entity.Property(x => x.MessageTemplate).HasMaxLength(1000).IsRequired();
            entity.HasIndex(x => new { x.InstitutionId, x.IsActive, x.MinDaysPastDue });
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_DunningRule_MinDpd", "\"MinDaysPastDue\" >= 1");
                table.HasCheckConstraint("CK_DunningRule_Frequency", "\"FrequencyDays\" >= 1");
            });
        });
        builder.Entity<ServiceProviderConfig>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.ProviderCode).HasMaxLength(48).IsRequired();
            entity.Property(x => x.Category).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Mode).HasMaxLength(16).IsRequired();
            entity.Property(x => x.BaseUrl).HasMaxLength(512);
            entity.Property(x => x.BusinessShortCode).HasMaxLength(64);
            entity.Property(x => x.SenderId).HasMaxLength(64);
            entity.Property(x => x.CallbackUrl).HasMaxLength(512);
            entity.Property(x => x.EncryptedApiKey).HasMaxLength(1024);
            entity.Property(x => x.EncryptedWebhookSecret).HasMaxLength(1024);
            entity.Property(x => x.LastTestStatus).HasMaxLength(16);
            entity.Property(x => x.LastTestMessage).HasMaxLength(512);
            entity.HasIndex(x => new { x.InstitutionId, x.Category, x.IsEnabled });
            entity.HasIndex(x => new { x.InstitutionId, x.ProviderCode });
        });
        builder.Entity<ConsentRecord>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.ConsentType).HasMaxLength(64).IsRequired();
            entity.Property(c => c.ConsentVersion).HasMaxLength(32).IsRequired();
            entity.Property(c => c.IpAddress).HasMaxLength(64);
            entity.Property(c => c.UserAgent).HasMaxLength(256);
            entity.HasIndex(c => new { c.InstitutionId, c.UserId, c.ConsentType, c.GrantedAt });
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
