# AIMSCAMS Enterprise System Documentation

**Status:** In progress  
**Purpose:** Entry point and completeness register for the system's product,
functional, technical, security, operational, and verification documentation.

This document does not assert that planned behavior is implemented. Each
requirement must be classified as confirmed, planned, unresolved, or retired and
linked to evidence before it is treated as an accepted system contract.

## Documentation rules

- Source code and current test behavior describe implementation. They do not by
  themselves establish intended business policy.
- Owner-approved decisions and verified official requirements are authoritative
  for intended behavior.
- Historical audits and reference-system observations are evidence sources,
  not automatic requirements.
- Mark unverified statements `UNVERIFIED` and unresolved decisions `OPEN`.
- For financial, regulatory, permission, and data-retention rules, record the
  source, effective date, owner, and verification evidence.
- Keep this index current when a canonical document is added, renamed, or
  superseded. Record significant architectural decisions as ADRs under the
  repository's established convention after checking for one.

## System specification

The existing [full system specification](aimscams-full-system-specification.md)
is the broad product and domain starting point. Its own status is a planning and
implementation guide. It must be reconciled with the running implementation and
approved business rules before being treated as a complete as-built
specification.

The completed specification is expected to cover the sections below.

| Section | Canonical source or next work | Status |
|---|---|---|
| Product purpose, scope, boundaries | Full system specification, sections 1–2 | In progress |
| Users, roles, permissions, institution and branch scope | `docs/replication/PERMISSION_MAPPING.md`, backend authorization code | In progress |
| Modules, pages, exact routes and nested routes | `docs/ui-modernization/full-route-inventory.txt`, `src/routing/routes.ts` | Inventory exists, behavior mapping incomplete |
| Functional requirements by module | Full system specification plus module specifications to be added | In progress |
| Workflows, state transitions and validation | `docs/replication/SOURCE_WORKFLOW_INVENTORY.md`, tests, service code | In progress |
| Business and financial rules | Domain services, tests, approved policy sources | In progress, some rules unresolved |
| Data model and ownership | `backend/EnterpriseDbContext.cs`, entity definitions and migrations | In progress |
| API and integration contracts | `backend/Program.cs`, endpoint and service code, API tests | Inventory and contracts incomplete |
| UI and accessibility requirements | `CONSTRAINTS.md`, `ui-direction.md`, `docs/ui-modernization/` | Standards exist, implementation evidence incomplete |
| Reporting and calculations | Report services and report tests under `backend/Reporting` and `backend.tests` | In progress |
| Security, privacy and audit | Security services, `docs/replication/SECURITY_ACCEPTANCE_REPORT.md`, approved policies | In progress |
| Non-functional requirements | Full system specification, section 10, plus measurable targets to be agreed | Mostly unverified |
| Deployment and operations | `README.md`, `README-SETUP.md`, `docs/WINDOWS_LOCAL_SETUP.md`, operational code | In progress |
| Test and acceptance strategy | `AGENTS.md`, phase plans and evidence logs | Rules exist, systemwide evidence incomplete |
| Glossary and references | Existing domain and replication documents | To be consolidated |

## Existing canonical and supporting documents

### Project contract and UI standards

- [AGENTS.md](../AGENTS.md) — agent responsibilities, safeguards, phase gates,
  and systemwide evidence rules.
- [CONSTRAINTS.md](../CONSTRAINTS.md) — project constraints.
- [ui-direction.md](../ui-direction.md) — approved UI direction.
- [UI modernization standard](ui-modernization-standard.md) — shared visual
  standard.
- [UI modernization plan and evidence](ui-modernization/) — phase plans,
  route inventory, checklists, status, and evidence.

### Product and workflow references

- [Full system specification](aimscams-full-system-specification.md) — broad
  product domains and proposed requirements.
- [Exact requirements and report mapping](aimscams-exact-requirements-and-report-mapping.md)
  — requirement and report reference material.
- [Source page inventory](replication/SOURCE_PAGE_INVENTORY.md) — pages observed
  in the reference source system. It is not the enterprise route inventory.
- [Source workflow inventory](replication/SOURCE_WORKFLOW_INVENTORY.md) —
  observed workflow behavior and documented enterprise differences.
- [Permission mapping](replication/PERMISSION_MAPPING.md) — permission mapping
  reference.

### Technical and operational references

- [README](../README.md) — project overview, technology, and local commands.
- [Backend integration status](BACKEND_INTEGRATION_STATUS.md) — integration
  status reference.
- [Chart of accounts and journal contract](COA_JOURNAL_CONTRACT.md) — accounting
  contract reference.
- API endpoints are currently implemented in `backend/Program.cs` and related
  endpoint/service files. A generated, versioned API reference remains to be
  established.
- Data entities are defined across `backend/` and mapped by
  `backend/EnterpriseDbContext.cs`. A reviewed entity and relationship catalog
  remains to be established.

## Documentation work register

| Work item | Deliverable | Status |
|---|---|---|
| Establish this navigation and completeness register | This document | Started |
| Reconcile the existing system specification against current source | Updated specification with source links and confirmed/planned/open labels | Not started |
| Document each implemented module and workflow | Module specifications with permissions, states, validations, and failure paths | Not started |
| Document API endpoints and authorization | Endpoint catalog with request, response, permission, and error contracts | Not started |
| Document data entities and relationships | Reviewed data catalog with tenant/branch ownership and lifecycle | Not started |
| Document financial calculations and posting rules | Approved calculation contracts and test references | Not started |
| Document reports and exports | Report catalog with sources, filters, calculations, permissions, and reconciliation | Not started |
| Document security, privacy, audit, and retention | Reviewed security and data-handling specification | Not started |
| Document deployment, backup, restore, monitoring, and recovery | Operations guide tied to supported environments | Not started |
| Complete verification traceability | Requirement-to-route-to-code-to-test-to-evidence matrix | Not started |

## Proposed per-module record

Each module specification should identify:

1. Purpose, users, scope, and dependencies.
2. Routes and screens, including nested views, dialogs, and wizards.
3. Required permissions and institution/branch data scope.
4. Entities and fields read or changed.
5. Workflow states, transitions, validation, and approval rules.
6. Financial calculations and posting behavior where applicable.
7. API operations and failure responses.
8. Loading, empty, error, unavailable, and permission-denied behavior.
9. Audit events, privacy, retention, and export behavior.
10. Acceptance tests and visible UI evidence links.
11. Confirmed facts, planned behavior, open questions, and source references.

## Completion standard

The documentation is complete only when every registered module and route has
an owner-reviewed specification, every material requirement has a traceable
source and acceptance method, and unresolved behavior is clearly listed. A
documentation index or generated code inventory alone does not satisfy this
standard.
