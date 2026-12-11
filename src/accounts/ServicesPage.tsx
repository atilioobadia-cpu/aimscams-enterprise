import { SettingsCatalogWorkspace } from './SettingsCatalogWorkspace';

const COLUMNS = [
  { key: 'service', label: 'Service' },
  { key: 'provider', label: 'Provider' },
  { key: 'category', label: 'Category' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions' },
] as const;

export default function ServicesPage() {
  return <SettingsCatalogWorkspace id="services" title="Services" description="Manage connected service providers and integrations." columns={COLUMNS} createLabel="Add service" />;
}
