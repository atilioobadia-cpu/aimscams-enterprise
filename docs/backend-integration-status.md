# Backend integration status

Updated 2026-11-24.

## Connected in this change

- Fiscal years: added an institution-scoped create endpoint with label, date-range, and prefix validation. New years default to open and unlocked; the user chooses whether the new year is active.
- Branches: added a delete endpoint. It blocks deletion of the default branch and any branch referenced by clients, loans, teller settings, or user branch access. The branch list opens a detail dialog from the branch name.
- Products: loan products, savings products, interest rates, and charges use their existing delete endpoints from confirmed row actions.
- Roles: added a delete action backed by the existing role endpoint. Roles assigned to users remain protected by the service.
- Reports: removed the report explanatory banner and aligned actions with the page edge. Eight report screens already read from existing client, loan, savings, or application APIs.

## Backend work still required

- Policies currently use the generic local-storage workspace. There is no policy entity or policy API in the backend yet. A persisted policy schema and its lifecycle must be defined before this page can save to the database.
- Member, account, and transaction imports currently have no import batch API or persistence model. Upload validation, preview, batch status, and import commit behavior are not implemented. The UI does not upload or save files.
- Most report definitions do not have report-specific backend queries. Existing list endpoints are used only where the report fields can be mapped directly; financial aggregations and schedule-derived report fields need explicit query definitions before they can be shown as connected.
- Business account funds and statement download remain unavailable because those endpoints are not present.

## Verification limits

The frontend production build passes. Backend compilation could not run because this checkout requires .NET SDK 10.0.404 and no .NET SDK is installed in the environment.
