import { useEffect, useState } from 'react';
import { Download, Play } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { notify } from '../ui/notify';
import { formatDate as formatSharedDate } from '../ui/format';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './reports.css';

type GlbEntry = { date: string; particulars: string; debitMinorUnits: number; creditMinorUnits: number; balanceMinorUnits: number };
type GlbAccount = { ledgerCode: string; ledgerName: string; entries: GlbEntry[] };
type GlbView = { fromDate: string; toDate: string; accounts: GlbAccount[] };

function money(v: number) { return (Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function formatDate(v: string) { return formatSharedDate(v.slice(0, 10)); }

export default function GeneralLedgerBookPage() {
  const today = new Date().toISOString().slice(0, 10);
  const yearStart = `${new Date().getFullYear()}-01-01`;
  const [fromDate, setFromDate] = useState(yearStart);
  const [toDate, setToDate] = useState(today);
  const [applied, setApplied] = useState({ from: yearStart, to: today });
  const [statement, setStatement] = useState<GlbView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null); setForbidden(false);
    const params = new URLSearchParams({ fromDate: applied.from, toDate: applied.to });
    apiGet<GlbView>(`/api/accounting/general-ledger-book?${params.toString()}`, controller.signal)
      .then((p) => { if (!controller.signal.aborted) setStatement(p); })
      .catch((c: unknown) => { if (controller.signal.aborted) return; setForbidden(isApiError(c) && c.status === 403); setError(isApiError(c) ? c.message : 'Could not load general ledger book.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied]);

  function run() { setApplied({ from: fromDate, to: toDate }); }
  function downloadReport() {
    if (!statement) return;
    const rows: string[][] = [];
    for (const acct of statement.accounts) {
      rows.push([`Name of Account: ${acct.ledgerName}`, '', '', '', '']);
      for (const e of acct.entries) {
        rows.push([formatDate(e.date), e.particulars, e.debitMinorUnits === 0 ? '-' : money(e.debitMinorUnits), e.creditMinorUnits === 0 ? '-' : money(e.creditMinorUnits), e.balanceMinorUnits === 0 ? 'Dr 0.00' : (e.balanceMinorUnits > 0 ? `Dr ${money(e.balanceMinorUnits)}` : `Cr ${money(Math.abs(e.balanceMinorUnits))}`)]);
      }
    }
    downloadCsv('general-ledger-book.csv', ['Date', 'Particulars', 'Debit (TSh)', 'Credit (TSh)', 'Balance (TSh)'], rows);
    notify.success({ title: 'Report downloaded', message: 'General Ledger Book exported as CSV.' });
  }

  return (
    <>
      <div className="shell-heading"><div><h1>General Ledger Book</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadReport} disabled={loading || forbidden || !statement}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="General Ledger Book">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <label className="accounts-filter-date" htmlFor="glb-from"><span>From</span><DatePicker id="glb-from" value={fromDate} onChange={setFromDate} /></label>
          <label className="accounts-filter-date" htmlFor="glb-to"><span>To</span><DatePicker id="glb-to" value={toDate} onChange={setToDate} /></label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<Play />} className="button-primary" onClick={run} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        {loading ? <LoadingState label="Loading general ledger book" /> : forbidden ? <ForbiddenState /> : error ? <ErrorState message={error} onRetry={run} /> :
          statement && (
            <div>
              {statement.accounts.map((acct) => (
                <div key={`${acct.ledgerCode}-${acct.ledgerName}`} className="shell-panel" style={{ marginBottom: 16 }}>
                  <h3 style={{ margin: '0 0 8px' }}>Name of Account: {acct.ledgerName}</h3>
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table report-hierarchy-table">
                      <thead><tr><th scope="col">Date</th><th scope="col">Particulars</th><th scope="col" className="report-number-column">Debit (TSh)</th><th scope="col" className="report-number-column">Credit (TSh)</th><th scope="col" className="report-number-column">Balance (TSh)</th></tr></thead>
                      <tbody>
                        {acct.entries.map((e) => <tr key={`${e.date}-${e.particulars}-${e.debitMinorUnits}-${e.creditMinorUnits}-${e.balanceMinorUnits}`}><td>{e.particulars === 'Opening Balance' || e.particulars === 'Closing Balance' ? formatDate(e.date) : formatDate(e.date)}</td><td>{e.particulars}</td><td className="report-number-column">{e.debitMinorUnits === 0 ? '-' : money(e.debitMinorUnits)}</td><td className="report-number-column">{e.creditMinorUnits === 0 ? '-' : money(e.creditMinorUnits)}</td><td className="report-number-column" style={{ fontWeight: 700 }}>{e.balanceMinorUnits === 0 ? 'Dr 0.00' : (e.balanceMinorUnits > 0 ? `Dr ${money(e.balanceMinorUnits)}` : `Cr ${money(Math.abs(e.balanceMinorUnits))}`)}</td></tr>)}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
      </section>
    </>
  );
}
