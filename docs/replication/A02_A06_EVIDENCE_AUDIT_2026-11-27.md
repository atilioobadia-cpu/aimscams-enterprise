# A-02 and A-06 independent evidence audit — 2026-11-27

Task: `EVID-A02A06-2026-11-27`.
Role: `aimscams-evidence-auditor`, read-only.
Scope: local A-02 transaction processing and A-06 transaction import evidence on
branch `codex/aimscams-ui-redesign`, HEAD
`ca44344034335da2b0aca7aa2eddf2033884fe79` (`ca44344`).

The auditor did not edit files, run tests, run builds, run migrations, use a
browser, commit, push, merge, deploy, or change system state.

## Preflight

- Branch evidence matched: `.git/HEAD` =
  `ref: refs/heads/codex/aimscams-ui-redesign`.
- HEAD evidence matched: `.git/refs/heads/codex/aimscams-ui-redesign` =
  `ca44344034335da2b0aca7aa2eddf2033884fe79`.
- GitKraken read-only branch/log view first line:
  `ca44344 feat: PDF-led product setup, registration and dashboard KPI alignment`.
- Read-only status showed tracked modifications and untracked files preserved.
- `docs/replication/SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md` remained an untracked
  working-tree record; the auditor reported no ownership change by this task.

## Claim audit

- VERIFIED source presence for A-02 routes and permissions in
  `backend/Program.cs:1787-1945`; branch scope in `2005-2035`; and antiforgery
  in `132-141` and `293-332`.
- VERIFIED source presence for maker-checker, status guards, balanced journal
  validation, posting, ledger updates, reversal and idempotency in
  `backend/Transactions/TransactionPostingService.cs:29-31`, `40-49`,
  `117-156`, `173-244`, `258-315` and `593-649`.
- VERIFIED source presence for A-06 upload/parse/preview, correction and
  revalidation, execution through the posting service, duplicate blocking and
  `IMPORTED` row status in `backend/Transactions/TransactionImportService.cs:60-65`,
  `69-195`, `197-265`, `268-368`, `289-297` and `344-346`.
- VERIFIED source presence for indexes, uniqueness and concurrency tokens in
  `backend/EnterpriseDbContext.cs:348-434`; the transaction migration in
  `backend/Migrations/20261127064957_AddTransactionProcessing.cs:35-161`; and
  audit metadata in `backend/Auditing/AuditEvent.cs:14-41`.
- VERIFIED frontend wiring in all eight parent pages requested for review.
- INFERRED runtime behavior only from inspected source and test assertions. No
  tests were replayed by the auditor.
- UNKNOWN production database behavior, production migration application,
  production identity/proxy behavior and live Finance mappings.

## Governance consistency

The auditor found the current governance records internally consistent:

- Current records describe A-02 and A-06 as locally implemented and locally
  tested, not business accepted or production ready.
  Evidence: `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md:115-128`;
  `ACCEPTANCE_REGISTER.md:29`, `33`, `35-38`, `78-79`, `177-178`, `232-238`.
- The owner directive still requires thresholds and role authorization at
  `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md:30`, and Finance-approved COA, tax and
  inter-branch integration with testing at `48-50`.
- `D-032` remains narrow commit push and fast-forward authorization, not
  deployment or production acceptance (`BLOCKERS_AND_DECISIONS.md:86`), and its
  rationale explicitly retains `NO-GO` (`68`).
- `D-036` and `D-038` require Finance configuration and editable import through
  the approved posting path (`BLOCKERS_AND_DECISIONS.md:90`, `92`).
- No current governed document reviewed claims business or production
  acceptance for A-02 or A-06.

## Overstatement review

- No unsupported completion claim was found in current governed records.
- Test naming and scope need precision:
  - `tests/transactions-workflow.spec.ts:50` says “calls the real approval
    endpoint,” but the endpoint is mocked by
    `tests/helpers/transaction-fixtures.ts:400-447`. The assertion proves UI
    request shape and body, not backend posting behavior.
  - `tests/import-workflow.spec.ts:99-102` asserts no direct
    `/api/transactions` POST after import execution. The mock helper does not
    create transactions on execute
    (`tests/helpers/transaction-fixtures.ts:518-540`), so this proves frontend
    call shape. Backend no-direct-posting evidence is in
    `backend.tests/TransactionEndpointTests.cs:224-237`.

## Test assertion review

- Frontend specs assert persisted mocked rows, journal detail rendering,
  approval/reversal reason gating, request bodies, permission-based control
  visibility, balanced UI state, endpoint ordering, import upload/mapping,
  correction, duplicate handling and permission gating.
