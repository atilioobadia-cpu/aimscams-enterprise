import { useEffect, useMemo, useState } from 'react';
import { apiGet, isApiError } from '../api/client';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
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

export default function MonthlyTrialBalancePage() {
  const [year, setYear] = useState(CURRENT_YEAR);
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [statement, setStatement] = useState<MonthlyTrialBalanceView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const yearOptions = useMemo(() => [
    { value: String(CURRENT_YEAR - 1), label: String(CURRENT_YEAR - 1) },
    { value: String(CURRENT_YEAR), label: String(CURRENT_YEAR) },
  ], []);

  const monthOptions = useMemo(() => MONTHS.map((label, index) => ({ value: String(index + 1), label })), []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ year: String(year), month: String(month) });
    setLoading(true);
    setError(null);
    setForbidden(false);
    apiGet<MonthlyTrialBalanceView>(`/api/accounting/monthly-trial-balance?${params.toString()}`, controller.signal)
      .then((payload) => { if (!controller.signal.aborted) setStatement(payload); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(isApiError(cause) ? cause.message : 'The monthly trial balance could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [year, month]);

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

  // For simplicity, show flat ledger rows grouped by main group without collapse state.
  const flatRows = useMemo(() => {
    const result: MonthlyTrialBalanceLine[] = [];
    for (const [, subgroups] of grouped) {
      for (const [, lines] of subgroups) {
        result.push(...[...lines].sort((a, b) => a.ledgerCode.localeCompare(b.ledgerCode)));
      }
    }
    return result;
  }, [grouped]);

  const { pagination, visibleRows } = usePagedRows(flatRows, 'Monthly Trial Balance', 'rows');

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

  const previousTotal = (statement?.lines ?? []).reduce((s, l) => s + l.previousDebitMinorUnits - l.previousCreditMinorUnits, 0);
  const openingAlert = previousTotal !== 0;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Monthly Trial Balance</h1>
          <p className="report-period-label">{statement ? `Monthly Trial Balance from ${statement.previousPeriodLabel} to ${statement.closingPeriodLabel}` : 'Monthly Trial Balance'}</p>
        </div>
        <div className="panel-actions report-panel-actions">
          <PopupSelect ariaLabel="Year" value={String(year)} options={yearOptions.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => setYear(Number(v))} className="report-period-select" />
          <PopupSelect ariaLabel="Month" value={String(month)} options={monthOptions.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => setMonth(Number(v))} className="report-period-select" />
        </div>
      </div>
      <section className="shell-panel" aria-label="Monthly Trial Balance">
        {openingAlert && !loading && !forbidden && !error && (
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
                  : error ? <tr><td colSpan={8}><ErrorState message={error} onRetry={() => setMonth((m) => m)} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No entries for this period.</td></tr>
                      : visibleRows.map((line) => <tr key={line.ledgerId}>
                        <td>{`[${line.ledgerCode}] ${line.ledgerName}`}</td>
                        <td>Ledger</td>
                        <td className="report-number-column">{balanceAmount(line.previousDebitMinorUnits, 'Dr')}</td>
                        <td className="report-number-column">{balanceAmount(line.previousCreditMinorUnits, 'Cr')}</td>
                        <td className="report-number-column">{movementAmount(line.movementDebitMinorUnits, 'Dr')}</td>
                        <td className="report-number-column">{movementAmount(line.movementCreditMinorUnits, 'Cr')}</td>
                        <td className="report-number-column">{balanceAmount(line.closingDebitMinorUnits, 'Dr')}</td>
                        <td className="report-number-column">{balanceAmount(line.closingCreditMinorUnits, 'Cr')}</td>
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