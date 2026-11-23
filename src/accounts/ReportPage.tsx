import { useState } from 'react';
import { Download, Play, RotateCcw, TableColumnsSplit } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import '../accounts/loan-applications.css';

interface ReportPageProps {
  title: string;
  filters?: string[];
  columns?: string[];
}

export default function ReportPage({ title, filters = [], columns = [] }: ReportPageProps) {
  const cols = columns.length ? columns : ['Report data'];
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(cols));
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const { pagination } = usePagedRows([], title, 'report rows');
  const colVisible = (name: string) => visibleColumns.has(name);

  function toggleColumn(column: string) {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function clearFilters() {
    setStartDate('');
    setEndDate('');
  }

  return (
    <>
      <div className="shell-heading"><div><h1>{title}</h1></div></div>
      <section className="shell-panel" aria-label={title}>
        <div className="shell-panel-header">
          <h2 id="report-title">{title}</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Download />} className="button-secondary" disabled title="Download is unavailable until reporting services are connected">Download</ActionButton>
          </div>
        </div>
        <div className="report-period-note">Set the filters below, then run the report when reporting services are available.</div>
        <div className="clients-filters accounts-list-filters report-filters">
          {filters.filter((filter) => !/^(submit|clear|download|date range)$/i.test(filter.trim())).map((filter, index) => {
            const label = filter.replace(/ combobox:.*/, '').replace(/ menu button.*/, '').replace(/`/g, '').trim();
            const normalized = label.toLowerCase();
            if (normalized.includes('start date') || normalized.includes('from date')) {
              return <label key={`${filter}-${index}`} htmlFor="report-start-date">{label}<DatePicker id="report-start-date" value={startDate} onChange={setStartDate} /></label>;
            }
            if (normalized.includes('end date') || normalized.includes('to date')) {
              return <label key={`${filter}-${index}`} htmlFor="report-end-date">{label}<DatePicker id="report-end-date" value={endDate} onChange={setEndDate} /></label>;
            }
            return <PopupSelect key={`${filter}-${index}`} ariaLabel={`${label} filter`} label={label} value="" options={[{ value: '', label: `${label} options unavailable` }]} onChange={() => undefined} floatingMenu disabled />;
          })}
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="report-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          <ActionButton type="button" icon={<Play />} className="button-primary" disabled title="Report generation is unavailable until the reporting API is connected">Run report</ActionButton>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="report-columns">
          {cols.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{cols.map((column) => colVisible(column) && <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody><tr><td colSpan={cols.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Report data is unavailable until the reporting service is connected.</td></tr></tbody>
          </table>
          {pagination}
        </div>
      </section>
    </>
  );
}
