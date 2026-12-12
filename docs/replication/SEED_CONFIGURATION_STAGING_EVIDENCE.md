# Staging evidence note: configuration seed phase 3

Task: `AIMSCAMS-ENTERPRISE-CONFIG-SEED-2026-11-26-01`
Date: 2026-11-26
Status: Read-only staging evidence and follow-up. This note does not authorize schema changes, commit, push, merge, promotion or deployment. Seeding authority comes only from the owner decisions recorded in `SEED_CONFIGURATION_PROVENANCE.md` and `C1_CONFIGURATION_SEED_DECISION_NOTE.md`.

## Purpose and authority

The owner approved continuation through phases 3–10 for the configuration seed. Phase 3 was limited to read-only staging inspection for fields that could not be resolved from the governed extraction manifest. This note closes that evidence phase.

The governed manifest remains the approved seed source:

- Path: `C:\Users\atili\AppData\Local\Temp\aimscams-seed-manifest-2026-11-26.md`
- SHA-256: `39D1FA57F23016100FDEB36B3328770349F991D15AB24744B3BDAFA5F4920C62`
- Provenance: `docs/replication/SEED_CONFIGURATION_PROVENANCE.md`

This note adds staging evidence only. It does not change the manifest hash, seed definitions, tests, schema, gate results or decision register.

## Method and exclusions

Evidence was captured from the staging instance at `https://cams.wakandi.co.tz` using browser accessibility snapshots on browser pages 2 and 3. Navigation, dropdown opening, row-menu opening, edit-form viewing and `Escape` were read-only UI actions. No field was edited and no save, submit, delete, export, payment, posting, approval or other staging mutation was performed.

The following were excluded from transcription and from seeding:

- account-menu identity, chat-widget identifiers and session chrome;
- member, client, customer, staff, user and tenant records;
- personal names, contacts, identity numbers and transaction history;
- balances, opening balances and generated member account numbers.

Generated product and ledger reference numbers are recorded below only as staging configuration evidence. They are not approved seed values and must not be hardcoded as runtime identifiers.

Evidence classifications follow `.opencode/reference/concepts.md`: `VERIFIED`, `INFERRED`, `ASSUMED` and `UNKNOWN`.

Handling rules approved by the owner remain in force:

- `N.A.` means null or omit. It is not a literal string value.
- A blank field means null or omit. It is not an empty string replacement.
- `Select option`, `Select Permission` and `Select ledger` are placeholders showing no selected value.
- A dropdown option list proves availability only. It does not prove a selected value or an Enterprise identifier mapping.
- A staging observation does not become an approved Enterprise field mapping without an owner or architect decision where the target is missing, required or ambiguous.

## Accounting settings and institution profile

| ID | URL | Field or context | Exact displayed value | Classification | Treatment decision |
|---|---|---|---|---|---|
| A1 | `/settings/accounting-settings?tab=0` | `Inter-BranchLedgerCode` button | `Select option` | VERIFIED | No selected ledger. Omit `AccountingSettings.InterBranchLedgerId`. Mapping remains UNKNOWN. |
| A2 | `/settings/accounting-settings?tab=0` | `Inter-BranchLedgerCode` helper text | `Select Inter-BranchLedgerCode` | VERIFIED | Confirms A1 is a placeholder, not a value. |
| A3 | `/settings/accounting-settings?tab=0` | Open ledger dropdown options | `[1001] - Wakandi`; `[1002] - Cash on Hand`; `[1003] - BANK CRDB`; `[1005] - BANK NMB`; `[1011] - Teller 2`; `[1012] - Teller 1`; `[1201] - ASSET LOAN`; `[1202] - EMERGENCY LOAN`; `[1203] - BUSINESS LOAN`; `[1204] - HOUSING LOAN` | VERIFIED for availability | Evidence only. These are choices, not a selected value. No Enterprise ledger Guid mapping is evidenced. Do not seed. |
| A4 | `/settings/accounting-settings?tab=2` | `General settings` → `Decimal places` | `2` | VERIFIED | No approved Enterprise seed target is mapped. Defer; no tax or rounding implementation. |
| A5 | `/settings/accounting-settings?tab=2` | `General settings` → `Tax Percentage (%)` | `30` | VERIFIED | No approved tax implementation or target row. Defer. |
| A6 | `/settings/accounting-settings?tab=2` | `General settings` → `Tax Amount Threshold` | `100000000` | VERIFIED | No approved tax implementation or target row. Defer. |
| A7 | `/settings/accounting-settings?tab=2` | `Name` field or column | Not observed | VERIFIED for this tab; INFERRED for absence elsewhere | `AccountingSettings.Name` remains unresolved. Owner or architect decision required. |
| A8 | `/settings/account` | `Info` → `Credit Union Name` | `MFSL MFI` | VERIFIED as institution-profile text; INFERRED as a mapping to `AccountingSettings.Name` | Do not seed automatically. A8 is not on the accounting settings page and has product-identity implications. Owner decision required. |

