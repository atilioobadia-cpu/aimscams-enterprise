using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class ClientService(EnterpriseDbContext db)
{
    public async Task<Client> CreateAsync(Client client, CancellationToken cancellationToken)
    {
        if (client.InstitutionId == Guid.Empty)
            throw new ArgumentException("Institution is required.");
        if (string.IsNullOrWhiteSpace(client.FullName))
            throw new ArgumentException("Full name is required.");
        if (string.IsNullOrWhiteSpace(client.ReferenceNo))
            throw new ArgumentException("Reference number is required.");

        client.Id = Guid.NewGuid();
        client.CreatedAt = DateTimeOffset.UtcNow;
        client.UpdatedAt = DateTimeOffset.UtcNow;
        db.Clients.Add(client);
        await db.SaveChangesAsync(cancellationToken);
        return client;
    }

    public async Task<Client?> GetByIdAsync(Guid institutionId, Guid clientId, CancellationToken cancellationToken)
    {
        return await db.Clients
            .FirstOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<List<Client>> ListAsync(Guid institutionId, string? status, string? clientType, CancellationToken cancellationToken)
    {
        var query = db.Clients.Where(c => c.InstitutionId == institutionId);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(c => c.Status == status);
        if (!string.IsNullOrWhiteSpace(clientType))
            query = query.Where(c => c.ClientType == clientType);
        return await query.OrderBy(c => c.FullName).ToListAsync(cancellationToken);
    }

    public async Task<Client> UpdateAsync(Client client, CancellationToken cancellationToken)
    {
        client.UpdatedAt = DateTimeOffset.UtcNow;
        db.Clients.Update(client);
        await db.SaveChangesAsync(cancellationToken);
        return client;
    }
}
