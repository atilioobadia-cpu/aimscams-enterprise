using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CashBankAccountService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<CashBankAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.CashBankAccounts
            .AsNoTracking()
            .Where(a => a.InstitutionId == institutionId)
            .OrderBy(a => a.Name)
            .ToListAsync(cancellationToken);
    }
}