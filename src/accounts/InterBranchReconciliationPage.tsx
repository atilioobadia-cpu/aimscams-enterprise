import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { usePagedRows } from '../ui/Pagination';
import { apiGet, isApiError } from '../api/client';
import { downloadCsv } from '../ui/download';
import { notify } from '../ui/notify';
import { formatDateTime, formatMoney } from '../ui/format';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './ReconciliationReportPage.css';

type InterBranchItem = {
  transactionId: string;
  sourceBranchId: string;
  sourceBranchName: string;
  targetBranchId: string | null;
  targetBranchName: string | null;
  amountMinorUnits: number;
  status: string;
  postedAt: string;
};

type InterBranchView = {
  institutionId: string;
  items: InterBranchItem[];
  totalCount: number;
  totalAmountMinorUnits: number;
  basisNote: string;
};

const columns = [
  'Transaction ID',
  'Source branch',
  'Target branch',
  'Amount (TZS)',
  'Status',
  'Posted at',
] as const;

function minorUnits(value: unknown): string {
  const raw = typeof value === 'string' && /^-?\d+$/.test(value)
    ? value
    : typeof value === 'number' && Number.isSafeInteger(value)
      ? String(value)
      : null;
  return raw === null ? '—' : formatMoney(raw, { currency: 'TZS', scale: 2 }).replace(/^TZS\s+/, '');
}

export default function InterBranchReconciliationPage() {
  const [view, setView] = useState<InterBranchView | null>(null);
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
    apiGet<InterBranchView>('/api/accounting/inter-branch-reconciliation', controller.signal)
      .then((payload) => {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          throw new Error('The inter-branch reconciliation response was not a summary object.');
        }
        if (!Array.isArray(payload.items)) {
          throw new Error('The inter-branch reconciliation response did not include a transaction list.');
        }
        setView(payload);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setView(null);
        setForbidden(isApiError(requestError) && requestError.status === 403);
        setError(requestError instanceof Error ? requestError.message : 'Inter-branch reconciliation could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retryToken]);

  const items = useMemo(() => (Array.isArray(view?.items) ? view.items : []), [view]);
  const sourceBranchCount = useMemo(() => new Set(items.map((item) => item.sourceBranchName).filter(Boolean)).size, [items]);
  const netAmountMinorUnits = useMemo(() => {
    let total = 0n;
    for (const item of items) {
      const amount = Number(item.amountMinorUnits ?? 0);
      if (!Number.isSafeInteger(amount)) return null;
      total += BigInt(amount);
    }
    return total.toString();
  }, [items]);
  const { pagination, visibleRows, page, pageSize } = usePagedRows(items, 'Inter-branch transactions', 'transactions');

  function download() {
    downloadCsv(
      'inter-branch-reconciliation.csv',
      [...columns],
      items.map((item) => [
        item.transactionId,
        item.sourceBranchName,
        item.targetBranchName ?? 'Not recorded',
        minorUnits(item.amountMinorUnits),
        item.status,
        item.postedAt,
      ]),
    );
    notify.success({ title: 'Report downloaded', message: 'Inter-branch reconciliation exported as CSV.' });
  }

  return (
    <div className="reconciliation-page">
      <div className="shell-heading">
        <div><h1>Inter-branch reconciliation</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => setRetryToken((value) => value + 1)} disabled={loading}>Refresh</ActionButton>
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={download} disabled={loading || forbidden || Boolean(error) || items.length === 0}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel reconciliation-section" aria-label="Inter-branch reconciliation totals">
        <header className="shell-panel-header"><h2>Branch totals</h2></header>
        <div className="reconciliation-section-content">
          {loading ? <LoadingState label="Loading inter-branch reconciliation…" />
            : forbidden ? <ForbiddenState message="Reading inter-branch reconciliation requires the reports view permission." />
              : error ? <ErrorState message={error} onRetry={() => setRetryToken((value) => value + 1)} />
                : (
                  <dl className="loan-reconciliation-summary">
                    <div><dt>Branch-posted transactions</dt><dd>{Number(view?.totalCount ?? 0).toLocaleString()}</dd></div>
                    <div><dt>Branches represented</dt><dd>{sourceBranchCount.toLocaleString()}</dd></div>
                    <div><dt>Total amount (TZS)</dt><dd>{minorUnits(view?.totalAmountMinorUnits)}</dd></div>
                    <div><dt>Listed amount (TZS)</dt><dd>{minorUnits(netAmountMinorUnits)}</dd></div>
                  </dl>
                )}
          {view?.basisNote && !loading && !forbidden && !error && (
            <p className="report-period-note">{view.basisNote}</p>
          )}
        </div>
      </section>
      <section className="shell-panel reconciliation-section" aria-label="Inter-branch transactions">
        <header className="shell-panel-header"><h2>Transactions by owning branch</h2></header>
        <div className="reconciliation-section-content">
          {loading ? <LoadingState label="Loading transactions…" />
            : forbidden || error ? null
              : (
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table">
                      <thead>
                        <tr><th scope="col">S/N</th>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
                      </thead>
                      <tbody>
                        {items.length === 0 ? (
                          <tr><td colSpan={columns.length + 1}><EmptyState title="No branch-posted transactions" description="A row appears once a transaction posts against a branch." /></td></tr>
                        ) : visibleRows.map((item, index) => (
                          <tr key={item.transactionId}>
                            <td>{(page - 1) * pageSize + index + 1}</td>
                            <td>{item.transactionId}</td>
                            <td>{item.sourceBranchName || '—'}</td>
                            <td>{item.targetBranchName || 'Not recorded'}</td>
                            <td>{minorUnits(item.amountMinorUnits)}</td>
                            <td>{item.status}</td>
                            <td>{formatDateTime(item.postedAt)}</td>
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
