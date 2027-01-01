import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  Download,
  Inbox,
  Play,
  RotateCcw,
  TableColumnsSplit,
} from 'lucide-react';
import { maskEmail, maskPhone } from '../ui/mask';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { apiGet, isApiError } from '../api/client';
import { downloadCsv, downloadExcel } from '../ui/download';
import { downloadPdf } from '../ui/downloadPdf';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { FilterBar } from '../ui/FilterBar';
import { formatDate } from '../ui/format';
import { notify } from '../ui/notify';
import '../accounts/loan-applications.css';
import './reports.css';

interface ReportPageProps {
  title: string;
  filters?: string[];
  columns?: string[];
  showTotals?: boolean;
  dataEndpoint?: string;
  columnFields?: Record<string, string>;
  filterFields?: Record<string, string>;
  resultMessage?: string;
  relatedLookups?: ReportLookup[];
  filterOptionsEndpoint?: string;
  dateField?: string;
  asOfDateParam?: string;
  recordPredicate?: (record: ReportRecord) => boolean;
  derivedFields?: Record<string, (record: ReportRecord) => unknown>;
  majorMoneyFields?: string[];
}

type ReportRecord = Record<string, unknown>;
type ReportLookup = { endpoint: string; recordIdField: string; lookupIdField: string; valueField: string; outputField: string };
type SortState = { column: string; direction: 'asc' | 'desc' } | null;

const DATE_RANGE_PRESETS = [
  { value: '', label: 'Custom Range' },
  { value: 'today', label: 'Today' },
  { value: 'last7', label: 'Last 7 Days' },
  { value: 'last30', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'lastMonth', label: 'Last Month' },
  { value: 'thisYear', label: 'This Year' },
] as const;

function toLocalIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function computeDateRangePreset(preset: string): { start: string; end: string } | null {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (preset === 'today') {
    const iso = toLocalIso(today);
    return { start: iso, end: iso };
  }
  if (preset === 'last7') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { start: toLocalIso(start), end: toLocalIso(today) };
  }
  if (preset === 'last30') {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return { start: toLocalIso(start), end: toLocalIso(today) };
  }
  if (preset === 'thisMonth') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { start: toLocalIso(start), end: toLocalIso(today) };
  }
  if (preset === 'lastMonth') {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const end = new Date(today.getFullYear(), today.getMonth(), 0);
    return { start: toLocalIso(start), end: toLocalIso(end) };
  }
  if (preset === 'thisYear') {
    const start = new Date(today.getFullYear(), 0, 1);
    return { start: toLocalIso(start), end: toLocalIso(today) };
  }
  return null;
}

const FIELD_ALIASES: Record<string, string[]> = {
  'client name': ['memberName', 'clientName'],
  'member name': ['clientName', 'memberName'],
  'member': ['clientName', 'memberName'],
  'product': ['productName', 'loanProduct'],
  'account number': ['accountNumber', 'loanNumber'],
  'loan number': ['loanNumber', 'accountNumber'],
  'reference id': ['referenceId', 'accountNumber', 'loanNumber'],
  'reference number': ['referenceNumber', 'accountNumber', 'loanNumber'],
  'loan product': ['loanProduct', 'productName'],
  'product name': ['productName', 'loanProduct'],
  'loan amount': ['loanAmount', 'disbursedPrincipal', 'disbursedPrincipalMinorUnits', 'principalAmountMinorUnits'],
  'outstanding balance': ['balance', 'outstandingBalanceMinorUnits', 'outstandingPrincipal', 'totalOutstandingPrincipalMinorUnits'],
  'current balance': ['balance', 'outstandingBalanceMinorUnits', 'outstandingPrincipal'],
  'created date': ['createdAt', 'creationDate'],
  'no of dependent': ['numberOfDependents', 'noOfDependent'],
  'number of dependents': ['numberOfDependents', 'noOfDependent'],
  'person with disability': ['personWithDisability', 'isPersonWithDisability'],
  'loan officer': ['loanOfficer', 'loanOfficerName'],
  'loan officer name': ['loanOfficerName', 'loanOfficer'],
  'tenure type': ['tenureType', 'tenurePeriod'],
  'disbursement date': ['disbursementDate', 'createdAt'],
  'fee amount': ['feeAmountMinorUnits'],
  'total fees': ['totalFeesMinorUnits'],
  'total income': ['totalIncomeMinorUnits'],
  'total loan amount': ['totalLoanAmountMinorUnits'],
  'loan count': ['loanCount'],
};

function normalizedHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function camelHeader(value: string): string {
  const parts = value.replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  return parts.map((part, index) => index === 0
    ? part.charAt(0).toLowerCase() + part.slice(1)
    : part.charAt(0).toUpperCase() + part.slice(1)).join('');
}

function hasValue(record: ReportRecord, field: string): boolean {
  const value = record[field];
  return value !== null && value !== undefined && value !== '';
}

function resolveField(record: ReportRecord, column: string, explicit: string): string {
  const candidates = [explicit, column, camelHeader(column), ...(FIELD_ALIASES[column.toLowerCase()] ?? [])];
  for (const candidate of candidates) {
    if (candidate && hasValue(record, candidate)) return candidate;
  }
  const target = normalizedHeader(column);
  const keys = Object.keys(record);
  const exact = keys.find((key) => normalizedHeader(key) === target);
  if (exact) return exact;
  const suffixed = keys.find((key) => {
    const normalized = normalizedHeader(key);
    return ['minorunits', 'amountminorunits', 'date', 'at', 'on'].some((suffix) => normalized === target + suffix);
  });
  if (suffixed) return suffixed;
  for (const candidate of candidates) {
    if (candidate && Object.hasOwn(record, candidate)) return candidate;
  }
  return explicit || camelHeader(column);
}

type ReportFilterOption = { value: string; label: string };
const EMPTY_LOOKUPS: ReportLookup[] = [];

