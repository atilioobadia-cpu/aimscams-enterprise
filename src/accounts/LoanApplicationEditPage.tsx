import { useCallback, useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type LoanApplicationEditPageProps = { applicationId?: string };

export default function LoanApplicationEditPage({ applicationId }: LoanApplicationEditPageProps) {
  const { show } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const [status, setStatus] = useState('');
  const [stage, setStage] = useState('');

  const load = useCallback(async () => {
    if (!applicationId) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}`, { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else if (res.status === 404) setError('Application not found.');
        else setError('Could not load application.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setStatus(data.status || '');
      setStage(data.stage || '');
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load application.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!applicationId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify({ status, stage }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to update application.');
      }
      show('Application updated.', 'success');
      window.history.back();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to update application.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (forbidden) return <ForbiddenState message="Your role cannot edit loan applications." />;
  if (error) return <ErrorState message={error} />;
  if (loading) return <LoadingState label="Loading application…" />;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Edit loan application</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Edit loan application">
        <form onSubmit={handleSubmit}>
          <fieldset>
            <legend>Application details</legend>
            <label>Status<input value={status} onChange={(e) => setStatus(e.target.value)} /></label>
            <label>Stage<input value={stage} onChange={(e) => setStage(e.target.value)} /></label>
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
