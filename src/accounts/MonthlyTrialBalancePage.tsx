import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useRouter } from '../routing/router';
import '../accounts/loan-applications.css';
import './reports.css';

type MonthlyTrialBalanceLine = {
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  groupType: string;
  groupName: string;
  groupCode: string;
  groupSortOrder: number;
  previousDebitMinorUnits: number;
  previousCreditMinorUnits: number;
  movementDebitMinorUnits: number;
  movementCreditMinorUnits: number;
  closingDebitMinorUnits: number;
  closingCreditMinorUnits: number;
};

type MonthlyTrialBalanceView = {
  year: number;
  month: number;
  previousPeriodLabel: string;
  currentPeriodLabel: string;
  closingPeriodLabel: string;
  lines: MonthlyTrialBalanceLine[];
};

const GROUP_ORDER = ['Assets', 'Liabilities and Owners Equity', 'Capital Account', 'Incomes', 'Expenses'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;

function money(minorUnits: number): string {
  const value = Math.abs(minorUnits) / 100;
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function balanceAmount(minorUnits: number, side: 'Dr' | 'Cr'): string {
  return minorUnits === 0 ? '0.00' : `${side} ${money(minorUnits)}`;
}

function movementAmount(minorUnits: number, side: 'Dr' | 'Cr'): string {
  return minorUnits === 0 ? '0.00' : `${side} ${money(minorUnits)}`;
}

type Row = {
  key: string;
  kind: 'group' | 'subgroup' | 'ledger';
  label: string;
  code: string;
  depth: number;
  totals: { pD: number; pC: number; mD: number; mC: number; cD: number; cC: number };
  line?: MonthlyTrialBalanceLine;
  expandable: boolean;
};

export default function MonthlyTrialBalancePage() {
  const { navigate } = useRouter();
  const [year, setYear] = useState(CURRENT_YEAR);
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [statement, setStatement] = useState<MonthlyTrialBalanceView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    void retryToken;
    const controller = new AbortController();
    const params = new URLSearchParams({ year: String(year), month: String(month) });
    setLoading(true);
    setError(null);
    setForbidden(false);
    apiGet<MonthlyTrialBalanceView>(`/api/accounting/monthly-trial-balance?${params.toString()}`, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setStatement(payload);
        setCollapsed(new Set(payload.lines.flatMap((line) => [`group:${line.groupType}`, `subgroup:${line.groupType}:${line.groupName}`])));
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(isApiError(cause) ? cause.message : 'The monthly trial balance could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [year, month, retryToken]);

  const grouped = useMemo(() => {
    const byGroup = new Map<string, Map<string, MonthlyTrialBalanceLine[]>>();
    for (const line of statement?.lines ?? []) {
      const group = byGroup.get(line.groupType) ?? new Map<string, MonthlyTrialBalanceLine[]>();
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
  }, [statement]);

  const rows = useMemo(() => {
    const result: Row[] = [];
    for (const [groupType, subgroups] of grouped) {
      const allLines = [...subgroups.values()].flat();
      const groupKey = `group:${groupType}`;
      result.push({
        key: groupKey,
        kind: 'group',
        label: groupType,
        code: '',
        depth: 0,
        totals: {
          pD: allLines.reduce((s, l) => s + l.previousDebitMinorUnits, 0),
          pC: allLines.reduce((s, l) => s + l.previousCreditMinorUnits, 0),
          mD: allLines.reduce((s, l) => s + l.movementDebitMinorUnits, 0),
          mC: allLines.reduce((s, l) => s + l.movementCreditMinorUnits, 0),
          cD: allLines.reduce((s, l) => s + l.closingDebitMinorUnits, 0),
          cC: allLines.reduce((s, l) => s + l.closingCreditMinorUnits, 0),
        },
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
          totals: {
            pD: groupLines.reduce((s, l) => s + l.previousDebitMinorUnits, 0),
            pC: groupLines.reduce((s, l) => s + l.previousCreditMinorUnits, 0),
            mD: groupLines.reduce((s, l) => s + l.movementDebitMinorUnits, 0),
            mC: groupLines.reduce((s, l) => s + l.movementCreditMinorUnits, 0),
            cD: groupLines.reduce((s, l) => s + l.closingDebitMinorUnits, 0),
            cC: groupLines.reduce((s, l) => s + l.closingCreditMinorUnits, 0),
          },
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
              pD: line.previousDebitMinorUnits,
              pC: line.previousCreditMinorUnits,
              mD: line.movementDebitMinorUnits,
              mC: line.movementCreditMinorUnits,
              cD: line.closingDebitMinorUnits,
              cC: line.closingCreditMinorUnits,
            },
            line,
            expandable: false,
          });
        }
      }
    }
    return result;
  }, [grouped, collapsed]);

  const { pagination, visibleRows } = usePagedRows(rows, 'Monthly Trial Balance', 'rows');

  const totals = useMemo(() => {
    const lines = statement?.lines ?? [];
    return {
      pD: lines.reduce((s, l) => s + l.previousDebitMinorUnits, 0),
      pC: lines.reduce((s, l) => s + l.previousCreditMinorUnits, 0),
      mD: lines.reduce((s, l) => s + l.movementDebitMinorUnits, 0),
      mC: lines.reduce((s, l) => s + l.movementCreditMinorUnits, 0),
      cD: lines.reduce((s, l) => s + l.closingDebitMinorUnits, 0),
      cC: lines.reduce((s, l) => s + l.closingCreditMinorUnits, 0),
    };
  }, [statement]);

  function toggle(key: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function openLedger(line: MonthlyTrialBalanceLine) {
    const params = new URLSearchParams({ ledgerId: line.ledgerId, ledgerCode: line.ledgerCode });
    const yearValue = statement?.year ?? year;
    const monthValue = statement?.month ?? month;
    const start = `${yearValue}-${String(monthValue).padStart(2, '0')}-01`;
    const end = new Date(yearValue, monthValue, 0).toISOString().slice(0, 10);
    params.set('from', start);
    params.set('to', end);
    navigate(`/accounting/reports/LedgerStatement?${params.toString()}`);
  }

  const previousTotal = (statement?.lines ?? []).reduce((s, l) => s + l.previousDebitMinorUnits - l.previousCreditMinorUnits, 0);

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Monthly Trial Balance</h1>
          <p className="report-period-label">{statement ? `Monthly Trial Balance from ${statement.previousPeriodLabel} to ${statement.closingPeriodLabel}` : 'Monthly Trial Balance'}</p>
        </div>
        <div className="panel-actions report-panel-actions">
          <PopupSelect ariaLabel="Year" value={String(year)} options={[{ value: String(CURRENT_YEAR - 1), label: String(CURRENT_YEAR - 1) }, { value: String(CURRENT_YEAR), label: String(CURRENT_YEAR) }]} onChange={(v) => setYear(Number(v))} className="report-period-select" />
          <PopupSelect ariaLabel="Month" value={String(month)} options={MONTHS.map((label, index) => ({ value: String(index + 1), label }))} onChange={(v) => setMonth(Number(v))} className="report-period-select" />
        </div>
      </div>
      <section className="shell-panel" aria-label="Monthly Trial Balance">
        {!loading && !forbidden && !error && previousTotal !== 0 && (
          <div className="report-alert" role="status">
            There is a difference in opening balance of {previousTotal > 0 ? `Dr ${money(previousTotal)}` : `Cr ${money(previousTotal)}`}.
          </div>
        )}
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table report-hierarchy-table">
            <thead>
              <tr>
                <th scope="col" rowSpan={2}>Account Name</th>
                <th scope="col" rowSpan={2}>Type</th>
                <th scope="col" colSpan={2}>{statement?.previousPeriodLabel ?? 'Previous'}</th>
                <th scope="col" colSpan={2}>{statement?.currentPeriodLabel ?? 'Current'}</th>
                <th scope="col" colSpan={2}>{statement?.closingPeriodLabel ?? 'Closing'}</th>
              </tr>
              <tr>
                <th scope="col" className="report-number-column">DEBIT (TSh)</th>
                <th scope="col" className="report-number-column">CREDIT (TSh)</th>
                <th scope="col" className="report-number-column">DEBIT (TSh)</th>
                <th scope="col" className="report-number-column">CREDIT (TSh)</th>
                <th scope="col" className="report-number-column">DEBIT (TSh)</th>
                <th scope="col" className="report-number-column">CREDIT (TSh)</th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={8}><LoadingState label="Loading monthly trial balance" /></td></tr>
                : forbidden ? <tr><td colSpan={8}><ForbiddenState /></td></tr>
                  : error ? <tr><td colSpan={8}><ErrorState message={error} onRetry={() => setRetryToken((value) => value + 1)} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No entries for this period.</td></tr>
                      : visibleRows.map((row) => <tr
                        key={row.key}
                        className={`report-hierarchy-row report-hierarchy-${row.kind}${row.line ? ' is-clickable' : ''}`}
                        onClick={row.line ? () => openLedger(row.line as MonthlyTrialBalanceLine) : undefined}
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
                        <td className="report-number-column">{balanceAmount(row.totals.pD, 'Dr')}</td>
                        <td className="report-number-column">{balanceAmount(row.totals.pC, 'Cr')}</td>
                        <td className="report-number-column">{movementAmount(row.totals.mD, 'Dr')}</td>
                        <td className="report-number-column">{movementAmount(row.totals.mC, 'Cr')}</td>
                        <td className="report-number-column">{balanceAmount(row.totals.cD, 'Dr')}</td>
                        <td className="report-number-column">{balanceAmount(row.totals.cC, 'Cr')}</td>
                      </tr>)}
            </tbody>
            {!loading && !forbidden && !error && statement && statement.lines.length > 0 && (
              <tfoot>
                <tr className="report-totals-row">
                  <td>TOTAL</td>
                  <td>Totals</td>
                  <td className="report-number-column">{balanceAmount(totals.pD, 'Dr')}</td>
                  <td className="report-number-column">{balanceAmount(totals.pC, 'Cr')}</td>
                  <td className="report-number-column">{movementAmount(totals.mD, 'Dr')}</td>
                  <td className="report-number-column">{movementAmount(totals.mC, 'Cr')}</td>
                  <td className="report-number-column">{balanceAmount(totals.cD, 'Dr')}</td>
                  <td className="report-number-column">{balanceAmount(totals.cC, 'Cr')}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {pagination}
      </section>
    </>
  );
}
