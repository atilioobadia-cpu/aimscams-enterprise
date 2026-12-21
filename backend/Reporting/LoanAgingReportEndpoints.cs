using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public static class LoanAgingReportEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/reports/loan-aging/options", async (HttpContext context, EnterpriseDbContext db,
            UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
        {
            var scope = await ResolveScopeAsync(context, users, grants, cancellationToken);
            if (scope is null) return Results.Forbid();
            var query = db.LoanAccounts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId);
            if (!scope.InstitutionWide) query = query.Where(x => x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value));
            var loans = await query.ToListAsync(cancellationToken);
            var clientIds = loans.Select(x => x.ClientId).Distinct().ToArray();
            var groupIds = await db.Clients.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
                    clientIds.Contains(x.Id) && x.GroupId.HasValue)
                .Select(x => x.GroupId!.Value).Distinct().ToArrayAsync(cancellationToken);
            var branchesQuery = db.Branches.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && x.IsActive);
            if (!scope.InstitutionWide) branchesQuery = branchesQuery.Where(x => scope.BranchIds.Contains(x.Id));
            var branchOptions = await branchesQuery.OrderBy(x => x.Name)
                .Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
            var productOptions = await db.LoanProducts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId)
                .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
            var officerOptions = loans.Where(x => x.LoanOfficerId != Guid.Empty).GroupBy(x => x.LoanOfficerId)
                .Select(g => new
                {
                    value = g.Key.ToString(),
                    label = g.Select(x => x.LoanOfficerName)
                    .FirstOrDefault(name => !string.IsNullOrWhiteSpace(name)) ?? "Unnamed officer"
                })
                .OrderBy(x => x.label).ToArray();
            var groupOptions = await db.MemberGroups.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
                    groupIds.Contains(x.Id) && (scope.InstitutionWide || (x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value))))
                .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
            var regionOptions = await branchesQuery.Where(x => x.Region != "").Select(x => x.Region).Distinct()
                .OrderBy(x => x).Select(x => new { value = x, label = x }).ToListAsync(cancellationToken);
            return Results.Ok(new
            {
                loanOfficerId = officerOptions,
                productId = productOptions,
                branchId = branchOptions,
                groupId = groupOptions,
                region = regionOptions
            });
        }).RequireAuthorization();

        app.MapGet("/api/reports/loan-aging", async (HttpContext context, string? asOfDate,
            EnterpriseDbContext db, TimeProvider clock, InstitutionRegulatoryApplicabilityGate applicabilityGate,
            UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
        {
            var scope = await ResolveScopeAsync(context, users, grants, cancellationToken);
            if (scope is null) return Results.Forbid();
            var reportDate = LoanDelinquencyService.EastAfricaToday(clock.GetUtcNow());
            if (!string.IsNullOrWhiteSpace(asOfDate) && !DateOnly.TryParseExact(asOfDate, "yyyy-MM-dd",
                    CultureInfo.InvariantCulture, DateTimeStyles.None, out reportDate))
                return Results.BadRequest(new { message = "End date must use yyyy-MM-dd format." });

            var query = db.LoanAccounts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId);
            if (!scope.InstitutionWide) query = query.Where(x => x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value));
            var loans = await query.OrderBy(x => x.AccountNumber).ToListAsync(cancellationToken);
            if (loans.Count == 0) return Results.Ok(Array.Empty<object>());
            var loanIds = loans.Select(x => x.Id).ToArray();
            var clientIds = loans.Select(x => x.ClientId).Distinct().ToArray();
            var clients = await db.Clients.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && clientIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, cancellationToken);
            var branchIds = loans.Where(x => x.BranchId.HasValue).Select(x => x.BranchId!.Value).Distinct().ToArray();
            var branches = await db.Branches.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && branchIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, cancellationToken);
            var policyIds = clients.Values.Where(x => x.MembershipPolicyId.HasValue).Select(x => x.MembershipPolicyId!.Value).Distinct().ToArray();
            var policies = await db.MembershipPolicies.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && policyIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, cancellationToken);
            var groupIds = clients.Values.Where(x => x.GroupId.HasValue).Select(x => x.GroupId!.Value).Distinct().ToArray();
            var groups = await db.MemberGroups.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && groupIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, cancellationToken);
            var schedules = await db.LoanScheduleInstallments.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
                    loanIds.Contains(x.LoanAccountId)).OrderBy(x => x.DueDate).ThenBy(x => x.Sequence).ToListAsync(cancellationToken);
            var scheduleMap = schedules.GroupBy(x => x.LoanAccountId)
                .ToDictionary(g => g.Key, g => (IReadOnlyCollection<LoanScheduleInstallment>)g.ToList());
            var tranches = await db.LoanDisbursementDetails.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
                    loanIds.Contains(x.LoanAccountId) && x.Status == "Disbursed" && x.ActualDisbursementDate.HasValue)
                .ToListAsync(cancellationToken);
            var disbursementDates = tranches.GroupBy(x => x.LoanAccountId)
                .ToDictionary(g => g.Key, g => (DateOnly?)g.Min(x => x.ActualDisbursementDate!.Value));
            var holidays = await db.Holidays.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
                x.HolidayDate <= reportDate && (x.BranchId == null || branchIds.Contains(x.BranchId.Value))).ToListAsync(cancellationToken);
            var applicability = await applicabilityGate.GetAsync(scope.InstitutionId, cancellationToken);
            var facts = await db.InstitutionRegulatoryFacts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
                    x.Status == InstitutionRegulatoryFactStatus.Verified && x.Value != "" &&
                    x.EvidenceTitle != "" && x.EvidenceReference != "")
                .Select(x => new { x.AttributeCode, x.Value }).ToListAsync(cancellationToken);
            var verified = facts.ToDictionary(x => x.AttributeCode, x => x.Value, StringComparer.Ordinal);
            static string Normalize(string value) => value.Replace(" ", "").Replace("-", "").Replace("_", "").ToUpperInvariant();
            var applicableTier = applicability.Enabled &&
                verified.TryGetValue(InstitutionRegulatoryAttribute.Jurisdiction, out var jurisdiction) &&
                Normalize(jurisdiction) is "MAINLANDTANZANIA" or "TANZANIAMAINLAND" &&
                verified.TryGetValue(InstitutionRegulatoryAttribute.LegalForm, out var legalForm) &&
                Normalize(legalForm) is "SACCOS" or "SAVINGSANDCREDITCOOPERATIVESOCIETY" or "SAVINGSANDCREDITCOOPERATIVESOCIETIES" &&
                verified.TryGetValue(InstitutionRegulatoryAttribute.RegulatoryTier, out var tier) &&
                Normalize(tier) is "TIER3" or "TIER3SACCOS";

            static string? ProfileValue(string? json, string key)
            {
                if (string.IsNullOrWhiteSpace(json)) return null;
                try
                {
                    using var doc = JsonDocument.Parse(json);
                    if (doc.RootElement.ValueKind != JsonValueKind.Object) return null;
                    foreach (var item in doc.RootElement.EnumerateObject())
                        if (string.Equals(item.Name, key, StringComparison.OrdinalIgnoreCase))
                            return item.Value.ValueKind switch
                            {
                                JsonValueKind.String => item.Value.GetString(),
                                JsonValueKind.Number => item.Value.ToString(),
                                JsonValueKind.True => "Yes",
                                JsonValueKind.False => "No",
                                _ => null
                            };
                }
                catch (JsonException) { }
                return null;
            }
            int? Age(string? value)
            {
                if (!DateOnly.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.None, out var dob) || dob > reportDate) return null;
                var years = reportDate.Year - dob.Year;
                return dob > reportDate.AddYears(-years) ? years - 1 : years;
            }

            try
            {
                var today = LoanDelinquencyService.EastAfricaToday(clock.GetUtcNow());
                var rows = loans.Select(loan =>
                {
                    clients.TryGetValue(loan.ClientId, out var client);
                    scheduleMap.TryGetValue(loan.Id, out var installments);
                    installments ??= Array.Empty<LoanScheduleInstallment>();
                    var hasSchedule = installments.Count > 0 || loan.DisbursedPrincipalMinorUnits == 0;
                    var holidayDates = holidays.Where(x => x.BranchId == null || x.BranchId == loan.BranchId)
                        .Select(x => x.HolidayDate).ToHashSet();
                    var delinquency = hasSchedule ? LoanDelinquencyService.Calculate(loan, installments, reportDate, holidayDates) : null;
                    var outstandingMinor = hasSchedule
                        ? installments.Sum(x => Math.Max(0, x.PrincipalDueMinorUnits - x.PrincipalPaidMinorUnits)) : (long?)null;
                    var dueMinor = hasSchedule ? installments.Where(x => x.DueDate <= reportDate).Sum(x =>
                        Math.Max(0, x.PrincipalDueMinorUnits - x.PrincipalPaidMinorUnits) +
                        Math.Max(0, x.InterestDueMinorUnits - x.InterestPaidMinorUnits)) : (long?)null;
                    var paidCount = reportDate < today || !hasSchedule ? (int?)null : installments.Count(x => x.DueDate <= reportDate &&
                        x.PrincipalPaidMinorUnits >= x.PrincipalDueMinorUnits && x.InterestPaidMinorUnits >= x.InterestDueMinorUnits &&
                        x.ChargesPaidMinorUnits >= x.ChargesDueMinorUnits && x.PenaltiesPaidMinorUnits >= x.PenaltiesDueMinorUnits);
                    var classification = applicableTier && hasSchedule
                        ? LoanRegulatoryClassificationService.Classify(installments, reportDate) : null;
                    var balanceTzs = outstandingMinor is { } amount ? amount / 100m : (decimal?)null;
                    var category = classification?.Category;
                    branches.TryGetValue(loan.BranchId ?? Guid.Empty, out var branch);
                    var policyName = client?.MembershipPolicyId is { } policyId && policies.TryGetValue(policyId, out var policy) ? policy.Name : null;
                    var groupName = client?.GroupId is { } groupId && groups.TryGetValue(groupId, out var group) ? group.Name : null;
                    decimal? CategoryAmount(string expected) => classification == null ? null :
                        category == expected ? balanceTzs : 0m;
                    return new
                    {
                        id = loan.Id,
                        clientName = client?.FullName ?? loan.MemberName,
                        accountNumber = loan.AccountNumber,
                        memberType = client?.ClientType,
                        group = groupName,
                        membershipPolicy = policyName,
                        creationDate = client?.JoinedAt,
                        disbursementDate = disbursementDates.GetValueOrDefault(loan.Id),
                        expiryDate = hasSchedule && installments.Count > 0 ? installments.Max(x => x.DueDate) : (DateOnly?)null,
                        gender = client == null ? null : ProfileValue(client.ProfileJson, "gender"),
                        age = client == null ? null : Age(ProfileValue(client.ProfileJson, "dateOfBirth")),
                        branch = branch?.Name,
                        branchId = loan.BranchId,
                        noOfDependent = client == null ? null : ProfileValue(client.ProfileJson, "numberOfDependents"),
                        isPersonWithDisability = client == null ? null : ProfileValue(client.ProfileJson, "personWithDisability"),
                        impairmentType = client == null ? null : ProfileValue(client.ProfileJson, "impairmentType"),
                        loanOfficer = loan.LoanOfficerName,
                        loanOfficerId = loan.LoanOfficerId == Guid.Empty ? (Guid?)null : loan.LoanOfficerId,
                        productId = loan.ProductId,
                        region = branch?.Region,
                        tenureType = loan.TenureUnit,
                        tenure = loan.Tenure,
                        overdueDays = delinquency?.DaysPastDue,
                        disbursedPrincipal = loan.DisbursedPrincipalMinorUnits / 100m,
                        outstandingPrincipal = balanceTzs,
                        installmentAmountDue = dueMinor is { } due ? due / 100m : (decimal?)null,
                        installmentsPaid = paidCount,
                        performing = CategoryAmount("Current"),
                        watch = CategoryAmount("Especially Mentioned"),
                        substandard = CategoryAmount("Substandard"),
                        doubtful = CategoryAmount("Doubtful"),
                        loss = CategoryAmount("Loss"),
                        total = balanceTzs,
                        classificationStatus = classification != null ? "Available: verified Mainland Tier 3 SACCOS rules"
                            : hasSchedule && !applicableTier ? "Unavailable: regulatory applicability is not confirmed"
                            : "Unavailable: loan schedule is missing"
                    };
                }).ToList();
                return Results.Ok(rows);
            }
            catch (InvalidOperationException error) { return Results.Conflict(new { message = error.Message }); }
        }).RequireAuthorization();
    }

    private static async Task<BranchScope?> ResolveScopeAsync(HttpContext context, UserManager<StaffUser> users,
        RoleGrantReader grants, CancellationToken cancellationToken)
    {
        if (context.User.Identity is not ClaimsIdentity { IsAuthenticated: true } identity ||
            !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId)) return null;
        var access = await grants.GetGrantsAsync(userId, "reports.view", cancellationToken);
        var user = await users.FindByIdAsync(userId.ToString());
        if (user is null || user.InstitutionId == Guid.Empty || access.Count == 0 ||
            access.Any(x => x.InstitutionId != user.InstitutionId)) return null;
        return BranchScope.From(user.InstitutionId, user.Id, access);
    }
}
