# AIMSCams Enterprise — KPI Tracker & Project Plan

**Target: Live Testing Ready by January 1, 2027**
**Created:** November 2026
**Status:** Active

---

## 1. Project Goal

Deliver AIMSCams Enterprise as a production-ready cooperative and microfinance management system, fully tested and ready for live testing with real users, by **January 1, 2027**.

### Success Criteria
- All core modules functional and tested (Members, Loans, Savings, Transactions, Accounting, Reports, Settings)
- Security and authorization verified (branch scoping, role-based access, CSRF, MFA)
- Financial calculations independently verified against approved rules
- Full UI coverage across desktop, tablet, and mobile
- Backend connected to all frontend modules with real data
- Database migrations, backup, and restore rehearsed
- No critical or high-severity open defects
- Independent QA sign-off on all modules

---

## 2. Key Performance Indicators (KPIs)

### KPI 1: Module Completion Rate
- **Definition:** Percentage of planned modules fully implemented and verified
- **Target:** 100% by Dec 15, 2026
- **Measurement:** Count of completed modules / Total planned modules × 100
- **Frequency:** Weekly
- **Data source:** Task tracker / ERPNext Project

### KPI 2: Frontend Page Coverage
- **Definition:** Percentage of planned frontend pages implemented with UI standards
- **Target:** 100% by Nov 30, 2026
- **Measurement:** Implemented pages / Total planned pages × 100
- **Frequency:** Weekly
- **Current:** Dashboard, Clients, Loan Applications, Settings (partial)

### KPI 3: Backend API Coverage
- **Definition:** Percentage of frontend modules connected to real backend APIs
- **Target:** 100% by Dec 20, 2026
- **Measurement:** Modules with live API integration / Total modules × 100
- **Frequency:** Weekly
- **Current:** Dashboard (partial), Clients (read-only), Loan Applications (read-only)

### KPI 4: Test Coverage
- **Definition:** Percentage of modules with automated test coverage
- **Target:** ≥ 80% by Dec 15, 2026
- **Measurement:** Modules with tests / Total modules × 100
- **Frequency:** Weekly

### KPI 5: Defect Resolution Rate
- **Definition:** Percentage of identified defects resolved before go-live
- **Target:** 100% of critical/high, ≥ 90% of medium by Dec 28, 2026
- **Measurement:** Resolved defects / Total identified defects × 100
- **Frequency:** Weekly

### KPI 6: Security Review Completion
- **Definition:** Percentage of modules with completed security review
- **Target:** 100% by Dec 20, 2026
- **Measurement:** Modules reviewed / Total modules × 100
- **Frequency:** Bi-weekly

### KPI 7: UI Consistency Score
- **Definition:** Percentage of pages following the system-wide layout standard (AGENTS.md)
- **Target:** 100% by Nov 30, 2026
- **Measurement:** Pages following standard / Total pages × 100
- **Frequency:** Weekly

### KPI 8: Browser Verification Coverage
- **Definition:** Percentage of pages verified in real browser at 1440px, 768px, 390px
- **Target:** 100% by Dec 28, 2026
- **Measurement:** Pages verified / Total pages × 100
- **Frequency:** Weekly

### KPI 9: Financial Accuracy
- **Definition:** All financial calculations independently verified against approved rules
- **Target:** 100% by Dec 20, 2026
- **Measurement:** Verified calculations / Total calculations × 100
- **Frequency:** Per module completion

### KPI 10: Build & Test Gate Pass Rate
- **Definition:** Percentage of CI gate runs that pass without failures
- **Target:** 100% by Dec 1, 2026
- **Measurement:** Passing runs / Total runs × 100
- **Frequency:** Per commit

---

## 3. Project Phases & Milestones

### Phase 1: Foundation & Standards (Completed)
- **Period:** Nov 1–23, 2026
- **Status:** ✅ Complete
- **Deliverables:**
  - Project scaffolding (React/Vite + ASP.NET Core + PostgreSQL)
  - Authentication (cookie-based, MFA, password reset)
  - Shell layout, navigation, routing, permission gates
  - UI design system and standards (AGENTS.md, ui-direction.md)
  - Database schema and migrations (40+ tables)
  - CI/CD pipeline with automated gates
  - Dashboard with real DB-backed charts

