import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { usePagedRows } from '../ui/Pagination';
import { apiGet, isApiError } from '../api/client';
import { formatMoney } from '../ui/format';
import { downloadCsv } from '../ui/download';
import { notify } from '../ui/notify';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './ReconciliationReportPage.css';

type TellerReconciliationItem = {
  tellerUserId: string;
  tellerName: string;
  branchId: string;
  totalCashInMinorUnits: number;
  totalCashOutMinorUnits: number;
  netCashMinorUnits: number;
  transactionCount: number;
};

type TellerReconciliationView = {
  institutionId: string;
  tellers: TellerReconciliationItem[];
  totalTellerCount: number;
  consolidatedNetCashMinorUnits: number;
  basisNote: string;
};

const columns = [
  'Teller',
  'Branch ID',
  'Cash in (TZS)',
  'Cash out (TZS)',
  'Net (TZS)',
  'Transactions',
] as const;

function minorUnits(value: unknown): string {
  const number = Number(value ?? 0);
  return Number.isSafeInteger(number)
    ? formatMoney(String(number), { currency: 'TZS', scale: 2 }).replace(/^TZS\s+/, '')
    : '—';
}

export default function TellerReconciliationPage() {
  const [view, setView] = useState<TellerReconciliationView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    void retryToken;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setForbidden(false);
    apiGet<TellerReconciliationView>('/api/accounting/teller-reconciliation', controller.signal)
      .then((payload) => {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          throw new Error('The teller reconciliation response was not a summary object.');
        }
        if (!Array.isArray(payload.tellers)) {
          throw new Error('The teller reconciliation response did not include a teller list.');
        }
        setView(payload);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setView(null);
        setForbidden(isApiError(requestError) && requestError.status === 403);
        setError(requestError instanceof Error ? requestError.message : 'Teller reconciliation could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retryToken]);

  const tellers = useMemo(() => (Array.isArray(view?.tellers) ? view.tellers : []), [view]);
  const { pagination, visibleRows, page, pageSize } = usePagedRows(tellers, 'Tellers', 'tellers');

  function download() {
    downloadCsv(
      'teller-reconciliation.csv',
      [...columns],
      tellers.map((teller) => [
        teller.tellerName,
        teller.branchId,
        minorUnits(teller.totalCashInMinorUnits),
        minorUnits(teller.totalCashOutMinorUnits),
        minorUnits(teller.netCashMinorUnits),
        String(teller.transactionCount ?? 0),
      ]),
    );
    notify.success({ title: 'Report downloaded', message: 'Teller reconciliation exported as CSV.' });
  }

  return (
    <div className="reconciliation-page">
      <div className="shell-heading">
        <div><h1>Teller reconciliation</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => setRetryToken((value) => value + 1)} disabled={loading}>Refresh</ActionButton>
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={download} disabled={loading || forbidden || Boolean(error) || tellers.length === 0}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel reconciliation-section" aria-label="Teller reconciliation totals">
        <header className="shell-panel-header"><h2>Teller totals</h2></header>
        <div className="reconciliation-section-content">
          {loading ? <LoadingState label="Loading teller reconciliation…" />
            : forbidden ? <ForbiddenState message="Reading teller reconciliation requires the reports view permission." />
              : error ? <ErrorState message={error} onRetry={() => setRetryToken((value) => value + 1)} />
                : (
                  <dl className="loan-reconciliation-summary">
                    <div><dt>Configured tellers</dt><dd>{Number(view?.totalTellerCount ?? 0).toLocaleString()}</dd></div>
                    <div><dt>Consolidated net cash (TZS)</dt><dd>{minorUnits(view?.consolidatedNetCashMinorUnits)}</dd></div>
                  </dl>
                )}
          {view?.basisNote && !loading && !forbidden && !error && (
            <p className="report-period-note">{view.basisNote}</p>
          )}
        </div>
      </section>
      <section className="shell-panel reconciliation-section" aria-label="Teller reconciliation rows">
        <header className="shell-panel-header"><h2>Cash movement by teller</h2></header>
        <div className="reconciliation-section-content">
          {loading ? <LoadingState label="Loading teller rows…" />
            : forbidden || error ? null
              : (
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table">
                      <thead>
                        <tr><th scope="col">S/N</th>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
                      </thead>
                      <tbody>
                        {tellers.length === 0 ? (
                          <tr><td colSpan={columns.length + 1}><EmptyState title="No tellers configured" description="Configure a teller under Settings → Administrator to show the teller and its cash totals here." /></td></tr>
                        ) : visibleRows.map((teller, index) => (
                          <tr key={teller.tellerUserId}>
                            <td>{(page - 1) * pageSize + index + 1}</td>
                            <td>{teller.tellerName || '—'}</td>
                            <td>{teller.branchId}</td>
                            <td>{minorUnits(teller.totalCashInMinorUnits)}</td>
                            <td>{minorUnits(teller.totalCashOutMinorUnits)}</td>
                            <td>{minorUnits(teller.netCashMinorUnits)}</td>
                            <td>{Number(teller.transactionCount ?? 0).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
          {!loading && !forbidden && !error && pagination}
        </div>
      </section>
    </div>
  );
}
