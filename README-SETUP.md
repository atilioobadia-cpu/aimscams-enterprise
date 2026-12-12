# AIMSCams Super Intelligence — project-scoped package

This package adds a project-scoped primary orchestrator, three focused subagents, and reusable
skills. It does not modify global OpenCode configuration, existing global agents, MCP servers,
plugins, providers, or project `AGENTS.md`.

## Important installation sequence

1. Run `.opencode/scripts/audit-opencode.ps1` from the AIMSCams repository root **before**
   installing the new `.opencode` files. The script is read-only and redacts configuration values.
2. Review the audit output. Keep a copy outside the repository if it contains machine-specific
   paths.
3. Extract/merge this package into the AIMSCams repository root. If `.opencode` already exists,
   merge the new files; do not replace the directory.
4. Start/restart OpenCode from the AIMSCams repository root, or run `/reload` in an existing session.
5. Select `aimscams-super-intelligence` from the agent selector. It is a primary agent but is
   deliberately not set as the global or project default.
6. Ask it to run its own preflight inventory. It must compare the live setup with the audit report
   before delegating any work.

## Supervised execution model

- Delegation to configured subagents is allowed.
- File edits and shell commands require OpenCode approval.
- The orchestrator must not change global configuration or existing global agents.
- The orchestrator must not install, remove, reconfigure, or disable MCP servers or plugins.
- Commits, pushes, merges, deployments, migrations, financial operations, external messages,
  destructive actions, and changes to production data require explicit owner approval.
- No real member, staff, customer, tenant, or financial data may be copied into fixtures or docs.
- Existing project `AGENTS.md`, `DECISIONS.md`, accepted architecture, and security rules remain
  authoritative.

## What is included

- `.opencode/agents/aimscams-super-intelligence.md`
- `.opencode/agents/aimscams-prompt-architect.md`
- `.opencode/agents/aimscams-requirements-analyst.md`
- `.opencode/agents/aimscams-evidence-auditor.md`
- `.opencode/skills/aimscams-orchestration/SKILL.md`
- `.opencode/skills/aimscams-prompt-engineering/SKILL.md`
- `.opencode/skills/aimscams-context-engineering/SKILL.md`
- `.opencode/skills/aimscams-verification/SKILL.md`
- `.opencode/scripts/audit-opencode.ps1`
- `.opencode/reference/concepts.md`
- `.opencode/templates/task-ledger-template.md`

## Verification boundary

This package has been authored against the current OpenCode V2 documentation for Markdown agents,
agent modes and permissions, project skills, MCP configuration and plugin discovery. It has not
been loaded into your Windows OpenCode runtime in this chat. Run the audit script and then use
OpenCode itself to confirm the agent and skills appear. Do not claim runtime verification until
that check succeeds.

## Smoke test (run after install)

1. `opencode --version` succeeds and reports a V2 build.
2. The audit script runs with no errors and reports the four new agents and four new skills.
3. All authoritative project documents in the audit report are FOUND (or their absence is
   explicitly accepted and recorded). For AIMSCams Enterprise these include CONSTRAINTS.md,
   access-rules.md, financial-rules.md, ui-direction.md and the docs/replication plans.
4. `aimscams-super-intelligence` appears in the agent selector as a primary agent and can be
   selected for a session.
5. The three `aimscams-*` subagents appear in the subagent catalogue.
6. The four `aimscams-*` skills load when requested by name.
7. A Tier 1 task completes without delegation and produces the expected one-line acceptance result.
8. A Tier 3 task triggers the full protocol and reaches an independent evidence-auditor review.