### Phase 2: Core Module UI (In Progress)
- **Period:** Nov 23 – Dec 12, 2026
- **Status:** 🔄 In Progress
- **Deliverables:**
  - Clients register and onboarding wizard (6 sections)
  - Loan Applications register and wizard (5 sections)
  - Savings/Accounts pages
  - Loans list and detail pages
  - Transactions/Teller workspace
  - Accounting workspaces
  - Settings (branches, products, roles, users, policies)
  - Reports (loan, savings, client, transaction, MSP, statement)
  - Import workspaces (member, account, transaction)
  - Campaigns
  - Messages

### Phase 3: Backend Integration & Security (Planned)
- **Period:** Dec 1–20, 2026
- **Status:** ⏳ Planned
- **Deliverables:**
  - Connect all frontend modules to real backend APIs
  - Branch scoping enforcement on all endpoints
  - Separate read/create/update permissions
  - CSRF, MFA, session security hardening
  - Financial calculation verification
  - Input validation and error handling
  - Audit trail completeness

### Phase 4: Testing & Quality Assurance (Planned)
- **Period:** Dec 15, 2026 – Jan 1, 2027
- **Status:** ⏳ Planned
- **Deliverables:**
  - Automated test coverage for all modules
  - Browser verification at 1440px, 768px, 390px
  - Accessibility audit (WCAG 2.2)
  - Security penetration testing
  - Financial accuracy verification
  - Performance testing
  - Load testing

### Phase 5: Live Testing Preparation (Planned)
- **Period:** Dec 28, 2026 – Jan 1, 2027
- **Status:** ⏳ Planned
- **Deliverables:**
  - Production database migration rehearsal
  - Backup and restore verification
  - User acceptance testing (UAT)
  - Documentation finalization
  - Deployment runbook
  - Go-live checklist

---

## 4. Module Tracker

| # | Module | Frontend | Backend API | Security Review | Tests | Browser Verified | Status |
|---|---|---|---|---|---|---|---|
| 1 | Dashboard | ✅ | 🔄 Partial | ✅ | 🔄 Partial | ✅ | In Progress |
| 2 | Clients Register | ✅ | 🔄 Read-only | ⚠️ Needs review | 🔄 Partial | ✅ | In Progress |
| 3 | Client Onboarding Wizard | ✅ Preview | ❌ Not connected | ⚠️ Needs review | 🔄 Partial | ✅ | In Progress |
| 4 | Add Group Wizard | ✅ Preview | ❌ Not connected | ⚠️ Needs review | ❌ None | ✅ | In Progress |
| 5 | Client Detail/Profile | ❌ Not started | 🔄 Partial | ❌ Not started | ❌ None | ❌ | Not Started |
| 6 | Loan Applications | ✅ | 🔄 Read-only | ❌ Not started | ❌ None | ✅ | In Progress |
| 7 | Loans List | ✅ | 🔄 Partial | ❌ Not started | ❌ None | ❌ | Not Started |
| 8 | Loan Detail | ✅ | 🔄 Partial | ❌ Not started | ❌ None | ❌ | Not Started |
| 9 | Savings/Accounts | ✅ | 🔄 Partial | ❌ Not started | ❌ None | ❌ | Not Started |
| 10 | Transactions/Teller | ✅ | 🔄 Partial | ❌ Not started | ❌ None | ❌ | Not Started |
| 11 | Accounting Workspaces | ✅ | 🔄 Partial | ❌ Not started | ❌ None | ❌ | Not Started |
| 12 | Reports (Loan, Savings, Client, Transaction, MSP, Statement) | ✅ | ❌ Not connected | ❌ Not started | ❌ None | ❌ | Not Started |
| 13 | Import (Member, Account, Transaction) | ✅ | ❌ Not connected | ❌ Not started | ❌ None | ❌ | Not Started |
| 14 | Campaigns | ✅ | ❌ Not connected | ❌ Not started | ❌ None | ❌ | Not Started |
| 15 | Messages | ✅ | ❌ Not connected | ❌ Not started | ❌ None | ❌ | Not Started |
| 16 | Settings (Branches, Products, Roles, Users, Policies, Accounting) | ✅ | 🔄 Partial | ❌ Not started | ❌ None | 🔄 Partial (Branches and Products browser-verified and owner-accepted; other settings pages pending) | In Progress |
| 17 | Authentication & Session | ✅ | ✅ Connected | ✅ Reviewed | ✅ | ✅ | Complete |
| 18 | Shell & Navigation | ✅ | ✅ Connected | ✅ Reviewed | ✅ | ✅ | Complete |

