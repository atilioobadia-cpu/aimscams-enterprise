---
name: AIMSCams verification
description: Define evidence-backed acceptance gates and independently verify AIMSCams changes and investigations.
---

# AIMSCams verification

Use this skill to design acceptance criteria, review agent outputs and close work packages.

Shared definitions (evidence classifications, prompt rubric, task tiers) live in `.opencode/reference/concepts.md`. Prefer that over restating them.

## Verification levels

- Inventory: confirms that a file, route, field or tool exists.
- Static: confirms structure, types, schema, links or configuration validity.
- Unit: confirms isolated logic.
- Integration: confirms component interactions and persistence contracts.
- End-to-end: confirms user-visible workflow in a real browser or deployed environment.
- Independent review: a separate agent inspects actual evidence and outputs.

Do not substitute one level for another.

## Evidence classifications

- VERIFIED: directly observed or reproducibly tested.
- INFERRED: plausible interpretation supported by partial evidence.
- ASSUMED: temporary proposition not yet confirmed.
- UNKNOWN: insufficient evidence.

## Acceptance matrix

For every criterion record:
- Requirement ID.
- Acceptance criterion.
- Verification level required.
- Procedure or command.
- Actual result.
- Evidence reference.
- Status: PASS, FAIL, BLOCKED, NOT RUN or UNKNOWN.
- Reviewer.

## Release discipline

A successful build does not prove functional correctness. A passing unit test does not prove a complete workflow. A screenshot does not prove that a control behaves correctly. A page is complete only when the criteria appropriate to its scope have passed.

The implementing agent cannot be the sole reviewer. Use a separate QA or evidence auditor.

## Reporting

Report exact checks and outcomes. Never claim a test, browser action, audit, deployment or mutation occurred unless the result is available. Preserve unresolved issues and accepted risks explicitly.
