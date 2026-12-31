using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Text.Json;

namespace Aimscams.Enterprise.Api.Access;

public sealed class CollectionsService(EnterpriseDbContext db, OutboxService outbox, TimeProvider clock)
{
    private static readonly string[] ExcludedLoanStatuses =
    [
        "NEW", "PENDING", "REJECTED", "CANCELLED", "CLOSED", "PAID OFF", "PAID_OFF", "WRITTEN OFF", "WRITTEN_OFF",
    ];

    public async Task<CollectionsSummaryView> GetSummaryAsync(BranchScope scope, CancellationToken cancellationToken)
    {
        var openCases = await FilterByBranch(db.CollectionCases.AsNoTracking()
            .Where(c => c.InstitutionId == scope.InstitutionId), scope)
            .ToListAsync(cancellationToken);

        var activeCases = openCases.Where(c => CollectionCaseStatuses.Active.Contains(c.Status)).ToList();
        var activeCaseIds = activeCases.Select(c => c.Id).ToHashSet();

        var promises = await db.CollectionPromisesToPay.AsNoTracking()
            .Where(p => p.InstitutionId == scope.InstitutionId &&
                        openCases.Select(c => c.Id).Contains(p.CollectionCaseId))
            .ToListAsync(cancellationToken);

        var bucketOrder = new[] { "CURRENT", "1-30", "31-60", "61-90", "91+" };
        var agingBuckets = bucketOrder
            .Select(bucket =>
            {
                var matching = activeCases.Where(c => c.AgingBucket == bucket).ToList();
                return new CollectionsAgingCount(bucket, matching.Count, matching.Sum(c => c.OverdueAmountMinorUnits));
            })
            .ToList();

        var loans = await FilterLoansByBranch(db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId), scope)
            .OrderByDescending(l => l.OverdueDays)
            .ThenBy(l => l.AccountNumber)
            .ToListAsync(cancellationToken);

        var eligibleLoans = loans
            .Where(l => !ExcludedLoanStatuses.Contains((l.Status ?? "").Trim().ToUpperInvariant()))
            .ToList();
        var eligibleLoanIds = eligibleLoans.Select(l => l.Id).ToList();

        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(s => s.InstitutionId == scope.InstitutionId && eligibleLoanIds.Contains(s.LoanAccountId))
            .ToListAsync(cancellationToken);
        var schedulesByLoan = schedules.GroupBy(s => s.LoanAccountId)
            .ToDictionary(g => g.Key, g => (IReadOnlyCollection<LoanScheduleInstallment>)g.ToList());

        var today = LoanDelinquencyService.EastAfricaToday(clock.GetUtcNow());
        var openLoanIds = activeCases.Select(c => c.LoanAccountId).ToHashSet();

        var loanOptions = eligibleLoans
            .Select(l =>
            {
                var (dpd, overdue, _) = ComputeDelinquency(l, schedulesByLoan.GetValueOrDefault(l.Id) ?? [], today);
                return new CollectionLoanOption(
                    l.Id,
                    l.AccountNumber,
                    l.MemberName,
                    l.Status,
                    dpd,
                    overdue,
                    openLoanIds.Contains(l.Id));
            })
            .ToList();