**Legend:** ✅ Complete | 🔄 In Progress/Partial | ❌ Not Started | ⚠️ Needs Attention

---

## 5. Activity Breakdown by Month

### November 2026 (Current)
| Activity | Status | Notes |
|---|---|---|
| Dashboard UI and charts | ✅ Complete | Real DB-backed, clean empty states |
| Clients register UI | ✅ Complete | Search, filters, columns, row actions |
| Client onboarding wizard (6 sections) | ✅ Complete | Frontend preview only |
| Add Group wizard (3 sections) | ✅ Complete | Frontend preview only |
| Loan Applications register + wizard (5 sections) | ✅ Complete | Frontend preview only |
| System-wide UI standards (32px, neutral borders, no radius) | ✅ Complete | Applied across all pages |
| Fixed non-draggable dialogs | ✅ Complete | All dialogs updated |
| AGENTS.md UI rules | ✅ Complete | Banned text, layout, field sizing |
| Clients detail view | ❌ Not started | Pending |
| Backend security review for clients | ⚠️ Flagged | Branch scope issue identified |

### December 2026 (Planned)
| Week | Focus Area | Key Activities |
|---|---|---|
| Dec 1–7 | Backend security & scoping | Fix branch isolation on client endpoints; implement separate create permission; add scoped query tests |
| Dec 8–14 | Backend integration — core modules | Connect Clients, Loan Applications, Loans, Savings to real APIs; add input validation |
| Dec 15–21 | Backend integration — secondary modules | Connect Accounting, Reports, Import, Campaigns, Messages, Settings |
| Dec 22–28 | Testing & QA | Automated tests, browser verification, accessibility audit, security review |
| Dec 29–31 | Live testing preparation | Migration rehearsal, UAT, documentation, go-live checklist |

### January 2027 (Target)
| Date | Milestone |
|---|---|
| Jan 1 | System ready for live testing |

---

## 6. Risk Register

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Branch scoping not enforced on client endpoints | High | Medium | P0 security review before enabling create; temporary deny policy available |
| Financial calculations not verified against approved rules | High | Medium | Independent verification required per module |
| Missing backend for most modules | High | High | Prioritize core modules first; defer secondary |
| No production database migration rehearsal | Medium | Medium | Schedule rehearsal in Dec |
| Accessibility not fully audited | Medium | Medium | Run axe checks on all pages; manual keyboard review |
| Test coverage below 80% | Medium | High | Add tests per module as implemented |
| UI visual match not certified (no image viewing) | Low | Low | Code-level review against reference; owner visual sign-off |

---

## 6a. ERPNext-Specific Notes

### KPIs Are Not a DocType
ERPNext 16 does not have a KPI DocType. The 10 KPIs listed in Section 2 should be entered as a **checklist in the Project's Notes tab**, updated weekly. They are quality gates and acceptance criteria, not progress drivers. The 6 weighted milestones remain the single source of the overall progress percentage.

### Starting Progress (Derived)
The overall percentage is driven by the 6 weighted milestones, not sub-tasks. Starting progress is derived from sub-task completion status (Complete = 100%, In Progress = 50%, Not Started = 0%):

