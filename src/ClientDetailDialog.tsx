import { useEffect, useRef, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import './client-preview-dialog.css';
import { closeDialogWithMotion } from './ui/dialogMotion';
import { DatePicker } from './ui/DatePicker';
import { apiGet } from './api/client';
import { downloadCsv } from './ui/download';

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
  membershipPolicyId: string | null;
  joinedAt: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  clientManagerUserId: string | null;
  branchId: string | null;
  profileJson: string | null;
};

type Props = { clientId: string; onClose: () => void };
type ClientTransaction = {
  id: string;
  number: string;
  type: string;
  status: string;
  amountMinorUnits: number;
  currency: string;
  reference: string;
  narration: string;
  valueDate: string;
};

const tabs = ['Summary', 'Users', 'Accounts', 'Charges', 'Residence', 'KYC', 'Income', 'Assets', 'Bank', 'Verification history', 'Statement', 'History'];

export default function ClientDetailDialog({ clientId, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [accounts, setAccounts] = useState<{ savings: unknown[]; loans: unknown[] }>({ savings: [], loans: [] });
  const [history, setHistory] = useState<unknown[]>([]);
  const [statementRows, setStatementRows] = useState<ClientTransaction[]>([]);
  const [statementStartDate, setStatementStartDate] = useState('');
  const [statementEndDate, setStatementEndDate] = useState('');
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementLoaded, setStatementLoaded] = useState(false);
  const [statementError, setStatementError] = useState<string | null>(null);
  const [auditEvents, setAuditEvents] = useState<unknown[]>([]);
  const [branchName, setBranchName] = useState<string | null>(null);
  const [managerName, setManagerName] = useState<string | null>(null);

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
        if (json.branchId) {
          fetch(`/api/settings/branches/${json.branchId}`, { credentials: 'include', signal: controller.signal })
            .then(r => r.ok ? r.json() : null)
            .then(b => { if (b) setBranchName(b.name ?? b.branchName ?? json.branchId); })
            .catch(() => {});
        }
        if (json.clientManagerUserId) {
          fetch(`/api/settings/users/${json.clientManagerUserId}`, { credentials: 'include', signal: controller.signal })
            .then(r => r.ok ? r.json() : null)
            .then(u => { if (u) setManagerName(u.fullName ?? u.name ?? json.clientManagerUserId); })
            .catch(() => {});
        }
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
    if (activeTab === 11) {
      (async () => {
        try {
          setHistory([]);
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

  async function submitStatement() {
    if (statementStartDate && statementEndDate && statementStartDate > statementEndDate) {
      setStatementRows([]);
      setStatementLoaded(false);
      setStatementError('Start date must be on or before end date.');
      return;
    }

    setStatementLoading(true);
    setStatementLoaded(false);
    setStatementError(null);
    setStatementRows([]);
    const query = new URLSearchParams({ clientId, status: 'POSTED' });
    if (statementStartDate) query.set('fromDate', statementStartDate);
    if (statementEndDate) query.set('toDate', statementEndDate);
    try {
      const pageSize = 500;
      const allRows: ClientTransaction[] = [];
      let skip = 0;
      while (true) {
        query.set('skip', String(skip));
        query.set('take', String(pageSize));
        const page = await apiGet<ClientTransaction[]>(`/api/transactions?${query.toString()}`);
        if (!Array.isArray(page)) throw new Error('The statement response was not a transaction list.');
        allRows.push(...page);
        setStatementRows([...allRows]);
        if (page.length < pageSize) break;
        skip += page.length;
      }
      setStatementRows(allRows);
      setStatementLoaded(true);
    } catch (requestError) {
      setStatementError(requestError instanceof Error ? requestError.message : 'Could not load this statement.');
    } finally {
      setStatementLoading(false);
    }
  }

  function statementAmount(row: ClientTransaction) {
    return `${row.currency} ${(row.amountMinorUnits / 100).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function downloadStatement() {
    const columns = ['Date', 'Transaction Number', 'Type', 'Status', 'Reference', 'Description', 'Amount'];
    const rows = statementRows.map((row) => [row.valueDate, row.number, row.type, row.status, row.reference, row.narration, statementAmount(row)]);
    downloadCsv(`client-${client?.memberNo ?? clientId}-statement.csv`, columns, rows);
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
              {activeTab === 0 && (
                <div className="client-detail-summary">
                  <div className="client-detail-section">
                    <h3>Membership details</h3>
                    <dl>
                      <dt>Member ID</dt><dd>{client.memberNo ?? 'N/A'}</dd>
                      <dt>Client Manager</dt><dd>{managerName ?? client.clientManagerUserId ?? 'N/A'}</dd>
                      <dt>Type</dt><dd>{client.clientType}</dd>
                      <dt>Reference Number</dt><dd>{client.referenceNo}</dd>
                      <dt>Branch Name</dt><dd>{branchName ?? client.branchId ?? 'N/A'}</dd>
                      <dt>Policy</dt><dd>{client.membershipPolicyId ?? 'N/A'}</dd>
                      <dt>Date Of Joining</dt><dd>{client.joinedAt ? new Date(client.joinedAt).toLocaleDateString() : 'N/A'}</dd>
                      <dt>Group Name</dt><dd>{client.groupId ?? 'N/A'}</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Contact information</h3>
                    <dl>
                      <dt>Email Address</dt><dd>{client.email ?? 'N/A'}</dd>
                      <dt>Phone Number</dt><dd>{client.phone ?? 'N/A'}</dd>
                      <dt>Physical Location</dt><dd>N/A</dd>
                      <dt>MNO</dt><dd>N/A</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Personal details</h3>
                    <dl>
                      <dt>Full Name</dt><dd>{client.fullName}</dd>
                      <dt>Gender</dt><dd>N/A</dd>
                      <dt>Age</dt><dd>N/A</dd>
                      <dt>Nationality</dt><dd>N/A</dd>
                      <dt>Date Of Birth</dt><dd>N/A</dd>
                      <dt>Marital Status</dt><dd>N/A</dd>
                      <dt>Father's Name</dt><dd>N/A</dd>
                      <dt>Spouse's Name</dt><dd>N/A</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Identity Number</h3>
                    <dl>
                      <dt>National ID Number</dt><dd>{client.nationalId ?? 'N/A'}</dd>
                      <dt>Tax Number</dt><dd>N/A</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Socio-Economic Data</h3>
                    <dl>
                      <dt>Person with disability (PWD)</dt><dd>N/A</dd>
                      <dt>Number Of Dependents</dt><dd>N/A</dd>
                    </dl>
                  </div>
                  <div className="client-detail-section">
                    <h3>Standing Instructions</h3>
                    <p>No data available</p>
                  </div>
                  <div className="client-detail-section">
                    <h3>Next of Kin</h3>
                    <p>Relationship: N/A</p>
                    <p>Gender: N/A</p>
                    <p>Date Of Birth: N/A</p>
                    <p>Phone: N/A</p>
                    <p>LabelEmail: N/A</p>
                  </div>
                </div>
              )}
              {activeTab === 1 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Users</h3>
                  <table>
                    <thead><tr><th>Full Name</th><th>Email Address</th><th>Country code</th><th>Phone Number</th><th>Role</th></tr></thead>
                    <tbody><tr><td colSpan={5}>No data available</td></tr></tbody>
                  </table>
                </div>
              )}
              {activeTab === 2 && (
                <div className="client-detail-summary client-detail-accounts-panel">
                  <div className="client-detail-section">
                    <h3>Savings accounts</h3>
                    <button type="button">Add saving</button>
                    {accounts.savings.length === 0 ? <p>No accounts found for this client.</p> : (
                      <table>
                        <thead><tr><th>Account Number</th><th>Status</th></tr></thead>
                        <tbody>{accounts.savings.map((a) => <tr key={(a as { id?: string }).id ?? String(Math.random())}><td>{(a as { accountNumber?: string }).accountNumber ?? 'N/A'}</td><td>{(a as { status?: string }).status ?? 'N/A'}</td></tr>)}</tbody>
                      </table>
                    )}
                  </div>
                  <div className="client-detail-section">
                    <h3>Share accounts</h3>
                    <button type="button">Add share</button>
                    <p>No accounts found for this client.</p>
                  </div>
                </div>
              )}
              {activeTab === 3 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Charges</h3>
                  <button type="button">Add Charge</button>
                  <table>
                    <thead><tr><th>Charges Type</th><th>Creation Date</th><th>Due Date</th><th>Outstanding Days</th><th>Amount (TSh)</th><th>Outstanding Amount (TSh)</th><th>Status</th></tr></thead>
                    <tbody><tr><td colSpan={7}>No data available</td></tr></tbody>
                  </table>
                </div>
              )}
              {activeTab === 4 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Residence</h3>
                  <button type="button">Add Residence</button>
                  <table>
                    <thead><tr><th>House Number</th><th>Address Line 1</th><th>Address Line 2</th><th>Address Line 3</th><th>Area / Ward</th><th>District / City</th><th>Region / State</th><th>Country</th><th>Pincode / Zip</th></tr></thead>
                    <tbody><tr><td colSpan={9}>No data available</td></tr></tbody>
                  </table>
                </div>
              )}
              {activeTab === 5 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>KYC</h3>
                  <button type="button">Add KYC Document</button>
                  <button type="button">Approve KYC</button>
                  <table>
                    <thead><tr><th>Document</th><th>Uploaded Date</th><th>Comments</th><th>Document Name</th></tr></thead>
                    <tbody><tr><td colSpan={4}>No data available</td></tr></tbody>
                  </table>
                </div>
              )}
              {activeTab === 6 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Income</h3>
                  <button type="button">Add Income</button>
                  <table>
                    <thead><tr><th>Company Name</th><th>Company Address</th><th>Monthly Income</th><th>Contract Type</th><th>Business Address</th><th>Business Registration Number (Brela)</th><th>Business License Number</th><th>TIN Number</th><th>Business Turn Over (weekly, yearly)</th></tr></thead>
                    <tbody><tr><td colSpan={9}>No data available</td></tr></tbody>
                  </table>
                </div>
              )}
              {activeTab === 7 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Assets</h3>
                  <button type="button">Add Asset</button>
                  <table>
                    <thead><tr><th>Type</th><th>Value</th><th>Location</th><th>Comments / Notes</th></tr></thead>
                    <tbody><tr><td colSpan={4}>No data available</td></tr></tbody>
                  </table>
                </div>
              )}
              {activeTab === 8 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Bank</h3>
                  <button type="button">Add Bank</button>
                  <table>
                    <thead><tr><th>Bank Name</th><th>Account Number</th><th>BIC/Swift Code</th><th>Branch Address</th></tr></thead>
                    <tbody><tr><td colSpan={4}>No data available</td></tr></tbody>
                  </table>
                </div>
              )}
              {activeTab === 9 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Verification history</h3>
                  <table>
                    <thead><tr><th>Date and Time</th><th>Verification Type</th><th>Verification Status</th><th>Verification Identifier</th><th>Performed By</th><th>Reference ID / Source</th><th>Error</th></tr></thead>
                    <tbody>
                      {auditEvents.length === 0 ? <tr><td colSpan={7}>No data available</td></tr> : auditEvents.map((e) => (
                        <tr key={(e as { id?: string }).id ?? (e as { action?: string }).action}><td>{new Date((e as { occurredAt?: string }).occurredAt ?? '').toLocaleString()}</td><td>{(e as { action?: string }).action ?? 'N/A'}</td><td>{(e as { outcome?: string }).outcome ?? 'N/A'}</td><td>{(e as { entityId?: string }).entityId ?? 'N/A'}</td><td>{(e as { actorUserId?: string }).actorUserId ?? 'N/A'}</td><td>{(e as { correlationId?: string }).correlationId ?? 'N/A'}</td><td>{(e as { error?: string }).error ?? 'N/A'}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {activeTab === 10 && (
                <div className="client-detail-summary client-detail-table-panel client-detail-statement-panel">
                  <h3>Statement</h3>
                  <div className="client-detail-statement-filters">
                    <label htmlFor="client-statement-start-date">Start date<DatePicker id="client-statement-start-date" className="client-statement-date-picker" ariaLabel="Statement start date" value={statementStartDate} onChange={setStatementStartDate} /></label>
                    <label htmlFor="client-statement-end-date">End date<DatePicker id="client-statement-end-date" className="client-statement-date-picker" ariaLabel="Statement end date" value={statementEndDate} onChange={setStatementEndDate} /></label>
                    <button type="button" onClick={submitStatement} disabled={statementLoading}>Submit</button>
                    <button type="button" onClick={() => window.print()} disabled={!statementLoaded || statementRows.length === 0}><Printer size={14} aria-hidden="true" />Print</button>
                    <button type="button" onClick={downloadStatement} disabled={!statementLoaded || statementRows.length === 0}><Download size={14} aria-hidden="true" />Download</button>
                  </div>
                  {statementLoading ? <p role="status">Loading statement…</p>
                    : statementError ? <p role="alert">{statementError}</p>
                      : !statementLoaded || statementRows.length === 0 ? <p>No statement data found for selected date range.</p> : (
                    <table>
                      <thead><tr><th>S/N</th><th>Date</th><th>Transaction Number</th><th>Type</th><th>Status</th><th>Reference</th><th>Description</th><th>Amount</th></tr></thead>
                      <tbody>{statementRows.map((row, index) => <tr key={row.id}><td>{index + 1}</td><td>{row.valueDate}</td><td>{row.number}</td><td>{row.type}</td><td>{row.status}</td><td>{row.reference || '—'}</td><td>{row.narration || '—'}</td><td>{statementAmount(row)}</td></tr>)}</tbody>
                    </table>
                  )}
                </div>
              )}
              {activeTab === 11 && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>History</h3>
                  {history.length === 0 ? <p>No history records found.</p> : (
                    <table>
                      <thead><tr><th>Number</th><th>Type</th><th>Status</th></tr></thead>
                      <tbody>{history.map((t) => <tr key={(t as { id?: string }).id ?? (t as { number?: string }).number}><td>{(t as { number?: string }).number ?? 'N/A'}</td><td>{(t as { type?: string }).type ?? 'N/A'}</td><td>{(t as { status?: string }).status ?? 'N/A'}</td></tr>)}</tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
