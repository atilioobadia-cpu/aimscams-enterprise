# Task ledger template

Copy this file into the repository (for example `docs/task-ledger.md` or a work-package folder) and fill it in. One row per work package. Update statuses as work progresses; never delete a row, mark it REJECTED or ACCEPTED instead.

## Ledger

| ID | Tier | Objective | Agent | Dependencies | Files owned | Status | Outputs | Evidence | Next action |
|---|---|---|---|---|---|---|---|---|---|
| WP-001 | 2 | | | | | NOT STARTED | | | |

## Status values

NOT STARTED, READY, IN PROGRESS, BLOCKED, NEEDS REVIEW, ACCEPTED, REJECTED.

## Evidence classifications

VERIFIED, INFERRED, ASSUMED, UNKNOWN. See `.opencode/reference/concepts.md`.

## Notes

- Parallelise only tasks with independent inputs, non-overlapping file ownership and no unresolved dependency.
- One writer per file. Separate reviewers.
- Close a row only when its acceptance criteria pass or the owner explicitly accepts a documented exception.