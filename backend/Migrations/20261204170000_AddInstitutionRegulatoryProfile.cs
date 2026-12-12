using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Migrations;

public sealed partial class AddInstitutionRegulatoryProfile : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "InstitutionRegulatoryFacts",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                AttributeCode = table.Column<string>(type: "character varying(48)", maxLength: 48, nullable: false),
                Value = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                EvidenceTitle = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                EvidenceReference = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                EffectiveFrom = table.Column<DateOnly>(type: "date", nullable: true),
                Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                SubmittedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                SubmittedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                VerifiedByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                VerifiedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                VerificationNote = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                Version = table.Column<Guid>(type: "uuid", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_InstitutionRegulatoryFacts", x => x.Id);
                table.ForeignKey("FK_InstitutionRegulatoryFacts_AspNetUsers_SubmittedByUserId", x => x.SubmittedByUserId, "AspNetUsers", "Id", onDelete: ReferentialAction.Restrict);
                table.ForeignKey("FK_InstitutionRegulatoryFacts_AspNetUsers_VerifiedByUserId", x => x.VerifiedByUserId, "AspNetUsers", "Id", onDelete: ReferentialAction.Restrict);
                table.CheckConstraint("CK_InstitutionRegulatoryFacts_Institution", "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'");
                table.CheckConstraint("CK_InstitutionRegulatoryFacts_Status", "(\"Status\" = 'EvidenceSubmitted' AND \"VerifiedByUserId\" IS NULL AND \"VerifiedAt\" IS NULL) OR (\"Status\" = 'Verified' AND \"VerifiedByUserId\" IS NOT NULL AND \"VerifiedAt\" IS NOT NULL AND \"VerifiedByUserId\" <> \"SubmittedByUserId\")");
                table.CheckConstraint("CK_InstitutionRegulatoryFacts_Values", "length(trim(\"Value\")) > 0 AND length(trim(\"EvidenceTitle\")) > 0 AND length(trim(\"EvidenceReference\")) > 0");
            });

        migrationBuilder.CreateIndex(
            name: "IX_InstitutionRegulatoryFacts_InstitutionId_AttributeCode",
            table: "InstitutionRegulatoryFacts",
            columns: new[] { "InstitutionId", "AttributeCode" },
            unique: true);
        migrationBuilder.CreateIndex(
            name: "IX_InstitutionRegulatoryFacts_SubmittedByUserId",
            table: "InstitutionRegulatoryFacts",
            column: "SubmittedByUserId");
        migrationBuilder.CreateIndex(
            name: "IX_InstitutionRegulatoryFacts_VerifiedByUserId",
            table: "InstitutionRegulatoryFacts",
            column: "VerifiedByUserId");
    }

    protected override void Down(MigrationBuilder migrationBuilder) =>
        migrationBuilder.DropTable(name: "InstitutionRegulatoryFacts");
}
