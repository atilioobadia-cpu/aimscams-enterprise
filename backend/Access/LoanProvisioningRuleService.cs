using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanProvisioningRuleService(EnterpriseDbContext db, TimeProvider clock)
{
    public static LoanProvisioningCriterion? MatchDays(
        LoanProvisioningRule rule, int daysPastDue)
    {
        var matches = rule.Criteria.Where(item =>
            daysPastDue >= item.DaysFrom && (item.DaysTo is null || daysPastDue <= item.DaysTo.Value))
            .Take(2).ToArray();
        return matches.Length == 1 ? matches[0] : null;
    }

    public static long CalculateTargetMinorUnits(string? measurementBasis, long scheduledPrincipalOutstandingMinorUnits, int rateBasisPoints)
    {
        if (!string.Equals(measurementBasis, "SCHEDULED_PRINCIPAL_OUTSTANDING", StringComparison.Ordinal))
            throw new InvalidOperationException("The saved provisioning measurement basis is missing or unsupported.");
        if (scheduledPrincipalOutstandingMinorUnits < 0 || rateBasisPoints is < 0 or > 10000)
            throw new ArgumentOutOfRangeException(nameof(rateBasisPoints));
        return decimal.ToInt64(decimal.Round(
            (decimal)scheduledPrincipalOutstandingMinorUnits * rateBasisPoints / 10000m,
            0, MidpointRounding.AwayFromZero));
    }

    public async Task<IReadOnlyList<LoanProvisioningRule>> ListAsync(
        Guid institutionId, CancellationToken cancellationToken) =>
        await db.LoanProvisioningRules.AsNoTracking()
            .Where(rule => rule.InstitutionId == institutionId)
            .Include(rule => rule.Criteria)
            .OrderBy(rule => rule.Name)
            .ToListAsync(cancellationToken);

    public async Task<LoanProvisioningRule> CreateAsync(
        Guid institutionId, Guid actorUserId, LoanProvisioningRuleInput input,
        CancellationToken cancellationToken)
    {
        await ValidateAsync(institutionId, input, null, cancellationToken);
        var now = clock.GetUtcNow();
        var rule = new LoanProvisioningRule
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Code = input.Code.Trim().ToUpperInvariant(),
            Name = input.Name.Trim(),
            Status = input.Status.Trim().ToUpperInvariant(),
            Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim(),
            MeasurementBasis = input.MeasurementBasis?.Trim(),
            CreatedAt = now,
            UpdatedAt = now,
            Criteria = input.Criteria.Select(item => ToCriterion(institutionId, item)).ToList()
        };
        db.LoanProvisioningRules.Add(rule);
        db.AuditEvents.Add(AuditEvent.Record(institutionId, actorUserId,
            "loan-provision-rule-created", "success", "loan-provisioning-service", now,
            "LoanProvisioningRule", rule.Id.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return rule;
    }

    public async Task<LoanProvisioningRule?> UpdateAsync(
        Guid institutionId, Guid actorUserId, Guid id, LoanProvisioningRuleInput input,
        CancellationToken cancellationToken)
    {
        var rule = await db.LoanProvisioningRules.Include(item => item.Criteria)
            .SingleOrDefaultAsync(item => item.Id == id && item.InstitutionId == institutionId, cancellationToken);
        if (rule is null) return null;
        await ValidateAsync(institutionId, input, id, cancellationToken);
        var now = clock.GetUtcNow();
        db.LoanProvisioningCriteria.RemoveRange(rule.Criteria);
        rule.Code = input.Code.Trim().ToUpperInvariant();
        rule.Name = input.Name.Trim();
        rule.Status = input.Status.Trim().ToUpperInvariant();
        rule.Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim();
        rule.MeasurementBasis = input.MeasurementBasis?.Trim();
        rule.UpdatedAt = now;
        rule.Criteria = input.Criteria.Select(item => ToCriterion(institutionId, item)).ToList();
        db.AuditEvents.Add(AuditEvent.Record(institutionId, actorUserId,
            "loan-provision-rule-updated", "success", "loan-provisioning-service", now,
            "LoanProvisioningRule", rule.Id.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return rule;
    }

    private async Task ValidateAsync(
        Guid institutionId, LoanProvisioningRuleInput input, Guid? exceptId,
        CancellationToken cancellationToken)
    {
        var code = input.Code?.Trim() ?? "";
        var name = input.Name?.Trim() ?? "";
        if (code.Length is 0 or > 64 || name.Length is 0 or > 128 || input.Description?.Length > 512)
            throw new ArgumentException("Enter a rule code and name within the allowed lengths.");
        var status = input.Status?.Trim().ToUpperInvariant();
        if (status is not ("ACTIVE" or "INACTIVE"))
            throw new ArgumentException("Provisioning rule status must be Active or Inactive.");
        if (string.IsNullOrWhiteSpace(input.MeasurementBasis) || input.MeasurementBasis.Trim().Length > 64)
            throw new ArgumentException("Enter the approved provisioning measurement basis for this rule.");
        if (input.Criteria is null || input.Criteria.Count == 0)
            throw new ArgumentException("Add at least one approved provisioning category.");
        if (await db.LoanProvisioningRules.AnyAsync(rule => rule.InstitutionId == institutionId &&
                rule.Code == code.ToUpperInvariant() && rule.Id != exceptId, cancellationToken))
            throw new ArgumentException("A provisioning rule with this code already exists.");

        var criteria = input.Criteria.OrderBy(item => item.DaysFrom).ToList();
        var categories = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var index = 0; index < criteria.Count; index++)
        {
            var item = criteria[index];
            var category = item.Category?.Trim() ?? "";
            if (category.Length is 0 or > 64 || !categories.Add(category))
                throw new ArgumentException("Every provisioning category must have a unique name.");
            if (item.DaysFrom < 0 || item.DaysTo is { } to && to < item.DaysFrom ||
                item.RateBasisPoints is < 0 or > 10000)
                throw new ArgumentException("Provisioning days or percentage is outside its supported range.");
            if (item.LiabilityLedgerId == Guid.Empty || item.ExpenseLedgerId == Guid.Empty || item.IncomeLedgerId == Guid.Empty)
                throw new ArgumentException("Select the existing liability, expense and income ledgers for each category.");
            if (index > 0)
            {
                var previous = criteria[index - 1];
                if (previous.DaysTo is null || item.DaysFrom <= previous.DaysTo.Value)
                    throw new ArgumentException("Provisioning day ranges cannot overlap or leave an unbounded range before another category.");
            }
        }

        var ledgerIds = criteria.SelectMany(item => new[]
            { item.LiabilityLedgerId, item.ExpenseLedgerId, item.IncomeLedgerId }).Distinct().ToArray();
        var activeLedgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                                   join coaGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals coaGroup.Id
                                   where ledger.InstitutionId == institutionId && ledger.IsActive &&
                                         coaGroup.InstitutionId == institutionId && coaGroup.IsActive && ledgerIds.Contains(ledger.Id)
                                   select new { ledger.Id, coaGroup.GroupType })
            .ToDictionaryAsync(item => item.Id, item => item.GroupType, cancellationToken);
        if (activeLedgers.Count != ledgerIds.Length)
            throw new ArgumentException("Every category must reference active ledgers from this institution's existing chart of accounts.");
        foreach (var item in criteria)
        {
            if (!CoaGroupTypes.Matches(activeLedgers[item.LiabilityLedgerId], CoaAccountClass.Liability) ||
                !CoaGroupTypes.Matches(activeLedgers[item.ExpenseLedgerId], CoaAccountClass.Expense) ||
                !CoaGroupTypes.Matches(activeLedgers[item.IncomeLedgerId], CoaAccountClass.Income))
                throw new ArgumentException("Provision liability, expense and recovery income ledgers must match their COA group types.");
        }
    }

    private static LoanProvisioningCriterion ToCriterion(Guid institutionId, LoanProvisioningCriterionInput input) => new()
    {
        Id = Guid.NewGuid(),
        InstitutionId = institutionId,
        Category = input.Category.Trim(),
        DaysFrom = input.DaysFrom,
        DaysTo = input.DaysTo,
        RateBasisPoints = input.RateBasisPoints,
        LiabilityLedgerId = input.LiabilityLedgerId,
        ExpenseLedgerId = input.ExpenseLedgerId,
        IncomeLedgerId = input.IncomeLedgerId
    };
}
