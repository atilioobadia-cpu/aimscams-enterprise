using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class EnforceJournalContracts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1 FROM "JournalEntries"
                        GROUP BY "InstitutionId", "TransactionId"
                        HAVING COUNT(*) > 1
                    ) THEN
                        RAISE EXCEPTION 'Journal contract migration stopped: duplicate journals exist for a transaction.';
                    END IF;

                    IF EXISTS (
                        SELECT 1 FROM "JournalEntries"
                        WHERE "TotalDebitMinorUnits" <= 0
                           OR "TotalDebitMinorUnits" <> "TotalCreditMinorUnits"
                    ) THEN
                        RAISE EXCEPTION 'Journal contract migration stopped: unbalanced journal totals exist.';
                    END IF;

                    IF EXISTS (
                        SELECT 1 FROM "JournalLines"
                        WHERE "DebitMinorUnits" < 0
                           OR "CreditMinorUnits" < 0
                           OR NOT (("DebitMinorUnits" > 0 AND "CreditMinorUnits" = 0)
                                OR ("CreditMinorUnits" > 0 AND "DebitMinorUnits" = 0))
                           OR "LineNo" <= 0
                    ) THEN
                        RAISE EXCEPTION 'Journal contract migration stopped: invalid journal lines exist.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropIndex(
                name: "IX_JournalEntries_InstitutionId_TransactionId",
                table: "JournalEntries");

            migrationBuilder.AddCheckConstraint(
                name: "CK_JournalLine_OneNonnegativeSide",
                table: "JournalLines",
                sql: "\"DebitMinorUnits\" >= 0 AND \"CreditMinorUnits\" >= 0 AND ((\"DebitMinorUnits\" > 0 AND \"CreditMinorUnits\" = 0) OR (\"CreditMinorUnits\" > 0 AND \"DebitMinorUnits\" = 0))");

            migrationBuilder.AddCheckConstraint(
                name: "CK_JournalLine_PositiveLineNumber",
                table: "JournalLines",
                sql: "\"LineNo\" > 0");

            migrationBuilder.CreateIndex(
                name: "IX_JournalEntries_InstitutionId_TransactionId",
                table: "JournalEntries",
                columns: new[] { "InstitutionId", "TransactionId" },
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_JournalEntry_BalancedTotals",
                table: "JournalEntries",
                sql: "\"TotalDebitMinorUnits\" > 0 AND \"TotalDebitMinorUnits\" = \"TotalCreditMinorUnits\"");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_JournalLine_OneNonnegativeSide",
                table: "JournalLines");

            migrationBuilder.DropCheckConstraint(
                name: "CK_JournalLine_PositiveLineNumber",
                table: "JournalLines");

            migrationBuilder.DropIndex(
                name: "IX_JournalEntries_InstitutionId_TransactionId",
                table: "JournalEntries");

            migrationBuilder.DropCheckConstraint(
                name: "CK_JournalEntry_BalancedTotals",
                table: "JournalEntries");

            migrationBuilder.CreateIndex(
                name: "IX_JournalEntries_InstitutionId_TransactionId",
                table: "JournalEntries",
                columns: new[] { "InstitutionId", "TransactionId" });
        }
    }
}
