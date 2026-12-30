using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddFixedAssetRegister : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "FixedAssets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    AssetNumber = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    AssetType = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    PurchaseDate = table.Column<DateOnly>(type: "date", nullable: false),
                    EntryDate = table.Column<DateOnly>(type: "date", nullable: false),
                    AssetValueMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Description = table.Column<string>(type: "character varying(2048)", maxLength: 2048, nullable: true),
                    SerialNumber = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    WarrantyExpiry = table.Column<DateOnly>(type: "date", nullable: true),
                    PaymentMethod = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    IncreaseInValueMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    IncreaseInValueDate = table.Column<DateOnly>(type: "date", nullable: true),
                    DepreciationMethod = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    AveragingMethod = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    EffectiveLifeYears = table.Column<int>(type: "integer", nullable: true),
                    DepreciationDuringYearMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    AccumulatedDepreciationMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    FairBookValueMinorUnits = table.Column<long>(type: "bigint", nullable: true),
                    SupplierName = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    SupplierCompany = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    SupplierAddress = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FixedAssets", x => x.Id);
                    table.CheckConstraint("CK_FixedAsset_Amounts", "\"AssetValueMinorUnits\" >= 0 AND \"IncreaseInValueMinorUnits\" >= 0 AND \"DepreciationDuringYearMinorUnits\" >= 0 AND \"AccumulatedDepreciationMinorUnits\" >= 0 AND (\"FairBookValueMinorUnits\" IS NULL OR \"FairBookValueMinorUnits\" >= 0)");
                    table.CheckConstraint("CK_FixedAsset_Status", "\"Status\" IN ('PURCHASED', 'FIXED_GRANT')");
                });

            migrationBuilder.CreateIndex(
                name: "IX_FixedAssets_InstitutionId_AssetNumber",
                table: "FixedAssets",
                columns: new[] { "InstitutionId", "AssetNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FixedAssets_InstitutionId_Status_PurchaseDate",
                table: "FixedAssets",
                columns: new[] { "InstitutionId", "Status", "PurchaseDate" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "FixedAssets");
        }
    }
}
