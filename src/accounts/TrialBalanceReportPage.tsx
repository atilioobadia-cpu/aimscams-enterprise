import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { usePagedRows } from '../ui/Pagination';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useRouter } from '../routing/router';
import '../accounts/loan-applications.css';
import './reports.css';

type TrialBalanceLine = {
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  groupType: string;
  groupName: string;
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

const GROUP_ORDER = ['Assets', 'Liabilities and Owners Equity', 'Capital Account', 'Incomes', 'Expenses'];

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
  return `TZS ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function balanceText(minorUnits: number): string {
  if (minorUnits === 0) return '-';
  return `${minorUnits > 0 ? 'Dr' : 'Cr'} ${money(minorUnits)}`;
}

function movementText(minorUnits: number, side: 'Dr' | 'Cr'): string {
  return minorUnits === 0 ? '0.00' : `${side} ${money(minorUnits)}`;
}

export default function TrialBalanceReportPage({ variant = 'standard' }: { variant?: 'standard' | 'comprehensive' }) {
  const title = variant === 'comprehensive' ? 'Comprehensive Trial Balance' : 'Trial Balance Report';
  const { navigate } = useRouter();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [booksAsOf, setBooksAsOf] = useState(false);
  const [asOfDate, setAsOfDate] = useState('');
  const [applied, setApplied] = useState<{ from: string; to: string; asOf: string }>({ from: '', to: '', asOf: '' });
  const [lines, setLines] = useState<TrialBalanceLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (applied.asOf) params.set('asOfDate', applied.asOf);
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
          code: '',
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

  function toggle(key: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function clearFilters() {
    setFromDate('');
    setToDate('');
    setBooksAsOf(false);
    setAsOfDate('');
    setApplied({ from: '', to: '', asOf: '' });
    setCollapsed(new Set());
    setPage(1);
  }

  function runReport() {
    setApplied({
      from: booksAsOf ? '' : fromDate,
      to: booksAsOf ? '' : toDate,
      asOf: booksAsOf ? asOfDate : '',
    });
    setCollapsed(new Set());
    setPage(1);
  }

  function retry() {
    setApplied((current) => ({ ...current }));
  }

  function openLedger(line: TrialBalanceLine) {
    const params = new URLSearchParams({ ledgerId: line.ledgerId, ledgerCode: line.ledgerCode });
    if (applied.from) params.set('from', applied.from);
    if (applied.to) params.set('to', applied.to);
    if (applied.asOf) params.set('asOfDate', applied.asOf);
    navigate(`/accounting/reports/LedgerStatement?${params.toString()}`);
  }

  function downloadReport() {
    downloadCsv(variant === 'comprehensive' ? 'comprehensive-trial-balance.csv' : 'trial-balance.csv', ['Account Name', 'Type', 'O/P Balance (TSh)', 'Debit Total (TSh)', 'Credit Total (TSh)', 'C/L Balance (TSh)'],
      lines.map((line) => [
        `${line.ledgerCode} ${line.ledgerName}`,
        'Ledger',
        balanceText(line.openingBalanceMinorUnits),
        movementText(line.debitMinorUnits, 'Dr'),
        movementText(line.creditMinorUnits, 'Cr'),
        balanceText(line.netMinorUnits),
      ]));
  }

  const reportTotals = sumLines(lines);

  return (
    <>
      <div className="shell-heading">
        <div><h1>{title}</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadReport} disabled={loading || forbidden || lines.length === 0}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label={title}>
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <span className="accounts-filter-date"><span>Posting date range</span></span>
          <label className="accounts-filter-date" htmlFor="tb-from"><span>From</span><DatePicker id="tb-from" value={fromDate} onChange={setFromDate} disabled={booksAsOf} /></label>
          <label className="accounts-filter-date" htmlFor="tb-to"><span>To</span><DatePicker id="tb-to" value={toDate} onChange={setToDate} disabled={booksAsOf} /></label>
          <label className="report-books-toggle"><input type="checkbox" checked={booksAsOf} onChange={(event) => setBooksAsOf(event.target.checked)} />Books (As of)</label>
          <label className="accounts-filter-date" htmlFor="tb-as-of"><span>As of</span><DatePicker id="tb-as-of" value={asOfDate} onChange={setAsOfDate} disabled={!booksAsOf} /></label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
            <ActionButton type="button" icon={<Play />} className="button-primary" onClick={runReport} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        {!loading && !forbidden && !error && reportTotals.opening !== 0 && <div className="report-alert" role="status">
          Opening balances differ by {balanceText(reportTotals.opening)}.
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
                            {row.line ? <button type="button" className="report-entry-link" onClick={(event) => { event.stopPropagation(); if (row.line) openLedger(row.line); }}>{row.code} {row.label}</button> : <span>{row.label}</span>}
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
                <td>Total</td>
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
