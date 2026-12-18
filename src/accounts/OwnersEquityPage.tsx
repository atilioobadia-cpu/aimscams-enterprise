import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './reports.css';

type OwnerEquityView = {
  asAtDate: string;
  surplusCurrentMinorUnits: number;
  statutoryReserveDistributionMinorUnits: number;
  shareTransferDistributionMinorUnits: number;
  badDebtDistributionMinorUnits: number;
  retainedEarningsDistributionMinorUnits: number;
  statutoryReserveBalanceMinorUnits: number;
  shareTransferBalanceMinorUnits: number;
  badDebtBalanceMinorUnits: number;
  retainedEarningsBalanceMinorUnits: number;
  totalEquityMinorUnits: number;
};

function money(v: number) { return (Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function fmt(v: number) { return v < 0 ? `(${money(v)})` : money(v); }
function longDate(v: string) { const d = new Date(`${v.slice(0, 10)}T00:00:00Z`); if (Number.isNaN(d.getTime())) return v; return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d).replace(/ /g, '-').toUpperCase(); }

export default function OwnersEquityPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [asAt, setAsAt] = useState(today);
  const [applied, setApplied] = useState(today);
  const [statement, setStatement] = useState<OwnerEquityView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null); setForbidden(false);
    apiGet<OwnerEquityView>(`/api/accounting/owner-equity?asOfDate=${applied}`, controller.signal)
      .then((p) => { if (!controller.signal.aborted) setStatement(p); })
      .catch((c: unknown) => { if (controller.signal.aborted) return; setForbidden(isApiError(c) && c.status === 403); setError(isApiError(c) ? c.message : 'Could not load owner equity.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied]);

  function run() { setApplied(asAt); }
  function downloadReport() {
    if (!statement) return;
    const rows = [
      ['Surplus/ (Loss) for the current year', '-', '-', '-', fmt(statement.surplusCurrentMinorUnits), fmt(statement.surplusCurrentMinorUnits)],
      ['Distribution for Current Year Statutory Reserves', fmt(statement.statutoryReserveDistributionMinorUnits), fmt(statement.shareTransferDistributionMinorUnits), fmt(statement.badDebtDistributionMinorUnits), fmt(statement.retainedEarningsDistributionMinorUnits), '-'],
      ['Balance as at ' + longDate(statement.asAtDate), fmt(statement.statutoryReserveBalanceMinorUnits), fmt(statement.shareTransferBalanceMinorUnits), fmt(statement.badDebtBalanceMinorUnits), fmt(statement.retainedEarningsBalanceMinorUnits), fmt(statement.totalEquityMinorUnits)],
    ];
    downloadCsv('owner-equity.csv', ['Description', 'Statutory Reserve Fund (TSh)', 'Share Transfer Fund (TSh)', 'Bad and Doubtful Debt Provision (TSh)', 'Surplus/(Loss) Retained Earnings (TSh)', 'Total Equity (TSh)'], rows);
  }

  return (
    <>
      <div className="shell-heading"><div><h1>Owner's Equity</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadReport} disabled={loading || forbidden || !statement}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Owner's Equity">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <label className="accounts-filter-date" htmlFor="oe-asof"><span>As of</span><DatePicker id="oe-asof" value={asAt} onChange={setAsAt} /></label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<Download />} className="button-primary" onClick={run} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        {loading ? <LoadingState label="Loading owner equity" /> : forbidden ? <ForbiddenState /> : error ? <ErrorState message={error} onRetry={run} /> :
          statement && (
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table report-hierarchy-table">
                <thead><tr>
                  <th scope="col">Description</th>
                  <th scope="col" className="report-number-column">Statutory Reserve Fund (TSh)</th>
                  <th scope="col" className="report-number-column">Share Transfer Fund (TSh)</th>
                  <th scope="col" className="report-number-column">Bad and Doubtful Debt Provision (TSh)</th>
                  <th scope="col" className="report-number-column">Surplus/(Loss) Retained Earnings (TSh)</th>
                  <th scope="col" className="report-number-column">Total Equity (TSh)</th>
                </tr></thead>
                <tbody>
                  <tr><td>Surplus/ (Loss) for the current year</td><td className="report-number-column">-</td><td className="report-number-column">-</td><td className="report-number-column">-</td><td className="report-number-column">{fmt(statement.surplusCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.surplusCurrentMinorUnits)}</td></tr>
                  <tr><td>Distribution for Current Year Statutory Reserves</td><td className="report-number-column">{fmt(statement.statutoryReserveDistributionMinorUnits)}</td><td className="report-number-column">{fmt(statement.shareTransferDistributionMinorUnits)}</td><td className="report-number-column">{fmt(statement.badDebtDistributionMinorUnits)}</td><td className="report-number-column">{fmt(statement.retainedEarningsDistributionMinorUnits)}</td><td className="report-number-column">-</td></tr>
                  <tr className="report-totals-row"><td>Balance as at {longDate(statement.asAtDate)}</td><td className="report-number-column">{fmt(statement.statutoryReserveBalanceMinorUnits)}</td><td className="report-number-column">{fmt(statement.shareTransferBalanceMinorUnits)}</td><td className="report-number-column">{fmt(statement.badDebtBalanceMinorUnits)}</td><td className="report-number-column">{fmt(statement.retainedEarningsBalanceMinorUnits)}</td><td className="report-number-column">{fmt(statement.totalEquityMinorUnits)}</td></tr>
                </tbody>
              </table>
            </div>
          )}
      </section>
    </>
  );
}