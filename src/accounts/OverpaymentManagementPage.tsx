import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { formatDateTime, formatMoney } from '../ui/format';
import { PageHeader } from '../ui/PageHeader';
import { usePagedRows } from '../ui/Pagination';
import { SearchableSelect } from '../ui/SearchableSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import type { PostingOption } from '../api/transactions';
import '../settings/branches.css';

type Overpayment = { id: string; loanAccountId: string; amountMinorUnits: number; currency: string; status: string; createdAt: string; resolution: string | null };

export default function OverpaymentManagementPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [records, setRecords] = useState<Overpayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ledgersWarning, setLedgersWarning] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [cashLedgers, setCashLedgers] = useState<PostingOption[]>([]);
  const [cashLedgerId, setCashLedgerId] = useState('');
  const [viewing, setViewing] = useState<Overpayment | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const { visibleRows, pagination, page, pageSize } = usePagedRows(records, 'Overpayments', 'overpayments');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setLedgersWarning(null);
    setForbidden(false);
    try {
      const data = await apiGet<Overpayment[] | { items?: Overpayment[] }>('/api/transactions/overpayments/pending', c.signal);
      setRecords(Array.isArray(data) ? data : (data?.items ?? []));
      try {
        const options = await apiGet<{ ledgers?: PostingOption[] }>('/api/transactions/posting-options', c.signal);
        const choices = Array.isArray(options?.ledgers)
          ? options.ledgers.filter((ledger: PostingOption) => ledger.groupType === 'Asset' && ledger.code.startsWith('10'))
          : [];
        setCashLedgers(choices);
        setCashLedgerId((current) => choices.some((ledger: PostingOption) => ledger.id === current) ? current : '');
      } catch (ledgerError) {
        if (!c.signal.aborted) {
          setCashLedgers([]);
          setLedgersWarning(isApiError(ledgerError) && ledgerError.status === 403
            ? 'Refund ledger options require transaction creation permission.'
            : 'Approved refund ledgers could not be loaded.');
        }
      }
    } catch (e) {
      if (c.signal.aborted) return;
      if (isApiError(e) && e.status === 403) { setForbidden(true); return; }
      setError('Could not load overpayments.');
    } finally { if (!c.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const resolve = async (id: string, resolution: string) => {
    if (resolution === 'Refund' && !cashLedgerId) {
      show('Select an approved cash or bank ledger first.', 'error');
      return;
    }
    const ok = await notify.confirm({ title: 'Submit overpayment refund?', message: `Overpayment ${id} will require independent checker approval.`, destructive: false });
    if (!ok) return;
    try {
      const body = await apiSend<{ message?: string }>('POST', `/api/transactions/overpayments/${encodeURIComponent(id)}/resolve`, { resolution, cashLedgerId });
      show(body?.message ?? 'Refund submitted for independent checker approval.', 'success');
      await load();
    } catch (e) {
      show(isApiError(e) ? e.message : 'Failed.', 'error');
    }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Overpayment management" />
      {ledgersWarning && <p role="status">{ledgersWarning}</p>}
      {records.length > 0 && (
        <label htmlFor="overpayment-ledger">Refund cash or bank ledger
          <SearchableSelect id="overpayment-ledger" aria-label="Refund cash or bank ledger" value={cashLedgerId} placeholder="Select an approved ledger" options={cashLedgers.map((ledger) => ({ value: ledger.id, label: `${ledger.code} - ${ledger.name}` }))} onChange={setCashLedgerId} />
        </label>
      )}
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table">
          <thead><tr><th scope="col">S/N</th><th scope="col">Loan</th><th scope="col">Amount</th><th scope="col">Currency</th><th scope="col">Status</th><th scope="col">Created</th><th scope="col">Actions</th></tr></thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: 'center' }}>No pending overpayments.</td></tr>
            ) : visibleRows.map((r, index) => (
              <tr key={r.id} {...clickableRowProps(() => setViewing(r))}>
                <td>{(page - 1) * pageSize + index + 1}</td>
                <td>{r.loanAccountId}</td>
                <td>{Number.isSafeInteger(r.amountMinorUnits) ? formatMoney(String(r.amountMinorUnits), { currency: r.currency || 'TZS', scale: 2 }) : '—'}</td>
                <td>{r.currency}</td>
                <td>{r.status === 'RefundPending' ? 'Refund pending checker approval' : r.status}</td>
                <td>{formatDateTime(r.createdAt)}</td>
                <td>{r.status === 'Pending' ? <button type="button" onClick={() => resolve(r.id, 'Refund')}>Submit refund</button> : 'Awaiting approval'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination}
      <RecordDetailModal
        open={viewing !== null}
        title="Overpayment details"
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Overpayment summary',
          fields: [
            { label: 'Loan account ID', value: viewing.loanAccountId },
            { label: 'Amount', value: Number.isSafeInteger(viewing.amountMinorUnits) ? formatMoney(String(viewing.amountMinorUnits), { currency: viewing.currency || 'TZS', scale: 2 }) : '—' },
            { label: 'Currency', value: viewing.currency },
            { label: 'Status', value: viewing.status === 'RefundPending' ? 'Refund pending checker approval' : viewing.status },
            { label: 'Created at', value: formatDateTime(viewing.createdAt) },
            { label: 'Resolution', value: viewing.resolution || '—' },
          ],
        }] : []}
      />
    </div>
  );
}