function csvFileName(title: string) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'report'}.csv`;
}

export default function ReportPage({
  title,
  filters = [],
  columns = [],
  showTotals = false,
  dataEndpoint,
  columnFields = {},
  filterFields = {},
  relatedLookups = EMPTY_LOOKUPS,
  filterOptionsEndpoint,
  dateField,
  asOfDateParam,
  recordPredicate,
  derivedFields = {},
  majorMoneyFields = [],
  resultMessage,
  hidePagination = false,
  hideHeader = false,
}: ReportPageProps & { hidePagination?: boolean; hideHeader?: boolean }) {
  const cols = columns;
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(cols));
  const [datePreset, setDatePreset] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [asOfDate, setAsOfDate] = useState('');
  const [appliedAsOfDate, setAppliedAsOfDate] = useState('');
  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [filterOptions, setFilterOptions] = useState<Record<string, ReportFilterOption[]> | null>(null);
  const [loading, setLoading] = useState(Boolean(dataEndpoint));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [filterDraft, setFilterDraft] = useState<Record<string, string>>({});
  const [appliedFilters, setAppliedFilters] = useState<Record<string, string>>({});
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [appliedEndDate, setAppliedEndDate] = useState('');
  const [sortState, setSortState] = useState<SortState>(null);

  const hasDateBounds = useMemo(
    () => !asOfDateParam && filters.some((filter) => /^(start|from|end|to)\s+date/i.test(filter.trim())),
    [asOfDateParam, filters],
  );

  const requestEndpoint = useMemo(() => {
    if (!dataEndpoint || !asOfDateParam || !appliedAsOfDate) return dataEndpoint;
    const separator = dataEndpoint.includes('?') ? '&' : '?';
    return `${dataEndpoint}${separator}${encodeURIComponent(asOfDateParam)}=${encodeURIComponent(appliedAsOfDate)}`;
  }, [dataEndpoint, asOfDateParam, appliedAsOfDate]);

  const filteredRecords = useMemo(() => records.filter((record) => {
    if (recordPredicate && !recordPredicate(record)) return false;
    if (!Object.entries(appliedFilters).every(([field, value]) => !value || String(record[field] ?? '') === value)) return false;
    if (!dateField || (!appliedStartDate && !appliedEndDate)) return true;
    const recordDate = String(record[dateField] ?? '').slice(0, 10);
    return Boolean(recordDate) && (!appliedStartDate || recordDate >= appliedStartDate) && (!appliedEndDate || recordDate <= appliedEndDate);
  }), [records, appliedFilters, appliedStartDate, appliedEndDate, dateField, recordPredicate]);

  function isMoneyField(field: string) {
    return /minorunits$/i.test(field) || majorMoneyFields.includes(field);
  }

  function isNumericField(field: string) {
    const normalized = field.toLowerCase();
    return isMoneyField(field) || ['amount', 'balance', 'debit', 'credit', 'total', 'net', 'variance', 'overduedays', 'tenure', 'count', 'days', 'principal', 'interest', 'charges', 'penalt'].some((token) => normalized.includes(token));
  }

  function readValue(record: ReportRecord, field: string) {
    const derive = derivedFields[field];
    if (derive) {
      const derived = derive(record);
      if (derived !== null && derived !== undefined && derived !== '') return derived;
    }
    return record[field];
  }

  const sortedRecords = useMemo(() => {
    if (!sortState) return filteredRecords;
    const { column, direction } = sortState;
    const multiplier = direction === 'asc' ? 1 : -1;
    const explicit = columnFields[column] ?? '';
    const checkMoney = (field: string) => /minorunits$/i.test(field) || majorMoneyFields.includes(field);
    const checkNumeric = (field: string) => {
      const normalized = field.toLowerCase();
      return checkMoney(field) || ['amount', 'balance', 'debit', 'credit', 'total', 'net', 'variance', 'overduedays', 'tenure', 'count', 'days', 'principal', 'interest', 'charges', 'penalt'].some((token) => normalized.includes(token));
    };
    const getFieldValue = (record: ReportRecord, field: string) => {
      const derive = derivedFields[field];
      if (derive) {
        const derived = derive(record);
        if (derived !== null && derived !== undefined && derived !== '') return derived;
      }
      return record[field];
    };
    return [...filteredRecords].sort((left, right) => {
      const leftField = resolveField(left, column, explicit);
      const rightField = resolveField(right, column, explicit);
      const leftRaw = getFieldValue(left, leftField);
      const rightRaw = getFieldValue(right, rightField);
      const leftEmpty = leftRaw === null || leftRaw === undefined || leftRaw === '';
      const rightEmpty = rightRaw === null || rightRaw === undefined || rightRaw === '';
      if (leftEmpty && rightEmpty) return 0;
      if (leftEmpty) return 1;
      if (rightEmpty) return -1;

      if (checkMoney(leftField) || checkNumeric(leftField)) {
        const lNum = Number(String(leftRaw).replace(/,/g, ''));
        const rNum = Number(String(rightRaw).replace(/,/g, ''));
        if (Number.isFinite(lNum) && Number.isFinite(rNum)) {
          return (lNum - rNum) * multiplier;
        }
      }

      const leftText = String(leftRaw);
      const rightText = String(rightRaw);
      if (/^\d{4}-\d{2}-\d{2}/.test(leftText) && /^\d{4}-\d{2}-\d{2}/.test(rightText)) {
        return leftText.localeCompare(rightText) * multiplier;
      }

      return leftText.localeCompare(rightText, undefined, { numeric: true, sensitivity: 'base' }) * multiplier;
    });
  }, [filteredRecords, sortState, columnFields, derivedFields, majorMoneyFields]);

  const { pagination, visibleRows, page, pageSize, setPage } = usePagedRows(sortedRecords, title, 'report rows');
  const exportColumns = cols.filter((column) => visibleColumns.has(column));

  // biome-ignore lint/correctness/useExhaustiveDependencies: reloadToken intentionally retriggers the report fetch.
  useEffect(() => {
    if (!requestEndpoint) {
      setRecords([]);
      setFilterOptions(null);
      setLoading(false);
      setLoadError(null);
      setForbidden(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setRecords([]);
    setFilterOptions(null);
    setLoadError(null);
    setForbidden(false);
    setSortState(null);
    apiGet<unknown>(requestEndpoint, controller.signal)
      .then(async (payload) => {
        let rows: unknown[] = [];
        if (Array.isArray(payload)) {
          rows = payload;
        } else if (typeof payload === 'object' && payload !== null && Array.isArray((payload as Record<string, unknown>).lines)) {
          rows = (payload as Record<string, unknown>).lines as unknown[];
        } else {
          throw new Error('The report data response was not a list.');
        }
        const filtered = rows.filter((item): item is ReportRecord => typeof item === 'object' && item !== null);
        const lookups = await Promise.allSettled(relatedLookups.map((lookup) => apiGet<unknown>(lookup.endpoint, controller.signal)));
        const filterPayload = filterOptionsEndpoint
          ? await apiGet<unknown>(filterOptionsEndpoint, controller.signal)
          : null;
        if (controller.signal.aborted) return;
        const unwrapRows = (value: unknown): unknown[] | null => {
          if (Array.isArray(value)) return value;
          if (typeof value === 'object' && value !== null && Array.isArray((value as Record<string, unknown>).items)) {
            return (value as Record<string, unknown>).items as unknown[];
          }
          return null;
        };
        if (lookups.some((result) => result.status !== 'fulfilled' || unwrapRows(result.value) === null)) {
          throw new Error('Could not load report details.');
        }
        if (filterOptionsEndpoint) {
          if (typeof filterPayload !== 'object' || filterPayload === null || Array.isArray(filterPayload)) {
            throw new Error('Could not load report filter options.');
          }
          const parsed: Record<string, ReportFilterOption[]> = {};
          for (const [key, options] of Object.entries(filterPayload)) {
            if (!Array.isArray(options)) throw new Error('Could not load report filter options.');
            parsed[key] = options.filter((option): option is ReportFilterOption =>
              typeof option === 'object' && option !== null &&
              typeof (option as ReportFilterOption).value === 'string' &&
              typeof (option as ReportFilterOption).label === 'string');
          }
          setFilterOptions(parsed);
        }
        setRecords(filtered.map((row) => {
          const enriched = { ...row };
          lookups.forEach((result, index) => {
            if (result.status !== 'fulfilled') return;
            const lookupRows = unwrapRows(result.value);
            if (!lookupRows) return;
            const lookup = relatedLookups[index];
            const rowId = String(row[lookup.recordIdField] ?? '');
            const match = lookupRows.find((item) => typeof item === 'object' && item !== null && String((item as ReportRecord)[lookup.lookupIdField] ?? '') === rowId) as ReportRecord | undefined;
            if (match && match[lookup.valueField] !== null && match[lookup.valueField] !== undefined) enriched[lookup.outputField] = match[lookup.valueField];
          });
          return enriched;
        }));
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const apiFailure = isApiError(error);
        setForbidden(apiFailure && error.status === 403);
        setLoadError(apiFailure && error.status === 404
          ? 'This report is unavailable right now. Please try again later.'
          : 'Could not load report data. Please try again.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [requestEndpoint, relatedLookups, filterOptionsEndpoint, reloadToken]);

  function getFilterOptions(field: string) {
    const external = filterOptions?.[field];
    const values = external ?? [...new Set(records
      .filter((record) => !recordPredicate || recordPredicate(record))
      .map((record) => String(record[field] ?? '')).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
      .map((value) => ({ value, label: value }));
    const allLabel = field === 'status' ? 'All statuses' : field === 'clientType' ? 'All client types'
      : field === 'kycStatus' ? 'All verification statuses' : field === 'productName' ? 'All products'
      : field === 'stage' ? 'All stages' : 'All values';
    return [{ value: '', label: allLabel }, ...values];
  }

  function toggleColumn(column: string) {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function toggleSort(column: string) {
    setSortState((current) => {
      if (!current || current.column !== column) return { column, direction: 'asc' };
      if (current.direction === 'asc') return { column, direction: 'desc' };
      return null;
    });
    setPage(1);
  }

  function handleDatePresetChange(preset: string) {
    setDatePreset(preset);
    const range = computeDateRangePreset(preset);
    if (range) {
      setStartDate(range.start);
      setEndDate(range.end);
    }
  }

  function clearFilters() {
    setDatePreset('');
    setStartDate('');
    setEndDate('');
    setAsOfDate('');
    setAppliedAsOfDate('');
    setFilterDraft({});
    setAppliedFilters({});
    setAppliedStartDate('');
    setAppliedEndDate('');
    setSortState(null);
    setPage(1);
  }

  function formatMoney(value: unknown, minorUnits = false) {
    const amount = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(amount)
      ? (minorUnits ? amount / 100 : amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : String(value);
  }

  function rawCellText(record: ReportRecord, column: string) {
    const field = resolveField(record, column, columnFields[column] ?? '');
    const value = readValue(record, field);
    return value === null || value === undefined ? '' : String(value);
  }

  function cellText(record: ReportRecord, column: string) {
    const field = resolveField(record, column, columnFields[column] ?? '');
    const value = readValue(record, field);
    if (value === null || value === undefined || value === '') return '';
    if ((field.endsWith('At') || /date$/i.test(field)) && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      return formatDate(value);
    }
    if (isMoneyField(field)) return formatMoney(value, /minorunits$/i.test(field));
    const text = String(value);
    const normalizedField = field.toLowerCase();
    const normalizedColumn = column.toLowerCase();
    if (normalizedField.includes('email') || normalizedColumn.includes('email')) return maskEmail(text);
    if (normalizedField === 'phone' || normalizedField.endsWith('phonenumber') || normalizedColumn.includes('phone')) return maskPhone(text);
    const preserveCase = /(^|_|)(id|code|number)$/.test(normalizedField) || normalizedColumn.includes('account number');
    if (preserveCase) return text;
    const sentence = text.replace(/[_-]+/g, ' ').toLowerCase();
    return sentence.charAt(0).toUpperCase() + sentence.slice(1);
  }

  function statusTone(value: string) {
    const normalized = value.trim().toLowerCase();
    if (['active', 'approved', 'posted', 'completed', 'disbursed', 'paid', 'verified', 'success'].includes(normalized)) return 'success';
    if (['pending', 'submitted', 'in review', 'new', 'draft'].includes(normalized)) return 'warning';
    if (['rejected', 'failed', 'overdue', 'delinquent', 'non-performing', 'written off', 'reversed', 'inactive', 'closed'].includes(normalized)) return 'danger';
    return 'neutral';
  }

  useEffect(() => {
    if (!showDownloadMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!downloadMenuRef.current?.contains(event.target as Node)) setShowDownloadMenu(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowDownloadMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showDownloadMenu]);

  function downloadReport(format: 'csv' | 'excel' | 'pdf') {
    try {
      const rows = sortedRecords.map((record) => exportColumns.map((column) => rawCellText(record, column)));
      const fileName = csvFileName(title).replace('.csv', '');
      if (format === 'pdf') {
        downloadPdf(fileName, exportColumns, rows);
      } else if (format === 'excel') {
        downloadExcel(`${fileName}.xls`, exportColumns, rows);
      } else {
        downloadCsv(`${fileName}.csv`, exportColumns, rows);
      }
      notify.success({ title: 'Report downloaded', message: `${title} was exported as ${format.toUpperCase()}.` });
      setShowDownloadMenu(false);
    } catch (cause) {
      notify.error({ title: 'Report download failed', message: cause instanceof Error ? cause.message : 'The report could not be exported.' });
    }
  }

  let stateView: ReactNode = null;
  if (loading) {
    stateView = <LoadingState label="Loading report rows" />;
  } else if (forbidden) {
    stateView = <ForbiddenState />;
  } else if (loadError) {
    stateView = <ErrorState message={loadError} onRetry={() => setReloadToken((token) => token + 1)} />;
  } else if (!dataEndpoint) {
    stateView = (
      <div className="client-empty-state" role="status">
        <Inbox size={32} strokeWidth={1.5} aria-hidden="true" />
        <strong>No data configured</strong>
        <span>{resultMessage || 'No report data is configured for this view.'}</span>
      </div>
    );
  } else if (visibleRows.length === 0) {
    stateView = (
      <div className="client-empty-state" role="status">
        <Inbox size={32} strokeWidth={1.5} aria-hidden="true" />
        <strong>No data available</strong>
        <span>{resultMessage || 'No rows match this report.'}</span>
      </div>
    );
  }

  return (
    <div className="report-page">
      {!hideHeader && (
        <div className="shell-heading report-page-header">
          <div className="report-page-heading">
            <h1>
              <BarChart3 className="loans-title-icon" size={22} aria-hidden="true" />
              {title}
            </h1>
          </div>
          <div className="panel-actions report-panel-actions" ref={downloadMenuRef}>
            <div className="report-download-menu">
              <ActionButton
                type="button"
                icon={<Download size={15} />}
                className="button-secondary report-download-action"
                onClick={() => setShowDownloadMenu((v) => !v)}
                disabled={!dataEndpoint || loading || forbidden || Boolean(loadError)}
                aria-haspopup="menu"
                aria-expanded={showDownloadMenu}
              >
                <span>Download</span>
                <ChevronDown size={14} className="report-download-chevron" aria-hidden="true" />
              </ActionButton>
              {showDownloadMenu && (
                <div className="report-download-popover" role="menu" aria-label="Download options">
                  <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('pdf')}>PDF</button>
                  <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('excel')}>Excel</button>
                  <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('csv')}>CSV</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <section className="shell-panel report-page-panel" aria-label={title}>
        <FilterBar
          onSubmit={() => {
            setAppliedFilters(filterDraft);
            setAppliedStartDate(startDate);
            setAppliedEndDate(endDate);
            setAppliedAsOfDate(asOfDate);
            setPage(1);
          }}
          actions={(
            <>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
              {cols.length > 0 && (
                <button
                  type="button"
                  className="button-secondary accounts-columns-toggle"
                  onClick={() => setShowColumnMenu((open) => !open)}
                  aria-label="Show or hide columns"
                  title="Columns"
                  aria-expanded={showColumnMenu}
                  aria-controls="report-columns"
                >
                  <TableColumnsSplit size={16} aria-hidden="true" />
                  <span>Columns</span>
                </button>
              )}
              <ActionButton type="submit" icon={<Play />} className="button-primary" disabled={!dataEndpoint || loading} title={dataEndpoint ? undefined : 'No report data is configured for this view'}>Run report</ActionButton>
            </>
          )}
        >
          {filters.filter((filter) => !/^(submit|clear|download)(?:\s+.*)?$/i.test(filter.trim())).map((filter) => {
            const label = filter.replace(/ combobox:.*/, '').replace(/ menu button.*/, '').replace(/`/g, '').trim();
            const normalized = label.toLowerCase();
            if (normalized === 'date range') {
              if (!hasDateBounds) return null;
              return (
                <div key={filter} className="report-filter-field-block">
                  <PopupSelect
                    ariaLabel="Date range preset"
                    label="Date range"
                    value={datePreset}
                    options={DATE_RANGE_PRESETS}
                    onChange={handleDatePresetChange}
                    floatingMenu
                  />
                </div>
              );
            }
            if (normalized.includes('start date') || normalized.includes('from date')) {
              return (
                <label key={filter} className="accounts-filter-date report-filter-field-block" htmlFor="report-start-date">
                  <span>{label}</span>
                  <DatePicker
                    id="report-start-date"
                    value={startDate}
                    onChange={(value) => {
                      setStartDate(value);
                      setDatePreset('');
                    }}
                  />
                </label>
              );
            }
            if (normalized.includes('end date') && asOfDateParam) {
              return (
                <label key={filter} className="accounts-filter-date report-filter-field-block" htmlFor="report-as-of-date">
                  <span>{label}</span>
                  <DatePicker id="report-as-of-date" value={asOfDate} onChange={setAsOfDate} />
                </label>
              );
            }
            if (normalized.includes('end date') || normalized.includes('to date')) {
              return (
                <label key={filter} className="accounts-filter-date report-filter-field-block" htmlFor="report-end-date">
                  <span>{label}</span>
                  <DatePicker
                    id="report-end-date"
                    value={endDate}
                    onChange={(value) => {
                      setEndDate(value);
                      setDatePreset('');
                    }}
                  />
                </label>
              );
            }
            if (normalized === 'as of date') {
              return (
                <label key={filter} className="accounts-filter-date report-filter-field-block" htmlFor="report-as-of-date">
                  <span>{label}</span>
                  <DatePicker id="report-as-of-date" value={asOfDate} onChange={setAsOfDate} />
                </label>
              );
            }
            const field = filterFields[label];
            return (
              <div key={filter} className="report-filter-field-block">
                <PopupSelect
                  ariaLabel={`${label} filter`}
                  label={label}
                  value={filterDraft[field] ?? ''}
                  options={field ? getFilterOptions(field) : [{ value: '', label: `${label} options unavailable` }]}
                  onChange={(value) => field && setFilterDraft((current) => ({ ...current, [field]: value }))}
                  floatingMenu
                  disabled={!field || loading || (!filterOptionsEndpoint && records.length === 0)}
                />
              </div>
            );
          })}
        </FilterBar>
        {cols.length > 0 && (
          <ColumnVisibilityMenu open={showColumnMenu} id="report-columns">
            {cols.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
          </ColumnVisibilityMenu>
        )}
        <div className="report-table-panel">
          <div className="loan-applications-table-wrap report-table-wrap">
            <table className="loan-applications-table report-data-table">
              <thead>
                <tr>
                  <th scope="col" className="ui-serial-number">S/N</th>
                  {cols.map((column) => {
                    if (!visibleColumns.has(column)) return null;
                    const active = sortState?.column === column;
                    const ariaSort = active ? (sortState.direction === 'asc' ? 'ascending' : 'descending') : 'none';
                    return (
                      <th key={column} scope="col" aria-sort={ariaSort}>
                        <button
                          type="button"
                          className="report-sort-button"
                          onClick={() => toggleSort(column)}
                          title={`Sort by ${column}`}
                        >
                          <span>{column}</span>
                          {active && sortState.direction === 'asc' ? (
                            <ArrowUp size={13} aria-hidden="true" />
                          ) : active && sortState.direction === 'desc' ? (
                            <ArrowDown size={13} aria-hidden="true" />
                          ) : (
                            <ArrowUpDown size={13} className="report-sort-idle" aria-hidden="true" />
                          )}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              {!stateView && (
                <tbody>
                  {visibleRows.map((record, index) => (
                    <tr key={String(record.id ?? `${page}-${index}`)}>
                      <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                      {cols.map((column) => {
                        if (!visibleColumns.has(column)) return null;
                        const field = resolveField(record, column, columnFields[column] ?? '');
                        const text = cellText(record, column);
                        const isStatus = field.toLowerCase() === 'status' || column.toLowerCase().includes('status');
                        const numeric = isNumericField(field) || (/^-?\d[\d,]*(\.\d+)?$/.test(text) && column.toLowerCase() !== 'account number');
                        return (
                          <td key={column} className={numeric ? 'report-number-cell' : undefined}>
                            {isStatus && text ? <span className={`report-status-badge is-${statusTone(text)}`}>{text}</span> : text}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              )}
              {showTotals && !stateView && visibleRows.length > 0 && (() => {
                const totals = cols.filter((column) => visibleColumns.has(column)).map((column) => {
                  const field = resolveField(visibleRows[0] ?? {}, column, columnFields[column] ?? '');
                  const money = isMoneyField(field);
                  const total = money ? visibleRows.reduce((sum, record) => {
                    const value = Number(cellText(record, column).replace(/,/g, '')) || 0;
                    return sum + value;
                  }, 0) : null;
                  return { column, money, total };
                });
                const firstMoneyIndex = totals.findIndex((entry) => entry.money);
                const footerCells = [
                  <td key="label" className="report-total-label" colSpan={firstMoneyIndex < 0 ? totals.length + 1 : firstMoneyIndex + 1}>Total</td>,
                ];
                if (firstMoneyIndex >= 0) {
                  let cursor = firstMoneyIndex;
                  totals.forEach((entry, index) => {
                    if (!entry.money || entry.total === null) return;
                    if (index > cursor) {
                      footerCells.push(<td key={`gap-${cursor}`} className="report-total-empty" colSpan={index - cursor} aria-hidden="true" />);
                    }
                    footerCells.push(<td key={entry.column} className="report-number-cell">{entry.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>);
                    cursor = index + 1;
                  });
                  if (cursor < totals.length) {
                    footerCells.push(<td key="trailing-empty" className="report-total-empty" colSpan={totals.length - cursor} aria-hidden="true" />);
                  }
                }
                return <tfoot><tr className="report-totals-row">{footerCells}</tr></tfoot>;
              })()}
            </table>
          </div>
          {stateView && <div className="report-state-wrap">{stateView}</div>}
          {!hidePagination && pagination}
        </div>
      </section>
    </div>
  );
}
