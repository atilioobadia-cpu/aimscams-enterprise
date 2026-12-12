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
    public void Unsupported_multiple_disbursement_flag_is_rejected_until_schedule_revisions_are_supported()
    {
        var product = SupportedProduct();
        product.EnableMultipleDisbursements = true;

        Assert.Throws<ArgumentException>(() => LoanProductContractValidator.Validate(product));
    }

    [Fact]
    public async Task Product_service_rejects_unsupported_terms_before_persisting()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var product = SupportedProduct();
        product.EnableMultipleDisbursements = true;

        await Assert.ThrowsAsync<ArgumentException>(() =>
            new LoanProductService(db).CreateAsync(Guid.NewGuid(), Guid.NewGuid(), product, CancellationToken.None));

        Assert.Empty(await db.LoanProducts.ToListAsync());
    }
}
