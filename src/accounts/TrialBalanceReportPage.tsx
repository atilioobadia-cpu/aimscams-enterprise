import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, CalendarRange, ChevronDown, ChevronRight, Download, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { formatDate } from '../ui/format';
import { downloadCsv } from '../ui/download';
import { standalonePrintTypography } from '../ui/printTypography';
import { DialogShell } from '../ui/DialogShell';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useRouter } from '../routing/router';
import { notify } from '../ui/notify';
import '../accounts/loan-applications.css';
import './reports.css';

type TrialBalanceLine = {
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  groupType: string;
  groupName: string;
  groupCode: string;
  groupSortOrder: number;
  openingBalanceMinorUnits: number;
  openingBalanceDc: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
  netMinorUnits: number;
};

type TrialBalancePayload = {
  lines: TrialBalanceLine[];
  totalDebitMinorUnits: number;
  totalCreditMinorUnits: number;
  balanced: boolean;
};

type Totals = { opening: number; debit: number; credit: number; net: number };
type ReportRow = {
  key: string;
  kind: 'group' | 'subgroup' | 'ledger';
  label: string;
  code: string;
  depth: number;
  totals: Totals;
  line?: TrialBalanceLine;
  expandable: boolean;
};

type FilterKind = 'dateRange' | 'postingDate';
type FilterSource = FilterKind | 'period' | 'all';
type Condition = 'between' | 'on' | 'before' | 'after';
type AppliedFilters = {
  from: string;
  to: string;
  condition: Condition;
  source: FilterSource;
};

