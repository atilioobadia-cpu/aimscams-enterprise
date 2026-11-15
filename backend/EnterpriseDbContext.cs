using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api;

public sealed class EnterpriseDbContext(DbContextOptions<EnterpriseDbContext> options)
    : IdentityDbContext<StaffUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<BootstrapRecord> BootstrapRecords => Set<BootstrapRecord>();
    public DbSet<EmailChallenge> EmailChallenges => Set<EmailChallenge>();
    public DbSet<AuditEvent> AuditEvents => Set<AuditEvent>();
    public DbSet<Client> Clients => Set<Client>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<Client>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.ClientType).HasMaxLength(16).IsRequired();
            entity.Property(c => c.ReferenceNo).HasMaxLength(64).IsRequired();
            entity.Property(c => c.FullName).HasMaxLength(256).IsRequired();
            entity.Property(c => c.Status).HasMaxLength(16).IsRequired();
            entity.Property(c => c.KycStatus).HasMaxLength(16).IsRequired();
            entity.HasIndex(c => new { c.InstitutionId, c.ReferenceNo }).IsUnique();
            entity.HasIndex(c => new { c.InstitutionId, c.Status });
            entity.HasIndex(c => new { c.InstitutionId, c.ClientType });
        });
        builder.Entity<AuditEvent>(entity =>
        {
            entity.HasKey(entry => entry.Id);
            entity.Property(entry => entry.DatabaseOperator).HasMaxLength(128).IsRequired();
            entity.Property(entry => entry.Action).HasMaxLength(64).IsRequired();
            entity.Property(entry => entry.Outcome).HasMaxLength(32).IsRequired();
            entity.HasIndex(entry => new { entry.InstitutionId, entry.OccurredAt });
        });
        builder.Entity<EmailChallenge>(entity =>
        {
            entity.HasKey(challenge => challenge.Id);
            entity.Property(challenge => challenge.Purpose).HasMaxLength(32).IsRequired();
            entity.Property(challenge => challenge.Verifier).IsRequired();
            entity.Property(challenge => challenge.Version).IsConcurrencyToken();
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(challenge => challenge.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<StaffUser>(entity =>
        {
            entity.Property(user => user.NormalizedUserName).IsRequired();
            entity.ToTable(table => table.HasCheckConstraint(
                "CK_StaffUser_InstitutionId",
                "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'"));
        });
        builder.Entity<BootstrapRecord>(entity =>
        {
            entity.HasKey(record => record.Id);
            entity.Property(record => record.Id).ValueGeneratedNever();
            entity.Property(record => record.DatabaseOperator).HasMaxLength(128).IsRequired();
            entity.ToTable(table => table.HasCheckConstraint("CK_BootstrapRecord_Singleton", "\"Id\" = 1"));
            entity.HasOne<StaffUser>().WithMany().HasForeignKey(record => record.AdministratorId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
