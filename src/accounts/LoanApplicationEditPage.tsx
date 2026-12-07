import { useCallback, useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import '../settings/branches.css';
import '../accounts/loan-applications.css';
import '../client-preview-dialog.css';

type LoanApplicationDetailView = {
  id: string;
  linkedLoanAccountId?: string | null;
  clientId: string;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  stage: string;
  status: string;
  tenure: number;
  tenurePeriod: string;
  createdDate: string;
  principalAmount: number;
  interestRate?: number;
  interestRatePeriod?: string;
  interestCalculationMethod?: string;
  gracePeriod?: number;
  installmentStartDate?: string | null;
  debtCapacity?: number | null;
  economicSector?: string | null;
  subEconomicSector?: string | null;
  description?: string | null;
  purpose?: string | null;
  paymentDestination?: string;
  remarks?: string | null;
  hasGuarantor?: boolean;
  hasCollateral?: boolean;
  disbursementPreference?: string;
  insiderRelationship?: string | null;
  nomineeName?: string | null;
  nomineePhone?: string | null;
  nomineeRelation?: string | null;
  nomineeIdNumber?: string | null;
  nomineePercentage?: number | null;
  bankName?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  mnoProvider?: string | null;
  mnoWalletNumber?: string | null;
};

const STAGES = ['KYC & Documentation', 'Guarantor & Collateral', 'Eligibility & Credit Verification', 'Sanctions & Approval'];

const TABS = ['Application details', 'Documents', 'Approval history', 'Notes', 'Score history', 'Audit history'];

type LoanApplicationEditPageProps = { applicationId?: string; onClose?: () => void };

export default function LoanApplicationEditPage({ applicationId, onClose }: LoanApplicationEditPageProps) {
  const close = () => { if (onClose) onClose(); else window.history.back(); };
  const { show } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const [data, setData] = useState<LoanApplicationDetailView | null>(null);
  const [status, setStatus] = useState('');
  const [stage, setStage] = useState('');
  const [activeTab, setActiveTab] = useState(0);

  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [documents, setDocuments] = useState<any[]>([]);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [notes, setNotes] = useState<any[]>([]);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [stageHistory, setStageHistory] = useState<any[]>([]);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [auditEvents, setAuditEvents] = useState<any[]>([]);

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
      const d = await res.json();
      if (controller.signal.aborted) return;
      setData(d);
      setStatus(d.status || '');
      setStage(d.stage || '');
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: dialog mounts only after data loads
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      try { dialog.showModal(); } catch { /* ignore */ }
    }
    return () => { if (dialog?.open) dialog.close(); };
  }, [loading, data]);

  useEffect(() => {
    if (!applicationId || !data) return;
    const fetchAll = async () => {
      try {
        const [docs, nts, hist, audits] = await Promise.all([
          fetch(`/api/access/loan-applications/${applicationId}/documents`, { credentials: 'include' }).then((r) => r.ok ? r.json() : []),
          fetch(`/api/access/loan-applications/${applicationId}/notes`, { credentials: 'include' }).then((r) => r.ok ? r.json() : []),
          fetch(`/api/access/loan-applications/${applicationId}/stage-history`, { credentials: 'include' }).then((r) => r.ok ? r.json() : []),
          fetch(`/api/access/loan-applications/${applicationId}/audit-events`, { credentials: 'include' }).then((r) => r.ok ? r.json() : []),
        ]);
        setDocuments(Array.isArray(docs) ? docs : []);
        setNotes(Array.isArray(nts) ? nts : []);
        setStageHistory(Array.isArray(hist) ? hist : []);
        setAuditEvents(Array.isArray(audits) ? audits : []);
      } catch { /* ignore */ }
    };
    void fetchAll();
  }, [applicationId, data]);

  async function changeApplicationStatus(action: 'approve' | 'reject') {
    if (!applicationId) return;
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}/${action}`, {
        method: 'POST',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        show(err?.message || (action === 'approve' ? 'Failed to approve.' : 'Failed to reject.'), 'error');
        return;
      }
      show(action === 'approve' ? 'Application approved.' : 'Application rejected.', 'success');
      await load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to update application.', 'error');
    }
  }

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
      await load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to update application.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (forbidden) return <ForbiddenState message="Your role cannot view loan applications." />;
  if (error) return <ErrorState message={error} />;
  if (loading) return <LoadingState label="Loading applicationâ€¦" />;
  if (!data) return <ErrorState message="Application not found." />;

  const currentStageIndex = status.trim().toUpperCase() === 'APPROVED'
    ? STAGES.length
    : status.trim().toUpperCase() === 'REJECTED'
      ? -1
      : STAGES.indexOf(stage);
  const fmtMoney = (n: number) => `TZS ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const display = (v: unknown) => (v == null || v === '' ? 'N/A' : String(v));

  return (
    <dialog ref={dialogRef} className="client-preview-dialog client-detail-dialog" aria-labelledby="loan-application-detail-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="client-preview-header">
        <h2 id="loan-application-detail-title">{data.memberName || 'Loan application details'}</h2>
        <button type="button" className="client-preview-close" onClick={close} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <div className="client-detail-summary">
          <div className="client-detail-section">
            <h3>Application summary</h3>
            <dl>
              <dt>Member</dt><dd>{display(data.memberName)}</dd>
              <dt>Loan product</dt><dd>{display(data.productName)}</dd>
              <dt>Status</dt><dd>{display(data.status)}</dd>
              <dt>Stage</dt><dd>{display(data.stage)}</dd>
              <dt>Requested amount</dt><dd>{fmtMoney(data.principalAmount)}</dd>
              <dt>Tenure</dt><dd>{data.tenure} {data.tenurePeriod}</dd>
              <dt>Interest rate</dt><dd>{data.interestRate ?? 3.5}% per {(data.interestRatePeriod || 'Month').toLowerCase()}</dd>
              <dt>Loan officer</dt><dd>{display(data.loanOfficerName)}</dd>
              <dt>Created</dt><dd>{data.createdDate ? new Date(data.createdDate).toLocaleDateString() : 'â€”'}</dd>
            </dl>
          </div>

          <div className="client-detail-section">
            <h3>Review stages</h3>
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', padding: 'var(--space-2)' }}>
              {STAGES.map((s, i) => {
                const done = currentStageIndex >= 0 && i < currentStageIndex;
                const current = i === currentStageIndex;
                return (
                  <div key={s} style={{
                    flex: '1 1 180px', padding: 'var(--space-2)', borderRadius: '4px',
                    border: `1px solid ${current ? 'var(--color-blue)' : 'var(--color-border)'}`,
                    background: current ? 'var(--color-surface-3)' : 'transparent',
                    opacity: done ? 0.7 : 1,
                  }}>
                    <div style={{ fontWeight: 600, fontSize: 'var(--font-size-small)' }}>{i + 1}. {s}</div>
                    <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>
                      {done ? 'Approved' : current ? 'Current step' : 'Pending'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="client-detail-section">
            <h3>Application details</h3>
            <dl>
              <dt>Purpose</dt><dd>{display(data.purpose)}</dd>
              <dt>Description</dt><dd>{display(data.description)}</dd>
              <dt>Economic sector</dt><dd>{display(data.economicSector)}</dd>
              <dt>Debt capacity</dt><dd>{data.debtCapacity ?? 'â€”'}</dd>
              <dt>Grace period</dt><dd>{data.gracePeriod ?? 0}</dd>
              <dt>Interest method</dt><dd>{display(data.interestCalculationMethod)}</dd>
              <dt>Payment destination</dt><dd>{display(data.paymentDestination)}</dd>
              <dt>Has guarantor</dt><dd>{data.hasGuarantor ? 'Yes' : 'No'}</dd>
              <dt>Has collateral</dt><dd>{data.hasCollateral ? 'Yes' : 'No'}</dd>
              <dt>Insider relationship</dt><dd>{display(data.insiderRelationship)}</dd>
              <dt>Remarks</dt><dd>{display(data.remarks)}</dd>
            </dl>
            <form onSubmit={handleSubmit} style={{ marginTop: 'var(--space-2)' }}>
              <div className="client-detail-form-fields">
                <label className="client-detail-form-field">
                  <span>Status</span>
                  <input aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} />
                </label>
                <label className="client-detail-form-field">
                  <span>Stage</span>
                  <select aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)}>
                    {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              </div>
              <div className="client-detail-form-actions">
                <button type="button" onClick={close} disabled={saving}>Cancel</button>
                <button type="submit" disabled={saving}>{saving ? 'Savingâ€¦' : 'Save'}</button>
              </div>
            </form>
            {data.status.trim().toUpperCase() === 'PENDING' && (
              <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
                <button type="button" onClick={() => void changeApplicationStatus('approve')}>Approve</button>
                <button type="button" onClick={() => void changeApplicationStatus('reject')}>Reject</button>
              </div>
            )}
          </div>

          <div className="client-detail-section">
            <h3>Nominee</h3>
            <dl>
              <dt>Name</dt><dd>{display(data.nomineeName)}</dd>
              <dt>Phone</dt><dd>{display(data.nomineePhone)}</dd>
              <dt>Relation</dt><dd>{display(data.nomineeRelation)}</dd>
              <dt>ID number</dt><dd>{display(data.nomineeIdNumber)}</dd>
              <dt>Percentage</dt><dd>{data.nomineePercentage ?? 'â€”'}</dd>
            </dl>
          </div>

          <div className="client-detail-section">
            <h3>Bank details</h3>
            <dl>
              <dt>Bank name</dt><dd>{display(data.bankName)}</dd>
              <dt>Account name</dt><dd>{display(data.bankAccountName)}</dd>
              <dt>Account number</dt><dd>{display(data.bankAccountNumber)}</dd>
            </dl>
          </div>

          <div className="client-detail-section">
            <h3>Additional</h3>
            <dl>
              <dt>MNO provider</dt><dd>{display(data.mnoProvider)}</dd>
              <dt>MNO wallet</dt><dd>{display(data.mnoWalletNumber)}</dd>
              <dt>Installment start</dt><dd>{data.installmentStartDate ? new Date(data.installmentStartDate).toLocaleDateString() : 'â€”'}</dd>
              <dt>Disbursement preference</dt><dd>{display(data.disbursementPreference)}</dd>
            </dl>
          </div>
        </div>

        <nav className="client-detail-tabs" aria-label="Loan application sections" style={{ marginTop: 'var(--space-3)' }}>
          {TABS.map((t, i) => (
            <button key={t} type="button" className={activeTab === i ? 'is-active' : ''} aria-pressed={activeTab === i} onClick={() => setActiveTab(i)}>{t}</button>
          ))}
        </nav>

        {activeTab === 1 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Documents</h3>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Document type</th><th>File name</th><th>Comments</th><th>Uploaded at</th></tr></thead>
                <tbody>
                  {documents.length === 0 ? <tr><td colSpan={4}>No documents uploaded.</td></tr> : documents.map((d) => (
                    <tr key={d.id}>
                      <td>{d.documentType || 'â€”'}</td>
                      <td>{d.fileName || 'â€”'}</td>
                      <td>{d.comments || 'â€”'}</td>
                      <td>{d.uploadedAt ? new Date(d.uploadedAt).toLocaleString() : 'â€”'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 2 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Approval history</h3>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Date</th><th>Stage</th><th>Decision</th><th>Actor</th><th>Note</th><th>Score</th></tr></thead>
                <tbody>
                  {stageHistory.length === 0 ? <tr><td colSpan={6}>No approval history.</td></tr> : stageHistory.map((h) => (
                    <tr key={h.id}>
                      <td>{h.occurredAt ? new Date(h.occurredAt).toLocaleString() : 'â€”'}</td>
                      <td>{h.stage || 'â€”'}</td>
                      <td>{h.decision || 'â€”'}</td>
                      <td>{h.actorName || 'â€”'}</td>
                      <td>{h.note || 'â€”'}</td>
                      <td>{h.score ?? 'â€”'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 3 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Notes</h3>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Date</th><th>Author</th><th>Note</th></tr></thead>
                <tbody>
                  {notes.length === 0 ? <tr><td colSpan={3}>No notes.</td></tr> : notes.map((n) => (
                    <tr key={n.id}>
                      <td>{n.createdAt ? new Date(n.createdAt).toLocaleString() : 'â€”'}</td>
                      <td>{n.authorName || 'â€”'}</td>
                      <td>{n.note || 'â€”'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 4 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Score history</h3>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Date</th><th>Score</th><th>Source</th></tr></thead>
                <tbody><tr><td colSpan={3}>No score history.</td></tr></tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 5 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Audit history</h3>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Date and time</th><th>Action</th><th>Actor</th><th>Outcome</th></tr></thead>
                <tbody>
                  {auditEvents.length === 0 ? <tr><td colSpan={4}>No audit history.</td></tr> : auditEvents.map((e) => (
                    <tr key={e.id}>
                      <td>{e.occurredAt ? new Date(e.occurredAt).toLocaleString() : 'â€”'}</td>
                      <td>{e.action || 'â€”'}</td>
                      <td>{e.targetUserId || 'â€”'}</td>
                      <td>{e.outcome || 'â€”'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}