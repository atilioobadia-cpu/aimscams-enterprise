# AIMSCams shared concepts

Single source of truth for the two definitions repeated across this package. Reference this file instead of restating the rules.

## Evidence classifications

- **VERIFIED** — directly supported by source code, approved documentation, observed behaviour or test evidence.
- **INFERRED** — reasoned from evidence but not directly observed.
- **ASSUMED** — temporary working proposition requiring confirmation.
- **UNKNOWN** — insufficient evidence.

Never turn an inference or assumption into a verified requirement. A file existing is not proof that its feature works. A test being present is not proof that it passed.

## Prompt quality rubric

Score each dimension 0-2 (maximum 18). Minimum 16 to dispatch. A zero on safety, capability fit or acceptance criteria is an automatic rejection.

1. Objective clarity.
2. Sufficient context.
3. Scope and exclusions.
4. Verified capability/tool fit.
5. Ownership and dependency clarity.
6. Safety and permissions.
7. Measurable acceptance criteria.
8. Evidence and reporting.
9. Failure recovery.

## Task tiers

Use these to avoid over-processing small work:

- **Tier 1 — Trivial.** Single file, no behaviour change, no risk (typo, formatting, comment). Orchestrator may execute directly with a one-line acceptance check. No subagent delegation.
- **Tier 2 — Standard.** Bounded change in one module with tests. Requirements analyst optional; prompt architect optional unless delegation is complex. Evidence auditor recommended.
- **Tier 3 — High-risk.** Cross-module, schema, auth, payments, migration, deployment, or anything touching production data. Full protocol: requirements analyst, prompt architect, independent evidence auditor, owner approval gates.