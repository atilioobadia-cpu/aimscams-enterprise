using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanApplicationNumber : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ApplicationNumber",
                table: "LoanApplications",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_LoanApplications_InstitutionId_ApplicationNumber",
                table: "LoanApplications",
                columns: new[] { "InstitutionId", "ApplicationNumber" });

            migrationBuilder.Sql(@"
DO $$
DECLARE
    r record;
    v_inst uuid;
    v_next bigint;
BEGIN
    IF to_regclass('public.""LoanApplications""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""LoanApplications"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""ApplicationNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""LoanApplications""
            WHERE ""InstitutionId"" = v_inst
              AND ""ApplicationNumber"" ~ '^953215[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""LoanApplications""
                WHERE ""InstitutionId"" = v_inst
                  AND (""ApplicationNumber"" IS NULL OR ""ApplicationNumber"" !~ '^953215[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""LoanApplications""
                SET ""ApplicationNumber"" = '953215' || LPAD(v_next::text, 4, '0')
                WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;

        IF to_regclass('public.""Clients""') IS NOT NULL THEN
            UPDATE ""LoanApplications"" la
            SET ""MemberNo"" = c.""MemberNo""
            FROM ""Clients"" c
            WHERE la.""ClientId"" = c.""Id""
              AND la.""InstitutionId"" = c.""InstitutionId""
              AND (la.""MemberNo"" IS NULL OR BTRIM(la.""MemberNo"") = '')
              AND c.""MemberNo"" IS NOT NULL
              AND BTRIM(c.""MemberNo"") <> '';
        END IF;
    END IF;
END $$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_LoanApplications_InstitutionId_ApplicationNumber",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "ApplicationNumber",
                table: "LoanApplications");
        }
    }
}
