import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { PopupSelect } from '../ui/PopupSelect';
import { csrfHeaders } from '../api/csrf';
import { SearchableSelect } from '../ui/SearchableSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type Client = { id: string; fullName: string; referenceNo: string; status: string; memberNo: string };

export default function MemberExitPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [clients, setClients] = useState<Client[]>([]);
  const [selected, setSelected] = useState('');
  const [reason, setReason] = useState('');
  const [action, setAction] = useState<'exit' | 'suspend' | 'reactivate'>('suspend');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/clients', { credentials: 'include', signal: c.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load members.'); setLoading(false); return; }
      const data = await res.json();
      setClients(Array.isArray(data) ? data : (data.items ?? []));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load members.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const submit = async () => {
    if (!selected) { show('Select a member.', 'error'); return; }
    if ((action === 'exit' || action === 'suspend') && !reason.trim()) { show('Reason is required.', 'error'); return; }
    const ok = await notify.confirm({ title: `${action === 'exit' ? 'Exit' : action === 'suspend' ? 'Suspend' : 'Reactivate'} this member?`, message: `Member ${selected}. ${action === 'exit' || action === 'suspend' ? 'This cannot be undone.' : ''}`, destructive: action === 'exit' || action === 'suspend' });
    if (!ok) return;
    setSubmitting(true);
    try {
      const url = action === 'exit' ? `/api/clients/${selected}/exit`
        : action === 'suspend' ? `/api/clients/${selected}/suspend`
        : `/api/clients/${selected}/reactivate`;
      const headers = { 'Content-Type': 'application/json', ...(await csrfHeaders()) };
      const res = await fetch(url, {
        method: 'POST', credentials: 'include',
        headers,
        body: action === 'reactivate' ? undefined : JSON.stringify(String(reason ?? '')),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Operation failed.', 'error'); return; }
      show(`Member ${action}d successfully.`, 'success');
      setReason(''); setSelected('');
      await load();
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page account-form-page">
      <PageHeader title="Member exit and suspension" />
      <div className="card account-form-card">
        <div className="account-form-grid">
          <label className="account-form-field account-form-field-full" htmlFor="member-exit-member">Member
            <SearchableSelect id="member-exit-member" aria-label="Member" value={selected} placeholder="Select member..." options={clients.map(c => ({ value: c.id, label: `${c.memberNo} - ${c.fullName} (${c.status})` }))} onChange={setSelected} />
          </label>
          <div className="account-form-field">
            <PopupSelect
              label="Action"
              ariaLabel="Action"
              value={action}
              options={[
                { value: 'suspend', label: 'Suspend' },
                { value: 'exit', label: 'Exit' },
                { value: 'reactivate', label: 'Reactivate' },
              ]}
              onChange={(value) => setAction(value as 'exit' | 'suspend' | 'reactivate')}
            />
          </div>
          {action !== 'reactivate' && <label className="account-form-field account-form-field-full">Reason<textarea value={reason} onChange={e => setReason(e.target.value)} /></label>}
          <div className="account-form-actions account-form-field-full">
            <button type="button" className="account-form-submit" onClick={submit} disabled={submitting}>{submitting ? 'Processing...' : 'Submit'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
