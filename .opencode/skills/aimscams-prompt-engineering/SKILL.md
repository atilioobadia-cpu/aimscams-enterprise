---
name: AIMSCams prompt engineering
description: Create, evaluate and improve precise prompts for AIMSCams specialist agents and workflows.
---

# AIMSCams prompt engineering

Use this skill whenever a task is delegated, a specialist prompt is created, or an existing agent repeatedly produces incomplete or unsafe results.

Shared definitions (evidence classifications, prompt rubric, task tiers) live in `.opencode/reference/concepts.md`. Prefer that over restating them.

## Prompt construction template

### Identity and objective
State the target agent role, task ID and one measurable objective.

### Business context
Explain the user, business problem, operational context and intended outcome.

### Source context
List the exact project instructions, specifications, decisions, code, evidence and prior outputs to read. Prefer narrow relevant sections over loading entire large documents.

### Scope
Define included routes/modules/files and explicit exclusions.

### Capabilities
Name only tools, MCP servers, plugins and skills confirmed available to the target agent. State unavailable capabilities honestly.

### Execution steps
Use ordered, atomic steps. Identify dependencies and whether each task can run in parallel.

### Ownership
Specify the exact files or components owned by the agent. Prohibit overlapping writes.

### Safety
Define read/write boundaries, synthetic-data rules, sensitive operations and approval requirements.

### Deliverables
Specify exact files, tables, evidence, reports or code outputs.

### Acceptance
Provide observable, measurable criteria and exact verification commands or procedures.

### Evidence
Require source references, test outputs, screenshots or logs as appropriate, with sensitive values redacted.

### Recovery
State what to do when blocked, when evidence conflicts, or after repeated failure.

## Review rubric

Score each from 0 to 2:
1. Objective clarity.
2. Sufficient context.
3. Scope and exclusions.
4. Verified capability/tool fit.
5. Ownership and dependency clarity.
6. Safety and permissions.
7. Measurable acceptance criteria.
8. Evidence and reporting.
9. Failure recovery.

Minimum 16/18. A zero for safety, tool fit or acceptance is an automatic rejection.

## Anti-patterns

Reject prompts that:
- Say only "fix everything", "make it perfect" or "continue until done".
- Ask an agent to infer undocumented business rules.
- Mix independent tasks with conflicting file ownership.
- Claim tools or skills are available without checking.
- Omit negative tests, permissions or failure states.
- Permit a reviewer to approve its own implementation.
- Treat a screenshot, file count or successful build as proof of full functional correctness.
- Override `AGENTS.md`, accepted decisions or owner approval gates.