| Milestone | Weight | Derived % | Weighted Contribution |
|---|---|---|---|
| Requirements & Design | 10% | 60% | 6.0% |
| Backend / Database | 30% | 29% | 8.7% |
| Frontend / UI | 25% | 30% | 7.5% |
| Integrations | 15% | 0% | 0.0% |
| Testing & Fixes | 15% | 17% | 2.6% |
| Deployment & Handover | 5% | 0% | 0.0% |
| **Total** | **100%** | | **≈ 25%** |

**Project starts at approximately 25% complete.** Status: Open.

### Detailed Task List
The detailed task list and dependencies (Section 5) should be kept in the **Project Notes tab** as a checklist. They use `task_weight = 0` so they do not distort the overall percentage. The 6 milestones remain the single source of the progress percentage.

## 7. ERPNext Entry Guide

### Project Setup
- **Project Name:** AIMSCams Enterprise
- **Start Date:** 2026-11-23
- **End Date:** 2027-03-31
- **Status:** Open
- **Priority:** High
- **Department:** IT & Systems - AATL
- **Project Type:** Internal
- **Progress Method:** Task Weight (recommended)

### Task Structure
Each module should be a **Task** in ERPNext with:
- **Subject:** Module name (e.g., "Clients Register & Onboarding")
- **Status:** Open / Working / Pending Review / Completed / Cancelled
- **Priority:** High / Medium / Low
- **Expected Start Date** and **Expected End Date**
- **Progress:** 0–100%
- **Depends On:** Previous task (for sequencing)
- **Assigned To:** Developer name

### KPI Tracking
Create **KPI** records in ERPNext (or use the Project dashboard) with:
- **KPI Name:** (e.g., "Module Completion Rate")
- **Target Value:** (e.g., 100)
- **Actual Value:** (updated weekly)
- **Unit:** Percentage
- **Frequency:** Weekly

### Suggested ERPNext Task Hierarchy

```
AIMSCams Enterprise (Project)
├── Phase 1: Foundation (Complete)
├── Phase 2: Core Module UI
│   ├── Dashboard (Complete)
│   ├── Clients Register (In Progress)
│   ├── Client Onboarding Wizard (In Progress)
│   ├── Add Group Wizard (In Progress)
│   ├── Client Detail (Not Started)
│   ├── Loan Applications (In Progress)
│   ├── Loans List & Detail (Not Started)
│   ├── Savings/Accounts (Not Started)
│   ├── Transactions/Teller (Not Started)
│   ├── Accounting (Not Started)
│   ├── Reports (Not Started)
│   ├── Import (Not Started)
│   ├── Campaigns (Not Started)
│   ├── Messages (Not Started)
│   └── Settings (Not Started)
├── Phase 3: Backend Integration
│   ├── Security & Scoping (Not Started)
│   ├── Core Module APIs (Not Started)
│   ├── Secondary Module APIs (Not Started)
│   └── Financial Verification (Not Started)
├── Phase 4: Testing & QA
│   ├── Automated Tests (Not Started)
│   ├── Browser Verification (Not Started)
│   ├── Accessibility Audit (Not Started)
│   ├── Security Review (Not Started)
│   └── Performance Testing (Not Started)
└── Phase 5: Live Testing Prep
    ├── Migration Rehearsal (Not Started)
    ├── UAT (Not Started)
    ├── Documentation (Not Started)
    └── Go-Live Checklist (Not Started)
```

---

## 8. Weekly Reporting Template

Use this template for weekly status updates to management:

```
Week of: [Date]
Project: AIMSCams Enterprise
Target Go-Live: January 1, 2027

COMPLETED THIS WEEK:
- [List completed items]

IN PROGRESS:
- [List in-progress items with % complete]

BLOCKERS:
- [List any blockers]

KPI STATUS:
- Module Completion: X%
- Frontend Coverage: X%
- Backend API Coverage: X%
- Test Coverage: X%
- Defect Resolution: X%
- Security Review: X%

RISKS:
- [List active risks]

NEXT WEEK PLAN:
- [List planned activities]
```

---

*This document should be updated weekly. Enter tasks and KPIs into ERPNext using the structure above. All dates are targets; adjust based on actual progress.*
