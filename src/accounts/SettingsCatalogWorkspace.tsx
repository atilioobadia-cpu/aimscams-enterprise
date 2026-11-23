import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Search, TableColumnsSplit } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import '../accounts/loan-applications.css';
import './settings-catalog.css';

type Column = { key: string; label: string };
type Tab = { id: string; label: string; columns: readonly Column[] };
type Props = { id: string; title: string; description: string; columns?: readonly Column[]; tabs?: readonly Tab[]; createLabel?: string };

export function SettingsCatalogWorkspace({ id, title, description, columns = [], tabs, createLabel = 'Add new' }: Props) {
  const [activeTab, setActiveTab] = useState(tabs?.[0]?.id ?? 'all');
  const activeColumns = tabs?.find((tab) => tab.id === activeTab)?.columns ?? columns;
  const [search, setSearch] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(activeColumns.map((column) => column.key)));
  const { pagination } = usePagedRows([], title, 'records');

  useEffect(() => setVisibleColumns(new Set(activeColumns.map((column) => column.key))), [activeTab]);
  const clear = () => setSearch('');
  const count = activeColumns.filter((column) => visibleColumns.has(column.key)).length;
  const columnMenuId = `${id}-columns`;

  return <>
    <div className="shell-heading"><div><h1>{title}</h1></div></div>
    <section className="shell-panel" aria-label={title}>
      <div className="shell-panel-header">
        <div><h2>{tabs?.find((tab) => tab.id === activeTab)?.label ?? title}</h2><p className="settings-catalog-description">{description}</p></div>
        <div className="panel-actions"><ActionButton type="button" icon={<Plus />} className="button-primary" disabled title="This workflow is not connected to a backend service yet">{createLabel}</ActionButton></div>
      </div>
      {tabs && <div className="settings-catalog-tabs" role="tablist" aria-label={`${title} sections`}>
        {tabs.map((tab) => <button type="button" role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? 'is-active' : ''} key={tab.id} onClick={() => { setActiveTab(tab.id); setSearch(''); setShowColumns(false); }}>{tab.label}</button>)}
      </div>}
      <div className="clients-filters accounts-list-filters settings-catalog-filters">
        <label className="clients-search accounts-search"><span className="visually-hidden">Search {title.toLowerCase()}</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder={`Search unavailable until ${title.toLowerCase()} service is connected`} onChange={(event) => setSearch(event.target.value)} disabled /></span></label>
        <PopupSelect ariaLabel={`${title} status filter`} label="Status" value="" options={[{ value: '', label: 'All statuses' }]} onChange={() => undefined} floatingMenu disabled />
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clear} disabled>Clear filters</ActionButton>
        <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumns((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumns} aria-controls={columnMenuId}><TableColumnsSplit size={16} aria-hidden="true" /></button>
      </div>
      <ColumnVisibilityMenu open={showColumns} id={columnMenuId}>{activeColumns.map((column) => <label key={column.key} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column.key)} onChange={() => setVisibleColumns((current) => { const next = new Set(current); if (next.has(column.key)) next.delete(column.key); else next.add(column.key); return next; })} />{column.label}</label>)}</ColumnVisibilityMenu>
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table">
          <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{activeColumns.filter((column) => visibleColumns.has(column.key)).map((column) => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
          <tbody><tr><td colSpan={count + 1} className="settings-catalog-empty">{title} records will appear here when the backend service is connected.</td></tr></tbody>
        </table>
        {pagination}
      </div>
      <p className="settings-catalog-source">This workspace is read-only until its backend service is connected. Changes are not saved here yet.</p>
    </section>
  </>;
}
