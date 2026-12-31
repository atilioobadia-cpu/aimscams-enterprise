using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class Phase2OperationalEnginesTests
{
    private sealed class TestFixture
    {
        public EnterpriseDbContext Db { get; }
        public TransactionPostingService Transactions { get; }
        public CloseOfBusinessService Cob { get; }
        public CollectionSheetService CollectionSheets { get; }

        public Guid InstitutionId { get; } = Guid.NewGuid();
        public Guid BranchId { get; } = Guid.NewGuid();
        public Guid MakerUserId { get; } = Guid.NewGuid();
        public Guid CheckerUserId { get; } = Guid.NewGuid();

        public Guid CashLedgerId { get; } = Guid.NewGuid();
        public Guid LoanPrincipalLedgerId { get; } = Guid.NewGuid();
        public Guid InterestReceivableLedgerId { get; } = Guid.NewGuid();
        public Guid SavingsLedgerId { get; } = Guid.NewGuid();
        public Guid InterestPayableLedgerId { get; } = Guid.NewGuid();
        public Guid WithholdingTaxLedgerId { get; } = Guid.NewGuid();
        public Guid InterestIncomeLedgerId { get; } = Guid.NewGuid();
        public Guid ChargeIncomeLedgerId { get; } = Guid.NewGuid();
        public Guid PenaltyIncomeLedgerId { get; } = Guid.NewGuid();
        public Guid OverpaymentLedgerId { get; } = Guid.NewGuid();
        public Guid InterestExpenseLedgerId { get; } = Guid.NewGuid();

        public Guid SavingsProductId { get; } = Guid.NewGuid();
        public Guid GroupId { get; } = Guid.NewGuid();
        public Guid ClientAId { get; } = Guid.NewGuid();
        public Guid ClientBId { get; } = Guid.NewGuid();
        public Guid SavingsAId { get; } = Guid.NewGuid();
        public Guid SavingsBId { get; } = Guid.NewGuid();

        public BranchScope MakerScope => new(InstitutionId, MakerUserId, true, []);
        public BranchScope CheckerScope => new(InstitutionId, CheckerUserId, true, []);

        public TestFixture()
        {
            var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
                .UseInMemoryDatabase($"phase2-ops-{Guid.NewGuid():N}")
                .Options;
            Db = new EnterpriseDbContext(options);

            var assets = Guid.NewGuid();
            var liabilities = Guid.NewGuid();
            var income = Guid.NewGuid();
            var expenses = Guid.NewGuid();
            Db.CoaGroups.AddRange(
                new CoaGroup { Id = assets, InstitutionId = InstitutionId, Name = "Assets", Code = "1000", GroupType = "Assets", IsActive = true },
                new CoaGroup { Id = liabilities, InstitutionId = InstitutionId, Name = "Liabilities", Code = "2000", GroupType = "Liabilities", IsActive = true },
                new CoaGroup { Id = income, InstitutionId = InstitutionId, Name = "Income", Code = "4000", GroupType = "Income", IsActive = true },
                new CoaGroup { Id = expenses, InstitutionId = InstitutionId, Name = "Expenses", Code = "5000", GroupType = "Expenses", IsActive = true });
            Db.CoaLedgers.AddRange(
                new CoaLedger { Id = CashLedgerId, InstitutionId = InstitutionId, GroupId = assets, Name = "Cash", Code = "1002", IsActive = true },
                new CoaLedger { Id = LoanPrincipalLedgerId, InstitutionId = InstitutionId, GroupId = assets, Name = "Loans receivable", Code = "1201", IsActive = true },
                new CoaLedger { Id = InterestReceivableLedgerId, InstitutionId = InstitutionId, GroupId = assets, Name = "Interest receivable", Code = "1205", IsActive = true },
                new CoaLedger { Id = OverpaymentLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Overpayment", Code = "2004", IsActive = true },
                new CoaLedger { Id = SavingsLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Member savings", Code = "2201", IsActive = true },
                new CoaLedger { Id = InterestPayableLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Savings interest payable", Code = "2210", IsActive = true },
                new CoaLedger { Id = WithholdingTaxLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "WHT payable", Code = "2310", IsActive = true },
                new CoaLedger { Id = InterestIncomeLedgerId, InstitutionId = InstitutionId, GroupId = income, Name = "Interest income", Code = "4001", IsActive = true },
                new CoaLedger { Id = ChargeIncomeLedgerId, InstitutionId = InstitutionId, GroupId = income, Name = "Charge income", Code = "4100", IsActive = true },
                new CoaLedger { Id = PenaltyIncomeLedgerId, InstitutionId = InstitutionId, GroupId = income, Name = "Penalty income", Code = "4003", IsActive = true },
                new CoaLedger { Id = InterestExpenseLedgerId, InstitutionId = InstitutionId, GroupId = expenses, Name = "Savings interest expense", Code = "5101", IsActive = true });

            Db.Branches.Add(new Branch
            {
                Id = BranchId,
                InstitutionId = InstitutionId,
                Name = "Main",
                Code = "MAIN",
                Region = "Dar",
                IsDefault = true,
                IsActive = true
            });
            Db.MemberGroups.Add(new MemberGroup
            {
                Id = GroupId,
                InstitutionId = InstitutionId,
                BranchId = BranchId,
                Name = "Umoja Women Group",
                Status = "ACTIVE"
            });
            Db.Clients.AddRange(
                new Client { Id = ClientAId, InstitutionId = InstitutionId, BranchId = BranchId, FullName = "Amina Juma", Status = "ACTIVE", ReferenceNo = "M1" },
                new Client { Id = ClientBId, InstitutionId = InstitutionId, BranchId = BranchId, FullName = "Baraka Musa", Status = "ACTIVE", ReferenceNo = "M2" });
            Db.GroupMembers.AddRange(
                new GroupMember { Id = Guid.NewGuid(), InstitutionId = InstitutionId, GroupId = GroupId, ClientId = ClientAId, Status = "ACTIVE" },
                new GroupMember { Id = Guid.NewGuid(), InstitutionId = InstitutionId, GroupId = GroupId, ClientId = ClientBId, Status = "ACTIVE" });

            Db.SavingsProducts.Add(new SavingsProduct
            {
                Id = SavingsProductId,
                InstitutionId = InstitutionId,
                Name = "Ordinary Savings",
                Type = "Savings",
                AccountName = "Member savings",
                GeneralLedgerCode = "2201",
                AllowInterestPayout = true,
                InterestRatePercent = 12m,
                WithholdingTaxRatePercent = 10m,
                InterestExpenseLedgerId = InterestExpenseLedgerId,
                InterestPayableLedgerId = InterestPayableLedgerId,
                WithholdingTaxLedgerId = WithholdingTaxLedgerId,
                InactiveDays = 60,
                DormantDays = 120
            });
            Db.SavingsAccounts.AddRange(
                new SavingsAccount
                {
                    Id = SavingsAId,
                    InstitutionId = InstitutionId,
                    BranchId = BranchId,
                    ClientId = ClientAId,
                    ProductId = SavingsProductId,
                    AccountNumber = "SAV-G-A",
                    Status = "Active",
                    DormancyStatus = "ACTIVE",
                    BalanceMinorUnits = 365_000,
                    CreatedAt = new DateTimeOffset(2026, 11, 1, 0, 0, 0, TimeSpan.Zero),
                    LastActivityDate = new DateOnly(2026, 11, 1)
                },
                new SavingsAccount
                {
                    Id = SavingsBId,
                    InstitutionId = InstitutionId,
                    BranchId = BranchId,
                    ClientId = ClientBId,
                    ProductId = SavingsProductId,
                    AccountNumber = "SAV-G-B",
                    Status = "Active",
                    DormancyStatus = "ACTIVE",
                    BalanceMinorUnits = 365_000,
                    CreatedAt = new DateTimeOffset(2026, 11, 1, 0, 0, 0, TimeSpan.Zero),
                    LastActivityDate = new DateOnly(2026, 11, 1)
                });
            // Balanced opening GL entry for savings (DR Cash 730_000 / CR Member Savings 730_000).
            Db.LedgerBalances.AddRange(
                new LedgerBalance { InstitutionId = InstitutionId, LedgerId = CashLedgerId, DebitMinorUnits = 730_000, CreditMinorUnits = 0 },
                new LedgerBalance { InstitutionId = InstitutionId, LedgerId = SavingsLedgerId, DebitMinorUnits = 0, CreditMinorUnits = 730_000 });
            Db.SaveChanges();

            Transactions = new TransactionPostingService(
                Db, TimeProvider.System, new LoanInterestRecalculationService(Db), new CoaContractService(Db));
            var loanAccrual = new AutomatedInterestAccrualService(Db, TimeProvider.System);
            var penaltyAccrual = new PenaltyAccrualService(Db, TimeProvider.System);
            var si = new StandingInstructionExecutionService(Db, Transactions, new RoleGrantReader(Db), TimeProvider.System);
            var arrears = new ArrearsClassificationService(Db, TimeProvider.System, new ArrearsClassificationThresholds());
            var savInt = new SavingsInterestService(Db, TimeProvider.System);
            var savDorm = new SavingsDormancyService(Db, TimeProvider.System);
            Cob = new CloseOfBusinessService(Db, TimeProvider.System, loanAccrual, penaltyAccrual, si, arrears, savInt, savDorm);
            CollectionSheets = new CollectionSheetService(Db, Transactions, TimeProvider.System);
        }

        public LoanAccount CreateStandardLoan(Guid clientId, string accountNumber, long principalMinorUnits, DateOnly startDate)
        {
            var applicationId = Guid.NewGuid();
            Db.LoanApplications.Add(new LoanApplication
            {
                Id = applicationId,
                InstitutionId = InstitutionId,
                ClientId = clientId,
                ProductName = "Group Loan",
                PrincipalAmount = principalMinorUnits / 100m,
                Tenure = 3,
                TenurePeriod = "Months",
                Status = "APPROVED",
                Stage = "Approved"
            });
            var loan = new LoanAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = InstitutionId,
                BranchId = BranchId,
                ClientId = clientId,
                LoanApplicationId = applicationId,
                AccountNumber = accountNumber,
                Status = "ACTIVE",
                Tenure = 3,
                TenureUnit = "Months",
                InterestRate = 2m,
                InterestRateType = "Fixed",
                InterestRatePeriod = "Month",
                InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
                ConfigureType = "Accrual",
                AccrualInterestCalculationTerm = "On Due Date",
                RepaymentStrategy = "Charges, Interest and Principal",
                LoanAmount = principalMinorUnits / 100m,
                Balance = principalMinorUnits / 100m,
                DisbursedPrincipalMinorUnits = principalMinorUnits,
                InterestIncomeLedgerId = InterestIncomeLedgerId,
                CreatedAt = startDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc)
            };
            Db.LoanAccounts.Add(loan);
            var schedule = LoanScheduleCalculator.BuildSchedule(loan, startDate, principalMinorUnits);
            Db.LoanScheduleInstallments.AddRange(schedule);
            Db.SaveChanges();
            return loan;
        }
    }

    [Fact]
    public async Task Cob_runs_all_steps_releases_lingering_guarantors_and_resumes_safely_after_failure()
    {
        var fx = new TestFixture();
        var closedLoanId = Guid.NewGuid();
        fx.Db.LoanAccounts.Add(new LoanAccount
        {
            Id = closedLoanId,
            InstitutionId = fx.InstitutionId,
            BranchId = fx.BranchId,
            ClientId = fx.ClientAId,
            AccountNumber = "LN-CLOSED-1",
            Status = "CLOSED"
        });
        fx.Db.LoanGuarantors.Add(new LoanGuarantor
        {
            Id = Guid.NewGuid(),
            InstitutionId = fx.InstitutionId,
            LoanAccountId = closedLoanId,
            GuarantorClientId = fx.ClientBId,
            SavingsAccountId = fx.SavingsBId,
            GuaranteedAmountMinorUnits = 50_000,
            Status = "ACTIVE"
        });
        var savB = await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsBId);
        savB.BlockedAmountMinorUnits = 50_000;

        // Inject temporary TB imbalance so step 9 fails closed.
        var cash = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.CashLedgerId);
        cash.DebitMinorUnits += 999;
        await fx.Db.SaveChangesAsync();

        var day = new DateOnly(2026, 12, 10);
        fx.Db.InstitutionBusinessDates.Add(new InstitutionBusinessDate
        {
            InstitutionId = fx.InstitutionId,
            CurrentBusinessDate = day,
            CobStatus = "IDLE"
        });
        await fx.Db.SaveChangesAsync();
        var failed = await fx.Cob.RunOrResumeAsync(fx.InstitutionId, fx.MakerUserId, day, "Manual", false, CancellationToken.None);
        Assert.False(failed.Success);
        Assert.Equal(day, failed.CurrentBusinessDate); // Business date did NOT advance!
        Assert.Equal(1, await fx.Db.SavingsInterestRuns.CountAsync(r => r.InstitutionId == fx.InstitutionId && r.AsOfDate == day && r.RunType == "ACCRUAL"));
        Assert.Equal(0, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsBId)).BlockedAmountMinorUnits);

        // Fix imbalance and resume -> completed steps skipped, no duplicate accrual, business date advances!
        cash = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.CashLedgerId);
        cash.DebitMinorUnits -= 999;
        await fx.Db.SaveChangesAsync();

        var resumed = await fx.Cob.RunOrResumeAsync(fx.InstitutionId, fx.MakerUserId, day, "Manual", false, CancellationToken.None);
        Assert.True(resumed.Success, resumed.Error);
        Assert.Equal(day.AddDays(1), resumed.CurrentBusinessDate);
        Assert.Equal(1, await fx.Db.SavingsInterestRuns.CountAsync(r => r.InstitutionId == fx.InstitutionId && r.AsOfDate == day && r.RunType == "ACCRUAL"));
    }

    [Fact]
    public async Task Thirty_day_cob_drill_crosses_month_end_and_keeps_trial_balance_and_savings_recon_exact()
    {
        var fx = new TestFixture();
        var start = new DateOnly(2026, 11, 15);
        fx.Db.InstitutionBusinessDates.Add(new InstitutionBusinessDate
        {
            InstitutionId = fx.InstitutionId,
            CurrentBusinessDate = start,
            CobStatus = "IDLE"
        });
        await fx.Db.SaveChangesAsync();

        for (var i = 0; i < 30; i++)
        {
            var result = await fx.Cob.RunOrResumeAsync(fx.InstitutionId, fx.MakerUserId, null, "COB-Drill", false, CancellationToken.None);
            Assert.True(result.Success, $"Day {i + 1} failed: {result.Error}");
        }

        var state = await fx.Db.InstitutionBusinessDates.SingleAsync(x => x.InstitutionId == fx.InstitutionId);
        Assert.Equal(start.AddDays(30), state.CurrentBusinessDate);

        // Month-end posting happened on 2026-11-30!
        Assert.Equal(1, await fx.Db.SavingsInterestRuns.CountAsync(r => r.InstitutionId == fx.InstitutionId && r.AsOfDate == new DateOnly(2026, 11, 30) && r.RunType == "POSTING"));

        // Trial balance DR == CR exactly.
        var dr = await fx.Db.LedgerBalances.Where(b => b.InstitutionId == fx.InstitutionId).SumAsync(b => b.DebitMinorUnits);
        var cr = await fx.Db.LedgerBalances.Where(b => b.InstitutionId == fx.InstitutionId).SumAsync(b => b.CreditMinorUnits);
        Assert.Equal(dr, cr);

        // Savings sub-ledger reconciles 100% to GL control ledger.
        var recon = await new SavingsShareReconciliationService(fx.Db).GetAsync(fx.InstitutionId, CancellationToken.None);
        Assert.True(recon.IsReconciled);
        Assert.Equal(0, recon.TotalVarianceMinorUnits);

        // MSP02 reflects real savings interest expense for both Nov (previous) and Dec (MTD).
        var msp02 = await new Msp02ReportService(fx.Db).GetAsync(fx.InstitutionId, new DateOnly(2026, 12, 14), CancellationToken.None);
        var expLine = msp02.Lines.Single(l => l.ItemName == "Interest Expense on Member Savings and Deposit Accounts");
        Assert.True(expLine.MonthToDateMinorUnits > 0);
        Assert.True(expLine.PreviousMonthMinorUnits > 0);
    }

    [Fact]
    public void Schedule_shifts_holidays_and_weekends_and_consolidates_tranches_with_zero_drift()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 3,
            TenureUnit = "Months",
            InterestRate = 2m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            ConfigureType = "Accrual",
            AccrualInterestCalculationTerm = "On Due Date",
            RepaymentStrategy = "Charges, Interest and Principal"
        };

        // 2026-12-25 is a holiday; 2026-12-26 Sat, 2026-12-27 Sun -> shifts to Monday 2026-12-28.
        var holidays = new HashSet<DateOnly> { new(2026, 12, 25) };
        var closedDays = new HashSet<DayOfWeek> { DayOfWeek.Saturday, DayOfWeek.Sunday };
        var shifted = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 11, 25), 300_000, holidays, closedDays, "NextWorkingDay");
        Assert.Equal(new DateOnly(2026, 12, 28), shifted[0].DueDate);

        // Mark first installment paid, then disburse additional 150,000 tranche -> exact principal conservation.
        shifted[0].PrincipalPaidMinorUnits = shifted[0].PrincipalDueMinorUnits;
        shifted[0].InterestPaidMinorUnits = shifted[0].InterestDueMinorUnits;
        var remainingOld = shifted.Skip(1).Sum(i => i.PrincipalDueMinorUnits);
        var (preserved, consolidatedFuture) = LoanScheduleCalculator.BuildConsolidatedTrancheSchedule(
            loan, shifted, new DateOnly(2026, 12, 29), 150_000, holidays, closedDays);
        Assert.Single(preserved);
        Assert.Equal(remainingOld + 150_000, consolidatedFuture.Sum(i => i.PrincipalDueMinorUnits));
    }

    [Fact]
    public async Task Group_collection_sheet_generates_submits_and_posts_balanced_repayments_and_savings()
    {
        var fx = new TestFixture();
        var loanA = fx.CreateStandardLoan(fx.ClientAId, "LN-CS-A", 120_000, new DateOnly(2026, 11, 1));
        var meetingDate = new DateOnly(2026, 12, 10);

        var (preview, previewErr, _) = await fx.CollectionSheets.GenerateAsync(fx.MakerScope, fx.GroupId, meetingDate, CancellationToken.None);
        Assert.Null(previewErr);
        Assert.NotNull(preview);
        Assert.Equal(2, preview!.Members.Count);
        Assert.True(preview.TotalExpectedLoanMinorUnits > 0);

        var submit = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            fx.GroupId, meetingDate, fx.CashLedgerId,
            [
                new CollectionSheetMemberSubmission(fx.ClientAId, true, loanA.Id, 20_000, fx.SavingsAId, 10_000),
                new CollectionSheetMemberSubmission(fx.ClientBId, true, null, 0, fx.SavingsBId, 15_000)
            ],
            "CS-DEC-10"), CancellationToken.None);
        Assert.True(submit.Success, submit.Error);
        Assert.Equal(3, submit.SubmittedTransactionIds.Count);
        Assert.Equal(45_000, submit.TotalCollectedMinorUnits);

        foreach (var txId in submit.SubmittedTransactionIds)
        {
            var approved = await fx.Transactions.ApproveAsync(fx.CheckerScope, txId, "Sheet verified", CancellationToken.None);
            Assert.NotNull(approved.Transaction);
        }

        Assert.Equal(375_000, (await fx.Db.SavingsAccounts.SingleAsync(s => s.Id == fx.SavingsAId)).BalanceMinorUnits);
        Assert.Equal(380_000, (await fx.Db.SavingsAccounts.SingleAsync(s => s.Id == fx.SavingsBId)).BalanceMinorUnits);

        var dr = await fx.Db.LedgerBalances.Where(b => b.InstitutionId == fx.InstitutionId).SumAsync(b => b.DebitMinorUnits);
        var cr = await fx.Db.LedgerBalances.Where(b => b.InstitutionId == fx.InstitutionId).SumAsync(b => b.CreditMinorUnits);
        Assert.Equal(dr, cr);
    }
}
