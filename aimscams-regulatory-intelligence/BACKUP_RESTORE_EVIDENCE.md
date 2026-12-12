# Backup and Restore Evidence

**Date:** 2026-12-05
**Scope:** Automated PostgreSQL backup, retention, integrity verification, monitoring, restore rehearsal and post-restore reconciliation for the AIMSCAMS Enterprise development cluster.
**Environment:** PostgreSQL 17 at `127.0.0.1:55440`, source database `aimscams_enterprise_dev`, isolated restore target `aimscams_restore_test`.

---

## 1. What was implemented

| Capability | Implementation |
|---|---|
| Automated backup | `tools/backup-enterprise-db.ps1` runs `pg_dump -Fc` against the configured database. |
| Credential handling | Reads the cluster administrator secret from a DPAPI-protected file; the password is held only in process memory and cleared in `finally`. |
| Integrity verification | Runs `pg_restore --list` against every dump and requires at least one archive object. |
| Tamper/age evidence | Writes a SHA-256 manifest per dump under `%LOCALAPPDATA%\AIMSCAMS-Enterprise\backup-manifests`. |
| Retention | Keeps the newest 7 verified dumps and removes older dump/manifest pairs. |
| Logging | Appends timestamped INFO/ERROR/ALERT lines to `%LOCALAPPDATA%\AIMSCAMS-Enterprise\backup.log`. |
| Monitoring | `tools/verify-backup-freshness.ps1` checks newest-backup age (≤ 26 h), manifest presence, and SHA-256 match; writes `monitoring\backup-status.json`; exits non-zero on failure. |
| Scheduling | `tools/register-backup-tasks.ps1` registers daily tasks: backup at 02:00, monitor at 02:30. |
| Restore guard | `tools/restore-enterprise-db.ps1` requires `-Confirm`, refuses live database names without an explicit override, and requires the target name to look isolated (`restore`, `rehearsal`, or `scratch`). |
| Restore verification | Verifies the dump hash, recreates the isolated target, restores with `--no-owner --no-privileges`, then runs `tools/restore-integrity.sql`. |

---

## 2. Executed backup evidence

Two verified backups were produced on 2026-12-05. The first was used for the restore rehearsal; the second was produced by the registered scheduled task.

| Field | Backup used for rehearsal | Scheduled-task backup |
|---|---|---|
| File | `aimscams_enterprise_dev_20261205_185434.dump` | `aimscams_enterprise_dev_20261205_185617.dump` |
| Size | 215,029 bytes | 215,029 bytes |
| Archive objects | 403 | 403 |
| SHA-256 | `EE25F5F04F189F0013D1F47F8E58310D6E3D3F50F5B8DFA7C61B1643B7E91ADF` | `CF0933D02A52CFB18DA667C2425D7284514932237557E39918D527AF7BBE6476` |
| `pg_dump` exit | 0 | 0 |
| `pg_restore --list` | Accepted | Accepted |
| Manifest `verified` | true | true |

Backup log excerpts:

```
2026-12-05T15:54:37Z [INFO] verified backup=...aimscams_enterprise_dev_20261205_185434.dump objects=403 sha256=EE25...
2026-12-05T15:55:43Z [INFO] restore rehearsal healthy target=aimscams_restore_test backup=...185434.dump
2026-12-05T15:56:40Z [INFO] verified backup=...aimscams_enterprise_dev_20261205_185617.dump objects=403 sha256=CF09...
```

**Scheduled-task execution**

| Task | Last run | Last result | Next run |
|---|---|---|---|
| `AIMSCAMS-Enterprise-Backup` | 2026-12-05 18:56:07 | 0 | 2026-12-06 02:00 |
| `AIMSCAMS-Enterprise-BackupMonitor` | 2026-12-05 18:56:37 | 0 | 2026-12-06 02:30 |

The freshness monitor reported `healthy: true`, `backupAgeHours: 0`, and no problems.

---

## 3. Restore rehearsal evidence

Command:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/restore-enterprise-db.ps1 `
  -BackupFile "C:\Users\atili\AppData\Local\AIMSCAMS-Enterprise\backups\aimscams_enterprise_dev_20261205_185434.dump" `
  -TargetDatabase aimscams_restore_test -Confirm
