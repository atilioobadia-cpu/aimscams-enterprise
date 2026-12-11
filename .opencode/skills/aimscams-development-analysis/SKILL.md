---
name: aimscams-development-analysis
description: Bridges Wakandi investigation evidence to AIMSCams implementation requirements. Use when analysing observed Wakandi surfaces for development, extracting requirements from governed docs, decomposing features into implementation tasks, or planning development work based on investigation evidence.
---

# AIMSCams development analysis

This skill packages the minimum authoritative context needed for analysing Wakandi investigation evidence and producing AIMSCams implementation requirements.

## When to use

- Analysing a Wakandi surface (report, screen, workflow) for AIMSCams implementation.
- Extracting requirements from governed observation docs.
- Decomposing observed features into independently verifiable development tasks.
- Planning development work based on investigation evidence.
- Bridging the gap between "what Wakandi shows" and "what AIMSCams should build."

## Required reading order

1. `C:\Users\atili\aimscams-source\AGENTS.md` — project instructions and investigation corpus index.
2. `C:\Users\atili\aimscams-source\docs\cams-intelligence\DOCUMENTATION-INDEX.md` — document inventory.
3. `C:\Users\atili\aimscams-source\docs\cams-intelligence\00-governance\deferred-work-baseline.md` — deferred items.
4. `C:\Users\atili\aimscams-source\docs\cams-intelligence\00-governance\open-questions.md` — unresolved questions.
5. The relevant governed doc(s) for the surface being analysed.
6. `C:\Users\atili\aimscams-source\docs\09-system-blueprint.md` — AIMSCams specification (147 pages, 13 flows).
7. `C:\Users\atili\aimscams-source\docs\10-technology-stack.md` — stack, deployment, modules, DB invariants.
8. `C:\Users\atili\aimscams-source\UI_CONTRACT.md` — UI contract.
9. `C:\Users\atili\aimscams-source\DECISIONS.md` — settled decisions (D-018 to D-026).

## Evidence discipline

- Wakandi is a **reference system only**. AIMSCams Enterprise remains the product identity.
- Never transfer real member, staff, customer, tenant or financial data from Wakandi into AIMSCams. Use synthetic data only.
- Classify every statement as VERIFIED, INFERRED, ASSUMED, or UNKNOWN.
- A Wakandi UI element existing is not proof that AIMSCams should implement it identically.
- Do not turn an inference or assumption into a verified requirement.

## Task decomposition rules

1. One clear owner per task.
2. Bounded scope with explicit non-goals.
3. Measurable acceptance criteria.
4. Evidence and documentation requirements.
5. Failure handling and escalation.
6. Prompt quality score minimum 16/18 before dispatch.

## Agent coordination

- Use `aimscams-requirements-analyst` for requirement decomposition.
- Use `aimscams-prompt-architect` for prompt design.
- Use `aimscams-evidence-auditor` for independent verification.
- Use `software-architect` for architecture review.
- Use `fullstack-developer` for implementation.
- Use `qa-engineer` for independent testing.
- Use `security-reviewer` for security review.

## Development analysis workflow

1. **Identify surface** — by WKD-UI ID and route.
2. **Read governed doc** — extract VERIFIED observations.
3. **Map to spec** — link observations to AIMSCams requirements.
4. **Gap analysis** — observed vs. specified vs. implemented.
5. **Task briefs** — one per independently verifiable work package.
6. **Dependencies** — implementation sequence.
7. **Risks** — conflicts, unknowns, open questions.
8. **Decomposition** — recommended agent/task assignment with prompt scores.