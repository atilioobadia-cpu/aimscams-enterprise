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

- **Implemented**: 8 permission codes (settings.user.view/create/edit, settings.role.view/create/edit, settings.branch.view/create/edit, settings.accounting.view, clients.view)
- **Planned**: 42 permission codes (will be added as their pages are implemented)
- **N/A**: 47 entries (role names, Wakandi-specific concepts, or no Enterprise equivalent)

## Notes
- Enterprise uses fewer, broader permission codes than Wakandi's 97 granular permissions.
- The roles page frontend currently shows only Enterprise's permission codes, not Wakandi's.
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

The source inspection records the role names and the permission catalogue, but does not record which permissions belong to each role. The 97-row source map also marks 47 entries as N/A, including role labels and source-only capabilities. A role-to-permission matrix must be agreed before assigning defaults; otherwise the resulting access would be an invented authorization policy.
