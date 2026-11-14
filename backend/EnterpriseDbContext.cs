using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api;

public sealed class EnterpriseDbContext(DbContextOptions<EnterpriseDbContext> options)
    : IdentityDbContext<StaffUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<BootstrapRecord> BootstrapRecords => Set<BootstrapRecord>();
    public DbSet<EmailChallenge> EmailChallenges => Set<EmailChallenge>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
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
