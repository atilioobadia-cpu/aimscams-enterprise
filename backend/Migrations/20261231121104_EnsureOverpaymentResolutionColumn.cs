using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class EnsureOverpaymentResolutionColumn : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE "OverpaymentRecords"
                ADD COLUMN IF NOT EXISTS "ResolutionTransactionId" uuid;

                CREATE UNIQUE INDEX IF NOT EXISTS "IX_OverpaymentRecords_InstitutionId_ResolutionTransactionId"
                ON "OverpaymentRecords" ("InstitutionId", "ResolutionTransactionId");
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Safe no-op: do not drop ResolutionTransactionId on rollback.
        }
    }
}
