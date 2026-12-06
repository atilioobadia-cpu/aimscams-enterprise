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
  joinedAt: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  clientManagerUserId: string | null;
  branchId: string | null;
  profileJson: string | null;
};

type Props = { clientId: string; onClose: () => void };

const tabs = ['Summary', 'Users', 'Accounts', 'Charges', 'Residence', 'KYC', 'Income', 'Assets', 'Bank', 'Verification history', 'Statement', 'History'];

function parseProfile(json: string | null): Record<string, unknown> {
  if (!json) return {};
  try { return JSON.parse(json); } catch { return {}; }
}

export default function ClientDetailDialog({ clientId, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [accounts, setAccounts] = useState<{ savings: unknown[]; loans: unknown[] }>({ savings: [], loans: [] });
  const [history, setHistory] = useState<unknown[]>([]);
  const [auditEvents, setAuditEvents] = useState<unknown[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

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
            fetch(`/api/access/savings-accounts`, { credentials: 'include', signal: controller.signal }),
            fetch(`/api/loans?clientId=${clientId}`, { credentials: 'include', signal: controller.signal }),
          ]);
          const savings = savingsRes.ok ? await savingsRes.json() : [];
          const loans = loansRes.ok ? await loansRes.json() : [];
          setAccounts({ savings: Array.isArray(savings) ? savings : [], loans: Array.isArray(loans) ? loans : [] });
        } catch { /* ignore */ }
      })();
    }
    if (activeTab === 9 || activeTab === 10 || activeTab === 11) {
      (async () => {
        try {
          const res = await fetch(`/api/transactions?clientId=${clientId}`, { credentials: 'include', signal: controller.signal });
          if (res.ok) { const data = await res.json(); setHistory(Array.isArray(data) ? data : []); }
        } catch { /* ignore */ }
      })();
    }
    if (activeTab === 8) {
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

  async function saveProfile(section: string, data: Record<string, string>) {
    if (!client) return;
    setSaving(true);
    const profile = parseProfile(client.profileJson);
    profile[section] = JSON.stringify(data);
    try {
      const res = await fetch(`/api/clients/${clientId}/profile`, {
        method: 'PUT', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(JSON.stringify(profile)),
      });
      if (res.ok) {
        const updated = await res.json();
        setClient(updated);
        setShowForm(false);
        setFormData({});
      }
    } finally { setSaving(false); }
  }

  const profile = parseProfile(client?.profileJson ?? null);

  function renderTabContent() {
    if (!client) return null;
    switch (activeTab) {
      case 0: // Summary
        return (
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
                <dt>Client manager</dt><dd>{client.clientManagerUserId ?? 'N/A'}</dd>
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
        );
      case 1: // Users
        return (
          <div className="client-detail-summary">
            <div className="client-detail-section">
              <h3>Users</h3>
              <p>Client manager: {client.clientManagerUserId ?? 'N/A'}</p>
              <p>No separate user accounts linked to this client.</p>
            </div>
          </div>
        );
      case 2: // Accounts
        return (
          <div className="client-detail-summary">
            <div className="client-detail-section">
              <h3>Savings accounts</h3>
              {accounts.savings.length === 0 ? <p>No savings accounts.</p> : (
                <ul>{accounts.savings.map((a) => <li key={(a as { id?: string }).id ?? (a as { accountNumber?: string }).accountNumber}>{(a as { accountNumber?: string }).accountNumber ?? 'N/A'} - {(a as { status?: string }).status ?? 'N/A'}</li>)}</ul>
              )}
            </div>
            <div className="client-detail-section">
              <h3>Loan accounts</h3>
              {accounts.loans.length === 0 ? <p>No loan accounts.</p> : (
                <ul>{accounts.loans.map((l) => <li key={(l as { id?: string }).id ?? (l as { accountNumber?: string }).accountNumber}>{(l as { accountNumber?: string }).accountNumber ?? 'N/A'} - {(l as { status?: string }).status ?? 'N/A'}</li>)}</ul>
              )}
            </div>
          </div>
        );
      case 3: // Charges
        return (
          <div className="client-detail-summary">
            <div className="client-detail-section">
              <h3>Charges</h3>
              <p>Loan charges are managed via loan products and displayed on the loan detail page.</p>
            </div>
          </div>
        );
      case 4: // Residence
        return renderProfileSection('Residence', 'residence', [
          { key: 'houseNumber', label: 'House Number' },
          { key: 'addressLine1', label: 'Address Line 1' },
          { key: 'addressLine2', label: 'Address Line 2' },
          { key: 'addressLine3', label: 'Address Line 3' },
          { key: 'areaWard', label: 'Area / Ward' },
          { key: 'districtCity', label: 'District / City' },
          { key: 'regionState', label: 'Region / State' },
          { key: 'country', label: 'Country' },
          { key: 'pincode', label: 'Pincode / Zip' },
        ]);
      case 5: // KYC
        return (
          <div className="client-detail-summary">
            <div className="client-detail-section">
              <h3>KYC</h3>
              <dl>
                <dt>KYC status</dt><dd>{client.kycStatus}</dd>
                <dt>National ID</dt><dd>{client.nationalId ?? 'N/A'}</dd>
                <dt>Phone verified</dt><dd>{client.phoneVerified ? 'Yes' : 'No'}</dd>
                <dt>Email verified</dt><dd>{client.emailVerified ? 'Yes' : 'No'}</dd>
              </dl>
              <p style={{ marginTop: '0.5rem', color: '#666' }}>Document upload and approval require backend support.</p>
            </div>
          </div>
        );
      case 6: // Income
        return renderProfileSection('Income', 'income', [
          { key: 'companyName', label: 'Company Name' },
          { key: 'companyAddress', label: 'Company Address' },
          { key: 'monthlyIncome', label: 'Monthly Income' },
          { key: 'contractType', label: 'Contract Type' },
          { key: 'businessAddress', label: 'Business Address' },
          { key: 'businessRegNumber', label: 'Business Registration Number (Brela)' },
          { key: 'businessLicenseNumber', label: 'Business License Number' },
          { key: 'tinNumber', label: 'TIN Number' },
          { key: 'businessTurnover', label: 'Business Turn Over (weekly, yearly)' },
        ]);
      case 7: // Assets
        return renderProfileSection('Assets', 'assets', [
          { key: 'type', label: 'Type' },
          { key: 'value', label: 'Value' },
          { key: 'location', label: 'Location' },
          { key: 'comments', label: 'Comments / Notes' },
        ]);
      case 8: // Bank
        return renderProfileSection('Bank', 'bank', [
          { key: 'bankName', label: 'Bank Name' },
          { key: 'accountNumber', label: 'Account Number' },
          { key: 'bicSwift', label: 'BIC/Swift Code' },
          { key: 'branchAddress', label: 'Branch Address' },
        ]);
      case 9: // Verification history
        return (
          <div className="client-detail-summary">
            <h3>Verification history</h3>
            {auditEvents.length === 0 ? <p>No audit events.</p> : (
              <ul>{auditEvents.map((e) => <li key={(e as { id?: string }).id ?? (e as { action?: string }).action}>{(e as { action?: string }).action ?? 'N/A'} - {(e as { outcome?: string }).outcome ?? 'N/A'} - {new Date((e as { occurredAt?: string }).occurredAt ?? '').toLocaleString()}</li>)}</ul>
            )}
          </div>
        );
      case 10: // Statement
        return (
          <div className="client-detail-summary">
            <h3>Statement</h3>
            {history.length === 0 ? <p>No transactions.</p> : (
              <ul>{history.map((t) => <li key={(t as { id?: string }).id ?? (t as { number?: string }).number}>{(t as { number?: string }).number ?? 'N/A'} - {(t as { type?: string }).type ?? 'N/A'} - {(t as { status?: string }).status ?? 'N/A'} - {(((t as { amountMinorUnits?: number }).amountMinorUnits ?? 0) / 100).toFixed(2)}</li>)}</ul>
            )}
          </div>
        );
      case 11: // History
        return (
          <div className="client-detail-summary">
            <h3>History</h3>
            {history.length === 0 ? <p>No transactions.</p> : (
              <ul>{history.map((t) => <li key={(t as { id?: string }).id ?? (t as { number?: string }).number}>{(t as { number?: string }).number ?? 'N/A'} - {(t as { type?: string }).type ?? 'N/A'} - {(t as { status?: string }).status ?? 'N/A'}</li>)}</ul>
            )}
          </div>
        );
      default:
        return <p>No data available for this section yet.</p>;
    }
  }

  function renderProfileSection(title: string, section: string, fields: { key: string; label: string }[]) {
    const data = profile[section] ? JSON.parse(String(profile[section])) : {};
    return (
      <div className="client-detail-summary">
        <div className="client-detail-section">
          <h3>{title}</h3>
          <dl>
            {fields.map(f => (
              <dt key={f.key}>{f.label}</dt>
            ))}
            {Object.keys(data).length === 0 && <p>No {title.toLowerCase()} data recorded for this client.</p>}
            {Object.entries(data).map(([k, v]) => (
              <dd key={k}>{String(v)}</dd>
            ))}
          </dl>
          <button type="button" onClick={() => { setFormData(data); setShowForm(true); }}>Add {title}</button>
        </div>
        {showForm && (
          <div className="client-detail-section">
            <h4>Add {title}</h4>
            {fields.map(f => (
              <label key={f.key}>{f.label}<input value={formData[f.key] ?? ''} onChange={e => setFormData({ ...formData, [f.key]: e.target.value })} /></label>
            ))}
            <button type="button" onClick={() => saveProfile(section, formData)} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            <button type="button" onClick={() => { setShowForm(false); setFormData({}); }}>Cancel</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <dialog ref={dialogRef} className="client-preview-dialog client-detail-dialog" aria-labelledby="client-detail-title"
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
              {renderTabContent()}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
