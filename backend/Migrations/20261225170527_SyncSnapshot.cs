using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class SyncSnapshot : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // No-op: this migration exists only to resync the model snapshot
            // with the actual database schema. All pending drift items
            // (MemberGroups.IsRecurring, OverpaymentRecords.ResolutionTransactionId,
            // Holidays.IsRecurring, CashBankAccounts.Channel) are already in sync
            // between model and database.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // No-op.
        }
    }
}