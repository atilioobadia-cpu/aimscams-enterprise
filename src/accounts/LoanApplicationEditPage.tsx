import { useCallback, useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { apiGet, apiGetCached } from '../api/client';
import { Download, Inbox, Pencil } from 'lucide-react';
import { useRouter } from '../routing/router';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { PageTabs } from '../ui/PageTabs';
import { RecordDetailFields } from '../ui/RecordDetailFields';
import { SearchableSelect } from '../ui/SearchableSelect';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { notify } from '../ui/notify';
import { formatDate, formatDateTime } from '../ui/format';
import { formatCurrency, formatInterestMethod } from '../ui/loanFormatters';
import { RecordViewer } from '../ui/record-viewer/RecordViewer';
import type { ViewerItem } from '../ui/record-viewer/types';
import { createLoanViewerItems, type LoanApplicationDocumentRow } from './loanDocumentViewerItems';
import '../settings/branches.css';
import '../accounts/loan-applications.css';
import '../client-preview-dialog.css';

type LoanApplicationDetailView = {
  id: string;
  applicationNumber?: string;
  linkedLoanAccountId?: string | null;
  clientId: string;
  memberName: string;
  memberNo?: string | null;
  productName: string;
  loanOfficerName: string;
  stage: string;
  status: string;
  stageAssigneeId?: string | null;
  stageAssigneeName?: string | null;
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

const TABS = ['Application details', 'Notes', 'Approval history', 'Score history', 'History', 'Documents'];

type LoanApplicationEditPageProps = { applicationId?: string; onClose?: () => void };

export default function LoanApplicationEditPage({ applicationId, onClose }: LoanApplicationEditPageProps) {
  const close = () => { if (onClose) onClose(); else window.history.back(); };
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const { navigate } = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const [data, setData] = useState<LoanApplicationDetailView | null>(null);
  const [status, setStatus] = useState('');
  const [stage, setStage] = useState('');
  const [activeTab, setActiveTab] = useState(1);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [users, setUsers] = useState<any[]>([]);
  const [assignedTo, setAssignedTo] = useState<string>('');

  const [viewedStage, setViewedStage] = useState<number>(0);

  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [documents, setDocuments] = useState<any[]>([]);
  const [applicationDocuments, setApplicationDocuments] = useState<LoanApplicationDocumentRow[]>([]);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [guarantors, setGuarantors] = useState<any[]>([]);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [collaterals, setCollaterals] = useState<any[]>([]);

  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [notes, setNotes] = useState<any[]>([]);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [stageHistory, setStageHistory] = useState<any[]>([]);
  // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [viewerItems, setViewerItems] = useState<ViewerItem[]>([]);
  const [viewerInitialItemId, setViewerInitialItemId] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const loadedAppSectionsRef = useRef<Set<string>>(new Set());
  const loadedAppIdRef = useRef<string | undefined>(undefined);
  if (loadedAppIdRef.current !== applicationId) {
    loadedAppIdRef.current = applicationId;
    loadedAppSectionsRef.current = new Set();
  }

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
      setAssignedTo(d.stageAssigneeId || '');
      const idx = STAGES.indexOf(d.stage);
      setViewedStage(Math.max(idx, 0));
      try {
        const cr = await fetch(`/api/clients/${d.clientId}`, { credentials: 'include', signal: controller.signal });
        if (cr.ok) {
          const c = await cr.json();
          if (c?.memberNo) d.memberNo = c.memberNo;
          setData({ ...d, memberNo: c?.memberNo ?? d.memberNo });
          // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
          let kycDocs: any[] = [];
          try {
            const profile = typeof c?.profileJson === 'string' ? JSON.parse(c.profileJson) : c?.profileJson;
            if (profile && Array.isArray(profile.kycDocuments)) {
              // biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
              kycDocs = profile.kycDocuments.map((doc: any, i: number) => ({
                id: doc.id || `kyc-${i}`,
                documentType: doc.documentType || 'N/A',
                fileName: doc.documentName || 'N/A',
                comments: doc.comments || 'N/A',
                uploadedAt: doc.uploadedDate || null,
              }));
            }
          } catch { /* ignore */ }
          setDocuments(kycDocs);
        }
      } catch { /* ignore */ }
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
    const controller = new AbortController();
    apiGetCached<unknown[]>('/api/settings/users', 60_000, controller.signal)
      .then((u) => { if (!controller.signal.aborted) setUsers(Array.isArray(u) ? u : []); })
      .catch(() => { if (!controller.signal.aborted) setUsers([]); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!applicationId || !data) return;
    const controller = new AbortController();
    const loadOnce = (key: string, url: string, apply: (rows: unknown[]) => void) => {
      if (loadedAppSectionsRef.current.has(key)) return;
      loadedAppSectionsRef.current.add(key);
      fetch(url, { credentials: 'include', signal: controller.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => { if (!controller.signal.aborted) apply(Array.isArray(rows) ? rows : []); })
        .catch(() => { loadedAppSectionsRef.current.delete(key); });
    };
    if (activeTab === 0) {
      loadOnce('guarantors', `/api/access/loan-applications/${applicationId}/guarantors`, setGuarantors);
      loadOnce('collaterals', `/api/access/loan-applications/${applicationId}/collaterals`, setCollaterals);
    } else if (activeTab === 1) {
      loadOnce('notes', `/api/access/loan-applications/${applicationId}/notes`, setNotes);
    } else if (activeTab === 2) {
      loadOnce('stage-history', `/api/access/loan-applications/${applicationId}/stage-history`, setStageHistory);
    } else if (activeTab === 4) {
      loadOnce('audit-events', `/api/access/loan-applications/${applicationId}/audit-events`, setAuditEvents);
    } else if (activeTab === 5) {
      loadOnce('documents', `/api/access/loan-applications/${applicationId}/documents`, (rows) => setApplicationDocuments(rows as LoanApplicationDocumentRow[]));
      loadOnce('collaterals', `/api/access/loan-applications/${applicationId}/collaterals`, setCollaterals);
    }
    return () => controller.abort();
  }, [applicationId, data, activeTab]);

  async function changeApplicationStatus(action: 'approve' | 'reject') {
    if (!applicationId) return;
    const ok = await notify.confirm({
      title: action === 'approve' ? 'Approve this stage?' : 'Reject this application?',
      message: `Loan application ${applicationId}.${action === 'reject' ? ' This cannot be undone.' : ''}`,
      destructive: action === 'reject',
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}/${action}`, {
        method: 'POST',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const fallback = action === 'approve' ? 'Failed to approve.' : 'Failed to reject.';
        const detail = err?.message || (res.status === 403 ? 'You do not have permission for this action.' : res.status === 409 ? 'This application is no longer in a state that allows this action.' : '');
        show(detail || fallback, 'error');
        return;
      }
      await load();
      if (action === 'approve') {
        try {
          const refreshed = await apiGet<LoanApplicationDetailView>("/api/access/loan-applications/" + applicationId);
          show(refreshed.status.trim().toUpperCase() === 'APPROVED'
            ? (refreshed.linkedLoanAccountId ? 'Application approved and loan account created.' : 'Application approved.')
            : 'Review stage approved. Application moved to ' + refreshed.stage + '.', 'success');
        } catch {
          show('Review stage approved. Refresh the application to see its new stage.', 'success');
        }
      } else {
        show('Application rejected.', 'success');
      }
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

  async function handleUploadDocument(file: File) {
    if (!applicationId) return;
    const form = new FormData();
    form.append('file', file);
    form.append('documentType', 'Document');
    form.append('comments', '');
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}/documents/upload`, {
        method: 'POST',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
        body: form,
      });
      if (!res.ok) throw new Error('Upload failed.');
      show('Document uploaded.', 'success');
      await load();
      const docs = await fetch(`/api/access/loan-applications/${applicationId}/documents`, { credentials: 'include' }).then((r) => r.ok ? r.json() : []);
      setApplicationDocuments(Array.isArray(docs) ? docs : []);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  }

  async function downloadDocument(docId: string, fileName: string) {
    if (!applicationId) return;
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}/documents/${docId}/download?intent=download`, { credentials: 'include' });
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  }

  async function downloadCollateralDocument(collateralId: string, fileName: string) {
    if (!applicationId) return;
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}/collaterals/${collateralId}/document/download?intent=download`, { credentials: 'include' });
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  }

  async function downloadApplicationPdf() {
    if (!data) return;
    try {
      const { downloadLoanApplicationPdf } = await import('../ui/downloadLoanApplicationPdf');
      await downloadLoanApplicationPdf(data, documents);
    } catch {
      show('The application PDF could not be created.', 'error');
    }
  }

  function viewDocument(itemId: string) {
    if (!applicationId) return;
    const items = createLoanViewerItems(applicationId, applicationDocuments, collaterals);
    if (items.length === 0) return;
    setViewerItems(items);
    setViewerInitialItemId(itemId);
    setViewerOpen(true);
  }

  function viewCollateralDocument(collateralId: string) {
    const collateral = collaterals.find((item) => item.id === collateralId);
    viewDocument(`collateral-${collateralId}-version-${collateral?.documentVersion ?? 1}`);
  }

  async function handleAddNote() {
    if (!applicationId || !noteDraft.trim()) return;
    try {
      const res = await fetch(`/api/access/loan-applications/${applicationId}/notes`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify({ note: noteDraft }),
      });
      if (!res.ok) throw new Error('Failed to add note.');
      setNoteDraft('');
      const nts = await fetch(`/api/access/loan-applications/${applicationId}/notes`, { credentials: 'include' }).then((r) => r.ok ? r.json() : []);
      setNotes(Array.isArray(nts) ? nts : []);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to add note.', 'error');
    }
  }

  if (forbidden) return <ForbiddenState message="Your role cannot view loan applications." />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (loading) return <LoadingState label="Loading application..." />;
  if (!data) return <ErrorState message="Application not found." />;

  const currentStageIndex = data.status.trim().toUpperCase() === 'APPROVED'
    ? STAGES.length
    : data.status.trim().toUpperCase() === 'REJECTED'
      ? -1
      : STAGES.indexOf(data.stage);
  const display = (v: unknown) => (v == null || v === '' ? 'N/A' : String(v));
  const initials = data.memberName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
  const listedDocuments = [
    ...documents.map((document) => ({ ...document, isStored: false })),
    ...applicationDocuments.map((document) => ({ ...document, isStored: true })),
  ];

  return (
    <>
    <dialog ref={dialogRef} className="client-preview-dialog client-detail-dialog" aria-labelledby="loan-application-detail-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="client-preview-header">
        <h2 id="loan-application-detail-title" title="Loan application">Loan application</h2>
        <button type="button" className="client-preview-close" onClick={close} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        {/* Header card */}
        <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) auto auto', gap: 'var(--space-3)', alignItems: 'center', padding: 'var(--space-2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0 }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--color-surface-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '16px', color: 'var(--color-text-muted)', flexShrink: 0 }}>
                {initials || 'N/A'}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '16px', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{data.memberName}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>
                  {data.memberNo ? <span style={{ color: 'var(--color-blue-strong)' }}>{data.memberNo}</span> : 'N/A'}
                  {data.applicationNumber ? <span> &middot; App #{data.applicationNumber}</span> : null}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', justifyContent: 'center' }}>
              <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Status</div><span className={`loan-status-pill ${data.status.trim().toUpperCase() === 'APPROVED' ? 'is-approved' : data.status.trim().toUpperCase() === 'REJECTED' || data.status.trim().toUpperCase() === 'WITHDRAWN' ? 'is-rejected' : 'is-pending'}`}>{data.status}</span></div>
              <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Product</div><div>{data.productName || 'N/A'}</div></div>
              <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Loan Application Type</div><div>New</div></div>
              <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Loan Officer</div><div>{data.loanOfficerName || 'N/A'}</div></div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end', flexShrink: 0 }}>
              <button type="button" className="client-outline-btn" onClick={() => { if (applicationId) { close(); navigate(`/account/loan-application/edit/${applicationId}`); } }}>
                <Pencil size={14} /> Edit
              </button>
              <button type="button" className="client-outline-btn" onClick={() => void downloadApplicationPdf()}>
                <Download size={14} /> Download
              </button>
            </div>
          </div>
        </div>

        {/* Stepper card */}
        <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)', padding: 'var(--space-3) 0', position: 'relative' }}>
            {STAGES.map((s, i) => {
              const done = currentStageIndex >= 0 && i < currentStageIndex;
              const viewed = i === viewedStage;
              return (
                <button type="button" key={s} onClick={() => setViewedStage(i)} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', cursor: 'pointer', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}>
                  {i > 0 && <div style={{ position: 'absolute', top: '14px', right: '50%', left: '-50%', height: '2px', background: 'var(--color-border)', zIndex: 0 }} />}
                  <div style={{
                    width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: `2px solid ${viewed ? 'var(--color-blue, #006da3)' : done ? '#16a34a' : 'var(--color-border)'}`,
                    background: done ? '#16a34a' : 'var(--color-surface)',
                    color: done ? '#fff' : 'var(--color-text-muted)',
                    fontWeight: 700, fontSize: '12px', zIndex: 1, position: 'relative',
                  }}>
                    {done ? '\u2713' : i + 1}
                  </div>
                  <div style={{ marginTop: '6px', fontSize: 'var(--font-size-small)', textAlign: 'center', fontWeight: viewed ? 700 : 420, color: viewed ? 'var(--color-blue, #006da3)' : 'var(--color-text-muted)' }}>
                    {s}
                  </div>
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', background: 'var(--color-surface-3)', padding: 'var(--space-2)', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            {viewedStage > 0 && (
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Previous step</div>
                <div style={{ fontWeight: 700 }}>{STAGES[viewedStage - 1]}</div>
                <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '4px', fontSize: 'var(--font-size-small)', color: '#fff', background: (currentStageIndex >= 0 && viewedStage - 1 < currentStageIndex) ? '#16a34a' : '#dc2626' }}>
                  {(currentStageIndex >= 0 && viewedStage - 1 < currentStageIndex) ? 'Approved' : 'Pending'}
                </span>
                <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Assigned To {data.stageAssigneeName || data.loanOfficerName || 'N/A'}</div>
              </div>
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Current step</div>
              <div style={{ fontWeight: 700 }}>{STAGES[viewedStage]}</div>
              <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '4px', fontSize: 'var(--font-size-small)', color: '#fff', background: data.status.trim().toUpperCase() === 'APPROVED' ? '#16a34a' : '#dc2626' }}>
                {data.status.trim().toUpperCase() === 'APPROVED' ? 'Approved' : data.status.trim().toUpperCase() === 'REJECTED' ? 'Rejected' : 'Pending'}
              </span>
              <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Assigned To {data.stageAssigneeName || data.loanOfficerName || 'N/A'}</div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Assigned To</div>
              <SearchableSelect aria-label="Assigned reviewer" value={assignedTo} placeholder="Select user" options={users.map((user) => ({ value: user.id, label: user.fullName || user.email || user.id }))} onChange={async (userId) => {
                setAssignedTo(userId);
                if (!applicationId) return;
                try {
                  const res = await fetch(`/api/access/loan-applications/${applicationId}/assign`, {
                    method: 'PUT',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
                    body: JSON.stringify({ userId: userId || null, userName: userId ? (users.find((u) => u.id === userId)?.fullName || users.find((u) => u.id === userId)?.email || null) : null }),
                  });
                  if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err?.message || 'Failed to assign reviewer.');
                  }
                  show(userId ? 'Reviewer assigned.' : 'Reviewer cleared.', 'success');
                  await load();
                } catch (err) {
                  show(err instanceof Error ? err.message : 'Failed to assign reviewer.', 'error');
                }
              }} />
            </div>
          </div>
        </div>

        {/* Review stages table */}
        <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
          <h3>Review stages</h3>
          <div className="client-detail-table-panel">
            <table>
              <thead><tr><th>Stage</th><th>Status</th><th>Assignee</th><th>Action</th></tr></thead>
              <tbody>
                {STAGES.map((s, i) => {
                  if (i !== viewedStage) return null;
                  const done = currentStageIndex >= 0 && i < currentStageIndex;
                  const current = i === currentStageIndex;
                  const previousApproved = i === 0 || (currentStageIndex >= 0 && currentStageIndex > i - 1);
                  return (
                    <tr key={s}>
                      <td>{i + 1}. {s}</td>
                      <td style={{ color: done ? '#16a34a' : current ? 'var(--color-blue, #006da3)' : 'var(--color-text-muted)', fontWeight: done || current ? 700 : 420 }}>{done ? 'Approved' : current ? 'Current step' : 'Pending'}</td>
                      <td>{current || done ? (data.stageAssigneeName || data.loanOfficerName || 'N/A') : 'N/A'}</td>
                      <td>
                        {current && data.status.trim().toUpperCase() === 'PENDING' ? (
                          <>
                            <button type="button" disabled={!previousApproved} onClick={() => { if (previousApproved) void changeApplicationStatus('approve'); }}>Approve</button>
                            {' '}
                            <button type="button" disabled={!previousApproved} onClick={() => { if (previousApproved) void changeApplicationStatus('reject'); }}>Reject</button>
                          </>
                        ) : 'N/A'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stage panel content depends on the selected stage */}
        <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
          <h3>
            {viewedStage === 0 && 'KYC & Documentation'}
            {viewedStage === 1 && 'Guarantor & Collateral'}
            {viewedStage === 2 && 'Credit Verification'}
            {viewedStage === 3 && 'Sanctions & Approval'}
          </h3>
          <div className="client-detail-table-panel">
            {viewedStage === 0 && (
              <>
                <h4 style={{ margin: 'var(--space-2) 0' }}>Documents</h4>
                {listedDocuments.length === 0
                  ? <div className="client-empty-state"><Inbox size={26} aria-hidden="true" /><span>No documents uploaded.</span></div>
                  : <table>
                      <thead><tr><th>Document type</th><th>File name</th><th>Comments</th><th>Uploaded at</th><th>Actions</th></tr></thead>
                      <tbody>
                        {listedDocuments.map((d) => (
                          <tr key={`${d.isStored ? 'stored' : 'profile'}-${d.id}`}>
                            <td>{d.documentType || 'N/A'}</td>
                            <td>{d.fileName || 'N/A'}</td>
                            <td>{d.comments || 'N/A'}</td>
                            <td>{d.uploadedAt ? formatDateTime(d.uploadedAt) : 'N/A'}</td>
                            <td>
                              {d.isStored
                                ? <RowActionsMenu ariaLabel="Document actions" container={dialogRef.current} items={[
                                    { ariaLabel: 'View', label: 'View', onSelect: () => void viewDocument(d.id) },
                                    { ariaLabel: 'Download', label: 'Download', onSelect: () => void downloadDocument(d.id, d.fileName ?? '') },
                                  ]} />
                                : <span style={{ color: 'var(--color-text-muted)' }}>Profile reference only</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                }

              </>
            )}
            {viewedStage === 1 && (
              <>
                <h4 style={{ margin: 'var(--space-2) 0' }}>Guarantors</h4>
                <div className="client-detail-table-panel">
                  <table>
                    <thead><tr><th>Member Name</th><th>Member ID</th><th>Guarantor Type</th><th>Account Number</th><th>Account Type</th><th>Account Name</th><th>Percentage</th><th>Blocked Fund (Amount)</th><th>Blocked Fund (Status)</th><th>Member Relationship</th></tr></thead>
                    <tbody>
                      {guarantors.length === 0 ? <tr><td colSpan={10}><div className="client-empty-state"><Inbox size={26} aria-hidden="true" /><span>No data available</span></div></td></tr> : guarantors.map((g) => (
                        <tr key={g.id}>
                          <td>{g.memberName || 'N/A'}</td>
                          <td>{g.memberId || 'N/A'}</td>
                          <td>{g.guarantorType || 'N/A'}</td>
                          <td>{g.accountNumber || 'N/A'}</td>
                          <td>{g.accountType || 'N/A'}</td>
                          <td>{g.accountName || 'N/A'}</td>
                          <td>{g.percentage ?? 'N/A'}</td>
                          <td>{g.blockedFundAmount != null ? formatCurrency(g.blockedFundAmount) : 'N/A'}</td>
                          <td>{g.blockedFundStatus || 'N/A'}</td>
                          <td>{g.memberRelationship || 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <h4 style={{ margin: 'var(--space-2) 0' }}>Collaterals</h4>
                <div className="client-detail-table-panel">
                  <table>
                    <thead><tr><th>Asset Name</th><th>Type</th><th>Current Valuation (TSh)</th><th>Block Amount (TSh)</th><th>Comment</th><th>Documents</th><th>Actions</th></tr></thead>
                    <tbody>
                      {collaterals.length === 0 ? <tr><td colSpan={7}><div className="client-empty-state"><Inbox size={26} aria-hidden="true" /><span>No data available</span></div></td></tr> : collaterals.map((c) => (
                        <tr key={c.id}>
                          <td>{c.assetName || 'N/A'}</td>
                          <td>{c.type || 'N/A'}</td>
                          <td>{c.currentValuation != null ? formatCurrency(c.currentValuation) : 'N/A'}</td>
                          <td>{c.blockAmount != null ? formatCurrency(c.blockAmount) : 'N/A'}</td>
                          <td>{c.comment || 'N/A'}</td>
                          <td>{c.documentFileName || c.document || 'N/A'}</td>
                          <td>
                            {c.documentFileName ? (
                              <RowActionsMenu ariaLabel="Collateral actions" container={dialogRef.current} items={[
                                { ariaLabel: 'View', label: 'View', onSelect: () => viewCollateralDocument(c.id) },
                                { ariaLabel: 'Download', label: 'Download', onSelect: () => { if (applicationId) void downloadCollateralDocument(c.id, c.documentFileName || c.document || 'document'); } },
                              ]} />
                            ) : <span style={{ color: 'var(--color-text-muted)' }}>No attachment</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {viewedStage === 2 && (
              <table>
                <thead><tr><th>Member Name</th><th>Member Id</th><th>Provider Name</th><th>CRB score</th><th>Last CRB Score Updated On</th><th>Actions</th></tr></thead>
                <tbody><tr>
                  <td>{data.memberName}</td>
                  <td>{data.memberNo || 'N/A'}</td>
                  <td>N/A</td>
                  <td>N/A</td>
                  <td>N/A</td>
                  <td>N/A</td>
                </tr></tbody>
              </table>
            )}
            {viewedStage === 3 && (
              <div style={{ padding: 'var(--space-2)' }}>
                <p style={{ color: 'var(--color-text-muted)' }}>Sanction and approval details. Status: {data.status}</p>
                {data.status.trim().toUpperCase() === 'PENDING' && (
                  <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
                    <button type="button" onClick={() => void changeApplicationStatus('approve')}>Approve</button>
                    <button type="button" onClick={() => void changeApplicationStatus('reject')}>Reject</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <PageTabs
          className="client-detail-tabs"
          ariaLabel="Loan application sections"
          options={TABS.map((label, index) => ({ value: String(index), label }))}
          value={String(activeTab)}
          onChange={(next) => setActiveTab(Number(next))}
        />

        {activeTab === 0 && (
          <div className="client-detail-summary">
            <div className="client-detail-section">
              <h3>Application details</h3>
              <RecordDetailFields fields={[
                { label: 'Purpose', value: display(data.purpose) },
                { label: 'Description', value: display(data.description) },
                { label: 'Economic sector', value: display(data.economicSector) },
                { label: 'Debt capacity', value: data.debtCapacity != null ? formatCurrency(data.debtCapacity) : 'N/A' },
                { label: 'Grace period', value: data.gracePeriod ?? 0 },
                { label: 'Interest method', value: formatInterestMethod(data.interestCalculationMethod) },
                { label: 'Payment destination', value: display(data.paymentDestination) },
                { label: 'Has guarantor', value: data.hasGuarantor ? 'Yes' : 'No' },
                { label: 'Has collateral', value: data.hasCollateral ? 'Yes' : 'No' },
                { label: 'Insider relationship', value: display(data.insiderRelationship) },
                { label: 'Remarks', value: display(data.remarks) },
                { label: 'Created', value: data.createdDate ? formatDate(data.createdDate) : 'N/A' },
              ]} />
              <RecordDetailFields fields={[
                { label: 'Interest rate', value: `${data.interestRate ?? 3.5}% per ${(data.interestRatePeriod || 'Month').toLowerCase()}` },
                { label: 'Tenure', value: `${data.tenure} ${data.tenurePeriod}` },
                { label: 'Installment start', value: data.installmentStartDate ? formatDate(data.installmentStartDate) : 'N/A' },
                { label: 'Disbursement preference', value: display(data.disbursementPreference) },
              ]} />
              <RecordDetailFields fields={[
                { label: 'Bank name', value: display(data.bankName) },
                { label: 'Account name', value: display(data.bankAccountName) },
                { label: 'Account number', value: display(data.bankAccountNumber) },
                { label: 'MNO provider', value: display(data.mnoProvider) },
                { label: 'Wallet number', value: display(data.mnoWalletNumber) },
              ]} />
              <form onSubmit={handleSubmit} style={{ marginTop: 'var(--space-2)' }}>
                <div className="client-detail-form-fields">
                  <label className="client-detail-form-field">
                    <span>Status</span>
                    <input aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} disabled={data.status.trim().toUpperCase() === 'APPROVED'} />
                  </label>
                  <label className="client-detail-form-field">
                    <span>Stage</span>
                    <select aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)} disabled={data.status.trim().toUpperCase() === 'APPROVED'}>
                      {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                </div>
                <div className="client-detail-form-actions">
                  <button type="button" onClick={close} disabled={saving}>Cancel</button>
                  <button type="submit" disabled={saving || data.status.trim().toUpperCase() === 'APPROVED'}>{saving ? 'Saving...' : 'Save'}</button>
                </div>
              </form>
            </div>

            <div className="client-detail-section">
              <h3>Nominee</h3>
              <RecordDetailFields fields={[
                { label: 'Name', value: display(data.nomineeName) },
                { label: 'Phone', value: display(data.nomineePhone) },
                { label: 'Relation', value: display(data.nomineeRelation) },
                { label: 'ID number', value: display(data.nomineeIdNumber) },
                { label: 'Percentage', value: data.nomineePercentage ?? 'N/A' },
              ]} />
            </div>

            <div className="client-detail-section">
              <h3>Bank details</h3>
              <RecordDetailFields fields={[
                { label: 'Bank name', value: display(data.bankName) },
                { label: 'Account name', value: display(data.bankAccountName) },
                { label: 'Account number', value: display(data.bankAccountNumber) },
              ]} />
            </div>
          </div>
        )}

        {activeTab === 1 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Notes</h3>
            <textarea placeholder="Add your notes..." value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} style={{ width: '100%', minHeight: '80px' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-2)' }}>
              <button type="button" onClick={() => void handleAddNote()}>Save note</button>
            </div>
            <div className="client-detail-table-panel" style={{ marginTop: 'var(--space-2)' }}>
              <table>
                <thead><tr><th>Date</th><th>Author</th><th>Note</th></tr></thead>
                <tbody>
                  {notes.length === 0 ? <tr><td colSpan={3}><div className="client-empty-state"><Inbox size={26} aria-hidden="true" /><span>No data available</span></div></td></tr> : notes.map((n) => (
                    <tr key={n.id}>
                      <td>{n.createdAt ? formatDateTime(n.createdAt) : 'N/A'}</td>
                      <td>{n.authorName || 'N/A'}</td>
                      <td>{n.note || 'N/A'}</td>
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
                  {stageHistory.length === 0 ? <tr><td colSpan={6}><div className="client-empty-state"><Inbox size={26} aria-hidden="true" /><span>No approval history</span></div></td></tr> : stageHistory.map((h) => (
                    <tr key={h.id}>
                      <td>{h.occurredAt ? formatDateTime(h.occurredAt) : 'N/A'}</td>
                      <td>{h.stage || 'N/A'}</td>
                      <td><span className={`loan-status-pill ${String(h.decision ?? '').toLowerCase().includes('approve') ? 'is-approved' : String(h.decision ?? '').toLowerCase().includes('reject') ? 'is-rejected' : 'is-pending'}`}>{h.decision || 'N/A'}</span></td>
                      <td>{h.actorName || 'N/A'}</td>
                      <td>{h.note || 'N/A'}</td>
                      <td>{h.score ?? 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 3 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Score history</h3>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Date</th><th>Score</th><th>Source</th></tr></thead>
                <tbody><tr><td colSpan={3}><div className="client-empty-state"><Inbox size={26} aria-hidden="true" /><span>No data available</span></div></td></tr></tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 4 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>History</h3>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Date and time</th><th>Action</th><th>Actor</th><th>Outcome</th></tr></thead>
                <tbody>
                  {auditEvents.length === 0 ? <tr><td colSpan={4}>No audit history.</td></tr> : auditEvents.map((e) => (
                    <tr key={e.id}>
                      <td>{e.occurredAt ? formatDateTime(e.occurredAt) : 'N/A'}</td>
                      <td>{e.action || 'N/A'}</td>
                      <td>{e.targetUserId || 'N/A'}</td>
                      <td>{e.outcome || 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 5 && (
          <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
            <h3>Documents</h3>
            <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.xls,.xlsx,.csv,.tsv,.txt,application/pdf,image/png,image/jpeg,image/gif,image/webp,application/msword,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleUploadDocument(f); e.target.value = ''; }} />
            </div>
            <div className="client-detail-table-panel">
              <table>
                <thead><tr><th>Document type</th><th>File name</th><th>Comments</th><th>Uploaded at</th><th>Actions</th></tr></thead>
                <tbody>
                  {listedDocuments.length === 0
                    ? <tr><td colSpan={5}><div className="client-empty-state"><Inbox size={26} aria-hidden="true" /><span>No documents uploaded</span></div></td></tr>
                    : listedDocuments.map((d) => (
                    <tr key={`${d.isStored ? 'stored' : 'profile'}-${d.id}`}>
                      <td>{d.documentType || 'N/A'}</td>
                      <td>{d.fileName || 'N/A'}</td>
                      <td>{d.comments || 'N/A'}</td>
                      <td>{d.uploadedAt ? formatDateTime(d.uploadedAt) : 'N/A'}</td>
                      <td>
                        {d.isStored
                          ? <RowActionsMenu ariaLabel="Document actions" container={dialogRef.current} items={[
                              { ariaLabel: 'View', label: 'View', onSelect: () => void viewDocument(d.id) },
                              { ariaLabel: 'Download', label: 'Download', onSelect: () => void downloadDocument(d.id, d.fileName ?? '') },
                            ]} />
                          : <span style={{ color: 'var(--color-text-muted)' }}>Profile reference only</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </dialog>
    {viewerOpen && (
      <RecordViewer
        items={viewerItems}
        initialItemId={viewerInitialItemId}
        onClose={() => setViewerOpen(false)}
      />
    )}
    </>
  );
}

