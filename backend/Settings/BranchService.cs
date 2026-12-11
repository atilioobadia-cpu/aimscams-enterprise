using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed record BranchScheduleInput(string? Day, bool? IsOpen, string? Open, string? Close);

public sealed record BranchSpecialDateInput(string? Date, string? Name, bool? IsClosed, string? Open, string? Close);

public sealed record BranchInput(
    string? Name,
    string? Code,
    string? AddressLine,
    string? Region,
    string? District,
    string? Ward,
    int? NumberOfEmployees,
    string? LedgerCode,
    bool? IsDefault,
    IReadOnlyList<BranchScheduleInput>? WeeklySchedule,
    IReadOnlyList<BranchSpecialDateInput>? SpecialDates);

public sealed record BranchScheduleView(string Day, bool IsOpen, string? Open, string? Close);

public sealed record BranchSpecialDateView(string Date, string Name, bool IsClosed, string? Open, string? Close);

public sealed record BranchView(
    Guid Id,
    string Name,
    string Code,
    string? Address,
    string RegionName,
    string? DistrictName,
    string? WardName,
    int NumberOfEmployees,
    string? LedgerCode,
    bool IsDefault,
    bool IsOpen,
    bool IsActive,
    string? ClosedOn,
    IReadOnlyList<BranchScheduleView> WeeklySchedule,
    IReadOnlyList<BranchSpecialDateView> SpecialDates);

public sealed class BranchValidationException(string message) : Exception(message);

public sealed class BranchConflictException(string message) : Exception(message);

/// <summary>
/// Branch rules captured from the live branch wizard on 2026-11-17: name is
/// 2-64 letters and spaces, code is optional (live rows have empty codes) and is
/// 2-15 alphanumeric characters when supplied, region and district are required,
/// an open day needs a closing time after its opening time, and a special date
/// overrides the weekly schedule.
/// </summary>
public sealed partial class BranchService(EnterpriseDbContext db, TimeProvider clock)
{
    private static readonly DayOfWeek[] Week =
    [
        DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday,
        DayOfWeek.Friday, DayOfWeek.Saturday, DayOfWeek.Sunday
    ];

    public async Task<IReadOnlyList<BranchView>> ListAsync(
        Guid institutionId, string? search, CancellationToken cancellationToken)
    {
        var query = db.Branches
            .AsNoTracking()
            .Include(branch => branch.WeeklySchedule)
            .Include(branch => branch.SpecialDates)
            .Where(branch => branch.InstitutionId == institutionId);

        var term = search?.Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(term))
        {
            query = query.Where(branch =>
                branch.Name.ToLower().Contains(term) ||
                branch.Code.ToLower().Contains(term) ||
                branch.Region.ToLower().Contains(term) ||
                (branch.District != null && branch.District.ToLower().Contains(term)) ||
                (branch.Ward != null && branch.Ward.ToLower().Contains(term)) ||
                (branch.AddressLine != null && branch.AddressLine.ToLower().Contains(term)));
        }

        var branches = await query
            .OrderByDescending(branch => branch.IsDefault)
            .ThenBy(branch => branch.Name)
            .ToListAsync(cancellationToken);