```

Result (`monitoring\last-restore-verification.json`):

```json
{
  "checkedAtUtc": "2026-12-05T15:55:43.6455696Z",
  "backupFile": "...\\aimscams_enterprise_dev_20261205_185434.dump",
  "targetDatabase": "aimscams_restore_test",
  "restoreExitCode": 0,
  "checks": {
    "public_tables": "61",
    "applied_migrations": "50",
    "unbalanced_journals": "0",
    "journal_debit_total": "0",
    "journal_credit_total": "0",
    "savings_gl_credit_net": "0",
    "savings_subsidiary_total": "0"
  },
  "verdict": "HEALTHY"
}
```

### Full-table comparison

An exact per-table row count was generated for every user table in both databases and compared. Result:

- Dev tables: 61
- Restored tables: 61
- Differences: **none**. All 61 table row counts are identical.

Key values:

| Check | Dev | Restored |
|---|---|---|
| Public tables | 61 | 61 |
| `__EFMigrationsHistory` | 50 | 50 |
| Unbalanced journals | 0 | 0 |
| Journal debit total | 0 | 0 |
| Journal credit total | 0 | 0 |
| Savings GL credit net (code 2100) | 0 | 0 |
| Savings subsidiary total | 0 | 0 |

**Interpretation and limitation:** the development database currently holds no posted journals and no savings accounts, so the financial checks are satisfied trivially at zero. They prove that the restore preserves schema, migration state, configuration/seed data, clients, products, and loan records, and that the reconciliation queries execute correctly. They do **not** prove that a non-zero posted journal survives restore. That requires the P4-03 PostgreSQL acceptance run with controlled postings, after which the same script can be rerun to produce non-zero evidence.

---

## 4. Retention and storage posture

| Control | State |
|---|---|
| Dump format | PostgreSQL custom format (`-Fc`), readable by `pg_restore`. |
| Retention | 7 verified dumps. |
| Storage location | `%LOCALAPPDATA%\AIMSCAMS-Enterprise\backups` (local disk, same host). |
| Secret protection | DPAPI-protected administrator secret; not written to logs. |
| Hash manifest | SHA-256 per dump; monitor re-verifies. |
| Off-site copy | **Not implemented.** |
| Encryption at rest | **Not implemented beyond host disk encryption, if any.** |
| WAL archiving / point-in-time recovery | **Not verified or configured by this tooling.** |
| Restore drill | Performed into an isolated database on the same cluster. |

---

## 5. Gaps and closure conditions

| ID | Gap | Owner | Severity | Closure condition |
|---|---|---|---|---|
| BR-01 | Local-only backups | DevOps | High | Replicate verified dumps to encrypted off-site/off-host storage with independent credentials and a tested retrieval path. |
| BR-02 | No PITR | DevOps | High | Enable WAL archiving, verify a base backup plus WAL replay, document RPO/RTO, and rehearse. |
| BR-03 | Scheduled task runs only while the user is logged on (`LogonType=Interactive`) | DevOps | Medium | Move to a dedicated service identity with access to protected secrets and prove the task runs after logoff/reboot. |
| BR-04 | Restore rehearsal has no non-zero financial postings | QA | Medium | Complete P4-03, take a backup with posted savings/loan journals, restore, and prove debit=credit and subsidiary=GL on non-zero data. |
| BR-05 | Retention is count-based, not compliance-based | Compliance/DevOps | Medium | Set retention to the approved records-retention period and protect backups from deletion before that date. |
| BR-06 | Monitor alerts only to a local log/status file | DevOps | Medium | Route monitor failure to a monitored alert channel with an owner and escalation path. |
| BR-07 | Same-host restore target shares the source cluster | DevOps | Low | Add a restore rehearsal on independent hardware or an isolated cluster. |

---

## 6. Verdict

Automated, verified, retained and monitored backups are **operational on this host**, and a full restore rehearsal into an isolated database **succeeded with exact structural parity**. The remaining backup gaps are about production durability and independent recovery (off-site, encryption, PITR, service identity), not about the correctness of the dump/restore mechanism.
