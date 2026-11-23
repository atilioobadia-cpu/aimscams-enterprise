import { useEffect, useMemo, useState } from 'react';
import { Download, Play, RotateCcw, TableColumnsSplit } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { apiGet, isApiError } from '../api/client';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';

interface ReportPageProps {
  title: string;
  filters?: string[];
  columns?: string[];
  dataEndpoint?: string;
  columnFields?: Record<string, string>;
  filterFields?: Record<string, string>;
  resultMessage?: string;
  relatedLookups?: ReportLookup[];
  dateField?: string;
  recordPredicate?: (record: ReportRecord) => boolean;
}

type ReportRecord = Record<string, unknown>;
type ReportLookup = { endpoint: string; recordIdField: string; lookupIdField: string; valueField: string; outputField: string };
const EMPTY_LOOKUPS: ReportLookup[] = [];

export default function ReportPage({ title, filters = [], columns = [], dataEndpoint, columnFields = {}, filterFields = {}, resultMessage, relatedLookups = EMPTY_LOOKUPS, dateField, recordPredicate }: ReportPageProps) {
  const cols = columns.length ? columns : ['Report data'];
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(cols));
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(dataEndpoint));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [filterDraft, setFilterDraft] = useState<Record<string, string>>({});
  const [appliedFilters, setAppliedFilters] = useState<Record<string, string>>({});
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [appliedEndDate, setAppliedEndDate] = useState('');
  const filteredRecords = useMemo(() => records.filter((record) => {
    if (recordPredicate && !recordPredicate(record)) return false;
    if (!Object.entries(appliedFilters).every(([field, value]) => !value || String(record[field] ?? '') === value)) return false;
    if (!dateField || (!appliedStartDate && !appliedEndDate)) return true;
    const recordDate = String(record[dateField] ?? '').slice(0, 10);
    return Boolean(recordDate) && (!appliedStartDate || recordDate >= appliedStartDate) && (!appliedEndDate || recordDate <= appliedEndDate);
  }), [records, appliedFilters, appliedStartDate, appliedEndDate, dateField, recordPredicate]);
  const { pagination, visibleRows, page, pageSize } = usePagedRows(filteredRecords, title, 'report rows');
  const colVisible = (name: string) => visibleColumns.has(name);

  useEffect(() => {
    if (!dataEndpoint) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    setForbidden(false);
    apiGet<unknown>(dataEndpoint, controller.signal)
      .then(async (payload) => {
        if (!Array.isArray(payload)) throw new Error('The report data response was not a list.');
        const rows = payload.filter((item): item is ReportRecord => typeof item === 'object' && item !== null);
        const lookups = await Promise.allSettled(relatedLookups.map((lookup) => apiGet<unknown>(lookup.endpoint, controller.signal)));
        if (controller.signal.aborted) return;
        setRecords(rows.map((row) => {
          const enriched = { ...row };
          lookups.forEach((result, index) => {
            if (result.status !== 'fulfilled' || !Array.isArray(result.value)) return;
            const lookup = relatedLookups[index];
            const rowId = String(row[lookup.recordIdField] ?? '');
            const match = result.value.find((item) => typeof item === 'object' && item !== null && String((item as ReportRecord)[lookup.lookupIdField] ?? '') === rowId) as ReportRecord | undefined;
            if (match && match[lookup.valueField] !== null && match[lookup.valueField] !== undefined) enriched[lookup.outputField] = match[lookup.valueField];
          });
          return enriched;
        }));
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(error) && error.status === 403);
        setLoadError(error instanceof Error ? error.message : 'Could not load report records.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [dataEndpoint, relatedLookups]);

  function getFilterOptions(field: string) {
    const values = [...new Set(records.map((record) => String(record[field] ?? '')).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const allLabel = field === 'status' ? 'All statuses' : field === 'clientType' ? 'All client types' : field === 'kycStatus' ? 'All verification statuses' : field === 'productName' ? 'All products' : field === 'stage' ? 'All stages' : 'All values';
    return [{ value: '', label: allLabel }, ...values.map((value) => ({ value, label: value }))];
  }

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
    setFilterDraft({});
    setAppliedFilters({});
    setAppliedStartDate('');
    setAppliedEndDate('');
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
        <div className="report-period-note" role="status">{dataEndpoint ? (resultMessage ?? 'Report records are loaded from the connected data service.') : 'This report is not connected to a reporting service yet. Report filters, results, and downloads will be available when its query is implemented.'}</div>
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
            const field = filterFields[label];
            return <PopupSelect key={`${filter}-${index}`} ariaLabel={`${label} filter`} label={label} value={filterDraft[field] ?? ''} options={field ? getFilterOptions(field) : [{ value: '', label: `${label} options unavailable` }]} onChange={(value) => field && setFilterDraft((current) => ({ ...current, [field]: value }))} floatingMenu disabled={!field || loading || records.length === 0} />;
          })}
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="report-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          <ActionButton type="button" icon={<Play />} className="button-primary" disabled={!dataEndpoint || loading} title={dataEndpoint ? undefined : 'Report generation is unavailable until the reporting API is connected'} onClick={() => { setAppliedFilters(filterDraft); setAppliedStartDate(startDate); setAppliedEndDate(endDate); }}>Run report</ActionButton>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="report-columns">
          {cols.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{cols.map((column) => colVisible(column) && <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={cols.filter(colVisible).length + 1}><LoadingState label="Loading report records" /></td></tr>
                : forbidden ? <tr><td colSpan={cols.filter(colVisible).length + 1}><ForbiddenState /></td></tr>
                  : loadError ? <tr><td colSpan={cols.filter(colVisible).length + 1}><ErrorState message={loadError} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={cols.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>{dataEndpoint ? 'No records match this report.' : 'Report data will appear here when the reporting service is connected.'}</td></tr>
                      : visibleRows.map((record, index) => <tr key={String(record.id ?? `${page}-${index}`)}>
                        <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                        {cols.map((column) => {
                          if (!colVisible(column)) return null;
                          const value = record[columnFields[column]];
                          const field = columnFields[column] ?? '';
                          const display = value === null || value === undefined || value === '' ? '—' : field.endsWith('At') && typeof value === 'string' ? new Date(value).toLocaleDateString() : String(value);
                          return <td key={column}>{display}</td>;
                        })}
                      </tr>)}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>
    </>
  );
}
