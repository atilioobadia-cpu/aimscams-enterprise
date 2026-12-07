import { useCallback, useEffect, useRef, useState } from 'react';
import { Save, X, ArrowLeft } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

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

type LoanApplicationEditPageProps = { applicationId?: string };

export default function LoanApplicationEditPage({ applicationId }: LoanApplicationEditPageProps) {
  const { show } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const [data, setData] = useState<LoanApplicationDetailView | null>(null);
  const [status, setStatus] = useState('');
  const [stage, setStage] = useState('');
  const [activeTab, setActiveTab] = useState(0);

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
  if (loading) return <LoadingState label="Loading application…" />;
  if (!data) return <ErrorState message="Application not found." />;

  const currentStageIndex = STAGES.indexOf(stage);
  const fmtMoney = (n: number) => `TZS ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Loan application details</h1>
          <p className="shell-subtitle">{data.memberName} — {data.productName}</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => window.history.back()}>Back</ActionButton>
        </div>
      </div>

      {/* Summary card */}
      <section className="shell-panel" aria-label="Application summary">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <div>
            <div style={{ fontSize: 'var(--font-size-large)', fontWeight: 700 }}>{data.memberName}</div>
            <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{data.productName}</div>
          </div>
          <span style={{ padding: '4px 10px', borderRadius: '4px', background: 'var(--color-surface-3)', fontWeight: 600, fontSize: 'var(--font-size-small)' }}>{data.status}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Loan officer</div><div>{data.loanOfficerName || '—'}</div></div>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Amount</div><div>{fmtMoney(data.principalAmount)}</div></div>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Tenure</div><div>{data.tenure} {data.tenurePeriod}</div></div>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Created</div><div>{data.createdDate ? new Date(data.createdDate).toLocaleDateString() : '—'}</div></div>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Stage</div><div>{data.stage || '—'}</div></div>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Interest rate</div><div>{data.interestRate ?? 3.5}% per {(data.interestRatePeriod || 'Month').toLowerCase()}</div></div>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Grace period</div><div>{data.gracePeriod ?? 0}</div></div>
          <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Payment destination</div><div>{data.paymentDestination || '—'}</div></div>
        </div>
      </section>

      {/* Review stages */}
      <section className="shell-panel" aria-label="Review stages" style={{ marginTop: 'var(--space-3)' }}>
        <h2 style={{ fontSize: 'var(--font-size-medium)', margin: '0 0 var(--space-2)' }}>Review stages</h2>
        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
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
      </section>

      {/* Tabs */}
      <div className="client-detail-tabs" role="tablist" style={{ marginTop: 'var(--space-3)' }}>
        {TABS.map((t, i) => (
          <button key={t} type="button" className={activeTab === i ? 'is-active' : ''} aria-pressed={activeTab === i} onClick={() => setActiveTab(i)}>{t}</button>
        ))}
      </div>

      {activeTab === 0 && (
        <section className="shell-panel" aria-label="Application details" style={{ marginTop: 'var(--space-3)' }}>
          <form onSubmit={handleSubmit}>
            <fieldset>
              <legend>Application details</legend>
              <label>Status<input value={status} onChange={(e) => setStatus(e.target.value)} /></label>
              <label>Stage
                <select value={stage} onChange={(e) => setStage(e.target.value)}>
                  {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label>Purpose<input value={data.purpose || ''} readOnly /></label>
              <label>Description<input value={data.description || ''} readOnly /></label>
              <label>Economic sector<input value={data.economicSector || ''} readOnly /></label>
              <label>Debt capacity<input value={data.debtCapacity ?? ''} readOnly /></label>
              <label>Has guarantor<input value={data.hasGuarantor ? 'Yes' : 'No'} readOnly /></label>
              <label>Has collateral<input value={data.hasCollateral ? 'Yes' : 'No'} readOnly /></label>
              <label>Insider relationship<input value={data.insiderRelationship || ''} readOnly /></label>
              <label>Remarks<input value={data.remarks || ''} readOnly /></label>
              <label>Nominee name<input value={data.nomineeName || ''} readOnly /></label>
              <label>Nominee phone<input value={data.nomineePhone || ''} readOnly /></label>
              <label>Nominee relation<input value={data.nomineeRelation || ''} readOnly /></label>
              <label>Nominee ID<input value={data.nomineeIdNumber || ''} readOnly /></label>
              <label>Bank name<input value={data.bankName || ''} readOnly /></label>
              <label>Bank account name<input value={data.bankAccountName || ''} readOnly /></label>
              <label>Bank account number<input value={data.bankAccountNumber || ''} readOnly /></label>
              <label>MNO provider<input value={data.mnoProvider || ''} readOnly /></label>
              <label>MNO wallet<input value={data.mnoWalletNumber || ''} readOnly /></label>
            </fieldset>
            <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end', marginTop: 'var(--space-3)' }}>
              <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => window.history.back()}>Cancel</ActionButton>
              <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>
                {saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving…</> : 'Save'}
              </ActionButton>
            </div>
          </form>
        </section>
      )}

      {activeTab === 1 && (
        <section className="shell-panel" aria-label="Documents" style={{ marginTop: 'var(--space-3)' }}>
          <p style={{ color: 'var(--color-text-muted)' }}>No documents uploaded.</p>
          <ActionButton type="button" icon={<Save />} className="button-secondary">Upload document</ActionButton>
        </section>
      )}

      {activeTab === 2 && (
        <section className="shell-panel" aria-label="Approval history" style={{ marginTop: 'var(--space-3)' }}>
          <p style={{ color: 'var(--color-text-muted)' }}>No approval history.</p>
        </section>
      )}

      {activeTab === 3 && (
        <section className="shell-panel" aria-label="Notes" style={{ marginTop: 'var(--space-3)' }}>
          <p style={{ color: 'var(--color-text-muted)' }}>No notes.</p>
        </section>
      )}

      {activeTab === 4 && (
        <section className="shell-panel" aria-label="Score history" style={{ marginTop: 'var(--space-3)' }}>
          <p style={{ color: 'var(--color-text-muted)' }}>No score history.</p>
        </section>
      )}

      {activeTab === 5 && (
        <section className="shell-panel" aria-label="Audit history" style={{ marginTop: 'var(--space-3)' }}>
          <p style={{ color: 'var(--color-text-muted)' }}>No audit history.</p>
        </section>
      )}
    </>
  );
}
