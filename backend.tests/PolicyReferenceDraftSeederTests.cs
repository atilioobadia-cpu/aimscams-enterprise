using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class PolicyReferenceDraftSeederTests
{
    private static EnterpriseDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    [Fact]
    public async Task CreatesEvidenceBackedGroupAndIndividualDrafts()
    {
        await using var db = CreateContext();
        var result = await PolicyReferenceDraftSeeder.PrepareAsync(db, Guid.NewGuid(), CancellationToken.None);
        await db.SaveChangesAsync();
        var group = await db.MembershipPolicies.SingleAsync(policy => policy.MemberType == "Group");
        var individual = await db.MembershipPolicies.SingleAsync(policy => policy.MemberType == "Individual");

        Assert.Contains("GROUP POLICY", result.Created);
        Assert.Contains("INDIVIDUAL", result.Created);
        Assert.Contains("ASSET FINANCING", result.Created);
        Assert.Contains("EMERGENCY LOAN", result.Created);
        Assert.Contains("STAFF LOAN", result.Created);
        Assert.Contains("BUSINESS LOAN", result.Created);
        Assert.Contains("HOUSING LOAN", result.Created);
        Assert.Equal("Draft", group.Status);
        Assert.Equal("Group", group.MemberType);
        Assert.Equal(1, group.MinNextOfKin);
        Assert.Equal(4, group.MaxNextOfKin);
        Assert.Equal(365, group.DormantDays);
        Assert.True(group.AllowWithdraw);
        Assert.True(group.AutoActiveUponDeposit);
        Assert.True(group.EnableMemberVerification);
        Assert.Equal("Manual", group.VerificationType);
        var groupConfiguration = System.Text.Json.Nodes.JsonNode.Parse(group.ConfigurationJson!)!;
        Assert.Equal("Others", (string)groupConfiguration["groupSettings"]!["groupType"]!);
        Assert.Equal(1, (int)groupConfiguration["groupSettings"]!["minimumNumberOfMembers"]!);
        Assert.Equal(15, (int)groupConfiguration["groupSettings"]!["maximumNumberOfMembers"]!);
        Assert.Equal(1, (int)groupConfiguration["groupSettings"]!["minimumNumberOfSignatories"]!);
        Assert.Equal(0, (int)groupConfiguration["groupSettings"]!["minimumShareRequired"]!);
        Assert.False((bool)groupConfiguration["groupSettings"]!["allowMemberInMultipleGroups"]!);
        Assert.False((bool)groupConfiguration["enableMandatorySavings"]!);
        Assert.False((bool)groupConfiguration["enableMandatoryShares"]!);
        Assert.True((bool)groupConfiguration["allowDeactivateOrExit"]!);
        Assert.Empty(groupConfiguration["fees"]!.AsArray());

        Assert.Equal("Draft", individual.Status);
        Assert.Equal(1, individual.MinNextOfKin);
        Assert.Equal(2, individual.MaxNextOfKin);
        Assert.True(individual.EnableMemberVerification);
        Assert.Equal("Manual", individual.VerificationType);
        var individualConfiguration = System.Text.Json.Nodes.JsonNode.Parse(individual.ConfigurationJson!)!;
        Assert.True((bool)individualConfiguration["memberLoginEnabled"]!);
        Assert.False((bool)individualConfiguration["allowMinors"]!);
        Assert.Empty(individualConfiguration["fees"]!.AsArray());
    }

    [Fact]
    public async Task DoesNotTreatAnUnrelatedGroupDraftAsTheReferencePolicy()
    {
        await using var db = CreateContext();
        var institutionId = Guid.NewGuid();
        var custom = new MembershipPolicy
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Code = "CUSTOM-GROUP",
            Name = "Custom Group",
            Status = "Draft",
            MemberType = "Group",
            MinNextOfKin = 3
        };
        db.MembershipPolicies.Add(custom);
        await db.SaveChangesAsync();

        await PolicyReferenceDraftSeeder.PrepareAsync(db, institutionId, CancellationToken.None);
        await db.SaveChangesAsync();

        Assert.Equal("Custom Group", custom.Name);
        Assert.Equal(3, custom.MinNextOfKin);
        Assert.Equal(2, await db.MembershipPolicies.CountAsync(policy => policy.MemberType == "Group"));
    }

    [Fact]
    public async Task ReportsAndPersistsMembershipScalarOnlyEnrichment()
    {
        await using var db = CreateContext();
        var institutionId = Guid.NewGuid();
        var existing = new MembershipPolicy
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Code = "GROUP-POLICY",
            Name = "GROUP POLICY",
            Status = "Draft",
            MemberType = "Group",
            MinNextOfKin = 9,
            MaxNextOfKin = 9,
            DormantDays = 2,
            ConfigurationJson = "{\"allowMinors\":false,\"enableMandatorySavings\":false,\"enableMandatoryShares\":false,\"allowDeactivateOrExit\":true,\"enableCreditProductMapping\":false,\"fees\":[],\"groupSettings\":{\"groupType\":\"Others\",\"minimumNumberOfMembers\":1,\"maximumNumberOfMembers\":15,\"minimumNumberOfSignatories\":1,\"minimumShareRequired\":0,\"allowMemberInMultipleGroups\":false}}"
        };
        db.MembershipPolicies.Add(existing);
        await db.SaveChangesAsync();

        var result = await PolicyReferenceDraftSeeder.PrepareAsync(db, institutionId, CancellationToken.None);
        await db.SaveChangesAsync();

        Assert.Contains("GROUP POLICY", result.Enriched);
        Assert.Equal(1, existing.MinNextOfKin);
        Assert.Equal(4, existing.MaxNextOfKin);
        Assert.Equal(365, existing.DormantDays);
    }

    [Fact]
    public async Task TreatsEquivalentJsonbPropertyOrderingAsUnchanged()
    {
        await using var db = CreateContext();
        var institutionId = Guid.NewGuid();
        var group = new MembershipPolicy
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Code = "GROUP-POLICY",
            Name = "GROUP POLICY",
            Status = "Draft",
            MemberType = "Group",
            IsSavings = false,
            IsShares = false,
            IsFees = false,
            IsMemberActivation = true,
            SelfOnboardingPolicy = false,
            MinNextOfKin = 1,
            MaxNextOfKin = 4,
            DormantDays = 365,
            AllowWithdraw = true,
            AutoActiveUponDeposit = true,
            EnableMemberVerification = true,
            VerificationType = "Manual",
            ConfigurationJson = "{\"groupSettings\":{\"allowMemberInMultipleGroups\":false,\"minimumShareRequired\":0,\"minimumNumberOfSignatories\":1,\"maximumNumberOfMembers\":15,\"minimumNumberOfMembers\":1,\"groupType\":\"Others\"},\"fees\":[],\"enableCreditProductMapping\":false,\"allowDeactivateOrExit\":true,\"enableMandatoryShares\":false,\"enableMandatorySavings\":false,\"allowMinors\":false}"
        };
        db.MembershipPolicies.Add(group);
        await db.SaveChangesAsync();

        var result = await PolicyReferenceDraftSeeder.PrepareAsync(db, institutionId, CancellationToken.None);
        await db.SaveChangesAsync();

        Assert.DoesNotContain("GROUP POLICY", result.Enriched);
        Assert.Contains("GROUP POLICY", result.AlreadyConfigured);
        Assert.Equal(2, await db.MembershipPolicies.CountAsync(policy => policy.InstitutionId == institutionId));
    }

    [Fact]
    public async Task CopiesSavedProductAndChargeValuesWithoutInventingStagesOrMappings()
    {
        await using var db = CreateContext();
        var institutionId = Guid.NewGuid();
        var product = new LoanProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = "Local Product",
            LoanType = "Business Loans",
            MinimumLoanAmount = 125000,
            MaximumLoanAmount = 2500000,
            TenureUnit = "Weeks",
            TenureMin = 3,
            TenureMax = 16,
            InterestRate = 2.75m,
            InterestRatePeriod = "Month",
            RepaymentStrategy = "Interest and Principal",
            Charges =
            [
                new LoanProductCharge
                {
                    Id = Guid.NewGuid(), ChargeName = "Saved Charge", ChargeFeeType = "Flat",
                    Component = "Loan Amount", Value = 1500, PaymentMode = "Disbursement"
                }
            ]
        };
        db.LoanProducts.Add(product);
        db.LoanProducts.Add(new LoanProduct { Id = Guid.NewGuid(), InstitutionId = Guid.NewGuid(), Name = "Foreign Product" });
        await db.SaveChangesAsync();

        await PolicyReferenceDraftSeeder.PrepareAsync(db, institutionId, CancellationToken.None);
        await db.SaveChangesAsync();

        var policy = await db.CreditProductPolicies.SingleAsync(item => item.Name == "Local Product");
        var data = System.Text.Json.Nodes.JsonNode.Parse(policy.ContentJson!)!;
        Assert.Equal("Local Product", policy.Name);
        Assert.Equal("Draft", policy.Status);
        Assert.Equal(125000, (decimal)data["terms"]!["minimumLoanAmount"]!);
        Assert.Equal(2500000, (decimal)data["terms"]!["maximumLoanAmount"]!);
        Assert.Equal("Interest and Principal", (string)data["repayments"]!["repaymentStrategy"]!);
        Assert.Contains(data["loanCharges"]!.AsArray(), row => (string?)row?["chargeName"] == "Saved Charge");
        Assert.Empty(data["loanStages"]!["rows"]!.AsArray());
        Assert.Empty(data["accountingSetting"]!["rows"]!.AsArray());

        var reference = await db.CreditProductPolicies.SingleAsync(item => item.Name == "ASSET FINANCING");
        var referenceData = System.Text.Json.Nodes.JsonNode.Parse(reference.ContentJson!)!;
        Assert.Equal(100000, (decimal)referenceData["terms"]!["minimumLoanAmount"]!);
        Assert.Equal(5, referenceData["loanStages"]!["rows"]!.AsArray().Count);
        Assert.Equal(6, referenceData["accountingSetting"]!["rows"]!.AsArray().Count);
        Assert.Equal(2, referenceData["loanCharges"]!.AsArray().Count);
    }

    [Fact]
    public async Task ResolvesReferenceRolesAndLedgersOnlyFromTheTargetInstitution()
    {
        await using var db = CreateContext();
        var institutionId = Guid.NewGuid();
        var foreignInstitutionId = Guid.NewGuid();
        var loanOfficer = new IdentityRole<Guid> { Id = Guid.NewGuid(), Name = "LoanOfficer", NormalizedName = "LOANOFFICER" };
        var localGroupId = Guid.NewGuid();
        var localIncomeGroupId = Guid.NewGuid();
        var localLiabilityGroupId = Guid.NewGuid();
        db.Roles.Add(loanOfficer);
        db.RoleAccessGrants.Add(new RoleAccessGrant
        {
            Id = Guid.NewGuid(),
            RoleId = loanOfficer.Id,
            InstitutionId = foreignInstitutionId,
            Permission = "loans.view",
            InstitutionWide = true
        });
        db.CoaGroups.Add(new CoaGroup
        {
            Id = localGroupId,
            InstitutionId = institutionId,
            Name = "Assets",
            Code = "1",
            GroupType = "Assets",
            IsActive = true
        });
        db.CoaLedgers.Add(new CoaLedger
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            GroupId = localGroupId,
            Name = "Loan Portfolio",
            Code = "1201",
            IsActive = true
        });
        db.CoaGroups.Add(new CoaGroup
        {
            Id = localIncomeGroupId,
            InstitutionId = institutionId,
            Name = "Income",
            Code = "4",
            GroupType = "Incomes",
            IsActive = true
        });
        db.CoaLedgers.Add(new CoaLedger
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            GroupId = localIncomeGroupId,
            Name = "Asset loan interest income",
            Code = "4001",
            IsActive = true
        });
        db.CoaGroups.Add(new CoaGroup
        {
            Id = localLiabilityGroupId,
            InstitutionId = institutionId,
            Name = "Current Liabilities",
            Code = "2",
            GroupType = "Liabilities and Owners Equity",
            IsActive = true
        });
        db.CoaLedgers.Add(new CoaLedger
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            GroupId = localLiabilityGroupId,
            Name = "Overpayments",
            Code = "2004",
            IsActive = true
        });
        await db.SaveChangesAsync();

        await PolicyReferenceDraftSeeder.PrepareAsync(db, institutionId, CancellationToken.None);
        await db.SaveChangesAsync();

        var asset = await db.CreditProductPolicies.SingleAsync(policy => policy.Name == "ASSET FINANCING");
        var content = System.Text.Json.Nodes.JsonNode.Parse(asset.ContentJson!)!;
        var stages = content["loanStages"]!["rows"]!.AsArray();
        Assert.Null((string?)stages[1]!["defaultRole"]);
        Assert.Equal("1201", (string?)content["accountingSetting"]!["rows"]![0]!["accounts"]);
        Assert.Equal("4001", (string?)content["accountingSetting"]!["rows"]![2]!["accounts"]);
        Assert.Equal("2004", (string?)content["accountingSetting"]!["rows"]![4]!["accounts"]);
    }

    [Fact]
    public async Task DoesNotOverwriteApprovedPolicy()
    {
        await using var db = CreateContext();
        var institutionId = Guid.NewGuid();
        const string approvedJson = "{\"terms\":{\"minimumLoanAmount\":99}}";
        db.CreditProductPolicies.Add(new CreditProductPolicy
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Code = "SAVED",
            Name = "Existing Product",
            Status = "Approved",
            ContentJson = approvedJson
        });
        db.LoanProducts.Add(new LoanProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = "Existing Product",
            MinimumLoanAmount = 200
        });
        await db.SaveChangesAsync();

        await PolicyReferenceDraftSeeder.PrepareAsync(db, institutionId, CancellationToken.None);
        await db.SaveChangesAsync();

        Assert.Equal(approvedJson, (await db.CreditProductPolicies.SingleAsync(policy => policy.Name == "Existing Product")).ContentJson);
    }

    [Fact]
    public async Task EnrichesDraftWithoutReplacingExistingValues()
    {
        await using var db = CreateContext();
        var institutionId = Guid.NewGuid();
        db.CreditProductPolicies.Add(new CreditProductPolicy
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Code = "PRODUCT",
            Name = "Product",
            Status = "Draft",
            ContentJson = "{\"terms\":{\"minimumLoanAmount\":777}}"
        });
        db.LoanProducts.Add(new LoanProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = "Product",
            MinimumLoanAmount = 100,
            MaximumLoanAmount = 200
        });
        await db.SaveChangesAsync();

        await PolicyReferenceDraftSeeder.PrepareAsync(db, institutionId, CancellationToken.None);
        await db.SaveChangesAsync();

        var data = System.Text.Json.Nodes.JsonNode.Parse((await db.CreditProductPolicies.SingleAsync(policy => policy.Name == "Product")).ContentJson!)!;
        Assert.Equal(777, (int)data["terms"]!["minimumLoanAmount"]!);
        Assert.Equal(200, (int)data["terms"]!["maximumLoanAmount"]!);
    }
}
