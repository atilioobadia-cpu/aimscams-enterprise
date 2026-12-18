import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './reports.css';

type CashFlowLine = { ledgerCode: string; ledgerName: string; amountMinorUnits: number };
type CashFlowSection = { title: string; lines: CashFlowLine[]; totalMinorUnits: number };
type CashFlowView = {
  asAtDate: string;
  priorAsAtDate: string;
  operating: CashFlowSection;
  investing: CashFlowSection;
  financing: CashFlowSection;
  netChangeMinorUnits: number;
  openingCashMinorUnits: number;
  closingCashMinorUnits: number;
};

function money(v: number) { return (Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

export default function CashFlowStatementPage() {
  const [asAt, setAsAt] = useState(new Date().toISOString().slice(0, 10));
  const [applied, setApplied] = useState(asAt);
  const [statement, setStatement] = useState<CashFlowView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null); setForbidden(false);
    apiGet<CashFlowView>(`/api/accounting/cash-flow-statement?asOfDate=${applied}`, controller.signal)
      .then((p) => { if (!controller.signal.aborted) setStatement(p); })
      .catch((c: unknown) => { if (controller.signal.aborted) return; setForbidden(isApiError(c) && c.status === 403); setError(isApiError(c) ? c.message : 'Could not load cash flow statement.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied]);

  function run() { setApplied(asAt); }
  function downloadReport() {
    if (!statement) return;
    const rows: string[][] = [];
    const addSection = (s: CashFlowSection) => { rows.push([s.title, '', '']); for (const l of s.lines) rows.push([`[${l.ledgerCode}] ${l.ledgerName}`, '', money(l.amountMinorUnits)]); rows.push(['Total ' + s.title, '', money(s.totalMinorUnits)]); };
    addSection(statement.operating); addSection(statement.investing); addSection(statement.financing);
    rows.push(['Net change in cash', '', money(statement.netChangeMinorUnits)]);
    rows.push(['Opening cash', '', money(statement.openingCashMinorUnits)]);
    rows.push(['Closing cash', '', money(statement.closingCashMinorUnits)]);
    downloadCsv('cash-flow-statement.csv', ['Description', 'Notes', 'Amount (TSh)'], rows);
  }

  return (
    <>
      <div className="shell-heading"><div><h1>Cash Flow Statement</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadReport} disabled={loading || forbidden || !statement}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Cash Flow Statement">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <label className="accounts-filter-date" htmlFor="cf-asof"><span>As of</span><DatePicker id="cf-asof" value={asAt} onChange={setAsAt} /></label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<Download />} className="button-primary" onClick={run} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        {loading ? <LoadingState label="Loading cash flow statement" /> : forbidden ? <ForbiddenState /> : error ? <ErrorState message={error} onRetry={run} /> :
          statement && (
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table report-hierarchy-table">
                <thead><tr><th scope="col">Description</th><th scope="col" className="report-number-column">Amount (TSh)</th></tr></thead>
                <tbody>
                  {(() => {
                    const rows: React.ReactElement[] = [];
                    for (const s of [statement.operating, statement.investing, statement.financing]) {
                      rows.push(<tr key={s.title + '-header'} className="report-totals-row"><td>{s.title}</td><td className="report-number-column">{money(s.totalMinorUnits)}</td></tr>);
                      s.lines.forEach((l, i) => rows.push(<tr key={`${s.title}-${i}`}><td style={{ paddingLeft: 16 }}>[{l.ledgerCode}] {l.ledgerName}</td><td className="report-number-column">{money(l.amountMinorUnits)}</td></tr>));
                    }
                    rows.push(<tr key="net" className="report-totals-row"><td>Net change in cash</td><td className="report-number-column">{money(statement.netChangeMinorUnits)}</td></tr>);
                    rows.push(<tr key="open"><td>Opening cash</td><td className="report-number-column">{money(statement.openingCashMinorUnits)}</td></tr>);
                    rows.push(<tr key="close" className="report-totals-row"><td>Closing cash</td><td className="report-number-column">{money(statement.closingCashMinorUnits)}</td></tr>);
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