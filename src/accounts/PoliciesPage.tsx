import { SettingsCatalogWorkspace } from './SettingsCatalogWorkspace';

const POLICY_TABS = [
  { id: 'membership', label: 'Membership policy', columns: [{ key: 'name', label: 'Policy name' }, { key: 'description', label: 'Description' }, { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions' }] },
  { id: 'credit-product', label: 'Credit product policy', columns: [{ key: 'name', label: 'Policy name' }, { key: 'loanProduct', label: 'Loan product' }, { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions' }] },
  { id: 'holidays', label: 'Holidays', columns: [{ key: 'date', label: 'Date' }, { key: 'name', label: 'Holiday' }, { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions' }] },
] as const;

export default function PoliciesPage() {
  return <SettingsCatalogWorkspace id="policies" title="Policies" description="Browse membership, credit product and holiday policies." tabs={POLICY_TABS} createLabel="Add policy" />;
}