## Branches

| ID | URL | Exact row values | Classification | Treatment decision |
|---|---|---|---|---|
| B1 | `/settings/branch` | `MFSL MWANZA`; `Active`; Branch Code `N/A`; Address `N/A`; Region `Mwanza`; District `NYAMAGANA`; Ward `N/A` | VERIFIED | Branch Code is UNKNOWN. `N/A` is not seeded. Branch remains deferred. |
| B2 | `/settings/branch` | `MFSL ARUSHA`; `Active`; Branch Code `N/A`; Address `N/A`; Region `Arusha`; District `ARUSHA CBD`; Ward `KALOLENI` | VERIFIED | Branch Code is UNKNOWN. `N/A` is not seeded. Branch remains deferred. |
| B3 | `/settings/branch` | `Main Branch (default)`; `Active`; Branch Code `N/A`; Address `N/A`; Region `Dar es Salaam`; District `ILALA`; Ward `N/A` | VERIFIED | Branch Code is UNKNOWN. `N/A` is not seeded. Branch remains deferred. |
| B4 | Governed manifest, not staging | Opening hours `08:00`–`17:00` from the Edit Branch form | VERIFIED from governed source | Reserved for a later owner-approved branch package. No branch is seeded by this note. |
| B5 | `/settings/branch`, MFSL MWANZA Edit Branch form | `Branch Name *` = `MFSL MWANZA`; `Branch Code` textbox blank | VERIFIED | Confirms B1. There is no exact code to seed. Do not substitute an empty string or a generated code. |
| B6 | `/settings/branch`, MFSL ARUSHA Edit Branch form | `Branch Name *` = `MFSL ARUSHA`; `Branch Code` textbox blank | VERIFIED | Confirms B2. There is no exact code to seed. Do not substitute an empty string or a generated code. |
| B7 | `/settings/branch`, Main Branch Edit Branch form | `Branch Name *` = `Main Branch`; `Branch Code` textbox blank | VERIFIED | Confirms B3. There is no exact code to seed. Do not substitute an empty string or a generated code. |

## Savings product

All savings observations use `/settings/products/savings/edit/1` unless an ID says otherwise.

