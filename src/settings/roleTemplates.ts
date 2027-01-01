export type StandardRoleTemplate = {
  name: string;
  permissions: string[];
};

// Avoid destructive, approval, reversal, and disbursement rights unless needed.
export const STANDARD_ROLE_TEMPLATES: StandardRoleTemplate[] = [
  { name: 'Accountant', permissions: ['accounting.view', 'accounting.entries.create', 'transactions.view', 'shares.view', 'imports.view', 'reports.view', 'reports.download'] },
  { name: 'Admin', permissions: [
    'settings.organisation.view', 'settings.organisation.edit',
    'settings.regulatory.view', 'settings.regulatory.edit', 'settings.regulatory.verify',
    'settings.accounting.view', 'settings.accounting.edit',
    'settings.branch.view', 'settings.branch.create', 'settings.branch.edit', 'settings.branch.delete',
    'settings.user.view', 'settings.user.create', 'settings.user.edit',
    'settings.role.view', 'settings.role.create', 'settings.role.edit', 'settings.role.delete',
    'settings.policy.view', 'settings.policy.edit',
    'settings.product.view', 'settings.product.edit',
    'settings.service.view', 'settings.service.edit',
    'settings.autodebit.view', 'settings.autodebit.edit',
    'shares.view', 'shares.create', 'shares.edit',
    'imports.view', 'imports.create', 'imports.execute',
    'dashboard.view', 'reports.view',
  ] },
  { name: 'Auditor', permissions: ['dashboard.view', 'clients.view', 'loans.view', 'savings.view', 'shares.view', 'transactions.view', 'accounting.view', 'reports.view', 'reports.download'] },
  { name: 'Board Member', permissions: ['dashboard.view', 'reports.view', 'reports.download'] },
  { name: 'Board Member Representative', permissions: ['dashboard.view', 'reports.view', 'reports.download'] },
  { name: 'Branch Manager', permissions: ['dashboard.view', 'settings.branch.view', 'clients.view', 'clients.edit', 'loans.view', 'loans.edit', 'savings.view', 'shares.view', 'shares.create', 'shares.edit', 'transactions.view', 'requests.view', 'reports.view'] },
  { name: 'CEO', permissions: ['dashboard.view', 'clients.view', 'loans.view', 'savings.view', 'shares.view', 'transactions.view', 'accounting.view', 'reports.view', 'reports.download'] },
  { name: 'Client', permissions: [] },
  { name: 'Client Manager', permissions: ['clients.view', 'clients.edit', 'reports.view'] },
  { name: 'Credit Committee', permissions: ['clients.view', 'loans.view', 'loans.approve', 'reports.view'] },
  { name: 'Credit Officer', permissions: ['clients.view', 'clients.edit', 'loans.view', 'loans.edit', 'savings.view', 'reports.view'] },
  { name: 'Director', permissions: ['dashboard.view', 'clients.view', 'loans.view', 'savings.view', 'shares.view', 'transactions.view', 'accounting.view', 'reports.view', 'reports.download'] },
  { name: 'General Manager', permissions: ['dashboard.view', 'settings.branch.view', 'clients.view', 'loans.view', 'savings.view', 'shares.view', 'transactions.view', 'accounting.view', 'reports.view', 'reports.download'] },
  { name: 'Loan Officer', permissions: ['clients.view', 'loans.view', 'loans.edit', 'savings.view'] },
  { name: 'Managing Director', permissions: ['dashboard.view', 'clients.view', 'loans.view', 'savings.view', 'shares.view', 'transactions.view', 'accounting.view', 'reports.view', 'reports.download'] },
  { name: 'Support', permissions: ['clients.view', 'requests.view', 'messages.view'] },
  { name: 'Teller', permissions: ['clients.view', 'loans.view', 'savings.view', 'shares.view', 'shares.create', 'transactions.view', 'transactions.teller'] },
];
