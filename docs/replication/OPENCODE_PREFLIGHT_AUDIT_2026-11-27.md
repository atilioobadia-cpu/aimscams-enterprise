# OpenCode preflight audit — 2026-11-27

Scope: read-only inventory of the repository and OpenCode configuration before
A-02/A-06 reconciliation work. No configuration, credential, agent, skill, MCP,
plugin, provider model or repository state was changed by this audit. Secret
values were not printed; only path names, key names and presence are recorded.

## Repository and runtime

| Item | Observed value |
|---|---|
| Repository root | `C:\Users\atili\aimscams-enterprise` |
| Branch | `codex/aimscams-ui-redesign` |
| Upstream tracking | `origin/codex/aimscams-ui-redesign` |
| HEAD | `ca44344034335da2b0aca7aa2eddf2033884fe79` (`ca44344`) |
| OpenCode CLI | `opencode v2.3.2` |
| Active session model | provider `opencode`, model `big-pickle` |
| Working tree | 29 modified tracked files, 34 untracked files, 0 staged files at audit time |
| Handling | All pre-existing modified and untracked work preserved |

## Configuration files

| Path | Result |
|---|---|
| `C:\Users\atili\.config\opencode\opencode.json` | Found, 6,750 bytes. Top-level key names included `mcp`, `permissions`, `policies`, `shell`, `startup`, `timeout`, `type` and named MCP entries. Values not printed. |
| `C:\Users\atili\.config\opencode\opencode.jsonc` | Found, 1,211 bytes. Top-level key names included `mcp`, `servers`, `disabled`, and named MCP entries. Values not printed. |
| `C:\Users\atili\opencode.json` | Found, 3,956 bytes. Top-level key names included `agent`, `description`, `mode`, `tools`, `permission`-adjacent rule fields and named Playwright test agents. Values not printed. |
| `C:\Users\atili\.config\opencode\AGENTS.md` | Found, 2,946 bytes. Global rules were loaded and followed. |
| `.opencode/config.json` | Not found. |
| `.opencode/config.jsonc` | Not found. |
| `opencode.json` | Not found. |
| `opencode.jsonc` | Not found. |

No secret-bearing value, token, password, API key, OAuth credential or
environment value was copied into this report.

## Agents

Global agents under `C:\Users\atili\.config\opencode\agents`:

| Agent | Mode | Notes |
|---|---|---|
| `engineering-orchestrator` | primary | Coordinates engineering lifecycle. |
| `system-intelligence-architect` | primary | Reverse engineering and technical knowledge. |
| `software-architect` | subagent | Architecture review and design. |
| `fullstack-developer` | subagent | Approved frontend/backend implementation. |
| `qa-engineer` | subagent | Independent testing. |
| `security-reviewer` | subagent | Read-only security review. |
| `devops-ci-engineer` | subagent | CI, builds, infrastructure and operations. |

Project agents under `.opencode/agents`:

| Agent | Mode | Notes |
|---|---|---|
| `aimscams-super-intelligence` | primary | This orchestration agent. |
| `aimscams-requirements-analyst` | subagent | Requirement decomposition and traceability. |
| `aimscams-prompt-architect` | subagent | Prompt design and prompt QA. |
| `aimscams-development-analyst` | subagent | Investigation evidence to development requirements. |
| `aimscams-evidence-auditor` | subagent | Independent read-only evidence audit. |

No agent file declared a per-agent `model:` or `tools:` override; model and tool
permissions are inherited from the active OpenCode configuration and runtime.

Built-in and configured specialist IDs available in this session included
`explore`, `general`, the five project AIMSCams subagents above, and the global
engineering specialists. Only IDs visible in the live agent catalogue were used
for dispatch.

## Skills

| Location | Count | Collision |
|---|---:|---|
| `C:\Users\atili\.config\opencode\skills` | 21 | Contains `aimscams-enterprise-ui` |
| `.opencode\skills` | 6 | Contains `aimscams-enterprise-ui` |

Global AIMSCams CAMS skills present: `aimscams-cams-accounting-and-ledger`,
`aimscams-cams-api-and-integration`, `aimscams-cams-collections-and-recovery`,
`aimscams-cams-credit-operations`, `aimscams-cams-database-engineering`,
`aimscams-cams-devops-and-operations`, `aimscams-cams-domain-foundations`,
`aimscams-cams-financial-reporting`, `aimscams-cams-governance-and-approvals`,
`aimscams-cams-intelligence`, `aimscams-cams-loan-management`,
`aimscams-cams-member-management`, `aimscams-cams-payments-and-cash`,
`aimscams-cams-quality-and-testing`, `aimscams-cams-security-and-compliance`,
`aimscams-cams-shares-and-savings`, `aimscams-cams-system-architecture`,
`aimscams-cams-tanzania-regulatory-context`, `aimscams-cams-ux-and-workflow-design`,
`aimscams-cams-wakandi-benchmarking`, `aimscams-enterprise-ui`.

Project skills present: `aimscams-context-engineering`,
`aimscams-development-analysis`, `aimscams-enterprise-ui`,
`aimscams-orchestration`, `aimscams-prompt-engineering`, `aimscams-verification`.

**Duplicate skill ID:** `aimscams-enterprise-ui` exists at global and project
scope. Precedence was not tested. This audit records the collision and does not
change either copy.

## MCP servers

`opencode mcp list` reported all configured servers as connected:

- `chrome-devtools` — connected
- `chrome-devtools-current` — connected
- `context7` — connected
- `gh_grep` — connected
- `GitKraken` — connected
- `playwright` — connected
- `playwright-test` — connected
- `rea` — connected
- `shadcn` — connected

Permission-sensitive servers were not reconfigured, authenticated or used to
mutate external systems during this audit.

## Plugins

`opencode plugin list` reported one local plugin:

| ID | Version | Source |
|---|---|---|
| `gk-hooks` | `local` | `C:\Users\atili\.config\opencode\plugins\gk-hooks.js` |

`.opencode/plugins` was not found. No plugin was installed, removed, enabled or
disabled.

## Comparison with prior inventory hints

No prior OpenCode inventory report was found in the repository docs. The
historical agent and MCP hints in the orchestration instructions were compared
with the live inventory:

- All previously recorded agent IDs were present: `engineering-orchestrator`,
  `system-intelligence-architect`, `software-architect`, `fullstack-developer`,
  `qa-engineer`, `security-reviewer`, `devops-ci-engineer`.
- All previously recorded MCP names were present and connected.
- `playwright-test`, `chrome-devtools-current` and `rea` were also present.
- The `aimscams-enterprise-ui` skill collision is the only inventory collision
  detected.
- Any prior assumption that the duplicate skill precedence was resolved is
  stale; no evidence of resolution was found.

## Determination

The live inventory is sufficient for the current reconciliation work. Capability
gaps, collisions and stale assumptions are recorded above. This audit did not
grant permission to modify global configuration, install integrations, push,
deploy, or touch production or Wakandi.