| ID | Section | Field | Exact displayed value | Classification | Treatment decision |
|---|---|---|---|---|---|
| C1 | Details | `Name *` | `DOWN PAYMENT` | VERIFIED | Approved by the owner on 2026-11-26 and seeded as `SavingsProduct.Name`. |
| C2 | Details | `Type` | `Deposits` | VERIFIED | Approved and seeded as `SavingsProduct.Type`. The CLR default `Savings` was not retained. |
| C3 | Details | `Description` | blank | VERIFIED | Null or omit. Seeded as null. |
| C4 | Accounting | `Account Name *` | `DOWN PAYMENT` | VERIFIED | Approved and seeded as `SavingsProduct.AccountName`. This resolved the previously required missing field. |
| C5 | Accounting | `General Ledger Code *` | `[2010] Down Payment` | VERIFIED | Approved ledger code `2010`, seeded as `SavingsProduct.GeneralLedgerCode`. The ledger was already in the approved COA seed; no new ledger was created. |
| C6 | Accounting | `Interest Payout Account Name` | blank | VERIFIED | Null or omit. Seeded as null. |
| C7 | Accounting | `Interest Payout General Ledger Code` | `Select ledger` | VERIFIED placeholder | No selected value. Seeded as null. |
| C8 | Terms | `Minimum Balance *` | `0` | VERIFIED | Explicit numeric value, not `N.A.`. Seeded as `0m`. |
| C9 | Terms | `Minimum Transaction Amount *` | `1` | VERIFIED | Seeded as `1m`. |
| C10 | Terms | `Maximum Transaction Amount *` | `100000000` | VERIFIED | Seeded as `100000000m`. |
| C11 | Terms | `Permission` | `Select Permission` | VERIFIED placeholder | No selected value. Seeded as null. |
| C12 | Terms | `Allowed As Guarantor` | checked | VERIFIED | Seeded as `true`. |
| C13 | Terms | `Allowed As Collateral` | checked | VERIFIED | Seeded as `true`. |
| C14 | Terms | `Primary Account` | unchecked | VERIFIED | Seeded as `false`. |
| C15 | Terms | `Allowed Multiple Accounts` | unchecked | VERIFIED | Seeded as `false`. |
| C16 | Terms | `Allow Interest Payout` | unchecked | VERIFIED | Seeded as `false`. |
| C17 | Charges | `Add Charges On Transfer` | unchecked | VERIFIED | Seeded as `false`. |
| C18 | Charges | `Saving Product Charges` rows | No rows observed in the expanded snapshot | VERIFIED for the captured snapshot | No charge row was invented. The seeded product has an empty charge collection. |
| C19 | `/settings/products/savings` | List row: `Name`, `Type`, `Account Number`, `General Ledger Code`, `Description` | `DOWN PAYMENT`; `Deposits`; `953290000016`; `2010`; `N/A` | VERIFIED for staging evidence | Generated account number `953290000016` is excluded from seed and is not hardcoded. `Description` is null or omit. |

## Fee setup and policy lists

The first snapshots of some policy pages showed `No data available` while the pages were still loading. Follow-up snapshots after full load corrected that transient observation.

| ID | URL | Exact displayed value | Classification | Treatment decision |
|---|---|---|---|---|
| D1 | `/settings/products/fee-penalties` | `No data available` | VERIFIED | No fee-master rows are recovered. Existing deferral remains. |
| D2 | `/settings/policies/credit-product-policy`, after full load | `ASSET FINANCING`; `EMERGENCY LOAN`; `STAFF LOAN`; `BUSINESS LOAN`; `HOUSING LOAN` | VERIFIED | Five policy rows exist in staging, but `CreditProductPolicy.Code` is still not observed. No policy row is seeded. |
| D3 | `/settings/policies/membership-policy`, after full load | `GROUP POLICY`, `Group`, savings `No`, shares `No`, fees `No`, member activation `Yes`, self-onboarding `No`, status `Approved`; `INDIVIDUAL`, `Individual`, savings `No`, shares `No`, fees `No`, member activation `Yes`, self-onboarding `No`, status `Approved` | VERIFIED | Membership-policy rows exist in staging. No approved Enterprise mapping or required field set is documented. No membership policy is seeded. |
| D4 | `/settings/policies`, Holidays tab | `Working Days` checkboxes Monday through Sunday all checked | VERIFIED | Working days were observed but not seeded. No holiday rows were observed or inferred. |
| D5 | `/settings/policies/credit-product-policy`, ASSET FINANCING edit form | `Name *` = `ASSET FINANCING`; `Loan Type`; `Description`; no `Code` field observed | VERIFIED for this form | `CreditProductPolicy.Code` remains UNKNOWN. No code is invented. |

## Loan product charges

