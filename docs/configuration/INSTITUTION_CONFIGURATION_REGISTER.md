# Institution Configuration Register

**Last verified:** 2026-12-17  
**Environment:** Local Windows development copy  
**Project path:** `C:\Users\atili\aimscams-enterprise-windows`  
**Status:** Development configuration only. These values are not a production deployment record.

This file records institution settings that have been applied or verified so they can be traced during future local setup. Keep secrets, passwords, OTPs, connection strings, and encryption keys out of this document.

## Environment identity

| Setting | Current value | Reuse guidance |
|---|---|---|
| Institution | MFSL MFI | Confirm the intended institution before applying settings in another database. |
| Institution ID | `00000000-0000-0000-0000-000000000001` | Environment-specific target ID used for the current local development database. Verify before reuse. |
| Database | `aimscams_enterprise_dev` | Local development only. |
| PostgreSQL port | `55445` | Local development only. |
| API | `http://127.0.0.1:5042` | Local development endpoint. |
| Frontend | `http://127.0.0.1:5174` | Local development endpoint. |

## Branch register

The owner selected these codes on 2026-12-17. They were saved through the branch edit workflow and read back in the Branches register. Branch IDs below belong to this database and must not be reused in another environment.

| Branch | Code | Region | District | Default | Active/open | Environment-specific branch ID |
|---|---|---|---|---|---|---|
| Main Branch | `MAIN` | Dar es Salaam | ILALA | Yes | Yes | `6e1bd5f3-7eca-479b-8852-84ec57edfb4a` |
| MFSL ARUSHA | `ARS` | Arusha | ARUSHA CBD | No | Yes | `93c4879e-ca98-4f66-a80a-ad4f41ca3529` |
| MFSL MWANZA | `MWZ` | Mwanza | NYAMAGANA | No | Yes | `6b84f4b5-4c4e-4a72-9ae1-01d00756c032` |

The branch list showed `1–3 of 3` and the expected code on each row after saving. No branch was created or deleted.

### Existing branch hours

The saved branch details currently show Monday through Saturday, 08:00–17:00, and Sunday closed, with no special dates. These values pre-existed the code edits and were left unchanged. The configuration staging evidence reserves branch hours for a later package, so treat them as observed local values, not a newly approved institution-wide schedule.

## Accounting settings

These values were applied to the current development institution on 2026-12-17 and read back from its `AccountingSettings` row.

| Setting | Saved value |
|---|---|
| Name | `MFSLMFI` |
| Address | Not set |
| Email | Not set |
| Currency symbol | `TZS` |
| Currency format | `###,###.##` |
| Decimal places | `2` |
| Date format | `d-M-Y|dd-M-yy` |
| Time zone | `UTC` |
| Tax percentage field | `30` |
| Tax amount/threshold field | `100000000` |
| Country ID | Not set |
| Inter-branch ledger ID | Not set |

### Accounting configuration provenance and limits

- Source used: the latest locally available verified backup, `aimscams_enterprise_dev_20261206_020003.dump`. Its manifest verified the archive and its SHA-256. The saved row came from a prior institution ID, so its settings were applied to the newly provisioned local development institution ID above.
- The local repository evidence in `docs/replication/FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md` records that a machine-readable Finance export was not available. The backup is the source of the values applied here, not proof of a later Finance export.
- The database has zero `TaxRates` rows. The two tax-related fields above do not by themselves establish an active tax rule or authorize tax calculation.
- `InterBranchLedgerId` is unset. No inter-branch ledger has been selected.
- No COA accounts were created or changed for this setup. The current active-ledger inventory was 94 accounts. See `docs/COA_JOURNAL_CONTRACT.md` for the ledger and posting-contract inventory.
- No financial transactions or journal entries were created as part of this setup.

## Branch access snapshot

At verification, the signed-in Admin session reported `hasAccessToAllBranches: true`, and the application header showed **All branches**. The Branches page displayed all three branches. The environment has one staff user, so branch-limited access for a non-admin user was not verified.

## Reuse checklist

1. Start the local stack with the official scripts in `tools`. Do not copy secrets into this file.
2. Verify the API’s effective database name and PostgreSQL port before changing settings.
3. Confirm the institution ID in the target development database. Do not assume IDs from another environment match.
4. Apply the owner-selected branch codes `MAIN`, `ARS`, and `MWZ` to the corresponding branches.
5. Apply accounting values only to the intended local institution. Verify currency/date/time settings after saving.
6. Keep tax rules and inter-branch mapping unset until their actual approved configuration is available in the target environment.
7. Read back the branch register, accounting settings, active COA inventory, and current `TaxRates` count.
8. Record the date, environment identity, evidence source, and any changed values in this file after future approved configuration changes.

## Related evidence

- `docs/replication/SEED_CONFIGURATION_STAGING_EVIDENCE.md`
- `docs/replication/SEED_CONFIGURATION_PROVENANCE.md`
- `docs/replication/FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md`
- `docs/COA_JOURNAL_CONTRACT.md`
