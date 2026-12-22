import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type LoanEditPageProps = { loanId?: string };

export default function LoanEditPage({ loanId }: LoanEditPageProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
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

  if (forbidden) return <ForbiddenState message="Your role cannot view this loan." />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (loading) return <LoadingState label="Loading loan…" />;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Loan state</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Edit loan">
        <p role="status" style={{ borderLeft: '4px solid var(--color-primary)', padding: 'var(--space-3)', background: 'var(--surface-subtle)' }}>
          Loan balance and status are maintained by approved transactions and servicing workflows. Direct edits are disabled to preserve schedule, journal, and audit consistency.
        </p>
        <fieldset className="loan-state-fields">
          <legend>Loan details</legend>
          <label>Status<input value={status} readOnly /></label>
          <label>Balance<input type="number" value={balance} readOnly /></label>
          <label>Overdue days<input type="number" value={overdueDays} readOnly /></label>
          <label>Provisioning status<input value={provisioningStatus} readOnly /></label>
        </fieldset>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-3)' }}>
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => window.history.back()}>Back</ActionButton>
        </div>
      </section>
    </>
  );
}
