using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record CreateFinancialYearInput(
    string? Label,
    string? Prefix,
    DateOnly FyStart,
    DateOnly FyEnd,
    bool IsActive);

public sealed record UpdateFinancialYearInput(
    string? Label,
    string? Prefix);

public sealed class FinancialYearService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<FinancialYear>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.FinancialYears
            .AsNoTracking()
            .Where(fy => fy.InstitutionId == institutionId)
            .OrderByDescending(fy => fy.FyStart)
            .ToListAsync(cancellationToken);
    }

    public async Task<FinancialYear> CreateAsync(
        Guid institutionId, CreateFinancialYearInput input, CancellationToken cancellationToken)
    {
        var label = input.Label?.Trim() ?? "";
        var prefix = input.Prefix?.Trim();

        if (label.Length is < 1 or > 64)
            throw new ArgumentException("Financial year label must be between 1 and 64 characters.");
        if (input.FyStart > input.FyEnd)
            throw new ArgumentException("Financial year end must be on or after its start date.");
        if (prefix?.Length > 32)
            throw new ArgumentException("Prefix cannot exceed 32 characters.");
        if (await db.FinancialYears.AnyAsync(fy =>
                fy.InstitutionId == institutionId && fy.Label == label,
                cancellationToken))
            throw new InvalidOperationException("A financial year with this label already exists.");

        var now = DateTimeOffset.UtcNow;
        var year = new FinancialYear
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Label = label,
            Prefix = string.IsNullOrWhiteSpace(prefix) ? null : prefix,
            FyStart = input.FyStart,
            FyEnd = input.FyEnd,
            IsActive = input.IsActive,
            IsClosed = false,
            AccountLocked = false,
            CreatedAt = now,
            UpdatedAt = now,
        };
        db.FinancialYears.Add(year);
        await db.SaveChangesAsync(cancellationToken);
        return year;
    }

    public async Task<FinancialYear?> UpdateAsync(
        Guid institutionId, Guid id, UpdateFinancialYearInput input, CancellationToken cancellationToken)
    {
        var year = await db.FinancialYears
            .SingleOrDefaultAsync(fy => fy.InstitutionId == institutionId && fy.Id == id, cancellationToken);
        if (year is null) return null;

        var label = input.Label?.Trim() ?? "";
        var prefix = input.Prefix?.Trim();

        if (label.Length is < 1 or > 64)
            throw new ArgumentException("Financial year label must be between 1 and 64 characters.");
        if (prefix?.Length > 32)
            throw new ArgumentException("Prefix cannot exceed 32 characters.");
        if (await db.FinancialYears.AnyAsync(fy =>
                fy.InstitutionId == institutionId && fy.Id != id && fy.Label == label,
                cancellationToken))
            throw new InvalidOperationException("A financial year with this label already exists.");

        year.Label = label;
        year.Prefix = string.IsNullOrWhiteSpace(prefix) ? null : prefix;
        year.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
        return year;
    }
}