        return new CollectionsSummaryView(
            OpenCases: activeCases.Count,
            EscalatedOrCriticalCases: activeCases.Count(c =>
                c.Status == CollectionCaseStatuses.Escalated || c.Priority == CollectionCasePriorities.Critical),
            PendingPromises: promises.Count(p =>
                activeCaseIds.Contains(p.CollectionCaseId) && p.Status == PromiseToPayStatuses.Pending),
            BrokenPromises: promises.Count(p => p.Status == PromiseToPayStatuses.Broken),
            TotalOverdueMinorUnits: activeCases.Sum(c => c.OverdueAmountMinorUnits),
            AgingBuckets: agingBuckets,
            EligibleLoans: loanOptions);
    }

    public async Task<IReadOnlyList<CollectionCaseListItem>> ListCasesAsync(
        BranchScope scope,
        string? status,
        string? priority,
        CancellationToken cancellationToken)
    {
        var query = FilterByBranch(db.CollectionCases.AsNoTracking()
            .Where(c => c.InstitutionId == scope.InstitutionId), scope);

        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var normalizedStatus = status.Trim().ToUpperInvariant();
            query = normalizedStatus == "ACTIVE"
                ? query.Where(c => c.Status == CollectionCaseStatuses.Open ||
                                   c.Status == CollectionCaseStatuses.InProgress ||
                                   c.Status == CollectionCaseStatuses.PromiseToPay ||
                                   c.Status == CollectionCaseStatuses.Escalated)
                : query.Where(c => c.Status == normalizedStatus);
        }

        if (!string.IsNullOrWhiteSpace(priority) && !string.Equals(priority, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var normalizedPriority = priority.Trim().ToUpperInvariant();
            query = query.Where(c => c.Priority == normalizedPriority);
        }

        var cases = await query
            .OrderByDescending(c => c.DaysPastDue)
            .ThenByDescending(c => c.OpenedAt)
            .ToListAsync(cancellationToken);

        return await HydrateCaseListAsync(scope.InstitutionId, cases, cancellationToken);
    }

    public async Task<CollectionsOpResult<SyncDelinquentCasesResult>> SyncDelinquentCasesAsync(
        BranchScope scope,
        int minDaysPastDue,
        CancellationToken cancellationToken)
    {
        var threshold = Math.Max(1, minDaysPastDue);
        var now = clock.GetUtcNow();
        var today = LoanDelinquencyService.EastAfricaToday(now);

        var loans = (await FilterLoansByBranch(db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId), scope)
            .ToListAsync(cancellationToken))
            .Where(l => !ExcludedLoanStatuses.Contains((l.Status ?? "").Trim().ToUpperInvariant()))
            .ToList();

        var loanIds = loans.Select(l => l.Id).ToList();
        var schedulesByLoan = (await db.LoanScheduleInstallments.AsNoTracking()
            .Where(s => s.InstitutionId == scope.InstitutionId && loanIds.Contains(s.LoanAccountId))
            .ToListAsync(cancellationToken))
            .GroupBy(s => s.LoanAccountId)
            .ToDictionary(g => g.Key, g => (IReadOnlyCollection<LoanScheduleInstallment>)g.ToList());

        var existingCases = await db.CollectionCases
            .Where(c => c.InstitutionId == scope.InstitutionId &&
                        (c.Status == CollectionCaseStatuses.Open ||
                         c.Status == CollectionCaseStatuses.InProgress ||
                         c.Status == CollectionCaseStatuses.PromiseToPay ||
                         c.Status == CollectionCaseStatuses.Escalated))
            .ToListAsync(cancellationToken);
        var openByLoan = existingCases.ToDictionary(c => c.LoanAccountId);

        var nextSeq = await GetNextCaseSequenceAsync(scope.InstitutionId, cancellationToken);
        var opened = 0;
        var refreshed = 0;

        foreach (var loan in loans)
        {
            var (dpd, overdue, bucket) = ComputeDelinquency(loan, schedulesByLoan.GetValueOrDefault(loan.Id) ?? [], today);
            if (openByLoan.TryGetValue(loan.Id, out var existing))
            {
                if (existing.DaysPastDue != dpd || existing.OverdueAmountMinorUnits != overdue || existing.AgingBucket != bucket)
                {
                    existing.DaysPastDue = dpd;
                    existing.OverdueAmountMinorUnits = overdue;
                    existing.AgingBucket = bucket;
                    existing.Priority = DerivePriority(dpd);
                    existing.UpdatedAt = now;
                    refreshed++;
                }
                continue;
            }

            if (dpd < threshold) continue;

            var item = new CollectionCase
            {
                Id = Guid.NewGuid(),
                InstitutionId = scope.InstitutionId,
                BranchId = loan.BranchId,
                LoanAccountId = loan.Id,
                ClientId = loan.ClientId,
                CaseNumber = $"COL-{nextSeq++:D6}",
                Status = CollectionCaseStatuses.Open,
                Priority = DerivePriority(dpd),
                AgingBucket = bucket,
                DaysPastDue = dpd,
                OverdueAmountMinorUnits = overdue,
                AssignedOfficerId = loan.LoanOfficerId == Guid.Empty ? null : loan.LoanOfficerId,
                AssignedOfficerName = string.IsNullOrWhiteSpace(loan.LoanOfficerName) ? null : loan.LoanOfficerName,
                NextFollowUpDate = today.AddDays(1),
                Summary = $"Auto-opened during delinquency sync ({dpd} DPD).",
                OpenedAt = now,
                CreatedByUserId = scope.UserId,
                UpdatedAt = now,
            };
            db.CollectionCases.Add(item);
            db.CollectionActivityLogs.Add(new CollectionActivityLog
            {
                Id = Guid.NewGuid(),
                InstitutionId = scope.InstitutionId,
                CollectionCaseId = item.Id,
                Channel = CollectionChannels.Note,
                Outcome = CollectionOutcomes.Note,
                Notes = item.Summary ?? "Collection case opened.",
                NextActionDate = item.NextFollowUpDate,
                ActorUserId = scope.UserId,
                ActorName = await ResolveActorNameAsync(scope.UserId, cancellationToken),
                LoggedAt = now,
            });
            openByLoan[loan.Id] = item;
            opened++;
        }

        var scopeCaseIds = FilterByBranch(db.CollectionCases.AsNoTracking()
            .Where(c => c.InstitutionId == scope.InstitutionId), scope)
            .Select(c => c.Id)
            .ToHashSet();

        var overduePromises = await db.CollectionPromisesToPay
            .Where(p => p.InstitutionId == scope.InstitutionId &&
                        p.Status == PromiseToPayStatuses.Pending &&
                        p.PromisedDate < today)
            .ToListAsync(cancellationToken);

        var brokenCount = 0;
        var actorName = await ResolveActorNameAsync(scope.UserId, cancellationToken);
        foreach (var promise in overduePromises.Where(p => scopeCaseIds.Contains(p.CollectionCaseId) || openByLoan.Values.Any(c => c.Id == p.CollectionCaseId)))
        {
            promise.Status = PromiseToPayStatuses.Broken;
            promise.UpdatedAt = now;
            brokenCount++;
            db.CollectionActivityLogs.Add(new CollectionActivityLog
            {
                Id = Guid.NewGuid(),
                InstitutionId = scope.InstitutionId,
                CollectionCaseId = promise.CollectionCaseId,
                Channel = CollectionChannels.Note,
                Outcome = CollectionOutcomes.Note,
                Notes = $"Promise to pay of {FormatTzs(promise.PromisedAmountMinorUnits)} due {promise.PromisedDate:yyyy-MM-dd} marked BROKEN.",
                ActorUserId = scope.UserId,
                ActorName = actorName,
                LoggedAt = now,
            });
        }

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collections-sync", "success", "collections", now,
            "CollectionCase", scope.InstitutionId.ToString(),
            $"opened={opened};refreshed={refreshed};brokenPromises={brokenCount}"));

        await db.SaveChangesAsync(cancellationToken);
        return CollectionsOpResult<SyncDelinquentCasesResult>.Ok(
            new SyncDelinquentCasesResult(opened, refreshed, brokenCount, today));
    }

    public async Task<CollectionsOpResult<CollectionCaseDetailView>> CreateCaseAsync(
        BranchScope scope,
        CreateCollectionCaseRequest input,
        CancellationToken cancellationToken)
    {
        var loan = await db.LoanAccounts.AsNoTracking()
            .SingleOrDefaultAsync(l => l.Id == input.LoanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null)
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("Loan account not found.", 404);
        if (!scope.Allows(loan.BranchId))
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("You do not have access to this loan's branch.", 403);

        var hasOpenCase = await db.CollectionCases.AsNoTracking()
            .AnyAsync(c => c.InstitutionId == scope.InstitutionId &&
                           c.LoanAccountId == loan.Id &&
                           (c.Status == CollectionCaseStatuses.Open ||
                            c.Status == CollectionCaseStatuses.InProgress ||
                            c.Status == CollectionCaseStatuses.PromiseToPay ||
                            c.Status == CollectionCaseStatuses.Escalated),
                cancellationToken);
        if (hasOpenCase)
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("An active collection case already exists for this loan.", 409);

        var now = clock.GetUtcNow();
        var today = LoanDelinquencyService.EastAfricaToday(now);
        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(s => s.InstitutionId == scope.InstitutionId && s.LoanAccountId == loan.Id)
            .ToListAsync(cancellationToken);

        var (dpd, overdue, bucket) = ComputeDelinquency(loan, schedules, today);
        var priority = !string.IsNullOrWhiteSpace(input.Priority)
            ? input.Priority.Trim().ToUpperInvariant()
            : DerivePriority(dpd);
        if (!CollectionCasePriorities.All.Contains(priority))
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("Invalid priority.", 400);

        string? officerName = string.IsNullOrWhiteSpace(loan.LoanOfficerName) ? null : loan.LoanOfficerName;
        var officerId = input.AssignedOfficerId ?? (loan.LoanOfficerId == Guid.Empty ? null : loan.LoanOfficerId);
        if (input.AssignedOfficerId is { } requestedOfficer)
        {
            var officer = await db.Users.AsNoTracking()
                .SingleOrDefaultAsync(u => u.Id == requestedOfficer && u.InstitutionId == scope.InstitutionId, cancellationToken);
            if (officer is not null)
                officerName = officer.FullName ?? officer.UserName;
        }

        var nextSeq = await GetNextCaseSequenceAsync(scope.InstitutionId, cancellationToken);
        var entity = new CollectionCase
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            BranchId = loan.BranchId,
            LoanAccountId = loan.Id,
            ClientId = loan.ClientId,
            CaseNumber = $"COL-{nextSeq:D6}",
            Status = CollectionCaseStatuses.Open,
            Priority = priority,
            AgingBucket = bucket,
            DaysPastDue = dpd,
            OverdueAmountMinorUnits = overdue,
            AssignedOfficerId = officerId,
            AssignedOfficerName = officerName,
            NextFollowUpDate = input.NextFollowUpDate ?? today.AddDays(1),
            Summary = string.IsNullOrWhiteSpace(input.Summary) ? null : input.Summary.Trim(),
            OpenedAt = now,
            CreatedByUserId = scope.UserId,
            UpdatedAt = now,
        };
        var actorName = await ResolveActorNameAsync(scope.UserId, cancellationToken);
        db.CollectionCases.Add(entity);
        db.CollectionActivityLogs.Add(new CollectionActivityLog
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            CollectionCaseId = entity.Id,
            Channel = CollectionChannels.Note,
            Outcome = CollectionOutcomes.Note,
            Notes = entity.Summary ?? $"Collection case {entity.CaseNumber} opened manually.",
            NextActionDate = entity.NextFollowUpDate,
            ActorUserId = scope.UserId,
            ActorName = actorName,
            LoggedAt = now,
        });
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collection-case-created", "success", "collections", now,
            "CollectionCase", entity.Id.ToString(), entity.CaseNumber));

        await db.SaveChangesAsync(cancellationToken);
        var detail = await GetCaseDetailAsync(scope, entity.Id, cancellationToken);
        return detail.Success
            ? CollectionsOpResult<CollectionCaseDetailView>.Ok(detail.Data!, 201)
            : detail;
    }

    public async Task<CollectionsOpResult<CollectionCaseDetailView>> GetCaseDetailAsync(
        BranchScope scope,
        Guid caseId,
        CancellationToken cancellationToken)
    {
        var entity = await db.CollectionCases.AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == caseId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (entity is null)
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("Collection case not found.", 404);
        if (!scope.Allows(entity.BranchId))
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("You do not have access to this case's branch.", 403);

        var hydrated = (await HydrateCaseListAsync(scope.InstitutionId, [entity], cancellationToken)).Single();
        var loan = await db.LoanAccounts.AsNoTracking()
            .SingleOrDefaultAsync(l => l.Id == entity.LoanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
        var promises = await db.CollectionPromisesToPay.AsNoTracking()
            .Where(p => p.InstitutionId == scope.InstitutionId && p.CollectionCaseId == entity.Id)
            .OrderByDescending(p => p.PromisedDate)
            .ThenByDescending(p => p.CreatedAt)
            .ToListAsync(cancellationToken);
        var activities = await db.CollectionActivityLogs.AsNoTracking()
            .Where(a => a.InstitutionId == scope.InstitutionId && a.CollectionCaseId == entity.Id)
            .OrderByDescending(a => a.LoggedAt)
            .ToListAsync(cancellationToken);

        return CollectionsOpResult<CollectionCaseDetailView>.Ok(new CollectionCaseDetailView(
            Case: hydrated,
            LoanStatus: loan?.Status ?? "UNKNOWN",
            LoanProductName: loan?.ProductName ?? "",
            LoanBalanceMinorUnits: loan is null ? 0 : (long)Math.Round(loan.Balance * 100m, MidpointRounding.AwayFromZero),
            Promises: promises,
            Activities: activities));
    }

    public async Task<CollectionsOpResult<CollectionCaseDetailView>> UpdateCaseAsync(
        BranchScope scope,
        Guid caseId,
        UpdateCollectionCaseRequest input,
        CancellationToken cancellationToken)
    {
        var entity = await db.CollectionCases
            .SingleOrDefaultAsync(c => c.Id == caseId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (entity is null)
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("Collection case not found.", 404);
        if (!scope.Allows(entity.BranchId))
            return CollectionsOpResult<CollectionCaseDetailView>.Fail("You do not have access to this case's branch.", 403);

        var now = clock.GetUtcNow();
        if (!string.IsNullOrWhiteSpace(input.Status))
        {
            var nextStatus = input.Status.Trim().ToUpperInvariant();
            if (!CollectionCaseStatuses.All.Contains(nextStatus))
                return CollectionsOpResult<CollectionCaseDetailView>.Fail("Invalid case status.", 400);
            entity.Status = nextStatus;
            entity.ResolvedAt = nextStatus is CollectionCaseStatuses.Resolved or CollectionCaseStatuses.Closed ? now : null;
        }

        if (!string.IsNullOrWhiteSpace(input.Priority))
        {
            var nextPriority = input.Priority.Trim().ToUpperInvariant();
            if (!CollectionCasePriorities.All.Contains(nextPriority))
                return CollectionsOpResult<CollectionCaseDetailView>.Fail("Invalid case priority.", 400);
            entity.Priority = nextPriority;
        }

        if (input.AssignedOfficerId is { } officerId)
        {
            var officer = await db.Users.AsNoTracking()
                .SingleOrDefaultAsync(u => u.Id == officerId && u.InstitutionId == scope.InstitutionId, cancellationToken);
            if (officer is not null)
            {
                entity.AssignedOfficerId = officer.Id;
                entity.AssignedOfficerName = officer.FullName ?? officer.UserName;
            }
        }

        if (input.NextFollowUpDate is not null)
            entity.NextFollowUpDate = input.NextFollowUpDate;
        if (input.Summary is not null)
            entity.Summary = string.IsNullOrWhiteSpace(input.Summary) ? null : input.Summary.Trim();

        entity.UpdatedAt = now;
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collection-case-updated", "success", "collections", now,
            "CollectionCase", entity.Id.ToString(), $"status={entity.Status};priority={entity.Priority}"));

        await db.SaveChangesAsync(cancellationToken);
        return await GetCaseDetailAsync(scope, entity.Id, cancellationToken);
    }

    public async Task<CollectionsOpResult<CollectionActivityLog>> LogActivityAsync(
        BranchScope scope,
        Guid caseId,
        LogCollectionActivityRequest input,
        CancellationToken cancellationToken)
    {
        var entity = await db.CollectionCases
            .SingleOrDefaultAsync(c => c.Id == caseId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (entity is null)
            return CollectionsOpResult<CollectionActivityLog>.Fail("Collection case not found.", 404);
        if (!scope.Allows(entity.BranchId))
            return CollectionsOpResult<CollectionActivityLog>.Fail("You do not have access to this case's branch.", 403);

        var channel = (input.Channel ?? "").Trim().ToUpperInvariant();
        var outcome = (input.Outcome ?? "").Trim().ToUpperInvariant();
        var notes = (input.Notes ?? "").Trim();
        if (!CollectionChannels.All.Contains(channel))
            return CollectionsOpResult<CollectionActivityLog>.Fail("Invalid activity channel.", 400);
        if (!CollectionOutcomes.All.Contains(outcome))
            return CollectionsOpResult<CollectionActivityLog>.Fail("Invalid activity outcome.", 400);
        if (string.IsNullOrWhiteSpace(notes))
            return CollectionsOpResult<CollectionActivityLog>.Fail("Activity notes are required.", 400);

        var now = clock.GetUtcNow();
        var log = new CollectionActivityLog
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            CollectionCaseId = entity.Id,
            Channel = channel,
            Outcome = outcome,
            Notes = notes.Length > 1000 ? notes[..1000] : notes,
            NextActionDate = input.NextActionDate,
            ActorUserId = scope.UserId,
            ActorName = await ResolveActorNameAsync(scope.UserId, cancellationToken),
            LoggedAt = now,
        };
        db.CollectionActivityLogs.Add(log);

        if (input.NextActionDate is not null)
            entity.NextFollowUpDate = input.NextActionDate;
        if (entity.Status == CollectionCaseStatuses.Open)
            entity.Status = outcome == CollectionOutcomes.Escalated ? CollectionCaseStatuses.Escalated : CollectionCaseStatuses.InProgress;
        else if (outcome == CollectionOutcomes.Escalated)
            entity.Status = CollectionCaseStatuses.Escalated;
        entity.UpdatedAt = now;

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collection-activity-logged", "success", "collections", now,
            "CollectionCase", entity.Id.ToString(), $"{channel}/{outcome}"));

        await db.SaveChangesAsync(cancellationToken);
        return CollectionsOpResult<CollectionActivityLog>.Ok(log, 201);
    }

    public async Task<CollectionsOpResult<CollectionPromiseToPay>> CreatePromiseAsync(
        BranchScope scope,
        Guid caseId,
        CreatePromiseToPayRequest input,
        CancellationToken cancellationToken)
    {
        var entity = await db.CollectionCases
            .SingleOrDefaultAsync(c => c.Id == caseId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (entity is null)
            return CollectionsOpResult<CollectionPromiseToPay>.Fail("Collection case not found.", 404);
        if (!scope.Allows(entity.BranchId))
            return CollectionsOpResult<CollectionPromiseToPay>.Fail("You do not have access to this case's branch.", 403);
        if (input.PromisedAmountMinorUnits <= 0)
            return CollectionsOpResult<CollectionPromiseToPay>.Fail("Promised amount must be greater than zero.", 400);

        var now = clock.GetUtcNow();
        var promise = new CollectionPromiseToPay
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            CollectionCaseId = entity.Id,
            LoanAccountId = entity.LoanAccountId,
            PromisedAmountMinorUnits = input.PromisedAmountMinorUnits,
            PromisedDate = input.PromisedDate,
            Status = PromiseToPayStatuses.Pending,
            ActualPaidMinorUnits = 0,
            Notes = string.IsNullOrWhiteSpace(input.Notes) ? null : input.Notes.Trim(),
            CreatedByUserId = scope.UserId,
            CreatedAt = now,
            UpdatedAt = now,
        };
        db.CollectionPromisesToPay.Add(promise);

        entity.Status = CollectionCaseStatuses.PromiseToPay;
        entity.NextFollowUpDate = input.PromisedDate;
        entity.UpdatedAt = now;

        db.CollectionActivityLogs.Add(new CollectionActivityLog
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            CollectionCaseId = entity.Id,
            Channel = CollectionChannels.Note,
            Outcome = CollectionOutcomes.PromiseMade,
            Notes = $"Promise to pay {FormatTzs(input.PromisedAmountMinorUnits)} due {input.PromisedDate:yyyy-MM-dd}.",
            NextActionDate = input.PromisedDate,
            ActorUserId = scope.UserId,
            ActorName = await ResolveActorNameAsync(scope.UserId, cancellationToken),
            LoggedAt = now,
        });

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collection-ptp-created", "success", "collections", now,
            "CollectionPromiseToPay", promise.Id.ToString(), entity.CaseNumber));

        await db.SaveChangesAsync(cancellationToken);
        return CollectionsOpResult<CollectionPromiseToPay>.Ok(promise, 201);
    }

    public async Task<IReadOnlyList<PromiseToPayListItem>> ListPromisesAsync(
        BranchScope scope,
        string? status,
        CancellationToken cancellationToken)
    {
        var cases = await FilterByBranch(db.CollectionCases.AsNoTracking()
            .Where(c => c.InstitutionId == scope.InstitutionId), scope)
            .ToListAsync(cancellationToken);
        var caseMap = cases.ToDictionary(c => c.Id);
        var caseIds = caseMap.Keys.ToList();

        var query = db.CollectionPromisesToPay.AsNoTracking()
            .Where(p => p.InstitutionId == scope.InstitutionId && caseIds.Contains(p.CollectionCaseId));
        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var normalized = status.Trim().ToUpperInvariant();
            query = query.Where(p => p.Status == normalized);
        }

        var promises = await query
            .OrderBy(p => p.PromisedDate)
            .ThenByDescending(p => p.CreatedAt)
            .ToListAsync(cancellationToken);

        var loanIds = promises.Select(p => p.LoanAccountId).Distinct().ToList();
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && loanIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        return promises.Select(p =>
        {
            var caseEntity = caseMap.GetValueOrDefault(p.CollectionCaseId);
            var loan = loans.GetValueOrDefault(p.LoanAccountId);
            return new PromiseToPayListItem(
                p.Id,
                p.CollectionCaseId,
                caseEntity?.CaseNumber ?? "",
                p.LoanAccountId,
                loan?.AccountNumber ?? "",
                loan?.MemberName ?? "",
                p.PromisedAmountMinorUnits,
                p.PromisedDate,
                p.Status,
                p.ActualPaidMinorUnits,
                p.Notes,
                p.CreatedAt,
                p.UpdatedAt);
        }).ToList();
    }

    public async Task<CollectionsOpResult<CollectionPromiseToPay>> UpdatePromiseStatusAsync(
        BranchScope scope,
        Guid promiseId,
        UpdatePromiseToPayRequest input,
        CancellationToken cancellationToken)
    {
        var promise = await db.CollectionPromisesToPay
            .SingleOrDefaultAsync(p => p.Id == promiseId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (promise is null)
            return CollectionsOpResult<CollectionPromiseToPay>.Fail("Promise to pay not found.", 404);

        var entity = await db.CollectionCases
            .SingleOrDefaultAsync(c => c.Id == promise.CollectionCaseId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (entity is null || !scope.Allows(entity.BranchId))
            return CollectionsOpResult<CollectionPromiseToPay>.Fail("You do not have access to this promise's branch.", 403);

        var nextStatus = (input.Status ?? "").Trim().ToUpperInvariant();
        if (!PromiseToPayStatuses.All.Contains(nextStatus))
            return CollectionsOpResult<CollectionPromiseToPay>.Fail("Invalid promise status.", 400);

        var now = clock.GetUtcNow();
        promise.Status = nextStatus;
        if (input.ActualPaidMinorUnits is { } paid)
        {
            if (paid < 0)
                return CollectionsOpResult<CollectionPromiseToPay>.Fail("Actual paid amount cannot be negative.", 400);
            promise.ActualPaidMinorUnits = paid;
        }
        else if (nextStatus == PromiseToPayStatuses.Kept && promise.ActualPaidMinorUnits == 0)
        {
            promise.ActualPaidMinorUnits = promise.PromisedAmountMinorUnits;
        }

        if (input.Notes is not null)
            promise.Notes = string.IsNullOrWhiteSpace(input.Notes) ? null : input.Notes.Trim();
        promise.UpdatedAt = now;

        if (nextStatus == PromiseToPayStatuses.Broken && entity.Status == CollectionCaseStatuses.PromiseToPay)
            entity.Status = CollectionCaseStatuses.InProgress;
        else if (nextStatus == PromiseToPayStatuses.Kept && entity.Status == CollectionCaseStatuses.PromiseToPay)
            entity.Status = CollectionCaseStatuses.InProgress;
        entity.UpdatedAt = now;

        db.CollectionActivityLogs.Add(new CollectionActivityLog
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            CollectionCaseId = entity.Id,
            Channel = CollectionChannels.Note,
            Outcome = CollectionOutcomes.Note,
            Notes = $"Promise to pay ({FormatTzs(promise.PromisedAmountMinorUnits)}, due {promise.PromisedDate:yyyy-MM-dd}) updated to {nextStatus}.",
            ActorUserId = scope.UserId,
            ActorName = await ResolveActorNameAsync(scope.UserId, cancellationToken),
            LoggedAt = now,
        });

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collection-ptp-updated", "success", "collections", now,
            "CollectionPromiseToPay", promise.Id.ToString(), $"status={nextStatus}"));

        await db.SaveChangesAsync(cancellationToken);
        return CollectionsOpResult<CollectionPromiseToPay>.Ok(promise);
    }

    public async Task<IReadOnlyList<DunningRule>> ListDunningRulesAsync(Guid institutionId, CancellationToken cancellationToken) =>
        await db.DunningRules.AsNoTracking()
            .Where(r => r.InstitutionId == institutionId)
            .OrderBy(r => r.MinDaysPastDue)
            .ThenBy(r => r.Name)
            .ToListAsync(cancellationToken);

    public async Task<CollectionsOpResult<DunningRule>> UpsertDunningRuleAsync(
        BranchScope scope,
        Guid? ruleId,
        UpsertDunningRuleRequest input,
        CancellationToken cancellationToken)
    {
        var name = (input.Name ?? "").Trim();
        var channel = (input.Channel ?? "").Trim().ToUpperInvariant();
        var template = (input.MessageTemplate ?? "").Trim();

        if (string.IsNullOrWhiteSpace(name))
            return CollectionsOpResult<DunningRule>.Fail("Rule name is required.", 400);
        if (input.MinDaysPastDue < 1)
            return CollectionsOpResult<DunningRule>.Fail("Minimum days past due must be at least 1.", 400);
        if (input.MaxDaysPastDue is { } max && max < input.MinDaysPastDue)
            return CollectionsOpResult<DunningRule>.Fail("Maximum days past due must be greater than or equal to minimum days past due.", 400);
        if (!DunningChannels.All.Contains(channel))
            return CollectionsOpResult<DunningRule>.Fail("Invalid dunning channel. Use SMS, EMAIL, or BOTH.", 400);
        if (input.FrequencyDays < 1)
            return CollectionsOpResult<DunningRule>.Fail("Frequency days must be at least 1.", 400);
        if (string.IsNullOrWhiteSpace(template))
            return CollectionsOpResult<DunningRule>.Fail("Message template is required.", 400);

        var now = clock.GetUtcNow();
        DunningRule rule;
        var isNew = ruleId is null;
        if (ruleId is { } id)
        {
            var existing = await db.DunningRules
                .SingleOrDefaultAsync(r => r.Id == id && r.InstitutionId == scope.InstitutionId, cancellationToken);
            if (existing is null)
                return CollectionsOpResult<DunningRule>.Fail("Dunning rule not found.", 404);
            rule = existing;
        }
        else
        {
            rule = new DunningRule
            {
                Id = Guid.NewGuid(),
                InstitutionId = scope.InstitutionId,
                CreatedAt = now,
            };
            db.DunningRules.Add(rule);
        }

        rule.Name = name.Length > 120 ? name[..120] : name;
        rule.MinDaysPastDue = input.MinDaysPastDue;
        rule.MaxDaysPastDue = input.MaxDaysPastDue;
        rule.Channel = channel;
        rule.FrequencyDays = input.FrequencyDays;
        rule.MessageTemplate = template.Length > 1000 ? template[..1000] : template;
        rule.IsActive = input.IsActive;
        rule.AutoEscalate = input.AutoEscalate;
        rule.UpdatedAt = now;

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, isNew ? "dunning-rule-created" : "dunning-rule-updated", "success", "collections", now,
            "DunningRule", rule.Id.ToString(), rule.Name));

        await db.SaveChangesAsync(cancellationToken);
        return CollectionsOpResult<DunningRule>.Ok(rule, isNew ? 201 : 200);
    }

    public async Task<CollectionsOpResult<bool>> DeleteDunningRuleAsync(
        BranchScope scope,
        Guid ruleId,
        CancellationToken cancellationToken)
    {
        var existing = await db.DunningRules
            .SingleOrDefaultAsync(r => r.Id == ruleId && r.InstitutionId == scope.InstitutionId, cancellationToken);
        if (existing is null)
            return CollectionsOpResult<bool>.Fail("Dunning rule not found.", 404);

        db.DunningRules.Remove(existing);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "dunning-rule-deleted", "success", "collections", clock.GetUtcNow(),
            "DunningRule", existing.Id.ToString(), existing.Name));
        await db.SaveChangesAsync(cancellationToken);
        return CollectionsOpResult<bool>.Ok(true);
    }

    public async Task<CollectionsOpResult<RunDunningResult>> RunDunningAsync(
        BranchScope scope,
        DateOnly? asOfDate,
        CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var today = asOfDate ?? LoanDelinquencyService.EastAfricaToday(now);

        var rules = await db.DunningRules.AsNoTracking()
            .Where(r => r.InstitutionId == scope.InstitutionId && r.IsActive)
            .OrderBy(r => r.MinDaysPastDue)
            .ToListAsync(cancellationToken);

        var openCases = await FilterByBranch(db.CollectionCases
            .Where(c => c.InstitutionId == scope.InstitutionId &&
                        (c.Status == CollectionCaseStatuses.Open ||
                         c.Status == CollectionCaseStatuses.InProgress ||
                         c.Status == CollectionCaseStatuses.PromiseToPay ||
                         c.Status == CollectionCaseStatuses.Escalated)), scope)
            .ToListAsync(cancellationToken);

        var loanIds = openCases.Select(c => c.LoanAccountId).Distinct().ToList();
        var clientIds = openCases.Select(c => c.ClientId).Distinct().ToList();

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && loanIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, cancellationToken);
        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == scope.InstitutionId && clientIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, cancellationToken);

        var actorName = await ResolveActorNameAsync(scope.UserId, cancellationToken);
        var matchedCases = new HashSet<Guid>();
        var enqueued = 0;
        var skipped = 0;
        var escalated = 0;

        foreach (var rule in rules)
        {
            var channels = rule.Channel == DunningChannels.Both
                ? new[] { DunningChannels.Sms, DunningChannels.Email }
                : new[] { rule.Channel };

            foreach (var item in openCases)
            {
                if (item.DaysPastDue < rule.MinDaysPastDue) continue;
                if (rule.MaxDaysPastDue is { } max && item.DaysPastDue > max) continue;

                matchedCases.Add(item.Id);
                var loan = loans.GetValueOrDefault(item.LoanAccountId);
                var client = clients.GetValueOrDefault(item.ClientId);
                var memberName = client?.FullName ?? loan?.MemberName ?? "Member";
                var accountNumber = loan?.AccountNumber ?? item.CaseNumber;
                var messageText = rule.MessageTemplate
                    .Replace("{memberName}", memberName, StringComparison.OrdinalIgnoreCase)
                    .Replace("{accountNumber}", accountNumber, StringComparison.OrdinalIgnoreCase)
                    .Replace("{daysPastDue}", item.DaysPastDue.ToString(CultureInfo.InvariantCulture), StringComparison.OrdinalIgnoreCase)
                    .Replace("{overdueAmount}", FormatTzs(item.OverdueAmountMinorUnits), StringComparison.OrdinalIgnoreCase);

                foreach (var channel in channels)
                {
                    var key = $"dunning-{item.Id:N}-{rule.Id:N}-{channel}-{today:yyyyMMdd}";
                    var exists = await db.OutboxMessages.AsNoTracking()
                        .AnyAsync(m => m.IdempotencyKey == key, cancellationToken);
                    if (exists)
                    {
                        skipped++;
                        continue;
                    }

                    var recipient = channel == DunningChannels.Email
                        ? (!string.IsNullOrWhiteSpace(client?.Email) ? client.Email : accountNumber)
                        : (!string.IsNullOrWhiteSpace(client?.Phone) ? client.Phone : accountNumber);

                    var payload = JsonSerializer.Serialize(new
                    {
                        caseId = item.Id,
                        caseNumber = item.CaseNumber,
                        ruleId = rule.Id,
                        ruleName = rule.Name,
                        channel,
                        accountNumber,
                        memberName,
                        daysPastDue = item.DaysPastDue,
                        overdueAmountMinorUnits = item.OverdueAmountMinorUnits,
                        message = messageText,
                    });

                    var outboxMsg = await outbox.EnqueueAsync(
                        scope.InstitutionId,
                        channel,
                        "collections.dunning.reminder",
                        recipient,
                        payload,
                        key,
                        cancellationToken: cancellationToken);
                    enqueued++;

                    db.CollectionActivityLogs.Add(new CollectionActivityLog
                    {
                        Id = Guid.NewGuid(),
                        InstitutionId = scope.InstitutionId,
                        CollectionCaseId = item.Id,
                        Channel = channel,
                        Outcome = CollectionOutcomes.ReminderSent,
                        Notes = $"[{rule.Name}] {messageText}",
                        OutboxMessageId = outboxMsg.Id,
                        ActorUserId = scope.UserId,
                        ActorName = actorName,
                        LoggedAt = now,
                    });
                }

                if (rule.AutoEscalate && item.Status != CollectionCaseStatuses.Escalated)
                {
                    item.Status = CollectionCaseStatuses.Escalated;
                    item.UpdatedAt = now;
                    escalated++;
                }
            }
        }

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collections-dunning-run", "success", "collections", now,
            "DunningRule", scope.InstitutionId.ToString(),
            $"rules={rules.Count};matched={matchedCases.Count};enqueued={enqueued};skipped={skipped};escalated={escalated}"));

        await db.SaveChangesAsync(cancellationToken);
        return CollectionsOpResult<RunDunningResult>.Ok(
            new RunDunningResult(rules.Count, matchedCases.Count, enqueued, skipped, escalated, today));
    }

    private async Task<IReadOnlyList<CollectionCaseListItem>> HydrateCaseListAsync(
        Guid institutionId,
        IReadOnlyList<CollectionCase> cases,
        CancellationToken cancellationToken)
    {
        if (cases.Count == 0) return [];

        var caseIds = cases.Select(c => c.Id).ToList();
        var loanIds = cases.Select(c => c.LoanAccountId).Distinct().ToList();
        var clientIds = cases.Select(c => c.ClientId).Distinct().ToList();

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && loanIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, cancellationToken);
        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == institutionId && clientIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, cancellationToken);
        var pendingPromises = await db.CollectionPromisesToPay.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId &&
                        caseIds.Contains(p.CollectionCaseId) &&
                        p.Status == PromiseToPayStatuses.Pending)
            .GroupBy(p => p.CollectionCaseId)
            .Select(g => new { CaseId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CaseId, x => x.Count, cancellationToken);
        var lastActivities = await db.CollectionActivityLogs.AsNoTracking()
            .Where(a => a.InstitutionId == institutionId && caseIds.Contains(a.CollectionCaseId))
            .GroupBy(a => a.CollectionCaseId)
            .Select(g => new { CaseId = g.Key, LastAt = g.Max(a => a.LoggedAt) })
            .ToDictionaryAsync(x => x.CaseId, x => x.LastAt, cancellationToken);

        return cases.Select(c =>
        {
            var loan = loans.GetValueOrDefault(c.LoanAccountId);
            var client = clients.GetValueOrDefault(c.ClientId);
            return new CollectionCaseListItem(
                c.Id,
                c.CaseNumber,
                c.LoanAccountId,
                loan?.AccountNumber ?? "",
                c.ClientId,
                client?.FullName ?? loan?.MemberName ?? "",
                client?.Phone,
                client?.Email,
                c.Status,
                c.Priority,
                c.AgingBucket,
                c.DaysPastDue,
                c.OverdueAmountMinorUnits,
                c.AssignedOfficerId,
                c.AssignedOfficerName,
                c.NextFollowUpDate,
                c.Summary,
                pendingPromises.GetValueOrDefault(c.Id),
                lastActivities.TryGetValue(c.Id, out var lastAt) ? lastAt : null,
                c.OpenedAt,
                c.ResolvedAt);
        }).ToList();
    }

    private async Task<int> GetNextCaseSequenceAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var count = await db.CollectionCases.AsNoTracking()
            .CountAsync(c => c.InstitutionId == institutionId, cancellationToken);
        return count + 1;
    }

    private async Task<string?> ResolveActorNameAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking()
            .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);
        return user?.FullName ?? user?.UserName;
    }

    private static (int DaysPastDue, long OverdueMinorUnits, string AgingBucket) ComputeDelinquency(
        LoanAccount loan,
        IReadOnlyCollection<LoanScheduleInstallment> installments,
        DateOnly today)
    {
        var dpd = Math.Max(0, loan.OverdueDays);
        long overdue = dpd > 0 ? (long)Math.Round(loan.Balance * 100m, MidpointRounding.AwayFromZero) : 0;

        if (installments.Count > 0)
        {
            try
            {
                var snapshot = LoanDelinquencyService.Calculate(loan, installments, today);
                dpd = Math.Max(snapshot.DaysPastDue, dpd);
                if (snapshot.ScheduledPrincipalAndInterestMinorUnits > 0)
                    overdue = snapshot.ScheduledPrincipalAndInterestMinorUnits;
            }
            catch
            {
                // Keep fallback loan-level figures if legacy schedule rows contain inconsistent bounds.
            }
        }

        return (dpd, Math.Max(0, overdue), LoanDelinquencyService.GetAgingBucket(dpd));
    }

    private static string DerivePriority(int dpd) => dpd switch
    {
        >= 91 => CollectionCasePriorities.Critical,
        >= 61 => CollectionCasePriorities.High,
        >= 31 => CollectionCasePriorities.Medium,
        _ => CollectionCasePriorities.Low,
    };

    private static string FormatTzs(long minorUnits) =>
        $"TZS {(minorUnits / 100m).ToString("N2", CultureInfo.InvariantCulture)}";

    private static IQueryable<CollectionCase> FilterByBranch(IQueryable<CollectionCase> query, BranchScope scope)
    {
        if (scope.InstitutionWide) return query;
        var allowed = scope.BranchIds.ToArray();
        return query.Where(c => c.BranchId != null && allowed.Contains(c.BranchId.Value));
    }

    private static IQueryable<LoanAccount> FilterLoansByBranch(IQueryable<LoanAccount> query, BranchScope scope)
    {
        if (scope.InstitutionWide) return query;
        var allowed = scope.BranchIds.ToArray();
        return query.Where(l => l.BranchId != null && allowed.Contains(l.BranchId.Value));
    }
}