const GROUP_ORDER = ['Assets', 'Liabilities and Owners Equity', 'Capital Account', 'Incomes', 'Expenses'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CURRENT_YEAR = new Date().getFullYear();
const TODAY = `${CURRENT_YEAR}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

const CONDITION_OPTIONS = [
  { value: 'between', label: 'Between' },
  { value: 'on', label: 'On' },
  { value: 'before', label: 'Before' },
  { value: 'after', label: 'After' },
];

function compactDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return '';
  return `${match[3]}-${MONTH_LABELS[Number(match[2]) - 1] ?? match[2]}-${match[1]}`;
}

function longDate(value: string): string {
  return value ? formatDate(value) : '';
}

function yearRange(year: number): { from: string; to: string } {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

function sumLines(lines: readonly TrialBalanceLine[]): Totals {
  return lines.reduce<Totals>((total, line) => ({
    opening: total.opening + line.openingBalanceMinorUnits,
    debit: total.debit + line.debitMinorUnits,
    credit: total.credit + line.creditMinorUnits,
    net: total.net + line.netMinorUnits,
  }), { opening: 0, debit: 0, credit: 0, net: 0 });
}

function money(minorUnits: number): string {
  const value = Math.abs(minorUnits) / 100;
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function balanceText(minorUnits: number): string {
  if (minorUnits === 0) return '0.00';
  return `${minorUnits > 0 ? 'Dr' : 'Cr'} ${money(minorUnits)}`;
}

function movementText(minorUnits: number, side: 'Dr' | 'Cr'): string {
  return minorUnits === 0 ? '0.00' : `${side} ${money(minorUnits)}`;
}

function filtersForPeriod(value: string): AppliedFilters {
  if (value === 'year') return { from: `${CURRENT_YEAR}-01-01`, to: TODAY, condition: 'between', source: 'period' };
  if (value === 'last-year') return { ...yearRange(CURRENT_YEAR - 1), condition: 'between', source: 'period' };
  if (value === 'ytd') return { from: `${CURRENT_YEAR}-01-01`, to: TODAY, condition: 'between', source: 'period' };
  return { from: '', to: '', condition: 'between', source: 'all' };
}

export default function TrialBalanceReportPage({ variant = 'standard' }: { variant?: 'standard' | 'comprehensive' }) {
  const title = variant === 'comprehensive' ? 'Comprehensive Trial Balance' : 'Trial Balance';
  const { navigate } = useRouter();
  const [period, setPeriod] = useState('year');
  const [applied, setApplied] = useState<AppliedFilters>(() => filtersForPeriod('year'));
  const [lines, setLines] = useState<TrialBalanceLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);
  const [filterKind, setFilterKind] = useState<FilterKind | null>(null);
  const [draftCondition, setDraftCondition] = useState<Condition>('on');
  const [draftRange, setDraftRange] = useState({ from: '', to: '' });

  const currentYearRange = useMemo(() => yearRange(CURRENT_YEAR), []);
  const lastYearRange = useMemo(() => yearRange(CURRENT_YEAR - 1), []);
  const periodOptions = useMemo(() => {
    const customLabel = (applied.from || applied.to)
      ? `${compactDate(applied.from) || 'start'} to ${compactDate(applied.to) || 'today'}`
      : 'Custom range';
    return [
      { value: 'year', label: `${compactDate(currentYearRange.from)} to ${compactDate(currentYearRange.to)}` },
      { value: 'last-year', label: `${compactDate(lastYearRange.from)} to ${compactDate(lastYearRange.to)}` },
      { value: 'ytd', label: `${compactDate(currentYearRange.from)} to ${compactDate(TODAY)}` },
      { value: 'all', label: 'All posted entries' },
      { value: 'custom', label: customLabel },
    ];
  }, [applied, currentYearRange, lastYearRange]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (applied.from) params.set('fromDate', applied.from);
    if (applied.to) params.set('toDate', applied.to);
    setLoading(true);
    setError(null);
    setForbidden(false);
    apiGet<TrialBalancePayload>(`/api/accounting/trial-balance?${params.toString()}`, controller.signal)
      .then((payload) => {
        const reportLines = Array.isArray(payload?.lines) ? payload.lines : [];
        setLines(reportLines);
        setCollapsed(new Set(reportLines.map((line) => variant === 'comprehensive'
          ? `subgroup:${line.groupType}:${line.groupName}`
          : `group:${line.groupType}`)));
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(isApiError(cause) ? cause.message : 'The trial balance could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied, variant]);

  useEffect(() => {
    if (!downloadOpen) return;
    function onPointer(event: MouseEvent) {
      if (!downloadRef.current?.contains(event.target as Node)) setDownloadOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setDownloadOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [downloadOpen]);

  const grouped = useMemo(() => {
    const byGroup = new Map<string, Map<string, TrialBalanceLine[]>>();
    for (const line of lines) {
      const group = byGroup.get(line.groupType) ?? new Map<string, TrialBalanceLine[]>();
      const subgroup = group.get(line.groupName) ?? [];
      subgroup.push(line);
      group.set(line.groupName, subgroup);
      byGroup.set(line.groupType, group);
    }
    return [...byGroup.entries()].sort(([a], [b]) => {
      const ai = GROUP_ORDER.indexOf(a);
      const bi = GROUP_ORDER.indexOf(b);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || a.localeCompare(b);
    });
  }, [lines]);

  const rows = useMemo(() => {
    const result: ReportRow[] = [];
    for (const [groupType, subgroups] of grouped) {
      const allLines = [...subgroups.values()].flat();
      const groupKey = `group:${groupType}`;
      result.push({
        key: groupKey,
        kind: 'group',
        label: groupType,
        code: '',
        depth: 0,
        totals: sumLines(allLines),
        expandable: true,
      });
      if (collapsed.has(groupKey)) continue;
      const sortedSubgroups = [...subgroups.entries()].sort(([nameA, linesA], [nameB, linesB]) =>
        (linesA[0]?.groupSortOrder ?? 0) - (linesB[0]?.groupSortOrder ?? 0) || nameA.localeCompare(nameB));
      for (const [groupName, groupLines] of sortedSubgroups) {
        const subgroupKey = `subgroup:${groupType}:${groupName}`;
        result.push({
          key: subgroupKey,
          kind: 'subgroup',
          label: groupName,
          code: groupLines[0]?.groupCode ?? '',
          depth: 1,
          totals: sumLines(groupLines),
          expandable: true,
        });
        if (collapsed.has(subgroupKey)) continue;
        for (const line of [...groupLines].sort((a, b) => a.ledgerCode.localeCompare(b.ledgerCode))) {
          result.push({
            key: `ledger:${line.ledgerId}`,
            kind: 'ledger',
            label: line.ledgerName,
            code: line.ledgerCode,
            depth: 2,
            totals: {
              opening: line.openingBalanceMinorUnits,
              debit: line.debitMinorUnits,
              credit: line.creditMinorUnits,
              net: line.netMinorUnits,
            },
            line,
            expandable: false,
          });
        }
      }
    }
    return result;
  }, [grouped, collapsed]);

  const { pagination, visibleRows, setPage } = usePagedRows(rows, title, 'rows');
  const reportTotals = useMemo(() => sumLines(lines), [lines]);
  const periodLabel = (applied.from || applied.to)
    ? `${title} from ${longDate(applied.from) || 'the beginning'} to ${longDate(applied.to) || 'today'}`
    : `${title} for all posted entries`;

  const draftSingleDate = draftCondition === 'before' ? draftRange.to : draftRange.from;
  const hasDraft = Boolean(draftRange.from || draftRange.to);
  const canApply = filterKind === 'dateRange' || filterKind === 'postingDate'
    ? draftCondition === 'between'
      ? Boolean(draftRange.from && draftRange.to && draftRange.from <= draftRange.to)
      : Boolean(draftSingleDate)
    : false;

  function toggle(key: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function applyFilters(next: AppliedFilters, nextPeriod: string) {
    setApplied(next);
    setPeriod(nextPeriod);
    setCollapsed(new Set());
    setPage(1);
  }

  function changePeriod(value: string) {
    applyFilters(filtersForPeriod(value), value);
  }

  function openFilter(kind: FilterKind) {
    const condition = applied.source === kind ? applied.condition : 'on';
    setDraftCondition(condition);
    setDraftRange({
      from: condition === 'before' ? applied.to : applied.from,
      to: condition === 'between' ? applied.to : '',
    });
    setFilterKind(kind);
  }

  function clearDraft() {
    setDraftCondition('on');
    setDraftRange({ from: '', to: '' });
  }

  function applyDialog() {
    if (!filterKind || !canApply) return;
    let from = '';
    let to = '';
    if (draftCondition === 'between') {
      from = draftRange.from;
      to = draftRange.to;
    } else if (draftCondition === 'on') {
      from = draftSingleDate;
      to = draftSingleDate;
    } else if (draftCondition === 'before') {
      to = draftSingleDate;
    } else {
      from = draftSingleDate;
    }
    applyFilters({ from, to, condition: draftCondition, source: filterKind }, 'custom');
    setFilterKind(null);
  }

  function clearFilters() {
    applyFilters({ from: '', to: '', condition: 'between', source: 'all' }, 'all');
    setFilterKind(null);
    clearDraft();
  }

  function retry() {
    setApplied((current) => ({ ...current }));
  }

  function openLedger(line: TrialBalanceLine) {
    const params = new URLSearchParams({ ledgerId: line.ledgerId, ledgerCode: line.ledgerCode });
    if (applied.from) params.set('from', applied.from);
    if (applied.to) params.set('to', applied.to);
    navigate(`/accounting/reports/LedgerStatement?${params.toString()}`);
  }

  function downloadReport(as: 'csv' | 'excel' | 'pdf') {
    const fileBase = title.toLowerCase().replace(/\s+/g, '-');
    const headers = ['Account Name', 'Type', 'O/P Balance (TSh)', 'Debit Total (TSh)', 'Credit Total (TSh)', 'C/L Balance (TSh)'];
    const body = rows.map((row) => [
      row.kind === 'ledger' ? `${row.code} ${row.label}` : (row.code ? `[${row.code}] ${row.label}` : row.label),
      row.kind === 'ledger' ? 'Ledger' : row.kind === 'subgroup' ? 'Sub Group' : 'Main Group',
      balanceText(row.totals.opening),
      movementText(row.totals.debit, 'Dr'),
      movementText(row.totals.credit, 'Cr'),
      balanceText(row.totals.net),
    ]);
    try {
      if (as !== 'pdf') {
        downloadCsv(`${fileBase}.csv`, headers, body);
        setDownloadOpen(false);
        notify.success({ title: 'Report downloaded', message: `${title} was exported as a CSV file${as === 'excel' ? ' for Excel' : ''}.` });
        return;
      }
      const popup = window.open('', '_blank', 'noopener,noreferrer,width=1200,height=900');
      if (!popup) {
        setDownloadOpen(false);
        notify.warning({ title: 'Print window blocked', message: 'Allow popups for this site, then try the PDF export again.' });
        return;
      }
      const esc = (value: unknown) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    popup.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
      ${standalonePrintTypography} body{padding:24px;color:#111} h1{font-size:20px;margin:0 0 8px} p{margin:0 0 16px;color:#444}
      table{width:100%;border-collapse:collapse;font-size:12px} th,td{border:1px solid #d7dce3;padding:8px;text-align:left;vertical-align:top}
      th{text-align:center;background:#f6f8fb} td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
      .total td{font-weight:700;border-top:2px solid #333}
    </style></head><body><h1>${esc(title)}</h1><p>${esc(periodLabel)}</p><table><thead><tr>${headers.map((h, i) => `<th class="${i > 1 ? 'num' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map((row) => `<tr class="${row.kind === 'group' ? 'total' : ''}"><td>${esc((row.code ? `[${row.code}] ` : '') + row.label)}</td><td>${esc(row.kind === 'ledger' ? 'Ledger' : row.kind === 'subgroup' ? 'Sub Group' : 'Main Group')}</td><td class="num">${esc(balanceText(row.totals.opening))}</td><td class="num">${esc(movementText(row.totals.debit, 'Dr'))}</td><td class="num">${esc(movementText(row.totals.credit, 'Cr'))}</td><td class="num">${esc(balanceText(row.totals.net))}</td></tr>`).join('')}
      <tr class="total"><td>TOTAL</td><td>Totals</td><td class="num">${esc(balanceText(reportTotals.opening))}</td><td class="num">${esc(movementText(reportTotals.debit, 'Dr'))}</td><td class="num">${esc(movementText(reportTotals.credit, 'Cr'))}</td><td class="num">${esc(balanceText(reportTotals.net))}</td></tr>
    </tbody></table></body></html>`);
      popup.document.close();
      popup.focus();
      popup.print();
      setDownloadOpen(false);
      notify.success({ title: 'Print view opened', message: `${title} is ready to print or save as PDF.` });
    } catch (cause) {
      setDownloadOpen(false);
      notify.error({ title: 'Report export failed', message: cause instanceof Error ? cause.message : 'The report could not be exported.' });
    }
  }

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>{title}</h1>
          <p className="report-period-label">{periodLabel}</p>
        </div>
        <div className="panel-actions report-panel-actions">
          <PopupSelect ariaLabel="Period" value={period} options={periodOptions} onChange={changePeriod} className="report-period-select" />
          <div className="report-download-menu" ref={downloadRef}>
            <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => setDownloadOpen((v) => !v)} disabled={loading || forbidden || lines.length === 0} aria-haspopup="menu" aria-expanded={downloadOpen}>Download</ActionButton>
            {downloadOpen && <div className="report-download-popover" role="menu" aria-label="Download options">
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('pdf')}>PDF</button>
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('excel')}>Excel</button>
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('csv')}>CSV</button>
            </div>}
          </div>
        </div>
      </div>
      <section className="shell-panel" aria-label={title}>
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <ActionButton type="button" icon={<CalendarRange />} className="button-secondary" onClick={() => openFilter('dateRange')}>Filter by Date Range</ActionButton>
          {variant === 'standard' && <ActionButton type="button" icon={<CalendarDays />} className="button-secondary" onClick={() => openFilter('postingDate')}>Filter by Posting date</ActionButton>}
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          </div>
        </div>
        <DialogShell
          title={filterKind === 'postingDate' ? 'Posting date' : 'Date Range'}
          open={filterKind !== null}
          onClose={() => setFilterKind(null)}
          className="report-filter-dialog"
          footer={<>
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearDraft} disabled={!hasDraft}>Clear</ActionButton>
            <ActionButton type="button" icon={<SlidersHorizontal />} className="button-primary" onClick={applyDialog} disabled={!canApply}>Apply</ActionButton>
          </>}
        >
          <div className="report-filter-fields">
            {filterKind === 'dateRange' || filterKind === 'postingDate' ? <div className="report-filter-field"><span>Condition</span><PopupSelect ariaLabel="Condition" value={draftCondition} options={CONDITION_OPTIONS} onChange={(value) => setDraftCondition(value as Condition)} /></div> : null}
            <div className="report-filter-field"><span>Value</span><DatePicker ariaLabel="Filter date" value={draftSingleDate} onChange={(value) => setDraftRange((current) => ({ ...current, from: draftCondition === 'before' ? '' : value, to: draftCondition === 'before' ? value : '' }))} placeholder={draftCondition === 'between' ? 'Select start date' : 'Select date'} /></div>
            {draftCondition === 'between' && <div className="report-filter-field"><span>To</span><DatePicker ariaLabel="Filter end date" value={draftRange.to} onChange={(value) => setDraftRange((current) => ({ ...current, to: value }))} placeholder="Select end date" /></div>}
          </div>
        </DialogShell>
        {!loading && !forbidden && !error && reportTotals.opening !== 0 && <div className="report-alert" role="status">
          There is a difference in opening balance of {balanceText(reportTotals.opening)}.
        </div>}
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table report-hierarchy-table">
            <thead><tr>
              <th scope="col">Account Name</th>
              <th scope="col">Type</th>
              <th scope="col" className="report-number-column">O/P Balance (TSh)</th>
              <th scope="col" className="report-number-column">Debit Total (TSh)</th>
              <th scope="col" className="report-number-column">Credit Total (TSh)</th>
              <th scope="col" className="report-number-column">C/L Balance (TSh)</th>
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={6}><LoadingState label="Loading trial balance" /></td></tr>
                : forbidden ? <tr><td colSpan={6}><ForbiddenState /></td></tr>
                  : error ? <tr><td colSpan={6}><ErrorState message={error} onRetry={retry} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No entries for this period.</td></tr>
                      : visibleRows.map((row) => <tr
                        key={row.key}
                        className={`report-hierarchy-row report-hierarchy-${row.kind}${row.line ? ' is-clickable' : ''}`}
                        onClick={row.line ? () => openLedger(row.line as TrialBalanceLine) : undefined}
                      >
                        <td>
                          <span className="report-hierarchy-label" style={{ paddingLeft: `${row.depth * 18}px` }}>
                            {row.expandable && <button
                              type="button"
                              className="report-expand-button"
                              aria-label={`${collapsed.has(row.key) ? 'Expand' : 'Collapse'} ${row.label}`}
                              aria-expanded={!collapsed.has(row.key)}
                              onClick={(event) => { event.stopPropagation(); toggle(row.key); }}
                            >
                              {collapsed.has(row.key) ? <ChevronRight size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                            </button>}
                            {row.line ? <button type="button" className="report-entry-link" onClick={(event) => { event.stopPropagation(); if (row.line) openLedger(row.line); }}>{row.code} {row.label}</button> : <span>{row.code ? `[${row.code}] ` : ''}{row.label}</span>}
                          </span>
                        </td>
                        <td>{row.kind === 'group' ? 'Main Group' : row.kind === 'subgroup' ? 'Sub Group' : 'Ledger'}</td>
                        <td className="report-number-column">{balanceText(row.totals.opening)}</td>
                        <td className="report-number-column">{movementText(row.totals.debit, 'Dr')}</td>
                        <td className="report-number-column">{movementText(row.totals.credit, 'Cr')}</td>
                        <td className="report-number-column">{balanceText(row.totals.net)}</td>
                      </tr>)}
            </tbody>
            {!loading && !forbidden && !error && lines.length > 0 && <tfoot>
              <tr className="report-totals-row">
                <td>TOTAL</td>
                <td>Totals</td>
                <td className="report-number-column">{balanceText(reportTotals.opening)}</td>
                <td className="report-number-column">{movementText(reportTotals.debit, 'Dr')}</td>
                <td className="report-number-column">{movementText(reportTotals.credit, 'Cr')}</td>
                <td className="report-number-column">{balanceText(reportTotals.net)}</td>
              </tr>
            </tfoot>}
          </table>
        </div>
        {pagination}
      </section>
    </>
  );
}
