using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddProductChargeAccountNumber : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AccountNumber",
                table: "LoanProductCharges",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_LoanProductCharges_AccountNumber",
                table: "LoanProductCharges",
                column: "AccountNumber");

            migrationBuilder.Sql(@"
DO $$
DECLARE
    r record;
    v_inst uuid;
    v_next bigint;
BEGIN
    IF to_regclass('public.""LoanProductCharges""') IS NOT NULL AND to_regclass('public.""LoanProducts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""LoanProducts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(c.""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""LoanProductCharges"" c
            JOIN ""LoanProducts"" p ON p.""Id"" = c.""LoanProductId""
            WHERE p.""InstitutionId"" = v_inst
              AND c.""AccountNumber"" ~ '^953216[0-9]{4,}$';

            FOR r IN
                SELECT c.""Id""
                FROM ""LoanProductCharges"" c
                JOIN ""LoanProducts"" p ON p.""Id"" = c.""LoanProductId""
                WHERE p.""InstitutionId"" = v_inst
                  AND (c.""AccountNumber"" IS NULL OR c.""AccountNumber"" !~ '^953216[0-9]{4,}$')
                ORDER BY c.""ChargeName"", c.""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""LoanProductCharges""
                SET ""AccountNumber"" = '953216' || LPAD(v_next::text, 4, '0')
                WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    IF to_regclass('public.""SavingsProducts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""SavingsProducts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""SavingsProducts""
            WHERE ""InstitutionId"" = v_inst
              AND ""AccountNumber"" ~ '^953213[0-9]{4,}$';

            FOR r IN
                SELECT ""Id""
                FROM ""SavingsProducts""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AccountNumber"" IS NULL OR ""AccountNumber"" !~ '^953213[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""SavingsProducts""
                SET ""AccountNumber"" = '953213' || LPAD(v_next::text, 4, '0')
                WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;
END $$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_LoanProductCharges_AccountNumber",
                table: "LoanProductCharges");

            migrationBuilder.DropColumn(
                name: "AccountNumber",
                table: "LoanProductCharges");
        }
    }
}
