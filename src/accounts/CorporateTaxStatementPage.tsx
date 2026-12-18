import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './reports.css';

type CorporateTaxView = {
  asAtDate: string;
  priorAsAtDate: string;
  openingBalanceCurrentMinorUnits: number;
  openingBalancePriorMinorUnits: number;
  currentYearTaxCurrentMinorUnits: number;
  currentYearTaxPriorMinorUnits: number;
  totalTaxCurrentMinorUnits: number;
  totalTaxPriorMinorUnits: number;
  taxPaidCurrentMinorUnits: number;
  taxPaidPriorMinorUnits: number;
  closingBalanceCurrentMinorUnits: number;
  closingBalancePriorMinorUnits: number;
};

function money(v: number) { return (Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function fmt(v: number) { return v < 0 ? `(${money(v)})` : money(v); }
function hyphenDate(v: string) { const d = new Date(`${v.slice(0, 10)}T00:00:00Z`); if (Number.isNaN(d.getTime())) return v; const day = String(d.getUTCDate()).padStart(2, '0'); const month = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }); return `${day}-${month}-${d.getUTCFullYear()}`; }

export default function CorporateTaxStatementPage() {
  const today = new Date().toISOString().slice(0, 10);
  const yearStart = `${new Date().getFullYear()}-01-01`;
  const [fromDate, setFromDate] = useState(yearStart);
  const [toDate, setToDate] = useState(today);
  const [applied, setApplied] = useState({ from: yearStart, to: today });
  const [statement, setStatement] = useState<CorporateTaxView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null); setForbidden(false);
    const params = new URLSearchParams({ fromDate: applied.from, toDate: applied.to });
    apiGet<CorporateTaxView>(`/api/accounting/corporate-tax-statement?${params.toString()}`, controller.signal)
      .then((p) => { if (!controller.signal.aborted) setStatement(p); })
      .catch((c: unknown) => { if (controller.signal.aborted) return; setForbidden(isApiError(c) && c.status === 403); setError(isApiError(c) ? c.message : 'Could not load corporate tax statement.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied]);

  function run() { setApplied({ from: fromDate, to: toDate }); }
  function downloadReport() {
    if (!statement) return;
    const rows = [
      ['Opening Balance', fmt(statement.openingBalanceCurrentMinorUnits), fmt(statement.openingBalancePriorMinorUnits)],
      ['Current Year 30% Tax', fmt(statement.currentYearTaxCurrentMinorUnits), fmt(statement.currentYearTaxPriorMinorUnits)],
      ['Total Tax', fmt(statement.totalTaxCurrentMinorUnits), fmt(statement.totalTaxPriorMinorUnits)],
      ['Less: Tax Paid(Provisional and or Tax Liability)', fmt(statement.taxPaidCurrentMinorUnits), fmt(statement.taxPaidPriorMinorUnits)],
      ['Closing Balance', fmt(statement.closingBalanceCurrentMinorUnits), fmt(statement.closingBalancePriorMinorUnits)],
    ];
    downloadCsv('corporate-tax-statement.csv', ['Description', hyphenDate(statement.asAtDate), hyphenDate(statement.priorAsAtDate)], rows);
  }

  return (
    <>
      <div className="shell-heading"><div><h1>Corporate Tax Statement</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadReport} disabled={loading || forbidden || !statement}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Corporate Tax Statement">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <label className="accounts-filter-date" htmlFor="ct-from"><span>From</span><DatePicker id="ct-from" value={fromDate} onChange={setFromDate} /></label>
          <label className="accounts-filter-date" htmlFor="ct-to"><span>To</span><DatePicker id="ct-to" value={toDate} onChange={setToDate} /></label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<Download />} className="button-primary" onClick={run} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        {loading ? <LoadingState label="Loading corporate tax statement" /> : forbidden ? <ForbiddenState /> : error ? <ErrorState message={error} onRetry={run} /> :
          statement && (
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table report-hierarchy-table">
                <thead><tr><th scope="col">Description</th><th scope="col" className="report-number-column">{hyphenDate(statement.asAtDate)}</th><th scope="col" className="report-number-column">{hyphenDate(statement.priorAsAtDate)}</th></tr></thead>
                <tbody>
                  <tr><td>Opening Balance</td><td className="report-number-column">{fmt(statement.openingBalanceCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.openingBalancePriorMinorUnits)}</td></tr>
                  <tr><td>Current Year 30% Tax</td><td className="report-number-column">{fmt(statement.currentYearTaxCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.currentYearTaxPriorMinorUnits)}</td></tr>
                  <tr className="report-totals-row"><td>Total Tax</td><td className="report-number-column">{fmt(statement.totalTaxCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.totalTaxPriorMinorUnits)}</td></tr>
                  <tr><td>Less: Tax Paid(Provisional and or Tax Liability)</td><td className="report-number-column">{fmt(statement.taxPaidCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.taxPaidPriorMinorUnits)}</td></tr>
                  <tr className="report-totals-row"><td>Closing Balance</td><td className="report-number-column">{fmt(statement.closingBalanceCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.closingBalancePriorMinorUnits)}</td></tr>
                </tbody>
              </table>
            </div>
          )}
      </section>
    </>
  );
}