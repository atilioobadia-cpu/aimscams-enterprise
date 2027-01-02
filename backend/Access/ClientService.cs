using System.Text.Json;
using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class ClientService(EnterpriseDbContext db, NumberSequenceService sequences)
{
    private const int SequenceAttempts = 5;

    public async Task<Client> CreateAsync(Client client, CancellationToken cancellationToken)
    {
        if (client.InstitutionId == Guid.Empty)
            throw new ArgumentException("Institution is required.");
        if (string.IsNullOrWhiteSpace(client.FullName))
            throw new ArgumentException("Full name is required.");

        var excludedMemberNos = new HashSet<string>(StringComparer.Ordinal);
        var excludedReferenceNos = new HashSet<string>(StringComparer.Ordinal);

        for (var attempt = 0; attempt < SequenceAttempts; attempt++)
        {
            var memberNo = await sequences.NextMemberNoAsync(client.InstitutionId, excludedMemberNos, cancellationToken);
            var referenceNo = await sequences.NextReferenceNoAsync(client.InstitutionId, excludedReferenceNos, cancellationToken);

            var created = new Client
            {
                Id = Guid.NewGuid(),
                InstitutionId = client.InstitutionId,
                BranchId = client.BranchId,
                MembershipPolicyId = client.MembershipPolicyId,
                ClientManagerUserId = client.ClientManagerUserId,
                ClientType = client.ClientType,
                MemberNo = memberNo,
                ReferenceNo = referenceNo,
                FullName = client.FullName.Trim(),
                Phone = client.Phone,
                PhoneVerified = client.PhoneVerified,
                Email = client.Email,
                EmailVerified = client.EmailVerified,
                NationalId = client.NationalId,
                Status = client.Status,
                KycStatus = client.KycStatus,
                GroupId = client.GroupId,
                JoinedAt = NormalizeUtc(client.JoinedAt),
                ProfileJson = client.ProfileJson,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            };

            if (await sequences.ClientNumberExistsAsync(client.InstitutionId, memberNo, cancellationToken))
            {
                excludedMemberNos.Add(memberNo);
                continue;
            }
            if (await sequences.ClientNumberExistsAsync(client.InstitutionId, referenceNo, cancellationToken))
            {
                excludedReferenceNos.Add(referenceNo);
                continue;
            }

            db.Clients.Add(created);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return created;
            }
            catch (DbUpdateException)
            {
                var entry = db.Entry(created);
                if (entry.State != EntityState.Detached) entry.State = EntityState.Detached;

                var memberCollision = await sequences.ClientNumberExistsAsync(client.InstitutionId, memberNo, cancellationToken);
                var referenceCollision = await sequences.ClientNumberExistsAsync(client.InstitutionId, referenceNo, cancellationToken);
                if (!memberCollision && !referenceCollision) throw;
                if (memberCollision) excludedMemberNos.Add(memberNo);
                if (referenceCollision) excludedReferenceNos.Add(referenceNo);
            }
        }

        throw new InvalidOperationException("Could not allocate unique registration identifiers.");
    }

    public async Task<Client?> GetByIdAsync(Guid institutionId, Guid clientId, ClientBranchScope? scope, CancellationToken cancellationToken)
    {
        return await db.Clients
            .FirstOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == institutionId &&
                (scope == null || scope.AllBranches || (c.BranchId.HasValue && scope.BranchIds.Contains(c.BranchId.Value))), cancellationToken);
    }

    public async Task<List<Client>> ListAsync(Guid institutionId, string? status, string? clientType, ClientBranchScope? scope, CancellationToken cancellationToken, Guid? groupId = null)
    {
        var query = db.Clients.AsNoTracking().Where(c => c.InstitutionId == institutionId &&
            (scope == null || scope.AllBranches || (c.BranchId.HasValue && scope.BranchIds.Contains(c.BranchId.Value))));
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(c => c.Status == status);
        if (!string.IsNullOrWhiteSpace(clientType))
            query = query.Where(c => c.ClientType == clientType);
        if (groupId is { } scopedGroupId && scopedGroupId != Guid.Empty)
            query = query.Where(c => c.GroupId == scopedGroupId);
        return await query.OrderBy(c => c.FullName).ToListAsync(cancellationToken);
    }

    public async Task<Client> UpdateAsync(Client client, CancellationToken cancellationToken)
    {
        var existing = await db.Clients.FirstOrDefaultAsync(
            item => item.Id == client.Id && item.InstitutionId == client.InstitutionId,
            cancellationToken);
        if (existing is null) throw new InvalidOperationException("Client not found.");

        existing.BranchId = client.BranchId;
        existing.MembershipPolicyId = client.MembershipPolicyId;
        existing.ClientManagerUserId = client.ClientManagerUserId;
        existing.ClientType = client.ClientType;
        existing.ReferenceNo = client.ReferenceNo;
        existing.FullName = client.FullName;
        existing.Phone = client.Phone;
        existing.PhoneVerified = client.PhoneVerified;
        existing.Email = client.Email;
        existing.EmailVerified = client.EmailVerified;
        existing.NationalId = client.NationalId;
        existing.Status = client.Status;
        existing.KycStatus = client.KycStatus;
        existing.GroupId = client.GroupId;
        existing.JoinedAt = NormalizeUtc(client.JoinedAt);
        existing.ProfileJson = client.ProfileJson;
        existing.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return existing;
    }

    public async Task<Client> ExitAsync(Guid institutionId, Guid clientId, string reason, Guid actorUserId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.FirstOrDefaultAsync(
            c => c.Id == clientId && c.InstitutionId == institutionId, cancellationToken);
        if (client is null) throw new InvalidOperationException("Client not found.");
        if (client.Status == "EXITED") throw new InvalidOperationException("Client already exited.");

        client.Status = "EXITED";
        client.ExitedAt = DateTimeOffset.UtcNow;
        client.ExitReason = reason;
        client.UpdatedAt = DateTimeOffset.UtcNow;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "client-exited", "success", "client-service",
            DateTimeOffset.UtcNow, "Client", clientId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return client;
    }

    public async Task<Client> SuspendAsync(Guid institutionId, Guid clientId, string reason, Guid actorUserId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.FirstOrDefaultAsync(
            c => c.Id == clientId && c.InstitutionId == institutionId, cancellationToken);
        if (client is null) throw new InvalidOperationException("Client not found.");
        if (client.Status == "SUSPENDED") throw new InvalidOperationException("Client already suspended.");

        client.Status = "SUSPENDED";
        client.ExitReason = reason;
        client.UpdatedAt = DateTimeOffset.UtcNow;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "client-suspended", "success", "client-service",
            DateTimeOffset.UtcNow, "Client", clientId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return client;
    }

    public async Task<Client> ReactivateAsync(Guid institutionId, Guid clientId, Guid actorUserId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.FirstOrDefaultAsync(
            c => c.Id == clientId && c.InstitutionId == institutionId, cancellationToken);
        if (client is null) throw new InvalidOperationException("Client not found.");
        if (client.Status == "ACTIVE") throw new InvalidOperationException("Client is already active.");

        client.Status = "ACTIVE";
        client.ExitedAt = null;
        client.ExitReason = null;
        client.UpdatedAt = DateTimeOffset.UtcNow;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "client-reactivated", "success", "client-service",
            DateTimeOffset.UtcNow, "Client", clientId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return client;
    }

    public async Task<Client> UpdateProfileAsync(Guid institutionId, Guid clientId, string profileJson, Guid actorUserId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.FirstOrDefaultAsync(
            c => c.Id == clientId && c.InstitutionId == institutionId, cancellationToken);
        if (client is null) throw new InvalidOperationException("Client not found.");

        client.ProfileJson = profileJson;
        client.UpdatedAt = DateTimeOffset.UtcNow;

        // Keep the indexed top-level fields in sync with the edited profile so
        // lists and detail views reflect the change without a separate save.
        try
        {
            using var document = JsonDocument.Parse(profileJson);
            var root = document.RootElement;
            if (root.TryGetProperty("fullName", out var fullName) && fullName.ValueKind == JsonValueKind.String)
                client.FullName = fullName.GetString() ?? client.FullName;
            if (root.TryGetProperty("phone", out var phone) && phone.ValueKind == JsonValueKind.String)
                client.Phone = phone.GetString();
            if (root.TryGetProperty("email", out var email) && email.ValueKind == JsonValueKind.String)
                client.Email = email.GetString();
        }
        catch (JsonException)
        {
            // Keep the stored profile as-is if it is not valid JSON.
        }

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "client-profile-updated", "success", "client-service",
            DateTimeOffset.UtcNow, "Client", clientId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return client;
    }

    public async Task<Client> ApproveKycAsync(Guid institutionId, Guid clientId, Guid actorUserId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.FirstOrDefaultAsync(
            c => c.Id == clientId && c.InstitutionId == institutionId, cancellationToken);
        if (client is null) throw new InvalidOperationException("Client not found.");
        if (string.Equals(client.KycStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Client KYC is already approved.");

        // Require at least one uploaded KYC document before approval.
        var hasDocument = false;
        if (!string.IsNullOrWhiteSpace(client.ProfileJson))
        {
            try
            {
                using var document = JsonDocument.Parse(client.ProfileJson);
                if (document.RootElement.TryGetProperty("kycDocuments", out var docs) &&
                    docs.ValueKind == JsonValueKind.Array && docs.GetArrayLength() > 0)
                {
                    hasDocument = true;
                }
            }
            catch (JsonException)
            {
                // Treat unparseable profile as having no documents.
            }
        }
        if (!hasDocument)
            throw new InvalidOperationException("Upload at least one KYC document before approving KYC.");

        client.KycStatus = "VERIFIED";
        client.UpdatedAt = DateTimeOffset.UtcNow;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "client-kyc-approved", "success", "client-service",
            DateTimeOffset.UtcNow, "Client", clientId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return client;
    }

    private static DateTimeOffset NormalizeUtc(DateTimeOffset value) =>
        value == default ? DateTimeOffset.UtcNow : value.ToUniversalTime();
}
