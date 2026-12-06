import { useEffect, useRef, useState } from 'react';
import './client-preview-dialog.css';
import { closeDialogWithMotion } from './ui/dialogMotion';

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
  clientManagerUserId: string | null;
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
  const [accounts, setAccounts] = useState<{ savings: unknown[]; loans: unknown[] }>({ savings: [], loans: [] });
  const [history, setHistory] = useState<unknown[]>([]);
  const [auditEvents, setAuditEvents] = useState<unknown[]>([]);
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

  useEffect(() => {
    if (!client) return;
    const controller = new AbortController();
    if (activeTab === 2) {
      (async () => {
        try {
          const [savingsRes, loansRes] = await Promise.all([
            fetch(`/api/access/savings-accounts?clientId=${clientId}`, { credentials: 'include', signal: controller.signal }),
            fetch(`/api/access/loans?clientId=${clientId}`, { credentials: 'include', signal: controller.signal }),
          ]);
          const savings = savingsRes.ok ? await savingsRes.json() : [];
          const loans = loansRes.ok ? await loansRes.json() : [];
          setAccounts({ savings: Array.isArray(savings) ? savings : [], loans: Array.isArray(loans) ? loans : [] });
        } catch { /* ignore */ }
      })();
    }
    if (activeTab === 10 || activeTab === 11) {
      (async () => {
        try {
          const res = await fetch(`/api/transactions?clientId=${clientId}`, { credentials: 'include', signal: controller.signal });
          if (res.ok) { const data = await res.json(); setHistory(Array.isArray(data) ? data : []); }
        } catch { /* ignore */ }
      })();
    }
    if (activeTab === 9) {
      (async () => {
        try {
          const res = await fetch(`/api/clients/${clientId}/audit-events`, { credentials: 'include', signal: controller.signal });
          if (res.ok) { const data = await res.json(); setAuditEvents(Array.isArray(data) ? data : []); }
        } catch { /* ignore */ }
      })();
    }
    return () => controller.abort();
  }, [activeTab, client, clientId]);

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
                      <dt>Group ID</dt><dd>{client.groupId ?? 'N/A'}</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Contact details</h3>
                    <dl>
                      <dt>Phone number</dt><dd>{client.phone ?? 'N/A'}</dd>
                      <dt>Phone verified</dt><dd>{client.phoneVerified ? 'Yes' : 'No'}</dd>
                      <dt>Email address</dt><dd>{client.email ?? 'N/A'}</dd>
                      <dt>Email verified</dt><dd>{client.emailVerified ? 'Yes' : 'No'}</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Personal details</h3>
                    <dl>
                      <dt>National ID</dt><dd>{client.nationalId ?? 'N/A'}</dd>
                      <dt>KYC status</dt><dd>{client.kycStatus}</dd>
                    </dl>
                  </div>
                </div>
              )}
              {activeTab === 1 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Users</h3>
                    <p>Client manager: {client.clientManagerUserId ?? 'N/A'}</p>
                    <p>No separate user accounts linked to this client.</p>
                  </div>
                </div>
              )}
              {activeTab === 3 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Charges</h3>
                    <p>Loan charges are managed via loan products and displayed on the loan detail page.</p>
                  </div>
                </div>
              )}
              {activeTab === 4 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Residence</h3>
                    <p>No residence data recorded for this client.</p>
                  </div>
                </div>
              )}
              {activeTab === 5 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>KYC</h3>
                    <dl>
                      <dt>KYC status</dt><dd>{client.kycStatus}</dd>
                      <dt>National ID</dt><dd>{client.nationalId ?? 'N/A'}</dd>
                      <dt>Phone verified</dt><dd>{client.phoneVerified ? 'Yes' : 'No'}</dd>
                      <dt>Email verified</dt><dd>{client.emailVerified ? 'Yes' : 'No'}</dd>
                    </dl>
                  </div>
                </div>
              )}
              {activeTab === 6 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Income</h3>
                    <p>No income data recorded for this client.</p>
                  </div>
                </div>
              )}
              {activeTab === 7 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Assets</h3>
                    <p>No asset data recorded for this client.</p>
                  </div>
                </div>
              )}
              {activeTab === 8 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Bank</h3>
                    <p>No bank details recorded for this client.</p>
                  </div>
                </div>
              )}
              {activeTab === 2 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Savings accounts</h3>
                    {accounts.savings.length === 0 ? <p>No savings accounts.</p> : (
                      <ul>{accounts.savings.map((a) => <li key={(a as { id?: string }).id ?? (a as { accountNumber?: string }).accountNumber}>{(a as { accountNumber?: string; status?: string }).accountNumber ?? 'N/A'} - {(a as { accountNumber?: string; status?: string }).status ?? 'N/A'}</li>)}</ul>
                    )}
                  </div>
                  <div className="client-detail-section">
                    <h3>Loan accounts</h3>
                    {accounts.loans.length === 0 ? <p>No loan accounts.</p> : (
                      <ul>{accounts.loans.map((l) => <li key={(l as { id?: string }).id ?? (l as { accountNumber?: string }).accountNumber}>{(l as { accountNumber?: string; status?: string }).accountNumber ?? 'N/A'} - {(l as { accountNumber?: string; status?: string }).status ?? 'N/A'}</li>)}</ul>
                    )}
                  </div>
                </div>
              )}
              {activeTab === 9 && (
                <div className="client-detail-summary">
                  <h3>Verification history</h3>
                  {auditEvents.length === 0 ? <p>No audit events.</p> : (
                    <ul>{auditEvents.map((e) => <li key={(e as { id?: string }).id ?? (e as { action?: string }).action}>{(e as { action?: string; outcome?: string; occurredAt?: string }).action ?? 'N/A'} - {(e as { action?: string; outcome?: string; occurredAt?: string }).outcome ?? 'N/A'} - {new Date((e as { action?: string; outcome?: string; occurredAt?: string }).occurredAt ?? '').toLocaleString()}</li>)}</ul>
                  )}
                </div>
              )}
              {activeTab === 10 && (
                <div className="client-detail-summary">
                  <h3>Statement</h3>
                  {history.length === 0 ? <p>No transactions.</p> : (
                    <ul>{history.map((t) => <li key={(t as { id?: string }).id ?? (t as { number?: string }).number}>{(t as { number?: string; type?: string; status?: string; amountMinorUnits?: number }).number ?? 'N/A'} - {(t as { number?: string; type?: string; status?: string; amountMinorUnits?: number }).type ?? 'N/A'} - {(t as { number?: string; type?: string; status?: string; amountMinorUnits?: number }).status ?? 'N/A'} - {(((t as { number?: string; type?: string; status?: string; amountMinorUnits?: number }).amountMinorUnits ?? 0) / 100).toFixed(2)}</li>)}</ul>
                  )}
                </div>
              )}
              {activeTab === 11 && (
                <div className="client-detail-summary">
                  <h3>History</h3>
                  {history.length === 0 ? <p>No transactions.</p> : (
                    <ul>{history.map((t) => <li key={(t as { id?: string }).id ?? (t as { number?: string }).number}>{(t as { number?: string; type?: string; status?: string }).number ?? 'N/A'} - {(t as { number?: string; type?: string; status?: string }).type ?? 'N/A'} - {(t as { number?: string; type?: string; status?: string }).status ?? 'N/A'}</li>)}</ul>
                  )}
                </div>
              )}
              {activeTab > 0 && activeTab !== 1 && activeTab !== 2 && activeTab !== 3 && activeTab !== 4 && activeTab !== 5 && activeTab !== 6 && activeTab !== 7 && activeTab !== 8 && activeTab !== 9 && activeTab !== 10 && activeTab !== 11 && (
                <p className="client-detail-empty">No data available for this section yet.</p>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
