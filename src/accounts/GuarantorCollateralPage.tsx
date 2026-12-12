import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';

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
      const res = await fetch(`/api/access/loan-accounts/${loanId}/guarantors`, { credentials: 'include', signal: c.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load guarantors.'); setLoading(false); return; }
      const data = await res.json();
      setGuarantors(Array.isArray(data) ? data : (data.items ?? []));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load guarantors.');
    } finally { setLoading(false); }
  }, [loanId]);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!loanId || !guarantorClientId) { show('Select loan and guarantor.', 'error'); return; }
    const ok = await notify.confirm({ title: 'Add this guarantor?', message: 'The guarantor will be linked to the loan.', destructive: false });
    if (!ok) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/access/loan-accounts/${loanId}/guarantors?guarantorClientId=${guarantorClientId}&amountMinorUnits=0`, {
        method: 'POST', credentials: 'include',
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Failed.', 'error'); return; }
      show('Guarantor added.', 'success');
      setLoanId(''); setGuarantorClientId(''); setRelationship('');
      await load();
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Guarantor and collateral management" />
      <div className="card" style={{ padding: '1rem', maxWidth: 640, marginBottom: '1rem' }}>
        <label>Loan account ID<input value={loanId} onChange={e => setLoanId(e.target.value)} /></label>
        <label>Guarantor client ID<input value={guarantorClientId} onChange={e => setGuarantorClientId(e.target.value)} /></label>
        <label>Relationship<input value={relationship} onChange={e => setRelationship(e.target.value)} /></label>
        <button type="button" onClick={add} disabled={submitting}>{submitting ? 'Adding...' : 'Add guarantor'}</button>
      </div>
      <div className="card" style={{ padding: '1rem' }}>
        <h3>Guarantors</h3>
        {guarantors.length === 0 ? <p>No guarantors recorded.</p> : (
          <table>
            <thead><tr><th>Loan</th><th>Guarantor</th><th>Relationship</th><th>Exposure</th></tr></thead>
            <tbody>{guarantors.map(g => (
              <tr key={g.id}><td>{g.loanAccountId}</td><td>{g.guarantorName}</td><td>{g.relationship}</td><td>{g.exposureMinorUnits}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}