The same two charge rows were observed on all five loan product detail pages. `N.A.` in the repayment column is treated as null or omit.

| ID | Product and URL | Charge row exact displayed values | Classification | Treatment decision |
|---|---|---|---|---|
| E1 | ASSET FINANCING, `/settings/products/loan/5` | `Payment Upon Processing And Disbursement`; `N.A.`; `LOAN MANAGEMENT FEE`; `Percentage`; `Loan Amount`; `5%` | VERIFIED | Defer. No standalone charge master and no approved percent-to-decimal conversion. |
| E2 | ASSET FINANCING, `/settings/products/loan/5` | `Payment Upon Delayed Repayment`; `N.A.`; `LOAN PENALTY`; `Percentage`; `Current Due Principal And Interest`; `0.5%` | VERIFIED | Defer for the same reason as E1. |
| E3 | EMERGENCY LOAN, `/settings/products/loan/4` | Same six values as E1 | VERIFIED | Defer for the same reason as E1. |
| E4 | EMERGENCY LOAN, `/settings/products/loan/4` | Same six values as E2 | VERIFIED | Defer for the same reason as E1. |
| E5 | STAFF LOAN, `/settings/products/loan/3` | Same six values as E1 | VERIFIED | Defer for the same reason as E1. |
| E6 | STAFF LOAN, `/settings/products/loan/3` | Same six values as E2 | VERIFIED | Defer for the same reason as E1. |
| E7 | BUSINESS LOAN, `/settings/products/loan/2` | Same six values as E1 | VERIFIED | Defer for the same reason as E1. |
| E8 | BUSINESS LOAN, `/settings/products/loan/2` | Same six values as E2 | VERIFIED | Defer for the same reason as E1. |
| E9 | HOUSING LOAN, `/settings/products/loan/1` | Same six values as E1 | VERIFIED | Defer for the same reason as E1. |
| E10 | HOUSING LOAN, `/settings/products/loan/1` | Same six values as E2 | VERIFIED | Defer for the same reason as E1. |

Comparison result: the management fee row and penalty row are identical across all five products. The observed `5%` and `0.5%` strings are VERIFIED display values only. Their stored numeric representation remains UNKNOWN, so no percentage conversion is implemented. No `Occurance` value was observed and no literal generated identifier is hardcoded.

## Loan product stages

Headers observed on each detail page: `Loan Stage`, `Default Role`, `Default Assignee`, `Description`. Every `Default Assignee` and `Description` cell displayed `N.A.` and is treated as null or omit.

| ID | Product | Stage → default role exact values | Classification | Treatment decision |
|---|---|---|---|---|
| F1 | ASSET FINANCING | `KYC & Documentation` → `Loan Officer`; `Guarantor & Collateral` → `Credit Officer`; `Eligibility & Credit Verification` → `Accountant`; `Sanctions & Approval` → `Managing Director` | VERIFIED | No Enterprise loan-stage entity or `LoanProduct` field is approved. Defer; architect decision required. |
| F2 | EMERGENCY LOAN | Same four stage-to-role pairs as F1 | VERIFIED | Defer as F1. |
| F3 | STAFF LOAN | Same four stage-to-role pairs as F1 | VERIFIED | Defer as F1. |
| F4 | HOUSING LOAN | Same four stage-to-role pairs as F1 | VERIFIED | Defer as F1. |
| F5 | BUSINESS LOAN | `KYC & Documentation` → `Admin`; `Guarantor & Collateral` → `Admin`; `Eligibility & Credit Verification` → `Admin`; `Sanctions & Approval` → `Admin` | VERIFIED | Defer as F1. Difference from F1 is recorded, not normalized. |

## Loan product accounting mappings

The `Account` strings use the staging format `generated account number:display name:ledger code`. Ledger codes correspond to already seeded COA ledgers. The generated account numbers are evidence only and are excluded from Enterprise seeding.

