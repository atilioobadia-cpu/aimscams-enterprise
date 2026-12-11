# Capture plan

## Index

- [Before each capture](#before-each-capture)
- [Checklist](#checklist)
- [Offline bundle collection](#offline-bundle-collection)

## Before each capture

Only the owner operates the live browser. The checklist is a template, not an inventory of confirmed pages.

1. Confirm that the write guard is enabled. Do not open a client, loan, member or staff detail page.
2. Navigate to a configuration or list page that you have independently confirmed.
3. On a safe page type, run `layout-probe.js` when requested. Review its output before sharing.
4. For the state to capture, open one permitted tab or dropdown if needed. Do not perform a forbidden action.
5. Confirm that the page is not a record detail. Set `OPERATOR_CONFIRMS_NON_RECORD_PAGE` to `true` for one run.
6. Run `page-scanner.js`. Set the confirmation flag back to `false`.
7. Review the complete output for personal data, credentials, `possibleSensitive`, and `possibleUnrecognizedGrid`. Do not save or share it if unsure. Stop if the grid warning appears.
8. Save the reviewed JSON as `evidence/scans/<module>__<page>__<state>.json`. Tell the analyst the filename.
9. Reset `ALLOW_OPTION_LISTS` to `false` if you changed it. Never share lookup entries containing people.

After a form opens, stop if it triggers a blocked write. Do not submit forms, generate reports, download exports or perform other forbidden actions.

## Checklist

The entries below are requested capture categories, not claims that a page exists or is accessible. Add confirmed pages and applicable states as you encounter them.

| Order | Module or category | Page | States to scan | Scanned | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Settings | To confirm | Default, tabs, permitted open options | No | Not reached |
| 2 | Products | To confirm | Default, tabs, permitted open options, new form if safe | No | Not reached |
| 3 | Chart of accounts | To confirm | Default, permitted filters | No | Not reached |
| 4 | Roles | To confirm | Default, permitted tabs and options | No | Not reached |
| 5 | Reports list | To confirm | Default, categories and permitted filters | No | Do not run or export reports |
| 6 | Other configuration | To confirm | Default, tabs, permitted options | No | Not reached |
| 7 | Dashboard | To confirm | Default, tabs | No | Not reached |
| 8 | Client or member lists | To confirm | Default, permitted filters, new form if safe | No | No detail pages |
| 9 | Account and loan lists | To confirm | Default, permitted filters, new form if safe | No | No detail pages |
| 10 | Transactions | To confirm | Lists and permitted filters | No | No record actions |
| 11 | Accounting lists | To confirm | Default, permitted filters | No | Not reached |
| 12 | Requests and messages | To confirm | Lists and permitted filters | No | Do not send |
| 13 | Other visible modules | To confirm | Default and safe states | No | Add only confirmed pages |

## Offline bundle collection

See `01-bundle-collection.md`. Do not provide HAR files, headers, cookies, tokens or request bodies.
