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

        var referenceNo = string.IsNullOrWhiteSpace(client.ReferenceNo) ? null : client.ReferenceNo.Trim();
        if (referenceNo is not null && await db.Clients.AnyAsync(
                item => item.InstitutionId == client.InstitutionId && item.ReferenceNo == referenceNo,
                cancellationToken))
            throw new ArgumentException("Reference number already exists.");

        string? excludedMemberNo = null;
        for (var attempt = 0; attempt < SequenceAttempts; attempt++)
        {
            var created = new Client
            {
                Id = Guid.NewGuid(),
                InstitutionId = client.InstitutionId,
                BranchId = client.BranchId,
                MembershipPolicyId = client.MembershipPolicyId,
                ClientType = client.ClientType,
                ReferenceNo = referenceNo ?? "",
                FullName = client.FullName.Trim(),
                Phone = client.Phone,
                PhoneVerified = client.PhoneVerified,
                Email = client.Email,
                EmailVerified = client.EmailVerified,
                NationalId = client.NationalId,
                Status = client.Status,
                KycStatus = client.KycStatus,
                GroupId = client.GroupId,
                JoinedAt = client.JoinedAt == default ? DateTimeOffset.UtcNow : client.JoinedAt,
                ProfileJson = client.ProfileJson,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            };
            created.MemberNo = await sequences.NextMemberNoAsync(client.InstitutionId, excludedMemberNo, cancellationToken);
            if (referenceNo is null) created.ReferenceNo = created.MemberNo;

            db.Clients.Add(created);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return created;
            }
            catch (DbUpdateException)
            {
                if (!await sequences.MemberNumberExistsAsync(client.InstitutionId, created.MemberNo, cancellationToken))
                    throw;
                excludedMemberNo = created.MemberNo;
                db.Entry(created).State = EntityState.Detached;
            }
        }

        throw new InvalidOperationException("Could not allocate a unique member number.");
    }

    public async Task<Client?> GetByIdAsync(Guid institutionId, Guid clientId, ClientBranchScope? scope, CancellationToken cancellationToken)
    {
        return await db.Clients
            .FirstOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == institutionId &&
                (scope == null || scope.AllBranches || (c.BranchId.HasValue && scope.BranchIds.Contains(c.BranchId.Value))), cancellationToken);
    }

    public async Task<List<Client>> ListAsync(Guid institutionId, string? status, string? clientType, ClientBranchScope? scope, CancellationToken cancellationToken)
    {
        var query = db.Clients.Where(c => c.InstitutionId == institutionId &&
            (scope == null || scope.AllBranches || (c.BranchId.HasValue && scope.BranchIds.Contains(c.BranchId.Value))));
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(c => c.Status == status);
        if (!string.IsNullOrWhiteSpace(clientType))
            query = query.Where(c => c.ClientType == clientType);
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
        existing.JoinedAt = client.JoinedAt;
        existing.ProfileJson = client.ProfileJson;
        existing.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return existing;
    }
}
