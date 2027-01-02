import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, Check, Inbox, UploadCloud } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { formatDateTime } from '../ui/format';
import { notify } from '../ui/notify';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './transaction-workflow.css';

type MobileMoneyTxRow = {
  id: string;
  provider: string;
  internalReference: string;
  providerReference: string | null;
  phoneNumber: string;
  amountMinorUnits: number;
  status: string;
  createdAt: string;
};

type ReconciliationBatchRow = {
  id: string;
  fileName: string;
  statementDates: string;
  providerName: string;
  account: string;
  status: string;
  matchedCount: number;
  totalCount: number;
  uploadedDate: string;
  uploadedBy: string;
};

const PROVIDER_OPTIONS = [
  { value: '', label: 'Select Provider' },
  { value: 'MPESA', label: 'MPESA' },
  { value: 'MIX_BY_YAS', label: 'MIX BY YAS' },
  { value: 'AIRTEL', label: 'AIRTEL' },
  { value: 'HALOPESA', label: 'HALOPESA' },
] as const;

const RECONCILE_COLUMNS = [
  'File',
  'Statement Dates',
  'Provider Name',
  'Account',
  'Status',
  'Uploaded Date',
  'Uploaded By',
] as const;

function parseStatementCsv(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length <= 1) return lines;
  return lines.slice(1).map((line) => line.split(',')[0]?.replace(/^"|"$/g, '').trim() ?? '').filter(Boolean);
}

