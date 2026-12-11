---
name: AIMSCams context engineering
description: Select and package the minimum authoritative AIMSCams context needed for accurate agent execution.
---

# AIMSCams context engineering

Use this skill before any non-trivial prompt or delegation.

Shared definitions (evidence classifications, prompt rubric, task tiers) live in `.opencode/reference/concepts.md`. Prefer that over restating them.

## Source selection

1. Always read root `AGENTS.md`.
2. Read `DECISIONS.md` when architecture, domain rules, product identity or accepted choices matter.
3. Read the specific relevant sections of the blueprint, technology stack, UI contract, deployment guide and build sequence.
4. Read the actual implementation and tests for the affected module.
5. Read relevant evidence and intelligence documents only when the task depends on them.
6. Check source dates, status and supersession notes.
7. Prefer primary project sources over copied summaries.

## Context packet

Give each subagent a compact context packet:
- Task objective.
- Relevant source paths and exact sections.
- Accepted decisions.
- Relevant data contracts and interfaces.
- Existing implementation state.
- Constraints and non-goals.
- Prior evidence and unresolved questions.
- Expected outputs and acceptance criteria.

Do not send unrelated personal data, credentials, raw reference datasets or large documents that are not needed.

## Conflict handling

When two sources conflict:
- Quote the exact source locations.
- Compare status, date and authority.
- Identify whether one supersedes the other.
- Do not silently choose if the conflict requires owner or architecture approval.

## Context freshness

Re-read mutable sources before implementation. A prior conversation summary or remembered configuration is a discovery hint, not proof of current state.
