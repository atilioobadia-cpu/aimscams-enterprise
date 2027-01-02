import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { formatMoney } from '../ui/format';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type Guarantor = { id: string; loanAccountId: string; guarantorClientId: string; guarantorName: string; relationship: string; exposureMinorUnits: number };

export default function GuarantorCollateralPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [guarantors, setGuarantors] = useState<Guarantor[]>([]);
  const [loanId, setLoanId] = useState('');
  const [guarantorClientId, setGuarantorClientId] = useState('');
  const [relationship, setRelationship] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [viewing, setViewing] = useState<Guarantor | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    if (!loanId) { setLoading(false); return; }
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<Guarantor[] | { items?: Guarantor[] }>(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/guarantors`, c.signal);
      setGuarantors(Array.isArray(data) ? data : (data?.items ?? []));
    } catch (e) {
      if (c.signal.aborted) return;
      if (isApiError(e) && e.status === 403) { setForbidden(true); return; }
      setError('Could not load guarantors.');
    } finally { if (!c.signal.aborted) setLoading(false); }
  }, [loanId]);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!loanId || !guarantorClientId) { show('Select loan and guarantor.', 'error'); return; }
    const ok = await notify.confirm({ title: 'Add this guarantor?', message: 'The guarantor will be linked to the loan.', destructive: false });
    if (!ok) return;
    setSubmitting(true);
    try {
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/guarantors?guarantorClientId=${encodeURIComponent(guarantorClientId)}&amountMinorUnits=0`);
      show('Guarantor added.', 'success');
      setLoanId(''); setGuarantorClientId(''); setRelationship('');
      await load();
    } catch (e) {
      show(isApiError(e) ? e.message : 'Failed.', 'error');
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page account-form-page">
      <PageHeader title="Guarantor and collateral management" />
      <div className="card account-form-card">
        <div className="account-form-grid">
          <label className="account-form-field">Loan account ID<input value={loanId} onChange={e => setLoanId(e.target.value)} /></label>
          <label className="account-form-field">Guarantor client ID<input value={guarantorClientId} onChange={e => setGuarantorClientId(e.target.value)} /></label>
          <label className="account-form-field">Relationship<input value={relationship} onChange={e => setRelationship(e.target.value)} /></label>
          <div className="account-form-actions">
            <button type="button" className="account-form-submit" onClick={add} disabled={submitting}>{submitting ? 'Adding...' : 'Add guarantor'}</button>
          </div>
        </div>
      </div>
      <div className="card account-form-card-wide">
        <h3>Guarantors</h3>
        {guarantors.length === 0 ? <p className="account-form-note">No guarantors recorded.</p> : (
          <section className="account-form-table-wrap" aria-label="Guarantors">
            <table>
              <thead><tr><th>Loan</th><th>Guarantor</th><th>Relationship</th><th>Exposure</th></tr></thead>
              <tbody>{guarantors.map(g => (
                <tr key={g.id} {...clickableRowProps(() => setViewing(g))}><td>{g.loanAccountId}</td><td>{g.guarantorName}</td><td>{g.relationship}</td><td>{Number.isSafeInteger(g.exposureMinorUnits) ? formatMoney(String(g.exposureMinorUnits), { currency: 'TZS', scale: 2 }) : '—'}</td></tr>
              ))}</tbody>
            </table>
          </section>
        )}
      </div>
      <RecordDetailModal
        open={viewing !== null}
        title={viewing ? `Guarantor: ${viewing.guarantorName}` : 'Guarantor details'}
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Guarantor details',
          fields: [
            { label: 'Guarantor name', value: viewing.guarantorName },
            { label: 'Guarantor client ID', value: viewing.guarantorClientId },
            { label: 'Loan account ID', value: viewing.loanAccountId },
            { label: 'Relationship', value: viewing.relationship || '—' },
            { label: 'Exposure', value: Number.isSafeInteger(viewing.exposureMinorUnits) ? formatMoney(String(viewing.exposureMinorUnits), { currency: 'TZS', scale: 2 }) : '—' },
          ],
        }] : []}
      />
    </div>
  );
}