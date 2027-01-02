import { useEffect, useRef, useState } from 'react';
import { Download, Play } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { notify } from '../ui/notify';
import { standalonePrintTypography } from '../ui/printTypography';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './reports.css';

type CashFlowLine = { label: string; amountMinorUnits: number; priorAmountMinorUnits: number };
type CashFlowSection = { title: string; lines: CashFlowLine[] };
type CashFlowView = {
  fromDate: string;
  toDate: string;
  priorFromDate: string;
  priorToDate: string;
  sections: CashFlowSection[];
  netIncreaseCashCurrentMinorUnits: number;
  netIncreaseCashPriorMinorUnits: number;
  openingCashCurrentMinorUnits: number;
  openingCashPriorMinorUnits: number;
  closingCashCurrentMinorUnits: number;
  closingCashPriorMinorUnits: number;
  cashInHandCurrentMinorUnits: number;
  cashInHandPriorMinorUnits: number;
  cashAtBankCurrentMinorUnits: number;
  cashAtBankPriorMinorUnits: number;
  totalCashCurrentMinorUnits: number;
  totalCashPriorMinorUnits: number;
};

function money(v: number) { return (Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function fmt(v: number) { return v < 0 ? `(${money(v)})` : money(v); }

export default function CashFlowStatementPage() {
  const today = new Date().toISOString().slice(0, 10);
  const yearStart = `${new Date().getFullYear()}-01-01`;
  const [fromDate, setFromDate] = useState(yearStart);
  const [toDate, setToDate] = useState(today);
  const [applied, setApplied] = useState({ from: yearStart, to: today });
  const [statement, setStatement] = useState<CashFlowView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null); setForbidden(false);
    const params = new URLSearchParams({ fromDate: applied.from, toDate: applied.to });
    apiGet<CashFlowView>(`/api/accounting/cash-flow-statement?${params.toString()}`, controller.signal)
      .then((p) => { if (!controller.signal.aborted) setStatement(p); })
      .catch((c: unknown) => { if (controller.signal.aborted) return; setForbidden(isApiError(c) && c.status === 403); setError(isApiError(c) ? c.message : 'Could not load cash flow statement.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied]);

  function run() { setApplied({ from: fromDate, to: toDate }); }
  function downloadReport(as: 'csv' | 'excel' | 'pdf') {
    if (!statement) return;
    const rows: string[][] = [];
    for (const s of statement.sections) {
      rows.push([s.title, '', '', '', '']);
      for (const l of s.lines) rows.push([l.label, 'Ledger Category', 'Notes', fmt(l.amountMinorUnits), fmt(l.priorAmountMinorUnits)]);
    }
    rows.push(['Net Increase /( Decrease ) in Cash And Cash Equivalents', '', '', fmt(statement.netIncreaseCashCurrentMinorUnits), fmt(statement.netIncreaseCashPriorMinorUnits)]);
    rows.push(['Cash and Cash Equivalents at the beginning of the year', '', '', fmt(statement.openingCashCurrentMinorUnits), fmt(statement.openingCashPriorMinorUnits)]);
    rows.push(['Cash and Cash Equivalents at the end of the year', '', '', fmt(statement.closingCashCurrentMinorUnits), fmt(statement.closingCashPriorMinorUnits)]);
    rows.push(['Summary', '', '', '', '']);
    rows.push(['Cash in Hand', '', '', fmt(statement.cashInHandCurrentMinorUnits), fmt(statement.cashInHandPriorMinorUnits)]);
    rows.push(['Cash at Bank', '', '', fmt(statement.cashAtBankCurrentMinorUnits), fmt(statement.cashAtBankPriorMinorUnits)]);
    rows.push(['TOTAL', '', '', fmt(statement.totalCashCurrentMinorUnits), fmt(statement.totalCashPriorMinorUnits)]);
    if (as !== 'pdf') { downloadCsv('cash-flow-statement.csv', ['Cash Flow', 'Ledger Category', 'Notes', 'Amount (TSh)', 'Previous Year Amount (TSh)'], rows); notify.success({ title: 'Report downloaded', message: 'Cash Flow Statement exported as CSV.' }); setDownloadOpen(false); return; }
    const popup = window.open('', '_blank', 'noopener,noreferrer,width=1200,height=900');
    if (!popup) { setDownloadOpen(false); return; }
    const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    popup.document.write(`<!doctype html><html><head><title>Cash Flow Statement</title><style>${standalonePrintTypography}body{padding:24px;color:#111}h1{font-size:20px;margin:0 0 8px}p{margin:0 0 16px;color:#444}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #d7dce3;padding:8px;text-align:left;vertical-align:top}th{text-align:center;background:#f6f8fb}td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}.total td{font-weight:700;border-top:2px solid #333}</style></head><body><h1>Cash Flow Statement</h1><p>From ${esc(statement.fromDate)} to ${esc(statement.toDate)}</p><table><thead><tr><th>Cash Flow</th><th>Ledger Category</th><th>Notes</th><th class="num">Amount (TSh)</th><th class="num">Previous Year Amount (TSh)</th></tr></thead><tbody>${rows.map((r) => `<tr class="${r[0].startsWith('TOTAL') || r[0].startsWith('Net') ? 'total' : ''}"><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="num">${esc(r[3])}</td><td class="num">${esc(r[4])}</td></tr>`).join('')}</tbody></table></body></html>`);
    popup.document.close();
    setDownloadOpen(false);
  }

  return (
    <>
      <div className="shell-heading report-actions-heading"><div><h1>Cash Flow Statement</h1></div>
        <div className="panel-actions report-panel-actions">
          <div className="report-download-menu" ref={downloadRef}>
            <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => setDownloadOpen((v) => !v)} disabled={loading || forbidden || !statement} aria-haspopup="menu" aria-expanded={downloadOpen}>Download</ActionButton>
            {downloadOpen && <div className="report-download-popover" role="menu" aria-label="Download options">
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('pdf')}>PDF</button>
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('excel')}>Excel</button>
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('csv')}>CSV</button>
            </div>}
          </div>
        </div>
      </div>
      <section className="shell-panel" aria-label="Cash Flow Statement">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <label className="accounts-filter-date" htmlFor="cf-from"><span>From</span><DatePicker id="cf-from" value={fromDate} onChange={setFromDate} /></label>
          <label className="accounts-filter-date" htmlFor="cf-to"><span>To</span><DatePicker id="cf-to" value={toDate} onChange={setToDate} /></label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<Play />} className="button-primary" onClick={run} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        {loading ? <LoadingState label="Loading cash flow statement" /> : forbidden ? <ForbiddenState /> : error ? <ErrorState message={error} onRetry={run} /> :
          statement && (
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table report-hierarchy-table">
                <thead><tr><th scope="col">Cash Flow</th><th scope="col">Ledger Category</th><th scope="col">Notes</th><th scope="col" className="report-number-column">Amount (TSh)</th><th scope="col" className="report-number-column">Previous Year Amount (TSh)</th></tr></thead>
                <tbody>
                  {(() => {
                    const rows: React.ReactElement[] = [];
                    for (const s of statement.sections) {
                      rows.push(<tr key={s.title} className="report-totals-row report-section-header"><td colSpan={5}>{s.title}</td></tr>);
                      for (const l of s.lines) {
                        rows.push(<tr key={`${s.title}-${l.label}`}><td>{l.label}</td><td>-</td><td>-</td><td className="report-number-column">{fmt(l.amountMinorUnits)}</td><td className="report-number-column">{fmt(l.priorAmountMinorUnits)}</td></tr>);
                      }
                    }
                    rows.push(<tr key="net" className="report-totals-row"><td>Net Increase /( Decrease ) in Cash And Cash Equivalents</td><td>-</td><td>-</td><td className="report-number-column">{fmt(statement.netIncreaseCashCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.netIncreaseCashPriorMinorUnits)}</td></tr>);
                    rows.push(<tr key="open"><td>Cash and Cash Equivalents at the beginning of the year</td><td>-</td><td>-</td><td className="report-number-column">{fmt(statement.openingCashCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.openingCashPriorMinorUnits)}</td></tr>);
                    rows.push(<tr key="close" className="report-totals-row"><td>Cash and Cash Equivalents at the end of the year</td><td>-</td><td>-</td><td className="report-number-column">{fmt(statement.closingCashCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.closingCashPriorMinorUnits)}</td></tr>);
                    rows.push(<tr key="summary" className="report-totals-row report-section-header"><td colSpan={5}>Summary</td></tr>);
                    rows.push(<tr key="cashinhand"><td>Cash in Hand</td><td>-</td><td>-</td><td className="report-number-column">{fmt(statement.cashInHandCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.cashInHandPriorMinorUnits)}</td></tr>);
                    rows.push(<tr key="cashatbank"><td>Cash at Bank</td><td>-</td><td>-</td><td className="report-number-column">{fmt(statement.cashAtBankCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.cashAtBankPriorMinorUnits)}</td></tr>);
                    rows.push(<tr key="total" className="report-totals-row"><td>TOTAL</td><td>-</td><td>-</td><td className="report-number-column">{fmt(statement.totalCashCurrentMinorUnits)}</td><td className="report-number-column">{fmt(statement.totalCashPriorMinorUnits)}</td></tr>);
                    return rows;
                  })()}
                </tbody>
              </table>
            </div>
          )}
      </section>
    </>
  );
}
