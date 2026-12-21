using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class LoanProductContractValidatorTests
{
    private static LoanProduct SupportedProduct() => new()
    {
        Name = "Configured product",
        Status = "Active",
        LoanType = "Individual",
        MinimumLoanAmount = 100_000,
        MaximumLoanAmount = 5_000_000,
        TenureMin = 1,
        TenureMax = 24,
        TenureUnit = "Months",
        InterestRate = 3.5m,
        InterestRateType = "Fixed",
        InterestRatePeriod = "Month",
        InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
        RepaymentStrategy = "Charges, Interest and Principal",
        ConfigureType = "Accrual",
        AccrualInterestCalculationTerm = "On Due Date",
        AdvancePaymentsAdjustment = "Adjust Next Installment",
        GracePeriod = 0,
        InterestOnGracePeriod = false,
    };

    [Fact]
    public void Supported_saved_product_contract_is_accepted()
    {
        LoanProductContractValidator.Validate(SupportedProduct());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Year")]
    public void Missing_or_unsupported_rate_period_is_rejected(string? period)
    {
        var product = SupportedProduct();
        product.InterestRatePeriod = period;

        Assert.Throws<ArgumentException>(() => LoanProductContractValidator.Validate(product));
    }

    [Fact]
    public void Unsupported_schedule_terms_are_rejected_when_product_is_saved()
    {
        var product = SupportedProduct();
        product.InterestRateType = "Variable";

        Assert.Throws<ArgumentException>(() => LoanProductContractValidator.Validate(product));
    }

    [Fact]
    public void Invalid_amount_and_tenure_ranges_are_rejected()
    {
        var product = SupportedProduct();
        product.MinimumLoanAmount = 6_000_000;

        Assert.Throws<ArgumentException>(() => LoanProductContractValidator.Validate(product));

        product = SupportedProduct();
        product.TenureMin = 25;
        Assert.Throws<ArgumentException>(() => LoanProductContractValidator.Validate(product));
    }

    [Fact]
    public void Product_settings_cannot_contain_negative_arrears_or_notification_days()
    {
        var product = SupportedProduct();
        product.GracePeriodBeforeArrear = -1;

        Assert.Throws<ArgumentException>(() => LoanProductContractValidator.Validate(product));
    }

    [Fact]
    public void Multiple_disbursement_flag_is_accepted_with_the_tranche_workflow()
    {
        var product = SupportedProduct();
        product.EnableMultipleDisbursements = true;

        LoanProductContractValidator.Validate(product);
    }

    [Fact]
    public void Automatic_standing_instruction_flag_is_rejected_without_consent_and_execution_contract()
    {
        var product = SupportedProduct();
        product.CreateStandingInstructionAtDisbursement = true;

        var error = Assert.Throws<ArgumentException>(() => LoanProductContractValidator.Validate(product));

        Assert.Contains("borrower consent", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Product_service_rejects_automatic_standing_instruction_before_persisting()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var product = SupportedProduct();
        product.CreateStandingInstructionAtDisbursement = true;

        await Assert.ThrowsAsync<ArgumentException>(() =>
            new LoanProductService(db).CreateAsync(Guid.NewGuid(), Guid.NewGuid(), product, CancellationToken.None));

        Assert.Empty(await db.LoanProducts.ToListAsync());
    }

    [Fact]
    public async Task Product_service_persists_enabled_multiple_disbursements()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var institutionId = Guid.NewGuid();
        var actorId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        db.CoaGroups.Add(new Aimscams.Enterprise.Api.Accounting.CoaGroup
        {
            Id = groupId,
            InstitutionId = institutionId,
            Name = "Income",
            Code = "4",
            GroupType = "Income",
            IsActive = true
        });
        db.CoaLedgers.Add(new Aimscams.Enterprise.Api.Accounting.CoaLedger
        {
            Id = ledgerId,
            InstitutionId = institutionId,
            GroupId = groupId,
            Name = "Interest income",
            Code = "4001",
            IsActive = true
        });
        await db.SaveChangesAsync();
        var product = SupportedProduct();
        product.InterestIncomeLedgerId = ledgerId;
        product.EnableMultipleDisbursements = true;

        var saved = await new LoanProductService(db).CreateAsync(institutionId, actorId, product, CancellationToken.None);

        Assert.True(saved.EnableMultipleDisbursements);
        Assert.Single(await db.LoanProducts.ToListAsync());
    }
}
