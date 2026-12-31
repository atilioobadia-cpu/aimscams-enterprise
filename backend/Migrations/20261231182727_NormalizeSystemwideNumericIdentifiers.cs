using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class NormalizeSystemwideNumericIdentifiers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DO $$
DECLARE
    r record;
    v_inst uuid;
    v_next bigint;
    v_new text;
    v_old text;
BEGIN
    -- 00: Clients.MemberNo (keep already-conforming 953200xxxx untouched)
    IF to_regclass('public.""Clients""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""Clients"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""MemberNo"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""Clients""
            WHERE ""InstitutionId"" = v_inst
              AND ""MemberNo"" IS NOT NULL
              AND ""MemberNo"" ~ '^953200[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""Clients""
                WHERE ""InstitutionId"" = v_inst
                  AND ""MemberNo"" IS NOT NULL
                  AND ""MemberNo"" !~ '^953200[0-9]{4,}$'
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""Clients"" SET ""MemberNo"" = '953200' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 01: CashBankAccounts.AccountNumber (SIM-BANK-* -> 9532010001..)
    IF to_regclass('public.""CashBankAccounts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""CashBankAccounts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""CashBankAccounts""
            WHERE ""InstitutionId"" = v_inst
              AND ""AccountNumber"" ~ '^953201[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""CashBankAccounts""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AccountNumber"" IS NULL OR ""AccountNumber"" !~ '^953201[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""CashBankAccounts"" SET ""AccountNumber"" = '953201' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 02: SavingsAccounts.AccountNumber (90000xxxxxxx -> 9532020001..)
    IF to_regclass('public.""SavingsAccounts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""SavingsAccounts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""SavingsAccounts""
            WHERE ""InstitutionId"" = v_inst
              AND ""AccountNumber"" ~ '^953202[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""SavingsAccounts""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AccountNumber"" IS NULL OR ""AccountNumber"" !~ '^953202[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""SavingsAccounts"" SET ""AccountNumber"" = '953202' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 03: LoanAccounts.AccountNumber (LN-*, 509532* -> 9532030001..)
    IF to_regclass('public.""LoanAccounts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""LoanAccounts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""LoanAccounts""
            WHERE ""InstitutionId"" = v_inst
              AND ""AccountNumber"" ~ '^953203[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""LoanAccounts""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AccountNumber"" IS NULL OR ""AccountNumber"" !~ '^953203[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""LoanAccounts"" SET ""AccountNumber"" = '953203' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 04: ShareAccounts.AccountNumber
    IF to_regclass('public.""ShareAccounts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""ShareAccounts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""ShareAccounts""
            WHERE ""InstitutionId"" = v_inst
              AND ""AccountNumber"" ~ '^953204[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""ShareAccounts""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AccountNumber"" IS NULL OR ""AccountNumber"" !~ '^953204[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""ShareAccounts"" SET ""AccountNumber"" = '953204' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 05: TermDepositAccounts.AccountNumber (FD-SMOKE-001 -> 9532050001..) + replace stale references
    IF to_regclass('public.""TermDepositAccounts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""TermDepositAccounts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""TermDepositAccounts""
            WHERE ""InstitutionId"" = v_inst
              AND ""AccountNumber"" ~ '^953205[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"", ""AccountNumber"" FROM ""TermDepositAccounts""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AccountNumber"" IS NULL OR ""AccountNumber"" !~ '^953205[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_old := r.""AccountNumber"";
                v_next := v_next + 1;
                v_new := '953205' || LPAD(v_next::text, 4, '0');
                UPDATE ""TermDepositAccounts"" SET ""AccountNumber"" = v_new WHERE ""Id"" = r.""Id"";
                IF v_old IS NOT NULL AND v_old <> '' THEN
                    IF to_regclass('public.""FinancialTransactions""') IS NOT NULL THEN
                        UPDATE ""FinancialTransactions""
                        SET ""Reference"" = REPLACE(""Reference"", 'TD-OPEN-' || v_old, v_new),
                            ""Narration"" = REPLACE(""Narration"", v_old, v_new)
                        WHERE ""InstitutionId"" = v_inst
                          AND (""Reference"" LIKE '%' || v_old || '%' OR ""Narration"" LIKE '%' || v_old || '%');
                    END IF;
                    IF to_regclass('public.""JournalLines""') IS NOT NULL THEN
                        UPDATE ""JournalLines""
                        SET ""Memo"" = REPLACE(REPLACE(""Memo"", 'TD-OPEN-' || v_old, v_new), v_old, v_new)
                        WHERE ""InstitutionId"" = v_inst
                          AND ""Memo"" LIKE '%' || v_old || '%';
                    END IF;
                END IF;
            END LOOP;
        END LOOP;
    END IF;

    -- 06: FinancialTransactions.Number (000001, TD-*, etc. -> 9532060001..)
    IF to_regclass('public.""FinancialTransactions""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""FinancialTransactions"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""Number"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""FinancialTransactions""
            WHERE ""InstitutionId"" = v_inst
              AND ""Number"" ~ '^953206[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""FinancialTransactions""
                WHERE ""InstitutionId"" = v_inst
                  AND (""Number"" IS NULL OR ""Number"" !~ '^953206[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""FinancialTransactions"" SET ""Number"" = '953206' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 07: JournalEntries.Number (309532*, J-TD-*, etc. -> 9532070001..)
    IF to_regclass('public.""JournalEntries""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""JournalEntries"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""Number"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""JournalEntries""
            WHERE ""InstitutionId"" = v_inst
              AND ""Number"" ~ '^953207[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""JournalEntries""
                WHERE ""InstitutionId"" = v_inst
                  AND (""Number"" IS NULL OR ""Number"" !~ '^953207[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""JournalEntries"" SET ""Number"" = '953207' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 08: CollectionCases.CaseNumber (COL-000001 -> 9532080001..)
    IF to_regclass('public.""CollectionCases""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""CollectionCases"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""CaseNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""CollectionCases""
            WHERE ""InstitutionId"" = v_inst
              AND ""CaseNumber"" ~ '^953208[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""CollectionCases""
                WHERE ""InstitutionId"" = v_inst
                  AND (""CaseNumber"" IS NULL OR ""CaseNumber"" !~ '^953208[0-9]{4,}$')
                ORDER BY ""OpenedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""CollectionCases"" SET ""CaseNumber"" = '953208' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 09: MobileMoneyTransactions.InternalReference (MOMO-* -> 9532090001..)
    IF to_regclass('public.""MobileMoneyTransactions""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""MobileMoneyTransactions"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""InternalReference"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""MobileMoneyTransactions""
            WHERE ""InstitutionId"" = v_inst
              AND ""InternalReference"" ~ '^953209[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""MobileMoneyTransactions""
                WHERE ""InstitutionId"" = v_inst
                  AND (""InternalReference"" IS NULL OR ""InternalReference"" !~ '^953209[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""MobileMoneyTransactions"" SET ""InternalReference"" = '953209' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 11: ImportBatches.Reference (IMP-* -> 9532110001..)
    IF to_regclass('public.""ImportBatches""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""ImportBatches"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""Reference"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""ImportBatches""
            WHERE ""InstitutionId"" = v_inst
              AND ""Reference"" ~ '^953211[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""ImportBatches""
                WHERE ""InstitutionId"" = v_inst
                  AND (""Reference"" IS NULL OR ""Reference"" !~ '^953211[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""ImportBatches"" SET ""Reference"" = '953211' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 12: FixedAssets.AssetNumber (-> 9532120001..)
    IF to_regclass('public.""FixedAssets""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""FixedAssets"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AssetNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""FixedAssets""
            WHERE ""InstitutionId"" = v_inst
              AND ""AssetNumber"" ~ '^953212[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""FixedAssets""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AssetNumber"" IS NULL OR ""AssetNumber"" !~ '^953212[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""FixedAssets"" SET ""AssetNumber"" = '953212' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 13: SavingsProducts.AccountNumber (blank/non-conforming -> 9532130001..)
    IF to_regclass('public.""SavingsProducts""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""SavingsProducts"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""AccountNumber"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""SavingsProducts""
            WHERE ""InstitutionId"" = v_inst
              AND ""AccountNumber"" ~ '^953213[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""SavingsProducts""
                WHERE ""InstitutionId"" = v_inst
                  AND (""AccountNumber"" IS NULL OR ""AccountNumber"" !~ '^953213[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""SavingsProducts"" SET ""AccountNumber"" = '953213' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;

    -- 14: Clients.ReferenceNo (130001.. -> 9532140001..)
    IF to_regclass('public.""Clients""') IS NOT NULL THEN
        FOR v_inst IN SELECT DISTINCT ""InstitutionId"" FROM ""Clients"" LOOP
            SELECT COALESCE(MAX(SUBSTRING(""ReferenceNo"" FROM 7)::bigint), 0)
            INTO v_next
            FROM ""Clients""
            WHERE ""InstitutionId"" = v_inst
              AND ""ReferenceNo"" ~ '^953214[0-9]{4,}$';

            FOR r IN
                SELECT ""Id"" FROM ""Clients""
                WHERE ""InstitutionId"" = v_inst
                  AND (""ReferenceNo"" IS NULL OR ""ReferenceNo"" !~ '^953214[0-9]{4,}$')
                ORDER BY ""CreatedAt"", ""Id""
            LOOP
                v_next := v_next + 1;
                UPDATE ""Clients"" SET ""ReferenceNo"" = '953214' || LPAD(v_next::text, 4, '0') WHERE ""Id"" = r.""Id"";
            END LOOP;
        END LOOP;
    END IF;
END $$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
