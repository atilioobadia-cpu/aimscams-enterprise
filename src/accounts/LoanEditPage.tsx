import { useCallback, useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type LoanEditPageProps = { loanId?: string };

export default function LoanEditPage({ loanId }: LoanEditPageProps) {
  const { show } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const [status, setStatus] = useState('');
  const [balance, setBalance] = useState('');
  const [overdueDays, setOverdueDays] = useState('');
  const [provisioningStatus, setProvisioningStatus] = useState('');

  const load = useCallback(async () => {
    if (!loanId) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch(`/api/access/loan-accounts/${loanId}`, { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else if (res.status === 404) setError('Loan not found.');
        else setError('Could not load loan.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setStatus(data.status || '');
      setBalance(String(data.balance ?? ''));
      setOverdueDays(String(data.overdueDays ?? ''));
      setProvisioningStatus(data.provisioningStatus || '');
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [loanId]);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!loanId) return;
    setSaving(true);
    try {
      const body = {
        status,
        balance: Number(balance),
        overdueDays: Number(overdueDays),
        provisioningStatus: provisioningStatus || null,
      };
      const res = await fetch(`/api/access/loan-accounts/${loanId}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to update loan.');
      }
      show('Loan updated.', 'success');
      window.history.back();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to update loan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (forbidden) return <ForbiddenState message="Your role cannot edit loans." />;
  if (error) return <ErrorState message={error} />;
  if (loading) return <LoadingState label="Loading loan…" />;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Edit loan</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Edit loan">
        <form onSubmit={handleSubmit}>
          <fieldset>
            <legend>Loan details</legend>
            <label>Status<input value={status} onChange={(e) => setStatus(e.target.value)} /></label>
            <label>Balance<input type="number" value={balance} onChange={(e) => setBalance(e.target.value)} /></label>
            <label>Overdue days<input type="number" value={overdueDays} onChange={(e) => setOverdueDays(e.target.value)} /></label>
            <label>Provisioning status<input value={provisioningStatus} onChange={(e) => setProvisioningStatus(e.target.value)} /></label>
          </fieldset>
          <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end', marginTop: 'var(--space-3)' }}>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => window.history.back()}>Cancel</ActionButton>
            <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>
              {saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving…</> : 'Save'}
            </ActionButton>
          </div>
        </form>
      </section>
    </>
  );
}
