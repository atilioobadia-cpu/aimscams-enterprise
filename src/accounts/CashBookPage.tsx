import type React from 'react';
import { useEffect, useState } from 'react';
import { Download, Play } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { notify } from '../ui/notify';
import { formatDate as formatSharedDate } from '../ui/format';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { usePagedRows } from '../ui/Pagination';
import '../accounts/loan-applications.css';
import './reports.css';

type CashBookLeg = { ledgerCode: string; ledgerName: string; groupName: string; debitMinorUnits: number; creditMinorUnits: number; balanceMinorUnits: number };
type CashBookGroup = { date: string; entryNumber: string; legs: CashBookLeg[] };
type CashBookView = { fromDate: string; toDate: string; groups: CashBookGroup[] };

function money(v: number) { return (Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function formatDate(v: string) { return formatSharedDate(v.slice(0, 10)); }

export default function CashBookPage({ title = 'Cash Book', cashOnly = true }: { title?: string; cashOnly?: boolean }) {
  const reportName = title.replace(/\s+report$/i, '').trim();
  const isJournalBook = !cashOnly;
  const tableColumns = [
    'Date',
    ...(isJournalBook ? ['Journal number'] : []),
    'Ledger Code', 'Ledger Name', 'Group', 'Debit (TSh)', 'Credit (TSh)', 'Balance (TSh)',
  ];
  const today = new Date().toISOString().slice(0, 10);
  const yearStart = `${new Date().getFullYear()}-01-01`;
  const [fromDate, setFromDate] = useState(yearStart);
  const [toDate, setToDate] = useState(today);
  const [applied, setApplied] = useState({ from: yearStart, to: today });
  const [statement, setStatement] = useState<CashBookView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null); setForbidden(false);
    const params = new URLSearchParams({ fromDate: applied.from, toDate: applied.to, cashOnly: String(cashOnly) });
    apiGet<CashBookView>(`/api/accounting/cash-book?${params.toString()}`, controller.signal)
      .then((p) => { if (!controller.signal.aborted) setStatement(p); })
      .catch((c: unknown) => { if (controller.signal.aborted) return; setForbidden(isApiError(c) && c.status === 403); setError(isApiError(c) ? c.message : 'Could not load cash book.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied, cashOnly]);

  function run() { setApplied({ from: fromDate, to: toDate }); }

  const groups = statement?.groups ?? [];
  const { pagination, visibleRows: visibleGroups } = usePagedRows(groups, reportName, 'entries');

  function downloadReport() {
    if (!statement) return;
    const rows: string[][] = [];
    for (const g of statement.groups) {
      for (const l of g.legs) {
        rows.push([
          formatDate(g.date.toString()),
          ...(isJournalBook ? [g.entryNumber] : []),
          `[${l.ledgerCode}]`,
          l.ledgerName,
          l.groupName,
          l.debitMinorUnits === 0 ? '-' : `Dr ${money(l.debitMinorUnits)}`,
          l.creditMinorUnits === 0 ? '-' : `Cr ${money(l.creditMinorUnits)}`,
          l.balanceMinorUnits === 0 ? 'Dr 0.00' : (l.balanceMinorUnits > 0 ? `Dr ${money(l.balanceMinorUnits)}` : `Cr ${money(Math.abs(l.balanceMinorUnits))}`),
        ]);
      }
    }
    downloadCsv(`${reportName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, tableColumns, rows);
    notify.success({ title: 'Report downloaded', message: `${reportName} exported as CSV.` });
  }

  return (
    <>
      <div className="shell-heading"><div><h1>{title}</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadReport} disabled={loading || forbidden || groups.length === 0}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label={reportName}>
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <label className="accounts-filter-date" htmlFor="cb-from"><span>From</span><DatePicker id="cb-from" value={fromDate} onChange={setFromDate} /></label>
          <label className="accounts-filter-date" htmlFor="cb-to"><span>To</span><DatePicker id="cb-to" value={toDate} onChange={setToDate} /></label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<Play />} className="button-primary" onClick={run} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        {loading ? <LoadingState label={`Loading ${reportName.toLowerCase()}`} /> : forbidden ? <ForbiddenState /> : error ? <ErrorState message={error} onRetry={run} /> :
          (
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table report-hierarchy-table">
                <thead><tr>{tableColumns.map((column) => <th key={column} scope="col" className={column.includes('(TSh)') ? 'report-number-column' : undefined}>{column}</th>)}</tr></thead>
                <tbody>
                  {visibleGroups.length === 0 ? <tr><td colSpan={tableColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No {reportName.toLowerCase()} data available for the selected criteria.</td></tr> :
                    (() => {
                      const rows: React.ReactElement[] = [];
                      for (const g of visibleGroups) {
                        g.legs.forEach((l, i) => {
                          rows.push(
                            <tr key={`${g.entryNumber}-${l.ledgerCode}-${l.debitMinorUnits}-${l.creditMinorUnits}-${l.balanceMinorUnits}`} style={i > 0 ? { borderTop: '1px solid var(--color-border)' } : {}}>
                              <td style={{ fontWeight: i === 0 ? 700 : 420, verticalAlign: 'top' }}>{i === 0 ? formatDate(g.date) : ''}</td>
                              {isJournalBook && <td style={{ fontWeight: i === 0 ? 700 : 420, verticalAlign: 'top' }}>{i === 0 ? g.entryNumber : ''}</td>}
                              <td>[{l.ledgerCode}]</td>
                              <td>{l.ledgerName}</td>
                              <td>{l.groupName}</td>
                              <td className="report-number-column">{l.debitMinorUnits === 0 ? '-' : `Dr ${money(l.debitMinorUnits)}`}</td>
                              <td className="report-number-column">{l.creditMinorUnits === 0 ? '-' : `Cr ${money(l.creditMinorUnits)}`}</td>
                              <td className="report-number-column" style={{ fontWeight: 700 }}>{l.balanceMinorUnits === 0 ? '-' : (l.balanceMinorUnits > 0 ? `Dr ${money(l.balanceMinorUnits)}` : `Cr ${money(Math.abs(l.balanceMinorUnits))}`)}</td>
                            </tr>
                          );
                        });
                      }
                      return rows;
                    })()}
                </tbody>
              </table>
            </div>
          )}
        {pagination}
      </section>
    </>
  );
}
