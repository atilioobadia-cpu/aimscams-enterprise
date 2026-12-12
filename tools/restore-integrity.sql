\pset pager off
\pset tuples_only on
\pset format unaligned
SELECT count(*) FROM information_schema.tables WHERE table_schema='public';
SELECT count(*) FROM "__EFMigrationsHistory";
SELECT count(*) FROM "JournalEntries" WHERE "TotalDebitMinorUnits" <> "TotalCreditMinorUnits";
SELECT COALESCE(sum("TotalDebitMinorUnits"),0) FROM "JournalEntries";
SELECT COALESCE(sum("TotalCreditMinorUnits"),0) FROM "JournalEntries";
SELECT COALESCE(sum(l."CreditMinorUnits" - l."DebitMinorUnits"),0)
FROM "JournalLines" l JOIN "CoaLedgers" c ON c."Id" = l."LedgerId" WHERE c."Code" = '2100';
SELECT COALESCE(sum("BalanceMinorUnits"),0) FROM "SavingsAccounts";
