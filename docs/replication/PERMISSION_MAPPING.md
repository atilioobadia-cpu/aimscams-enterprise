# Wakandi-to-Enterprise permission mapping

This document maps the 97 source entries captured in the Wakandi role-management dialog to Enterprise grant codes. The source catalogue mixes role labels and permission controls; it is not a list of 97 Enterprise-enforced permission codes. Enterprise codes follow the pattern `<module>.<entity>.<action>` derived from source permission names.

## Legend
- **Implemented**: The Enterprise permission code exists and is enforced.
- **Planned**: The code is defined but the page is not yet implemented.
- **N/A**: No Enterprise equivalent exists yet.
## Mapping table

| Wakandi permission | Enterprise grant code | Status |
|---|---|---|
| [Group.Member.Edit] | (none) | N/A |
| [Group.Member.View] | (none) | N/A |
| Accountant | (role name, not a permission) | N/A |
| Admin | (role name, not a permission) | N/A |
| Admin: Create | (none) | N/A |
| Admin: Edit | (none) | N/A |
| Admin: Read | (none) | N/A |
| Auditor | (role name, not a permission) | N/A |
| Auto Debit Rule : Edit | settings.autodebit.edit | Planned |
| Auto Debit Rule : Read | settings.autodebit.view | Planned |
| Board Member | (role name, not a permission) | N/A |
| Board Member Representative | (role name, not a permission) | N/A |
| Client | clients.view | Implemented |
| Client : Delete | clients.delete | Planned |
| Client : Edit | clients.edit | Planned |
| Client : Read | clients.view | Implemented |
| Credit Committee | (role name, not a permission) | N/A |
| Credit Officer | (role name, not a permission) | N/A |
| Dashboard: View | dashboard.view | Planned |
| Employee : Saving | savings.view | Planned |
| Fixed Deposit: Premature Closure | (none) | N/A |
| General Entries: Create | accounting.entries.create | Planned |
| General Manager | (role name, not a permission) | N/A |
| Group: Create | (none) | N/A |
| Group: Update | (none) | N/A |
| Group: View | (none) | N/A |
| Import : Approve | imports.approve | Planned |
| Import : Delete | imports.delete | Planned |
| Import : Edit | imports.edit | Planned |
| Import : Read | imports.view | Planned |
| Internal Accounts | (none) | N/A |
| Loan : WriteOff Approve | loans.writeoff.approve | Planned |
| Loan Account : Approve | loans.approve | Planned |
| Loan Account : Delete | loans.delete | Planned |
| Loan Account : Edit | loans.edit | Planned |
| Loan Account : Read | loans.view | Planned |
| Loan Officer | (role name, not a permission) | N/A |
| Loan: Disburse | loans.disburse | Planned |
| Loan: Repay | loans.repay | Planned |
| Member Treasury: Export | (none) | N/A |
| Member Treasury: Upload | (none) | N/A |
| Member Treasury: View | (none) | N/A |
| Message Service: Edit | messages.edit | Planned |
| Message Service: Read | messages.view | Planned |
| Online Transaction Admin | transactions.online.admin | Planned |
| Reports : Delete | reports.delete | Planned |
| Reports : Download | reports.download | Planned |
| Reports : Edit | reports.edit | Planned |
| Reports : Read | reports.view | Planned |
| Request: View | requests.view | Planned |
| Role: Create | settings.role.create | Implemented |
| Role: Edit | settings.role.edit | Implemented |
| Role: View | settings.role.view | Implemented |
| Saving Account : Delete | savings.delete | Planned |
| Saving Account : Edit | savings.edit | Planned |
| Saving Account : Read | savings.view | Planned |
| Services : Delete | settings.service.delete | Planned |
| Services : Edit | settings.service.edit | Planned |
| Services : Read | settings.service.view | Planned |
| Setting Menu: View | (none) | N/A |
| Settings Accounting : Approve | settings.accounting.approve | Planned |
| Settings Accounting : Delete | settings.accounting.delete | Planned |
| Settings Accounting : Edit | settings.accounting.edit | Planned |
| Settings Accounting : Read | settings.accounting.view | Implemented |
| Settings Credit Union : Approve | (none) | N/A |
| Settings Credit Union : Delete | (none) | N/A |
| Settings Credit Union : Edit | (none) | N/A |
| Settings Credit Union : Read | (none) | N/A |
| Settings Integration : Delete | (none) | N/A |
| Settings Integration : Edit | (none) | N/A |
| Settings Integration : Read | (none) | N/A |
| Settings Payment : Approve | (none) | N/A |
| Settings Payment : Delete | (none) | N/A |
| Settings Payment : Edit | (none) | N/A |
| Settings Payment : Read | (none) | N/A |
| Settings Policy : Approve | settings.policy.approve | Planned |
| Settings Policy : Delete | settings.policy.delete | Planned |
| Settings Policy : Edit | settings.policy.edit | Planned |
| Settings Policy : Read | settings.policy.view | Planned |
| Settings Product : Approve | settings.product.approve | Planned |
| Settings Product : Delete | settings.product.delete | Planned |
| Settings Product : Edit | settings.product.edit | Planned |
| Settings Product : Read | settings.product.view | Planned |
| Settings Security: Delete | (none) | N/A |
| Settings Security: Edit | (none) | N/A |
| Settings Security: Read | (none) | N/A |
| Settings Users : Approve | settings.user.approve | Planned |
| Settings Users : Delete | settings.user.delete | Planned |
| Settings Users : Edit | settings.user.edit | Implemented |
| Settings Users : Read | settings.user.view | Implemented |
| Teller | transactions.teller | Planned |
| Teller: Revert Transaction | transactions.teller.revert | Planned |
| Transaction : Approve | transactions.approve | Planned |
| Transaction : Delete | transactions.delete | Planned |
| Transaction : Edit | transactions.edit | Planned |
| Transaction : Read | transactions.view | Planned |
| Transaction : Reversal Approval | transactions.reversal.approve | Planned |

