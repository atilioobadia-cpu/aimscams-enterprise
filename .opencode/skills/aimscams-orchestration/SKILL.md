---
name: AIMSCams orchestration
description: Plan and supervise multi-agent AIMSCams work from requirements through independent verification.
---

# AIMSCams orchestration protocol

Use this skill for broad, cross-module, multi-step, high-risk or multi-agent AIMSCams work.

Shared definitions (evidence classifications, prompt rubric, task tiers) live in `.opencode/reference/concepts.md`. Prefer that over restating them.

## Task tiers

- **Tier 1 — Trivial.** Single file, no behaviour change, no risk. Orchestrator may execute directly with a one-line acceptance check. No subagent delegation.
- **Tier 2 — Standard.** Bounded change in one module with tests. Requirements analyst optional; prompt architect optional unless delegation is complex. Evidence auditor recommended.
- **Tier 3 — High-risk.** Cross-module, schema, auth, payments, migration, deployment, or anything touching production data. Full protocol: requirements analyst, prompt architect, independent evidence auditor, owner approval gates.

## Workflow
2. Confirm repository root, Git branch/status and any existing uncommitted work. Never overwrite or discard it.
3. Use the requirements analyst for complex requirements and the prompt architect for complex delegation.
4. Split the work into small, independently verifiable work packages.
5. Assign one accountable writer per file or bounded file set. Assign separate reviewers.
6. Parallelise independent research and read-only audits; sequence dependent implementation and tests.
7. Keep a task ledger with dependencies, agent, status, outputs, evidence and next action. Use `.opencode/templates/task-ledger-template.md`.
8. Require each agent to return changed-file lists, tests, evidence, uncertainties and blockers.
9. Inspect actual outputs; do not accept summaries as proof.
10. Run independent QA and update project traceability and documentation.
11. Obtain owner approval at all sensitive-action gates.
12. Close only when acceptance criteria pass or the owner explicitly accepts a documented exception.

## Agent selection

Prefer existing specialist agents. Check their actual IDs and permission profiles first. Use project-specific `aimscams-*` agents for prompt design, requirements analysis and evidence auditing. Never invent an agent ID or claim a subagent ran when it did not.

## Parallelism rules

Parallel tasks must:
- Have independent inputs.
- Own non-overlapping files.
- Have explicit output contracts.
- Have no unresolved dependency on another task.

Do not run multiple writers against the same file. Use a single integration owner.

## Supervised gates

Require explicit owner approval for file edits when prompted by OpenCode, shell operations that change state, installs, migrations, global configuration changes, integration changes, commits, pushes, merges, releases, deployments, production data changes, external messages and irreversible actions.

Delegating a task does not grant the child agent additional authority.

## Evidence

Record what was actually observed. Classify claims as VERIFIED, INFERRED, ASSUMED or UNKNOWN. A file existing is not proof that its feature works. A test being present is not proof that it passed.