- These are mock-based UI workflow assertions
  (`tests/helpers/transaction-fixtures.ts:399`; `tests/helpers/session.ts:113-121`).
  They do not prove backend persistence, ledger correctness or production
  behavior.
- Backend endpoint tests assert create-to-approve status transitions, balanced
  journal sums, zero reconciliation variance, audit events, missing-grant and
  self-approval denial, duplicate conflicts, single reversal, zero net balance,
  import execution into `PENDING_APPROVAL`, later approval, journal lines,
  import audit metadata, row correction, duplicate-source correction, executed
  row locking, import-create permission, journal filtering, duplicate preflight
  blocking with zero transactions created, mapped metadata and inactive-ledger
  rejection with no journal entry.
- Branch-scoped approve, reject, reverse, read and import execution behavior is
  asserted in `backend.tests/TransactionEndpointTests.cs:557-751`.
- Backend fixtures use `UseInMemoryDatabase`
  (`backend.tests/TransactionEndpointTests.cs:827-834`) and synthetic identity
  headers (`956-976`), not production PostgreSQL or live proxy identity.
- Migration tests inspect generated script and model metadata, not a production
  migration apply.
- CSRF tests cover token issuance, no-store headers, unsafe-request rejection,
  cross-cookie rejection and upload reachability, but use Development
  environment settings and `CookieSecurePolicy.SameAsRequest`
  (`backend.tests/CsrfTokenTests.cs:180-190`). This is not production
  proxy/TLS/cookie proof.
- VERIFIED weakening check: no `.only`, `test.skip`, `describe.skip`,
  `Fact(Skip`, `Theory(Skip`, `TODO`, `FIXME` or `Assert.True(true)` matches
  were found in the searched test files and directories.
- UNKNOWN: deletions relative to an earlier baseline were not established.

## Blocking findings

- `B-007` / `Q-009`: exact A-02 thresholds, fee, reversal and ledger policy
  details remain unapproved. Amount-based thresholds are not implemented.
- `B-010`: A-06 fee/tax mappings and `IMPORTED` terminology remain unconfirmed;
  non-zero fee/tax values remain invalid without approved mappings.
- `B-009` / `A-04`: integration against Finance-approved COA, tax rules,
  categories and inter-branch mappings remains unproven.
- `A-03` / `B-017` / `Q-015`: migration provenance, backup/restore, rollback,
  production CSRF origin/proxy/cookie behavior, secret store and TLS evidence
  remain open.
- `B-011` / `Q-007`: human visual review remains open.

## Non-blocking findings

- `AUD-A02A06-TEST-01` — low: future evidence records should label Playwright
  results as mock-based UI workflow coverage.
- `AUD-A02A06-TEST-02` — low: future evidence records should state that backend
  endpoint tests use an in-memory database and synthetic identity headers.
- `AUD-A02-02` — low: `backend/Transactions/TransactionPostingService.cs:150`
  returns `Ok` for an already posted transaction before the self-approval guard.
  No new mutation occurs, so this is not a demonstrated posting bypass. The
  response shape may still be ambiguous and should be documented or made
  explicit with a regression assertion.

## Remaining owner decisions

- `Q-009`: approve exact A-02 thresholds, fee, reversal and ledger policy.
- `Q-007`: identify who performs the required human visual review.
- `Q-015`: identify who supplies production CSRF/proxy/cookie, secret-store and
  TLS evidence.
- Approve fee/tax ledger mappings and confirm `IMPORTED` row terminology.
- Close A-03 production migration, backup and rollback evidence.
- Accept A-04 integration evidence against Finance-approved configuration.
- Explicitly change the `NO-GO` decision if production acceptance is intended.

## Final audit determination

**FAIL for final acceptance.** Local source and test-assertion evidence is
sufficient to show implementation work exists, but blocking business, policy,
integration, production-control, security-evidence and visual-review criteria
remain unmet.

Production acceptance remains `NO-GO`. This audit does not grant approval,
certification or final acceptance.

## Limitations

- No tests, builds, migrations, browser runs, deployments or production checks
  were replayed by the auditor.
- Reported gate counts are recorded local claims only.
- Runtime behavior is INFERRED from source and test assertions where not
  directly documented.
- Production PostgreSQL behavior, `xmin` concurrency under load, production
  CSRF/proxy/TLS/cookies, secret store, backup/restore, rollback and live
  Finance mappings are UNKNOWN.
- All requested parent pages were inspected; none remain UNKNOWN.
- No screenshots were visually reviewed.
- Test-file deletions relative to an earlier baseline were not established.
