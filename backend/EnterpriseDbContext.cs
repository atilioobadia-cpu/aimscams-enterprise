using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api;

public sealed class EnterpriseDbContext(DbContextOptions<EnterpriseDbContext> options)
    : DbContext(options);
