using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class DocumentIntegrityAndCollateralRevisions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Sha256",
                table: "LoanApplicationDocuments",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Version",
                table: "LoanApplicationDocuments",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "DocumentSha256",
                table: "LoanApplicationCollaterals",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "DocumentUploadedAt",
                table: "LoanApplicationCollaterals",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DocumentVersion",
                table: "LoanApplicationCollaterals",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.Sql("""
                WITH numbered_documents AS (
                    SELECT "Id",
                           ROW_NUMBER() OVER (
                               PARTITION BY "InstitutionId", "ApplicationId", "DocumentType"
                               ORDER BY "UploadedAt", "Id"
                           ) AS version
                    FROM "LoanApplicationDocuments"
                )
                UPDATE "LoanApplicationDocuments" AS document
                SET "Version" = numbered_documents.version
                FROM numbered_documents
                WHERE document."Id" = numbered_documents."Id";
                """);

            migrationBuilder.CreateTable(
                name: "LoanApplicationCollateralDocumentVersions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    ApplicationId = table.Column<Guid>(type: "uuid", nullable: false),
                    CollateralId = table.Column<Guid>(type: "uuid", nullable: false),
                    Version = table.Column<int>(type: "integer", nullable: false),
                    FileName = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    ContentType = table.Column<string>(type: "text", nullable: true),
                    FileData = table.Column<byte[]>(type: "bytea", nullable: false),
                    Sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    UploadedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanApplicationCollateralDocumentVersions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanApplicationCollateralDocumentVersions_LoanApplicationCo~",
                        column: x => x.CollateralId,
                        principalTable: "LoanApplicationCollaterals",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanApplicationDocuments_InstitutionId_ApplicationId",
                table: "LoanApplicationDocuments",
                columns: new[] { "InstitutionId", "ApplicationId" });

            migrationBuilder.CreateIndex(
                name: "IX_LoanApplicationCollateralDocumentVersions_CollateralId",
                table: "LoanApplicationCollateralDocumentVersions",
                column: "CollateralId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanApplicationCollateralDocumentVersions_InstitutionId_Col~",
                table: "LoanApplicationCollateralDocumentVersions",
                columns: new[] { "InstitutionId", "CollateralId", "Version" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanApplicationCollateralDocumentVersions");

            migrationBuilder.DropIndex(
                name: "IX_LoanApplicationDocuments_InstitutionId_ApplicationId",
                table: "LoanApplicationDocuments");

            migrationBuilder.DropColumn(
                name: "Sha256",
                table: "LoanApplicationDocuments");

            migrationBuilder.DropColumn(
                name: "Version",
                table: "LoanApplicationDocuments");

            migrationBuilder.DropColumn(
                name: "DocumentSha256",
                table: "LoanApplicationCollaterals");

            migrationBuilder.DropColumn(
                name: "DocumentUploadedAt",
                table: "LoanApplicationCollaterals");

            migrationBuilder.DropColumn(
                name: "DocumentVersion",
                table: "LoanApplicationCollaterals");
        }
    }
}