| ID | Product | Account type | Exact displayed account string | Exact type | Classification | Treatment decision |
|---|---|---|---|---|---|---|
| G01 | ASSET FINANCING | `Loan Portfolio Account` | `953290000041:Loan Portfolio Account:1201` | `Assets` | VERIFIED | Defer. No approved `LoanProduct` accounting target. |
| G02 | ASSET FINANCING | `Accrued Account` | `953290000042:ACCRUED INTEREST:1505` | `Assets` | VERIFIED | Defer as G01. |
| G03 | ASSET FINANCING | `Income From Interest` | `953290000043:INCOME INTEREST:4001` | `Income` | VERIFIED | Defer as G01. |
| G04 | ASSET FINANCING | `Expenses Losses Written Off` | `953290000044:BAD DEBTS:5004` | `Expense` | VERIFIED | Defer as G01. |
| G05 | ASSET FINANCING | `Overpayment Account` | `953290000045:OVERPAYMENTS:2004` | `LIABILITIES` | VERIFIED | Defer as G01. |
| G06 | ASSET FINANCING | `Loan Suspense Account` | `953290000046:LOAN SUSPENSE:1206` | `Assets` | VERIFIED | Defer as G01. |
| G07 | EMERGENCY LOAN | `Loan Portfolio Account` | `953290000035:Loan Portfolio Account:1202` | `Assets` | VERIFIED | Defer as G01. |
| G08 | EMERGENCY LOAN | `Accrued Account` | `953290000036:Accrued interest:1505` | `Assets` | VERIFIED | Defer as G01. |
| G09 | EMERGENCY LOAN | `Income From Interest` | `953290000037:Income from Interest:4002` | `Income` | VERIFIED | Defer as G01. |
| G10 | EMERGENCY LOAN | `Expenses Losses Written Off` | `953290000038:Expenses Losses Written Off:5004` | `Expense` | VERIFIED | Defer as G01. |
| G11 | EMERGENCY LOAN | `Overpayment Account` | `953290000039:Overpayments:2004` | `LIABILITIES` | VERIFIED | Defer as G01. |
| G12 | EMERGENCY LOAN | `Loan Suspense Account` | `953290000040:Loan Suspense:1206` | `Assets` | VERIFIED | Defer as G01. |
| G13 | STAFF LOAN | `Loan Portfolio Account` | `953290000029:Loan Portfolio Account:1205` | `Assets` | VERIFIED | Defer as G01. |
| G14 | STAFF LOAN | `Accrued Account` | `953290000030:Accrued interest:1505` | `Assets` | VERIFIED | Defer as G01. |
| G15 | STAFF LOAN | `Income From Interest` | `953290000031:Income from Interest:4005` | `Income` | VERIFIED | Defer as G01. |
| G16 | STAFF LOAN | `Expenses Losses Written Off` | `953290000032:Expenses Losses Written Off:5004` | `Expense` | VERIFIED | Defer as G01. |
| G17 | STAFF LOAN | `Overpayment Account` | `953290000033:Overpayments:2004` | `LIABILITIES` | VERIFIED | Defer as G01. |
| G18 | STAFF LOAN | `Loan Suspense Account` | `953290000034:Loan Suspense:1205` | `Assets` | VERIFIED | Defer as G01. |
| G19 | STAFF LOAN | `Income from write off` | `953290000079:reverse written off:1205` | `Assets` | VERIFIED | Defer as G01. Only STAFF LOAN displayed this extra row. |
| G20 | BUSINESS LOAN | `Loan Portfolio Account` | `953290000023:Loan portfolio account:1203` | `Assets` | VERIFIED | Defer as G01. |
| G21 | BUSINESS LOAN | `Accrued Account` | `953290000024:Accrued interest:1505` | `Assets` | VERIFIED | Defer as G01. |
| G22 | BUSINESS LOAN | `Income From Interest` | `953290000025:Income from interest:4004` | `Income` | VERIFIED | Defer as G01. |
| G23 | BUSINESS LOAN | `Expenses Losses Written Off` | `953290000026:Expenses Losses Written Off:5004` | `Expense` | VERIFIED | Defer as G01. |
| G24 | BUSINESS LOAN | `Overpayment Account` | `953290000027:Overpayments:2004` | `LIABILITIES` | VERIFIED | Defer as G01. |
| G25 | BUSINESS LOAN | `Loan Suspense Account` | `953290000028:Loan suspense:1206` | `Assets` | VERIFIED | Defer as G01. |
| G26 | HOUSING LOAN | `Loan Portfolio Account` | `953290000017:Loan Portfolio Account:1204` | `Assets` | VERIFIED | Defer as G01. |
| G27 | HOUSING LOAN | `Accrued Account` | `953290000018:Accrued interest:1505` | `Assets` | VERIFIED | Defer as G01. |
| G28 | HOUSING LOAN | `Income From Interest` | `953290000019:Income from Interest:4003` | `Income` | VERIFIED | Defer as G01. |
| G29 | HOUSING LOAN | `Expenses Losses Written Off` | `953290000020:Expenses Losses Written Off:5004` | `Expense` | VERIFIED | Defer as G01. |
| G30 | HOUSING LOAN | `Overpayment Account` | `953290000021:Overpayments:2004` | `LIABILITIES` | VERIFIED | Defer as G01. |
| G31 | HOUSING LOAN | `Loan Suspense Account` | `953290000022:Loan Suspense:1206` | `Assets` | VERIFIED | Defer as G01. |

