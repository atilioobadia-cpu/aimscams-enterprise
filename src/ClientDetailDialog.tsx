import { useEffect, useRef, useState } from 'react';
import './client-preview-dialog.css';
import { closeDialogWithMotion } from './ui/dialogMotion';

function maskNationalId(value: string): string {
  if (value.length <= 5) return value;
  const prefix = value.slice(0, 3);
  const suffix = value.slice(-2);
  const stars = '*'.repeat(value.length - 5);
  return `${prefix}${stars}${suffix}`;
}

function maskEmail(value: string): string {
  const atIndex = value.indexOf('@');
  if (atIndex < 0) return maskNationalId(value);
  const local = value.slice(0, atIndex);
  const domain = value.slice(atIndex);
  if (local.length <= 5) return value;
  const prefix = local.slice(0, 3);
  const suffix = local.slice(-2);
  const stars = '*'.repeat(local.length - 5);
  return `${prefix}${stars}${suffix}${domain}`;
}

type ClientDetail = {
  id: string;
  fullName: string;
  clientType: string;
  status: string;
  referenceNo: string;
  phone: string | null;
  email: string | null;
  nationalId: string | null;
  kycStatus: string;
  memberNo: string | null;
  groupId: string | null;
  joinedAt: string;
  phoneVerified: boolean;
  emailVerified: boolean;
};

type Props = { clientId: string; onClose: () => void };

const tabs = ['Summary', 'Users', 'Accounts', 'Charges', 'Residence', 'KYC', 'Income', 'Assets', 'Bank', 'Verification history', 'Statement', 'History'];

export default function ClientDetailDialog({ clientId, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [keyboardFocus, setKeyboardFocus] = useState(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const data = await fetch(`/api/clients/${clientId}`, { credentials: 'include', signal: controller.signal });
        if (!data.ok) throw new Error('Failed');
        const json = await data.json();
        setClient(json);
        setLoading(false);
      } catch {
        if (controller.signal.aborted) return;
        setError('Could not load client details.');
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [clientId]);

  function closePreview() {
    closeDialogWithMotion(dialogRef.current, onClose);
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-detail-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="client-detail-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="client-detail-title">{client?.fullName ?? 'Client details'}</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        {loading && <p role="status">Loading client details…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && client && (
          <>
            <nav className="client-detail-tabs" aria-label="Client detail sections">
              {tabs.map((tab, index) => (
                <button type="button" key={tab} className={activeTab === index ? 'is-active' : ''} aria-pressed={activeTab === index} onClick={() => setActiveTab(index)}>{tab}</button>
              ))}
            </nav>
            <div className="client-detail-content">
              {activeTab === 0 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Membership details</h3>
                    <dl>
                      <dt>Member ID</dt><dd>{client.memberNo ?? 'N/A'}</dd>
                      <dt>Full name</dt><dd>{client.fullName}</dd>
                      <dt>Reference number</dt><dd>{client.referenceNo}</dd>
                      <dt>Status</dt><dd>{client.status}</dd>
                      <dt>Type</dt><dd>{client.clientType}</dd>
                      <dt>Date of joining</dt><dd>{client.joinedAt ? new Date(client.joinedAt).toLocaleDateString() : 'N/A'}</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Contact details</h3>
                    <dl>
                      <dt>Phone number</dt><dd>{client.phone ?? 'N/A'}</dd>
                      <dt>Phone verified</dt><dd>{client.phoneVerified ? 'Yes' : 'No'}</dd>
                      <dt>Email address</dt><dd>{client.email ? maskEmail(client.email) : 'N/A'}</dd>
                      <dt>Email verified</dt><dd>{client.emailVerified ? 'Yes' : 'No'}</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Personal details</h3>
                    <dl>
                      <dt>National ID</dt><dd>{client.nationalId ? maskNationalId(client.nationalId) : 'N/A'}</dd>
                      <dt>KYC status</dt><dd>{client.kycStatus}</dd>
                    </dl>
                  </div>
                </div>
              )}
              {activeTab > 0 && (
                <p className="client-detail-empty">No data available for this section yet.</p>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
