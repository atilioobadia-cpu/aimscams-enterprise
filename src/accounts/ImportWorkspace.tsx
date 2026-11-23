import { useState } from 'react';
import { FileSpreadsheet, RotateCcw, Search, TableColumnsSplit, Upload, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import '../accounts/loan-applications.css';
import './import-workspace.css';

type Props = { title: string; singular: string; description: string; columns: readonly string[] };

export function ImportWorkspace({ title, singular, description, columns }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(columns));
  const [showUpload, setShowUpload] = useState(false);
  const { pagination } = usePagedRows([], `${singular} imports`, 'imports');
  const toggleColumn = (column: string) => setVisibleColumns((current) => {
    const next = new Set(current);
    if (next.has(column)) next.delete(column); else next.add(column);
    return next;
  });
  const visibleCount = columns.filter((column) => visibleColumns.has(column)).length;

  return <>
    <div className="shell-heading"><div><h1>{title} import</h1></div></div>
    <section className="shell-panel" aria-label={`${title} import`}>
      <div className="shell-panel-header">
        <div><h2>{title} imports</h2><p className="import-workspace-description">{description}</p></div>
        <div className="panel-actions">
          <ActionButton type="button" icon={<Upload />} className="button-primary" onClick={() => setShowUpload(true)}>Upload {singular}</ActionButton>
          <ActionButton type="button" icon={<FileSpreadsheet />} className="button-secondary" disabled title="A verified import template is not available yet">{singular} template</ActionButton>
        </div>
      </div>
      <div className="clients-filters accounts-list-filters import-list-filters">
        <label className="clients-search accounts-search"><span className="visually-hidden">Search {singular.toLowerCase()} imports</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder={`Search ${singular.toLowerCase()} imports`} onChange={(event) => setSearch(event.target.value)} /></span></label>
        <PopupSelect ariaLabel="Import status filter" label="Status" value={status} options={[{ value: '', label: 'All statuses' }, { value: 'COMPLETED', label: 'Completed' }, { value: 'PROCESSING', label: 'Processing' }, { value: 'FAILED', label: 'Failed' }]} onChange={setStatus} floatingMenu />
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setStatus(''); }}>Clear filters</ActionButton>
        <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumns((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumns} aria-controls="import-columns"><TableColumnsSplit size={16} aria-hidden="true" /></button>
      </div>
      <ColumnVisibilityMenu open={showColumns} id="import-columns">{columns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}</ColumnVisibilityMenu>
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table">
          <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{columns.map((column) => visibleColumns.has(column) && <th scope="col" key={column}>{column}</th>)}</tr></thead>
          <tbody><tr><td colSpan={visibleCount + 1} className="import-empty-state">{singular} import batches will appear here when the import service is connected.</td></tr></tbody>
        </table>
        {pagination}
      </div>
    </section>
    <Modal title={`Upload ${singular}`} open={showUpload} onClose={() => setShowUpload(false)} footer={<ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowUpload(false)}>Close</ActionButton>}>
      <div className="import-unavailable-state"><span className="import-unavailable-icon"><FileSpreadsheet size={22} aria-hidden="true" /></span><div><h3>Import service unavailable</h3><p>File validation, batch tracking, and import processing are not connected to the backend yet. No file will be uploaded or saved.</p></div></div>
    </Modal>
  </>;
}