## Decision status after follow-up

1. Closed: the owner approved the savings-product package C1–C18 on 2026-11-26. The exact row is implemented through the existing seed path and recorded in `SEED_CONFIGURATION_PROVENANCE.md`. C19 remains evidence only.
2. Closed as deferred for this package: all three branch rows display `N/A` for Branch Code and all three Edit Branch forms have a blank `Branch Code` textbox. There is no exact code to seed. Do not convert `N/A` or a blank field into a code.
3. Open: decide whether `/settings/account` → `Credit Union Name` may be used for `AccountingSettings.Name`, noting that AIMSCams Enterprise remains the product identity and Wakandi is a reference only.
4. Open: supply an exact inter-branch ledger mapping if `AccountingSettings.InterBranchLedgerId` is required. The staging button shows `Select option`; the dropdown options prove availability only.
5. Open: supply exact `CreditProductPolicy.Code` values or confirm that all five policies remain deferred. No `Code` field was observed in the edited policy form.
6. Open: decide whether loan charges, loan stages, product GL mappings, membership policies, holidays, tax settings and accounting settings need new Enterprise entities or fields. No schema change is authorized by this note.
7. Final gate status for the full frontend suite is recorded in the final gate section of `SEED_CONFIGURATION_PROVENANCE.md`. No assertion may be weakened, skipped or deleted.

## Evidence references