        return branches.Select(ToView).ToArray();
    }

    public async Task<BranchView?> GetAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var branch = await LoadAsync(institutionId, id, cancellationToken);
        return branch is null ? null : ToView(branch);
    }

    public async Task<BranchView> CreateAsync(
        Guid institutionId, BranchInput input, CancellationToken cancellationToken)
    {
        var name = ValidateName(input.Name);
        var code = ValidateCode(input.Code);
        var address = ValidateAddress(input.AddressLine);
        var region = ValidateRegion(input.Region, "Region");
        var district = ValidateRegion(input.District, "District");
        var ward = ValidateOptionalText(input.Ward, "Ward", 64);
        var employees = ValidateEmployees(input.NumberOfEmployees);
        var schedule = ValidateSchedule(input.WeeklySchedule);
        var specialDates = ValidateSpecialDates(input.SpecialDates);

        await EnsureUniqueAsync(institutionId, name, code, null, cancellationToken);

        var makeDefault = await db.Branches
            .Where(branch => branch.InstitutionId == institutionId)
            .OrderByDescending(branch => branch.IsDefault)
            .Select(branch => branch.IsDefault)
            .FirstOrDefaultAsync(cancellationToken) != true || input.IsDefault == true;

        if (makeDefault)
        {
            var current = await db.Branches
                .Where(branch => branch.InstitutionId == institutionId && branch.IsDefault)
                .ToListAsync(cancellationToken);
            foreach (var branch in current)
            {
                branch.IsDefault = false;
            }
        }

        var now = clock.GetUtcNow();
        var entity = new Branch
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = name,
            Code = code,
            AddressLine = address,
            Region = region,
            District = district,
            Ward = ward,
            NumberOfEmployees = employees,
            LedgerCode = NormaliseOptional(input.LedgerCode, 64),
            IsDefault = makeDefault,
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now,
            WeeklySchedule = schedule.Select(day => new BranchScheduleDay
            {
                Id = Guid.NewGuid(),
                Day = day.Day,
                IsOpen = day.IsOpen,
                OpenMinute = day.OpenMinute,
                CloseMinute = day.CloseMinute
            }).ToList(),
            SpecialDates = specialDates.Select(date => new BranchSpecialDate
            {
                Id = Guid.NewGuid(),
                Date = date.Date,
                Name = date.Name,
                IsClosed = date.IsClosed,
                OpenMinute = date.OpenMinute,
                CloseMinute = date.CloseMinute
            }).ToList()
        };

        db.Branches.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        return ToView(entity);
    }

    public async Task<BranchView?> UpdateAsync(
        Guid institutionId, Guid id, BranchInput input, CancellationToken cancellationToken)
    {
        var branch = await LoadAsync(institutionId, id, cancellationToken);
        if (branch is null)
        {
            return null;
        }

        var name = input.Name is null ? branch.Name : ValidateName(input.Name);
        var code = input.Code is null ? branch.Code : ValidateCode(input.Code);
        await EnsureUniqueAsync(institutionId, name, code, id, cancellationToken);

        var nextDefault = input.IsDefault ?? branch.IsDefault;
        if (branch.IsDefault && !nextDefault)
        {
            throw new BranchValidationException("Promote another branch before removing the default flag.");
        }
        if (nextDefault && !branch.IsActive)
        {
            throw new BranchValidationException("The default branch must stay active.");
        }

        if (input.Name is not null) branch.Name = name;
        if (input.Code is not null) branch.Code = code;
        if (input.AddressLine is not null) branch.AddressLine = ValidateAddress(input.AddressLine);
        if (input.Region is not null) branch.Region = ValidateRegion(input.Region, "Region");
        if (input.District is not null) branch.District = ValidateRegion(input.District, "District");
        if (input.Ward is not null) branch.Ward = ValidateOptionalText(input.Ward, "Ward", 64);
        if (input.NumberOfEmployees is not null) branch.NumberOfEmployees = ValidateEmployees(input.NumberOfEmployees);
        if (input.LedgerCode is not null) branch.LedgerCode = NormaliseOptional(input.LedgerCode, 64);

        if (nextDefault && !branch.IsDefault)
        {
            var current = await db.Branches
                .Where(other => other.InstitutionId == institutionId && other.IsDefault)
                .ToListAsync(cancellationToken);
            foreach (var other in current)
            {
                other.IsDefault = false;
            }
        }
        branch.IsDefault = nextDefault;

        if (input.WeeklySchedule is not null)
        {
            ReconcileSchedule(branch, ValidateSchedule(input.WeeklySchedule));
        }

        if (input.SpecialDates is not null)
        {
            ReconcileSpecialDates(branch, ValidateSpecialDates(input.SpecialDates));
        }

        branch.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        return ToView(branch);
    }

    private void ReconcileSchedule(Branch branch, IReadOnlyList<ValidatedScheduleDay> schedule)
    {
        var existing = branch.WeeklySchedule.ToDictionary(row => row.Day);
        foreach (var day in schedule)
        {
            if (existing.TryGetValue(day.Day, out var row))
            {
                row.IsOpen = day.IsOpen;
                row.OpenMinute = day.OpenMinute;
                row.CloseMinute = day.CloseMinute;
                continue;
            }

            var added = new BranchScheduleDay
            {
                Id = Guid.NewGuid(),
                BranchId = branch.Id,
                Day = day.Day,
                IsOpen = day.IsOpen,
                OpenMinute = day.OpenMinute,
                CloseMinute = day.CloseMinute,
            };
            db.BranchScheduleDays.Add(added);
            branch.WeeklySchedule.Add(added);
        }

        var keptDays = schedule.Select(day => day.Day).ToHashSet();
        var stale = branch.WeeklySchedule.Where(row => !keptDays.Contains(row.Day)).ToList();
        db.BranchScheduleDays.RemoveRange(stale);
        foreach (var row in stale)
        {
            branch.WeeklySchedule.Remove(row);
        }
    }

    private void ReconcileSpecialDates(Branch branch, IReadOnlyList<ValidatedSpecialDate> specialDates)
    {
        var existing = branch.SpecialDates.ToDictionary(row => row.Date);
        foreach (var date in specialDates)
        {
            if (existing.TryGetValue(date.Date, out var row))
            {
                row.Name = date.Name;
                row.IsClosed = date.IsClosed;
                row.OpenMinute = date.OpenMinute;
                row.CloseMinute = date.CloseMinute;
                continue;
            }

            var added = new BranchSpecialDate
            {
                Id = Guid.NewGuid(),
                BranchId = branch.Id,
                Date = date.Date,
                Name = date.Name,
                IsClosed = date.IsClosed,
                OpenMinute = date.OpenMinute,
                CloseMinute = date.CloseMinute,
            };
            db.BranchSpecialDates.Add(added);
            branch.SpecialDates.Add(added);
        }

        var keptDates = specialDates.Select(date => date.Date).ToHashSet();
        var stale = branch.SpecialDates.Where(row => !keptDates.Contains(row.Date)).ToList();
        db.BranchSpecialDates.RemoveRange(stale);
        foreach (var row in stale)
        {
            branch.SpecialDates.Remove(row);
        }
    }

    private Task<Branch?> LoadAsync(Guid institutionId, Guid id, CancellationToken cancellationToken) =>
        db.Branches
            .Include(branch => branch.WeeklySchedule)
            .Include(branch => branch.SpecialDates)
            .SingleOrDefaultAsync(branch => branch.Id == id && branch.InstitutionId == institutionId, cancellationToken);

    private async Task EnsureUniqueAsync(
        Guid institutionId, string name, string code, Guid? excludeId, CancellationToken cancellationToken)
    {
        var lowerName = name.ToLowerInvariant();
        var candidates = db.Branches.Where(branch => branch.InstitutionId == institutionId);
        if (excludeId is { } excluded)
        {
            candidates = candidates.Where(branch => branch.Id != excluded);
        }
        var clash = await candidates
            .Where(branch => branch.Name.ToLower() == lowerName || (code != "" && branch.Code.ToLower() == code.ToLowerInvariant()))
            .Select(branch => new { branch.Name, branch.Code })
            .FirstOrDefaultAsync(cancellationToken);

        if (clash is null)
        {
            return;
        }

        if (clash.Name.ToLowerInvariant() == lowerName)
        {
            throw new BranchConflictException("A branch with that name already exists.");
        }
        throw new BranchConflictException("A branch with that code already exists.");
    }

    private BranchView ToView(Branch branch)
    {
        var local = clock.GetLocalNow();
        var today = DateOnly.FromDateTime(local.DateTime);
        var special = branch.SpecialDates.FirstOrDefault(date => date.Date == today);
        var scheduled = branch.WeeklySchedule.FirstOrDefault(day => day.Day == today.DayOfWeek);
        var minute = local.Hour * 60 + local.Minute;

        var isOpen = branch.IsActive && special switch
        {
            { IsClosed: true } => false,
            { } exception => exception.OpenMinute is { } opens && exception.CloseMinute is { } closes
                && minute >= opens && minute < closes,
            null => scheduled is { IsOpen: true } && minute >= scheduled.OpenMinute && minute < scheduled.CloseMinute
        };

        return new BranchView(
            branch.Id,
            branch.Name,
            branch.Code,
            branch.AddressLine,
            branch.Region,
            branch.District,
            branch.Ward,
            branch.NumberOfEmployees,
            branch.LedgerCode,
            branch.IsDefault,
            isOpen,
            branch.IsActive,
            branch.ClosedOn?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            Week.Select(day =>
            {
                var entry = branch.WeeklySchedule.FirstOrDefault(row => row.Day == day);
                return entry is null
                    ? new BranchScheduleView(day.ToString(), false, null, null)
                    : new BranchScheduleView(
                        day.ToString(),
                        entry.IsOpen,
                        entry.IsOpen ? FormatMinute(entry.OpenMinute) : null,
                        entry.IsOpen ? FormatMinute(entry.CloseMinute) : null);
            }).ToArray(),
            branch.SpecialDates
                .OrderBy(date => date.Date)
                .Select(date => new BranchSpecialDateView(
                    date.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    date.Name,
                    date.IsClosed,
                    date.IsClosed ? null : date.OpenMinute is { } open ? FormatMinute(open) : null,
                    date.IsClosed ? null : date.CloseMinute is { } close ? FormatMinute(close) : null))
                .ToArray());
    }

    private static string ValidateName(string? value)
    {
        var name = value?.Trim() ?? "";
        if (name.Length is < 2 or > 64)
        {
            throw new BranchValidationException("Branch name must be between 2 and 64 characters.");
        }
        if (!LettersOnly().IsMatch(name))
        {
            throw new BranchValidationException("Branch name can contain letters and spaces only.");
        }
        return name;
    }

    private static string ValidateCode(string? value)
    {
        var code = value?.Trim().ToUpperInvariant() ?? "";
        if (code.Length == 0)
        {
            return "";
        }
        if (code.Length is < 2 or > 15)
        {
            throw new BranchValidationException("Branch code must be between 2 and 15 characters.");
        }
        if (!CodeCharacters().IsMatch(code))
        {
            throw new BranchValidationException("Branch code can contain letters, digits and spaces only.");
        }
        return code;
    }

    private static string? ValidateAddress(string? value)
    {
        var address = value?.Trim();
        if (string.IsNullOrEmpty(address))
        {
            return null;
        }
        if (address.Length is < 2 or > 256)
        {
            throw new BranchValidationException("Branch address must be between 2 and 256 characters.");
        }
        return address;
    }

    private static string ValidateRegion(string? value, string label)
    {
        var text = value?.Trim() ?? "";
        if (text.Length is < 2 or > 64)
        {
            throw new BranchValidationException($"{label} is required and must be at most 64 characters.");
        }
        return text;
    }

    private static string? ValidateOptionalText(string? value, string label, int maxLength)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return null;
        }
        if (text.Length > maxLength)
        {
            throw new BranchValidationException($"{label} must be at most {maxLength} characters.");
        }
        return text;
    }

    private static int ValidateEmployees(int? value)
    {
        var employees = value ?? 0;
        if (employees is < 0 or > 999_999_999)
        {
            throw new BranchValidationException("Number of employees must be between 0 and 999,999,999.");
        }
        return employees;
    }

    private static IReadOnlyList<ValidatedScheduleDay> ValidateSchedule(IReadOnlyList<BranchScheduleInput>? rows)
    {
        if (rows is null)
        {
            return Week.Select(day => new ValidatedScheduleDay(
                day,
                day != DayOfWeek.Sunday,
                day == DayOfWeek.Sunday ? 0 : 8 * 60,
                day == DayOfWeek.Sunday ? 0 : 17 * 60)).ToArray();
        }

        if (rows.Count != 7)
        {
            throw new BranchValidationException("The weekly schedule must contain seven days.");
        }

        var days = new List<ValidatedScheduleDay>();
        foreach (var row in rows)
        {
            if (!Enum.TryParse<DayOfWeek>(row.Day, true, out var day) || !Week.Contains(day))
            {
                throw new BranchValidationException("Each schedule row must name a weekday.");
            }
            if (days.Any(existing => existing.Day == day))
            {
                throw new BranchValidationException("Each weekday can appear only once in the schedule.");
            }

            var isOpen = row.IsOpen ?? false;
            var opens = isOpen ? ParseMinute(row.Open, "Opening time") : 0;
            var closes = isOpen ? ParseMinute(row.Close, "Closing time") : 0;
            if (isOpen && closes <= opens)
            {
                throw new BranchValidationException("Closing time must be after opening time.");
            }
            days.Add(new ValidatedScheduleDay(day, isOpen, opens, closes));
        }

        return days.OrderBy(entry => Array.IndexOf(Week, entry.Day)).ToArray();
    }

    private static IReadOnlyList<ValidatedSpecialDate> ValidateSpecialDates(
        IReadOnlyList<BranchSpecialDateInput>? rows)
    {
        if (rows is null)
        {
            return [];
        }

        var dates = new List<ValidatedSpecialDate>();
        foreach (var row in rows)
        {
            if (!DateOnly.TryParseExact(row.Date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            {
                throw new BranchValidationException("Each special date needs a valid date.");
            }
            if (dates.Any(existing => existing.Date == date))
            {
                throw new BranchValidationException("Each special date can appear only once.");
            }

            var name = row.Name?.Trim() ?? "";
            if (name.Length is < 1 or > 64)
            {
                throw new BranchValidationException("Each special date needs a name of at most 64 characters.");
            }

            var isClosed = row.IsClosed ?? false;
            int? opens = null;
            int? closes = null;
            if (!isClosed)
            {
                opens = ParseMinute(row.Open, "Opening time");
                closes = ParseMinute(row.Close, "Closing time");
                if (closes <= opens)
                {
                    throw new BranchValidationException("Closing time must be after opening time.");
                }
            }

            dates.Add(new ValidatedSpecialDate(date, name, isClosed, opens, closes));
        }

        return dates.OrderBy(entry => entry.Date).ToArray();
    }

    private static int ParseMinute(string? value, string label)
    {
        if (!TimeOnly.TryParseExact(value, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var time))
        {
            throw new BranchValidationException($"{label} must use the HH:mm format.");
        }
        return time.Hour * 60 + time.Minute;
    }

    private static string FormatMinute(int minute) =>
        $"{minute / 60:00}:{minute % 60:00}";

    private static string? NormaliseOptional(string? value, int maxLength)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return null;
        }
        if (text.Length > maxLength)
        {
            throw new BranchValidationException($"Value must be at most {maxLength} characters.");
        }
        return text;
    }

    [GeneratedRegex(@"^[\p{L} ]+$")]
    private static partial Regex LettersOnly();

    [GeneratedRegex(@"^[A-Za-z0-9 ]+$")]
    private static partial Regex CodeCharacters();

    private sealed record ValidatedScheduleDay(DayOfWeek Day, bool IsOpen, int OpenMinute, int CloseMinute);

    private sealed record ValidatedSpecialDate(
        DateOnly Date, string Name, bool IsClosed, int? OpenMinute, int? CloseMinute);

    public async Task<bool> DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var branch = await db.Branches
            .Include(item => item.WeeklySchedule)
            .Include(item => item.SpecialDates)
            .FirstOrDefaultAsync(item => item.InstitutionId == institutionId && item.Id == id, cancellationToken);
        if (branch is null) return false;
        if (branch.IsDefault)
            throw new BranchConflictException("The default branch cannot be deleted.");

        var inUse =
            await db.Clients.AnyAsync(item => item.InstitutionId == institutionId && item.BranchId == id, cancellationToken) ||
            await db.Loans.AnyAsync(item => item.InstitutionId == institutionId && item.BranchId == id, cancellationToken) ||
            await db.UserBranchAccesses.AnyAsync(item => item.BranchId == id, cancellationToken) ||
            await db.TellerInfos.AnyAsync(item => item.BranchId == id, cancellationToken);
        if (inUse)
            throw new BranchConflictException("This branch is assigned to users, tellers, clients, or loans and cannot be deleted.");

        db.Branches.Remove(branch);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