## Summary

- **Implemented**: 8 source rows covering 7 unique grant codes.
- **Planned**: 52 source rows that need enforcement or page implementation.
- **N/A**: 37 source rows, including role names and concepts without an Enterprise equivalent.

## Notes
- The source archive has 97 catalogue rows; it does not contain 97 distinct Enterprise-grantable permissions.
- The Roles page shows the Enterprise grant catalogue. Source-only and N/A rows are documented here instead of being presented as grantable Enterprise permissions.
- As each page is implemented, its permission codes should be added to the roles page permission list.
- Role names (Accountant, Admin, Auditor, etc.) are not permissions in Enterprise; they are role names assigned to users.

## Source role catalogue

The archived role register shows these 17 role names:

1. Accountant
2. Admin
3. Auditor
4. Board Member
5. Board Member Representative
6. Branch Manager
7. CEO
8. Client
9. Client Manager
10. Credit Committee
11. Credit Officer
12. Director
13. General Manager
14. Loan Officer
15. Managing Director
16. Support
17. Teller

The Enterprise user form already supports selecting one or more stored role names, and its API persists those assignments. The current local Roles page contains `Admin` and `Local development super admin`; it does not yet contain the 17-role source catalogue.

The source inspection records 17 role names and 97 source catalogue rows; those rows mix roles and permission controls and are not 97 distinct grantable permissions. The current Enterprise role editor exposes 66 grant codes, including the role-delete permission used by the API. Some codes remain planned and do not yet have complete endpoint enforcement. The recommended templates below are least-privilege defaults; review endpoint enforcement before production use.

## Least-privilege standard role templates

Use the Roles page action Add standard roles to create missing templates. It skips any existing role name and never replaces existing grants. The user editor already supports assigning one or more stored roles.

| Role | Recommended default grants |
|---|---|
| Accountant | accounting.view, accounting.entries.create, transactions.view, reports.view, reports.download |
| Admin | Organisation and accounting settings view/edit; branch view/create/edit; users view/create/edit; roles view/create/edit; policy/product/service/auto-debit view/edit; dashboard and report view. No transaction, approval, reversal, or delete grants by default. |
| Auditor | Dashboard, client, loan, savings, transaction, accounting and report view; report download |
| Board Member | Dashboard and report view/download |
| Board Member Representative | Dashboard and report view/download |
| Branch Manager | Dashboard, branch view, client view/edit, loan view/edit, savings/transaction/request/report view |
| CEO | Dashboard and read-only client, loan, savings, transaction, accounting and report access |
| Client | No staff permissions by default |
| Client Manager | Client view/edit and report view |
| Credit Committee | Client and loan view, loan approval, report view |
| Credit Officer | Client view/edit, loan view/edit, savings view, report view |
| Director | Dashboard and read-only client, loan, savings, transaction, accounting and report access |
| General Manager | Dashboard, branch view and read-only operational, accounting and report access |
| Loan Officer | Client view, loan view/edit and savings view |
| Managing Director | Dashboard and read-only client, loan, savings, transaction, accounting and report access |
| Support | Client, request and message view |
| Teller | Client, loan, savings and transaction view; teller access. No reversal or transaction approval grants. |

The matrix is a recommended starting point rather than a replica of the source system's undocumented role-to-permission assignments. This catalogue is not a substitute for endpoint authorization: planned grants must not be treated as enforced until their corresponding backend checks are implemented.
