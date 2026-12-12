# Research method

Status: active method for this research package.

Last updated: 2026-12-04

## Evidence classes

Assign one class to every material claim.

| Class | Meaning |
|---|---|
| `VERIFIED` | The claim is directly established by an authoritative source or direct evidence, within the stated scope. |
| `PARTIALLY VERIFIED` | A primary source or direct evidence exists, but a relevant detail, amendment, applicability condition, or behavior remains unconfirmed. |
| `INFERRED` | The claim is a reasoned interpretation rather than a direct source statement. |
| `UNKNOWN` | No acceptable evidence establishes the claim. |
| `CONFLICTING` | Credible sources disagree, or the effective source cannot be determined. |

Do not use a confident tone to replace an evidence class.

## Source hierarchy

Use the strongest available source for each claim:

1. Gazette legislation, current consolidated legislation, regulator directions, and official forms issued for the relevant jurisdiction and institution type.
2. Official supervisory manuals, regulator guidance, and official reporting publications. Distinguish guidance and examples from binding instruments.
3. Management-approved institution policy and configuration. This can establish the institution's policy, not the law.
4. AIMSCams source code, tests, and existing records. These establish implementation facts, not correctness or legal applicability.
5. Authorized, read-only product observations. These establish observed interface behavior, not unseen calculations or legal rules.
6. Reference-system documentation or code, including Frappe Lending. These establish reference-system behavior only.
7. Secondary publications and inference.

Record a conflict rather than allowing a lower-ranked source to silently override a higher-ranked one.

## Claim record

For each legal or regulatory claim, record:

- Stable claim ID and concise requirement.
- Jurisdiction and regulated institution category.
- Regulated activity and any licence or delegated-authority condition.
- Instrument title, identifier, version, gazette or issue date, commencement date, and amendment status.
- Exact section, regulation, schedule, form, table, or page.
- Official URL and access date.
- Evidence class and what remains unverified.
- AIMSCams capability, data, workflow, ledger, report, and control affected.
- Legal, regulator, management, or Finance decision needed.
- Test ID or reason a test cannot yet be defined.

For non-legal claims, name the evidence type and keep it separate from the legal requirement register.

## Source handling

- Prefer the gazetted instrument or the regulator's official document over a search snippet.
- When a PDF is indexed but cannot be directly opened, record that limitation. Do not present an index extract as a full-document review.
- Distinguish publication date, instrument date, signature date, commencement date, and the date a website lists or uploads a file.
- Check for repeals, amendments, commencement notices, transition periods, and regulator directions before treating an older text as current.
- Do not assume a draft found in a feedback or consultation area is effective law.
- Do not infer Category A/B reporting frequencies from examples, older manuals, or annual report tables.
- Keep the exact report template, required fields, submission channel, frequency, and deadline as separate questions.

## Financial calculations and tests

Do not publish a calculation as implementation-ready until the source rule and operational policy are both clear. Identify the base, rate, day-count convention, date boundaries, sequence, precision, rounding stage, treatment of adjustments, and accounting impact.

Build golden cases only from independently reviewed expected results. Include boundary dates, leap years where relevant, rounding, partial and early payment, overdue periods, reversals, restructuring, and reconciliation. Record the calculation inputs, expected result, independent method, source, reviewer, and unresolved assumptions. Never claim a test ran unless it did.

## Research boundaries

- Do not access or modify live Wakandi or production systems.
- Keep the original AIMSCams source repository read-only.
- Do not use real member, customer, staff, tenant, account, or transaction data.
- Do not alter source code, database contents, or live configuration during this research.
- Do not commit, push, merge, or deploy.
- Record legal interpretations for qualified review rather than presenting them as legal advice.
