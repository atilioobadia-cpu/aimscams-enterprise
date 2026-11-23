import { SettingsCatalogWorkspace } from './SettingsCatalogWorkspace';

const COLUMNS = [
  { key: 'rule', label: 'Rule' },
  { key: 'name', label: 'Name' },
  { key: 'product', label: 'Product / charge' },
  { key: 'source', label: 'Source product' },
  { key: 'trigger', label: 'Trigger events' },
  { key: 'priority', label: 'Priority' },
  { key: 'consent', label: 'Requires consent' },
  { key: 'overridable', label: 'Overridable' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions' },
] as const;

export default function AutoDebitPage() {
  return <SettingsCatalogWorkspace id="auto-debit" title="Auto debit" description="Review automatic debit rules and their processing status." columns={COLUMNS} createLabel="Add rule" />;
}