export default function OnlineReconciliationPage() {
  const { navigate } = useRouter();
  const { user } = useAuth();

  const [provider, setProvider] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [transactions, setTransactions] = useState<MobileMoneyTxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [batches, setBatches] = useState<ReconciliationBatchRow[]>([]);
  const [viewingBatch, setViewingBatch] = useState<ReconciliationBatchRow | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const loadTransactions = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<MobileMoneyTxRow[]>('/api/mobile-money/transactions?limit=200', controller.signal);
      if (controller.signal.aborted) return;
      setTransactions(Array.isArray(data) ? data : []);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Could not load online transactions for reconciliation.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTransactions();
    return () => controllerRef.current?.abort();
  }, [loadTransactions]);

  async function handleSubmit() {
    if (!provider) {
      notify.error({ title: 'Provider required', message: 'Select a payment provider before submitting reconciliation.' });
      return;
    }
    setSubmitting(true);
    try {
      const inScope = transactions.filter((row) => {
        if (provider && row.provider && row.provider.toUpperCase() !== provider.replace(/_/g, ' ').toUpperCase() && row.provider.toUpperCase() !== provider.toUpperCase()) {
          return false;
        }
        const dateOnly = row.createdAt ? row.createdAt.slice(0, 10) : '';
        if (fromDate && dateOnly && dateOnly < fromDate) return false;
        if (toDate && dateOnly && dateOnly > toDate) return false;
        return true;
      });

      const knownRefs = new Set<string>();
      for (const tx of inScope) {
        if (tx.internalReference) knownRefs.add(tx.internalReference.toUpperCase());
        if (tx.providerReference) knownRefs.add(tx.providerReference.toUpperCase());
      }

      let matchedCount = 0;
      let totalCount = inScope.length;
      if (selectedFile) {
        const text = await selectedFile.text();
        const refs = parseStatementCsv(text);
        totalCount = refs.length;
        matchedCount = refs.filter((ref) => knownRefs.has(ref.toUpperCase())).length;
      } else {
        matchedCount = inScope.filter((tx) => tx.status.toUpperCase() === 'COMPLETED').length;
      }

      const status = totalCount === 0
        ? 'No entries'
        : matchedCount === totalCount
          ? 'Reconciled'
          : matchedCount > 0
            ? 'Partial match'
            : 'Unmatched';

      const batch: ReconciliationBatchRow = {
        id: `${Date.now()}`,
        fileName: selectedFile ? selectedFile.name : `${provider}-summary.csv`,
        statementDates: `${fromDate || 'Any'} → ${toDate || 'Any'}`,
        providerName: provider.replace(/_/g, ' '),
        account: `${matchedCount}/${totalCount} matched`,
        status,
        matchedCount,
        totalCount,
        uploadedDate: new Date().toISOString(),
        uploadedBy: user?.name || 'System User',
      };
      setBatches((prev) => [batch, ...prev]);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      notify.success({ title: 'Reconciliation checked', message: `${matchedCount} of ${totalCount} entries matched.` });
    } catch {
      notify.error({ title: 'Reconciliation failed', message: 'Could not read the statement file.' });
    } finally {
      setSubmitting(false);
    }
  }

  function batchPillClass(status: string): string {
    if (status === 'Reconciled') return 'is-active';
    if (status === 'Partial match') return 'is-pending';
    if (status === 'Unmatched') return 'is-rejected';
    return 'is-neutral';
  }

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <ArrowLeftRight className="loans-title-icon" size={22} aria-hidden="true" />
            Online Transactions Reconciliation
          </h1>
        </div>
        <div className="accounts-heading-actions">
          <ActionButton
            type="button"
            icon={<ArrowLeft />}
            className="accounts-outline-action"
            onClick={() => navigate('/transaction/online-transaction')}
          >
            Back to Online Transactions
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="Online transactions reconciliation">
        <div className="online-recon-toolbar">
          <div className="online-recon-controls">
            <PopupSelect
              ariaLabel="Select Provider"
              value={provider}
              options={PROVIDER_OPTIONS}
              onChange={setProvider}
              floatingMenu
            />
            <label className="accounts-filter-date" htmlFor="online-recon-from-date">
              <span className="visually-hidden">Select From Date</span>
              <DatePicker id="online-recon-from-date" placeholder="Select From Date" value={fromDate} onChange={setFromDate} />
            </label>
            <label className="accounts-filter-date" htmlFor="online-recon-to-date">
              <span className="visually-hidden">Select To Date</span>
              <DatePicker id="online-recon-to-date" placeholder="Select To Date" value={toDate} onChange={setToDate} />
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="online-recon-file-input"
              aria-label="Upload provider statement CSV"
              onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              className="online-recon-upload-btn"
              title={selectedFile ? `Selected: ${selectedFile.name}` : 'Upload provider statement CSV'}
              aria-label="Upload statement file"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadCloud size={18} aria-hidden="true" />
            </button>
            {selectedFile && <span className="online-recon-filename">{selectedFile.name}</span>}
          </div>
          <ActionButton
            type="button"
            icon={<Check />}
            className="button-primary online-recon-submit-btn"
            disabled={submitting || loading || !provider}
            onClick={() => { void handleSubmit(); }}
          >
            {submitting ? 'Checking…' : 'Submit'}
          </ActionButton>
        </div>

        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {RECONCILE_COLUMNS.map((column) => (
                  <th key={column} scope="col">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={RECONCILE_COLUMNS.length + 1}><LoadingState label="Loading reconciliation transactions…" /></td></tr>
              ) : forbidden ? (
                <tr><td colSpan={RECONCILE_COLUMNS.length + 1}><ForbiddenState message="You do not have access to online transaction records." /></td></tr>
              ) : error ? (
                <tr><td colSpan={RECONCILE_COLUMNS.length + 1}><ErrorState message={error} onRetry={() => { void loadTransactions(); }} /></td></tr>
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={RECONCILE_COLUMNS.length + 1}>
                    <div className="client-empty-state" role="status">
                      <Inbox size={28} aria-hidden="true" />
                      <span>No statement found here</span>
                    </div>
                  </td>
                </tr>
              ) : batches.map((row, index) => (
                <tr key={row.id} {...clickableRowProps(() => setViewingBatch(row))}>
                  <td className="ui-serial-number">{index + 1}</td>
                  <td>{row.fileName}</td>
                  <td>{row.statementDates}</td>
                  <td>{row.providerName}</td>
                  <td>{row.account}</td>
                  <td><span className={`loan-status-pill ${batchPillClass(row.status)}`}>{row.status}</span></td>
                  <td>{formatDateTime(row.uploadedDate)}</td>
                  <td>{row.uploadedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <RecordDetailModal
        open={viewingBatch !== null}
        title="Reconciliation batch details"
        onClose={() => setViewingBatch(null)}
        sections={viewingBatch ? [{
          title: 'Batch summary',
          fields: [
            { label: 'File name', value: viewingBatch.fileName },
            { label: 'Provider', value: viewingBatch.providerName },
            { label: 'Statement dates', value: viewingBatch.statementDates },
            { label: 'Matches', value: viewingBatch.account },
            { label: 'Status', value: <span className={`loan-status-pill ${batchPillClass(viewingBatch.status)}`}>{viewingBatch.status}</span> },
            { label: 'Uploaded date', value: formatDateTime(viewingBatch.uploadedDate) },
            { label: 'Uploaded by', value: viewingBatch.uploadedBy },
          ],
        }] : []}
      />
    </>
  );
}