All references below are temporary working artifacts under `C:\Users\atili\AppData\Local\Temp\opencode\`. Their SHA-256 values are recorded for traceability; this governed note is the durable summary.

| Artifact | SHA-256 | Used for |
|---|---|---|
| `wakandi-accounting-interbranch-full-current.txt` | `1F9B12E142D7E84175E3DAD9E45FDFCD8300A1CE3C59AE2B9F9BEC7CCBA59C2E` | A1–A3 |
| `wakandi-accounting-general-loaded.txt` | `FAFA0E9910B54DB116CE23DE122DB1D7A363DA7BC8646F91167D736DBD240C0E` | A4–A7 |
| `wakandi-settings-general-full-current.txt` | `69DF95164D8A92BF61ED560B44844E3C404575278808FA90778BCECF87565C41` | A8 |
| `wakandi-branch-current-loaded.txt` | `7352E5EDB732C3F8C5E64076D5F3EC716C9F48671F31C0A55660FC96AC7C20EB` | B1–B3 |
| `wakandi-savings-current.txt` | `9DD1BDF57930F5C751AEEE6A580E039CE198951494E43791F2075DC27C6023B9` | C19 |
| `wakandi-savings-detail-loaded.txt` | `C77E80AFD4C08255CA0959331A9E2F9239C2BC9CC73CD11F9E16325A0BF7C95D` | C1–C3 |
| `wakandi-savings-detail-expanded.txt` | `56E938C25E1B05E5E59CE9A29DC9E3AE175EC6A6814BC3AEC82A287D36788BA4` | C4–C7, C18 |
| `wakandi-savings-terms.txt` | `192F4894EA8A16614B9D139517D4BE388C459C1DCF62C4252A52ACAF1B346397` | C8–C17 |
| `wakandi-fee-penalties.txt` | `E42E055350F04F1394C474BCC07A60D37CA062D24EF3186B76D1CE426547F1BF` | D1 |
| `wakandi-credit-policies-current.txt` | `9514A9B915847CD12377242714855CB9DE93D864DA32698A6075996FCB2754C1` | D2 |
| `wakandi-policies-current.txt` | `C5BF8C099279BC7C781D194921891E73BDC009C72E36BEB786A0C4745AECF1B9` | D3 |
| `wakandi-loan-asset-detail.txt` | `58893302CC9B429FF3E0CEAAA0098DC5AE18B9F13E89CF18DE3F8496A24C60CB` | E1–E2, F1, G01–G06 |
| `wakandi-loan-emergency-detail.txt` | `316AD2E0C4B62A946AA8DE48111B0E8DF170BD74BB929C8608D1AACD031B40ED` | E3–E4, F2, G07–G12 |
| `wakandi-loan-staff-detail.txt` | `0BB08DA95FC9817DF43E3FB12540C2C04EAF37236145A90DE6A8F919942C6FD7` | E5–E6, F3, G13–G19 |
| `wakandi-loan-business-detail.txt` | `48459D94D5A0692B1D1CD542D2B353BE14BF587866424C48A2B88B488FA74AB6` | E7–E8, F5, G20–G25 |
| `wakandi-loan-housing-detail.txt` | `533A4E05FFE88D4661F374CE7D9E310F8E889728FF3876BAB5A00D279C780944` | E9–E10, F4, G26–G31 |

### Read-only follow-up artifacts

Hash list: `C:\Users\atili\AppData\Local\Temp\opencode\wakandi-followup-hashes-2026-11-26.txt`. Every snapshot below was captured read-only on 2026-11-26.

| Artifact | SHA-256 | Used for |
|---|---|---|
| `wakandi-followup-accounting-interbranch-options.txt` | `6E712E10D712097F9F269E860E1A3EDDE0069DF05BE9BCDDC793578A6F51D3F0` | Open inter-branch dropdown, initial state |
| `wakandi-followup-accounting-interbranch-options-loaded.txt` | `7AFEEEC5694A9F6C48F2DF36728052085CF98EDB1B622863EA1D8FA5BBB956D6` | Open inter-branch dropdown after load |
| `wakandi-followup-accounting-tab0.txt` | `7DD08B28E3230490F2E3879C0230974FE653AF5007FCFD3FDA01C3C403ABD6F5` | Inter-branch settings initial state |
| `wakandi-followup-accounting-tab0-loaded.txt` | `DFD8EB5C0163DA39532CE8DB746A3268E592E68D728C8E87912EBE24E99688A8` | A1–A2 after load |
| `wakandi-followup-accounting-tab2-clicked.txt` | `B63F3638562FCC491B60D5BC0C21C128B8C59A26D2CA0FB2F56C78E4FAE58071` | A4–A6 after selecting the loaded tab |
| `wakandi-followup-accounting-tab2-loaded.txt` | `26329992BAC1CC3F1D8920B45EAB0D19E116113024B8988AA304FDE25F1920C9` | A4–A7 initial tab load |
| `wakandi-followup-accounting-tab2-reloaded.txt` | `C6DE73E47DC2DCB455928A2135BE4732E42DBAAB6083370C4C900B30E7605002` | A4–A7 after reload |
| `wakandi-followup-branch-current-loaded.txt` | `C2F912BCA975995BD9B45304D34A8A3BED443CFD282A7C7975C752973CA59C58` | B1–B3 |
| `wakandi-followup-branch-edit-1.txt` | `E52D3768A386BAB661F5641BD8788421E1AC567C3A8B10FDC1F8DFCC5D54A480` | B5 form initial state |
| `wakandi-followup-branch-edit-1-loaded.txt` | `4AACFEEE5E90A1A0800E4E94673EA83F2E9E68AAB2C4FD4DEFCF4E235960AF50` | B5 loaded form |
| `wakandi-followup-branch-edit-2-state.txt` | `1D220ABC8D57145FAC13F47D4D06EA1D880FB4B716EB0D8B4FDD12197DF2F34C` | B6 loaded form |
| `wakandi-followup-branch-edit-3-loaded.txt` | `08FB428B556A2A66625478FF68CF86A36B7A33218DD5E4B4C19FE1641029DC26` | B7 loaded form |
| `wakandi-followup-branch-loaded.txt` | `60B1A6B80C3C433ACF0CE856E0267F63BC310FB8DC532DA363CB76191854ED2B` | Earlier branch list load |
| `wakandi-followup-branch-row-menu.txt` | `917FEB1C69864946F2A2A755F3D95572D182316237D81CA9D8BD2A36189C861B` | Read-only branch row menu |
| `wakandi-followup-credit-policy-edit-1.txt` | `8AA93263EFB2CD8570C2ADB1B7300EEA45DFD14BC357D7D7D9B9DF563790C623` | D5 form initial state |
| `wakandi-followup-credit-policy-edit-1-loaded.txt` | `A11FE1C80FA6343572CED80190056AA9F826481CE75718D1ABA06BEB845DA606` | D5 loaded form |
| `wakandi-followup-policies-credit-product-initial.txt` | `E15159AF65BBF72F3AE60023760E0E8A7D9D26E7C4AC7D17F56D28E3648CC978` | D2 transient loading state |
| `wakandi-followup-policies-credit-product-loaded.txt` | `AA800A7B9DD7E8CC0843692114D9C3C7EDCC445F4D086F51F4B066B79C3D15D7` | D2 after full load |
| `wakandi-followup-policies-holidays-initial.txt` | `5FD7650FF94FFDB860E13CB8B956EB32BAC7F65DD6D056BD2E5A85E13CF5F25F` | D4 initial state |
| `wakandi-followup-policies-holidays-list.txt` | `767D45F71682042EAB1EEE746395151E1E1F5EC567D583ACF90C1EB9ABC0C235` | D4 list view click state |
| `wakandi-followup-policies-holidays-loaded.txt` | `767D45F71682042EAB1EEE746395151E1E1F5EC567D583ACF90C1EB9ABC0C235` | D4 loaded working days |
| `wakandi-followup-policies-hub.txt` | `BD97360DD593D7989344C0A2AFC815C221AFEE466AB291F5F2BACB312E28B696` | Policy tab inventory |
| `wakandi-followup-policies-membership-loaded.txt` | `7915FAD37FCCC2539C68FA62B223769412C8A927FB0167CFBDEFF05E3C1C495B` | D3 after full load |
| `wakandi-followup-settings-account-current.txt` | `61172CCFF407A3CC28EB4461139932CB009E2D870F77F4F89C46D7EFC628D469` | A8 institution-profile text |

## Close-out statement

Phase 3 evidence capture and the read-only follow-up are complete. No staging record was changed. The owner-approved C1–C18 savings row was implemented through the existing Enterprise seed path; that authority is recorded in `SEED_CONFIGURATION_PROVENANCE.md` and `C1_CONFIGURATION_SEED_DECISION_NOTE.md`, not created by this evidence note. Branch codes remain confirmed absent/blank. Policy rows and holiday working days were observed but are not seeded. All other unresolved fields remain deferred or open as listed above.
