import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe,
  Inbox,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  TableColumnsSplit,
  X,
} from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { DetailSections } from '../ui/DetailSections';
import { DialogShell } from '../ui/DialogShell';
import { formatDateTime } from '../ui/format';
import { notify } from '../ui/notify';
import { usePagedRows } from '../ui/Pagination';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { SearchableSelect } from '../ui/SearchableSelect';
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
  currency: string;
  targetType: string;
  status: string;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
};

type ClientOption = {
  id: string;
  fullName: string;
  memberNo?: string | null;
  phone?: string | null;
};

type SavingsOption = {
  id: string;
  clientId?: string;
  accountNumber: string;
  status: string;
};

type LoanOption = {
  id: string;
  clientId?: string;
  accountNumber: string;
  status: string;
};

type OnlineTxType = 'COLLECTION_SAVINGS' | 'COLLECTION_LOAN' | 'DISBURSEMENT_LOAN';

const ALL_COLUMNS = [
  'Creation Date',
  'Phone Number',
  'Transaction Reference ID',
  'External Id',
  'Payment Provider',
  'Transaction Type',
  'Status',
  'Reconciled',
  'Amount (TZS)',
] as const;

const INITIATE_STEPS = [
  'Account Confirmation',
  'Provider Confirmation',
  'Transaction Confirmation',
] as const;

const TX_TYPE_OPTIONS = [
  { value: '', label: 'Select type' },
  { value: 'COLLECTION_SAVINGS', label: 'Collection — Savings' },
  { value: 'COLLECTION_LOAN', label: 'Collection — Loan' },
  { value: 'DISBURSEMENT_LOAN', label: 'Disbursement — Loan' },
] as const;

const PROVIDER_OPTIONS = [
  { value: '', label: 'Select provider' },
  { value: 'MPESA', label: 'MPESA' },
  { value: 'MIX_BY_YAS', label: 'MIX BY YAS' },
  { value: 'AIRTEL', label: 'AIRTEL' },
  { value: 'HALOPESA', label: 'HALOPESA' },
] as const;

function formatAmount(minorUnits: number): string {
  if (!Number.isFinite(minorUnits)) return '—';
  return (minorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function statusPillClass(status: string): string {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'COMPLETED' || normalized === 'POSTED' || normalized === 'SUCCESS') return 'is-active';
  if (normalized === 'PENDING' || normalized === 'PROCESSING' || normalized === 'INITIATED') return 'is-pending';
  if (normalized === 'FAILED' || normalized === 'REJECTED') return 'is-rejected';
  if (normalized === 'CANCELLED') return 'is-closed';
  return 'is-neutral';
}

function txTypeLabel(value: string): string {
  const match = TX_TYPE_OPTIONS.find((item) => item.value === value);
  return match?.label || value;
}

export default function OnlineTransactionsPage() {
  const { navigate } = useRouter();
  const { can } = useAuth();
  const canCreate = can('transactions.create');

  const [rows, setRows] = useState<MobileMoneyTxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [viewingTx, setViewingTx] = useState<MobileMoneyTxRow | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));

  // Wizard modal state
  const [showInitiate, setShowInitiate] = useState(false);
  const [initiateStep, setInitiateStep] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [optionsLoading, setOptionsLoading] = useState(false);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [savingsAccounts, setSavingsAccounts] = useState<SavingsOption[]>([]);
  const [loanAccounts, setLoanAccounts] = useState<LoanOption[]>([]);

  const [clientId, setClientId] = useState('');
  const [txType, setTxType] = useState<OnlineTxType | ''>('');
  const [accountId, setAccountId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [provider, setProvider] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [narration, setNarration] = useState('');

  const controllerRef = useRef<AbortController | null>(null);
  const optionsControllerRef = useRef<AbortController | null>(null);

  const loadTransactions = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<MobileMoneyTxRow[]>('/api/mobile-money/transactions?limit=100', controller.signal);
      if (controller.signal.aborted) return;
      setRows(Array.isArray(data) ? data : []);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Could not load online transactions.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const loadWizardOptions = useCallback(async () => {
    optionsControllerRef.current?.abort();
    const controller = new AbortController();
    optionsControllerRef.current = controller;
    setOptionsLoading(true);
    try {
      const [clientsRes, savingsRes, loansRes] = await Promise.all([
        apiGet<unknown>('/api/clients', controller.signal).catch(() => []),
        apiGet<unknown>('/api/access/savings-accounts', controller.signal).catch(() => []),
        apiGet<unknown>('/api/access/loan-accounts', controller.signal).catch(() => []),
      ]);
      if (controller.signal.aborted) return;
      setClients(Array.isArray(clientsRes) ? clientsRes.filter((item): item is ClientOption => typeof item?.id === 'string' && typeof item?.fullName === 'string') : []);
      setSavingsAccounts(Array.isArray(savingsRes) ? savingsRes.filter((item): item is SavingsOption => typeof item?.id === 'string' && typeof item?.accountNumber === 'string') : []);
      setLoanAccounts(Array.isArray(loansRes) ? loansRes.filter((item): item is LoanOption => typeof item?.id === 'string' && typeof item?.accountNumber === 'string') : []);
    } finally {
      if (!controller.signal.aborted) setOptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTransactions();
    return () => {
      controllerRef.current?.abort();
      optionsControllerRef.current?.abort();
    };
  }, [loadTransactions]);

  const dynamicProviderOptions = useMemo(() => {
    const names = new Set<string>(['MPESA', 'MIX BY YAS', 'AIRTEL', 'HALOPESA']);
    for (const row of rows) {
      if (row.provider) names.add(row.provider);
    }
    return [
      { value: '', label: 'All providers' },
      ...[...names].sort().map((name) => ({ value: name, label: name })),
    ];
  }, [rows]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return rows.filter((row) => {
      if (statusFilter && row.status.toUpperCase() !== statusFilter) return false;
      if (providerFilter && row.provider !== providerFilter) return false;
      const dateOnly = row.createdAt ? row.createdAt.slice(0, 10) : '';
      if (startDate && dateOnly && dateOnly < startDate) return false;
      if (endDate && dateOnly && dateOnly > endDate) return false;
      if (!term) return true;
      return [
        row.internalReference,
        row.providerReference ?? '',
        row.phoneNumber,
        row.provider,
        row.targetType,
        row.status,
      ].some((value) => value.toLocaleLowerCase().includes(term));
    });
  }, [rows, search, statusFilter, providerFilter, startDate, endDate]);

  const { page, pageSize, visibleRows, pagination } = usePagedRows(filteredRows, 'Online transactions', 'online transactions');

  const clientOptions = useMemo(
    () => clients.map((client) => ({
      value: client.id,
      label: client.memberNo ? `${client.fullName} · ${client.memberNo}` : client.fullName,
    })),
    [clients],
  );

  const accountOptions = useMemo(() => {
    if (txType === 'COLLECTION_SAVINGS') {
      const list = clientId ? savingsAccounts.filter((item) => !item.clientId || item.clientId === clientId) : savingsAccounts;
      return list.map((item) => ({ value: item.id, label: `${item.accountNumber} (${item.status})` }));
    }
    if (txType === 'COLLECTION_LOAN' || txType === 'DISBURSEMENT_LOAN') {
      const list = clientId ? loanAccounts.filter((item) => !item.clientId || item.clientId === clientId) : loanAccounts;
      return list.map((item) => ({ value: item.id, label: `${item.accountNumber} (${item.status})` }));
    }
    return [];
  }, [txType, clientId, savingsAccounts, loanAccounts]);

  const selectedClient = useMemo(() => clients.find((item) => item.id === clientId) ?? null, [clients, clientId]);
  const selectedAccountLabel = useMemo(
    () => accountOptions.find((item) => item.value === accountId)?.label ?? accountId,
    [accountOptions, accountId],
  );

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const visibleColumnCount = ALL_COLUMNS.filter(colVisible).length + 1;

  function openInitiate() {
    setFormError(null);
    setInitiateStep(0);
    setShowInitiate(true);
    void loadWizardOptions();
  }

  function closeInitiate() {
    if (submitting) return;
    optionsControllerRef.current?.abort();
    setShowInitiate(false);
    setInitiateStep(0);
    setClientId('');
    setTxType('');
    setAccountId('');
    setAmountText('');
    setProvider('');
    setPhoneNumber('');
    setNarration('');
    setFormError(null);
  }

  function handleSelectClient(nextClientId: string) {
    setClientId(nextClientId);
    setAccountId('');
    const found = clients.find((item) => item.id === nextClientId);
    if (found?.phone && !phoneNumber) {
      setPhoneNumber(found.phone);
    }
  }

  function advanceInitiateStep() {
    setFormError(null);
    const amountMinorUnits = Math.round(Number(amountText.trim()) * 100);
    if (initiateStep === 0) {
      if (!clientId || !txType || !accountId || !Number.isFinite(amountMinorUnits) || amountMinorUnits <= 0) {
        setFormError('Select client, transaction type, account, and enter a positive amount before continuing.');
        return;
      }
    }
    if (initiateStep === 1) {
      if (!provider || !phoneNumber.trim()) {
        setFormError('Choose a payment provider and enter a mobile phone number before continuing.');
        return;
      }
    }
    setInitiateStep((current) => Math.min(current + 1, INITIATE_STEPS.length - 1));
  }

  async function handleSubmit() {
    if (!canCreate) {
      setFormError('Your role does not have permission to initiate online transactions.');
      return;
    }
    const amountMinorUnits = Math.round(Number(amountText.trim()) * 100);
    if (!txType || !accountId || !phoneNumber.trim() || !Number.isFinite(amountMinorUnits) || amountMinorUnits <= 0) {
      setFormError('Complete all required fields before submitting.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      if (txType === 'DISBURSEMENT_LOAN') {
        await apiSend('POST', '/api/mobile-money/disbursements', {
          phoneNumber: phoneNumber.trim(),
          amountMinorUnits,
          loanAccountId: accountId,
          description: narration.trim() || undefined,
        });
      } else {
        await apiSend('POST', '/api/mobile-money/collections', {
          phoneNumber: phoneNumber.trim(),
          amountMinorUnits,
          targetType: txType === 'COLLECTION_SAVINGS' ? 'SAVINGS' : 'LOAN',
          savingsAccountId: txType === 'COLLECTION_SAVINGS' ? accountId : null,
          loanAccountId: txType === 'COLLECTION_LOAN' ? accountId : null,
          description: narration.trim() || undefined,
        });
      }
      notify.success({ title: 'Online transaction initiated', message: 'Request submitted to the payment service.' });
      setSubmitting(false);
      closeInitiate();
      void loadTransactions();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not initiate online transaction.';
      setFormError(message);
      notify.error({ title: 'Submission failed', message });
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <Globe className="loans-title-icon" size={22} aria-hidden="true" />
            Online Transactions
          </h1>
        </div>
        <div className="accounts-heading-actions panel-actions online-transaction-page-actions">
          <ActionButton type="button" icon={<Plus />} className="accounts-outline-action" onClick={openInitiate}>
            Initiate Online Transaction
          </ActionButton>
          <ActionButton
            type="button"
            icon={<RefreshCw />}
            className="accounts-outline-action"
            onClick={() => navigate('/transaction/online-payment-reconciliation')}
          >
            Online Transaction Reconciliation
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="Online transactions">
        <div className="clients-filters accounts-list-filters online-transaction-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                name="search-online-transactions"
                aria-label="Search online transactions"
                value={search}
                placeholder="Search reference, phone, provider"
                onChange={(e) => setSearch(e.target.value)}
              />
            </span>
          </label>
          <PopupSelect
            ariaLabel="Payment transaction status filter"
            label="Payment Transaction Status"
            value={statusFilter}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'FAILED', label: 'Failed' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
            onChange={setStatusFilter}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Payment provider filter"
            label="Payment provider"
            value={providerFilter}
            options={dynamicProviderOptions}
            onChange={setProviderFilter}
            floatingMenu
          />
          <label className="accounts-filter-date" htmlFor="online-transactions-start-date">
            <span>Start Date</span>
            <DatePicker id="online-transactions-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="online-transactions-end-date">
            <span>End Date</span>
            <DatePicker id="online-transactions-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <div className="accounts-filter-actions">
            <ActionButton
              type="button"
              icon={<RotateCcw />}
              className="button-secondary"
              onClick={() => { setSearch(''); setStatusFilter(''); setProviderFilter(''); setStartDate(''); setEndDate(''); }}
            >
              Clear filters
            </ActionButton>
            <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => { void loadTransactions(); }}>
              Refresh
            </ActionButton>
            <button
              type="button"
              className="button-secondary accounts-columns-toggle"
              onClick={() => setShowColumnMenu((v) => !v)}
              aria-label="Show or hide columns"
              title="Columns"
              aria-expanded={showColumnMenu}
              aria-controls="online-transaction-columns"
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="online-transaction-columns">
          {ALL_COLUMNS.map((column) => (
            <label key={column} className="clients-column-option">
              <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
              {column}
            </label>
          ))}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {colVisible('Creation Date') && <th scope="col">Creation Date</th>}
                {colVisible('Phone Number') && <th scope="col">Phone Number</th>}
                {colVisible('Transaction Reference ID') && <th scope="col">Transaction Reference ID</th>}
                {colVisible('External Id') && <th scope="col">External Id</th>}
                {colVisible('Payment Provider') && <th scope="col">Payment Provider</th>}
                {colVisible('Transaction Type') && <th scope="col">Transaction Type</th>}
                {colVisible('Status') && <th scope="col">Status</th>}
                {colVisible('Reconciled') && <th scope="col">Reconciled</th>}
                {colVisible('Amount (TZS)') && <th scope="col" className="loan-money-cell">Amount (TZS)</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={visibleColumnCount}><LoadingState label="Loading online transactions…" /></td></tr>
              ) : forbidden ? (
                <tr><td colSpan={visibleColumnCount}><ForbiddenState message="You do not have access to online transactions." /></td></tr>
              ) : error ? (
                <tr><td colSpan={visibleColumnCount}><ErrorState message={error} onRetry={() => { void loadTransactions(); }} /></td></tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumnCount}>
                    <div className="client-empty-state" role="status">
                      <Inbox size={28} aria-hidden="true" />
                      <span>No data available</span>
                    </div>
                  </td>
                </tr>
              ) : visibleRows.map((row, index) => {
                const isReconciled = row.status.toUpperCase() === 'COMPLETED' && Boolean(row.providerReference);
                return (
                  <tr key={row.id} {...clickableRowProps(() => setViewingTx(row))}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    {colVisible('Creation Date') && <td>{row.createdAt ? formatDateTime(row.createdAt) : '—'}</td>}
                    {colVisible('Phone Number') && <td>{row.phoneNumber || '—'}</td>}
                    {colVisible('Transaction Reference ID') && <td>{row.internalReference || '—'}</td>}
                    {colVisible('External Id') && <td>{row.providerReference || '—'}</td>}
                    {colVisible('Payment Provider') && <td>{row.provider || '—'}</td>}
                    {colVisible('Transaction Type') && <td>{row.targetType || '—'}</td>}
                    {colVisible('Status') && <td><span className={`loan-status-pill ${statusPillClass(row.status)}`}>{row.status}</span></td>}
                    {colVisible('Reconciled') && <td><span className={`loan-status-pill ${isReconciled ? 'is-active' : 'is-neutral'}`}>{isReconciled ? 'Yes' : 'No'}</span></td>}
                    {colVisible('Amount (TZS)') && <td className="loan-money-cell">{formatAmount(row.amountMinorUnits)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      <DialogShell
        title="Online Transaction"
        open={showInitiate}
        onClose={closeInitiate}
        className="online-transaction-dialog"
        footer={(
          <div className="online-wizard-footer">
            <div className="online-wizard-footer-left">
              <ActionButton type="button" icon={<X />} className="button-secondary" disabled={submitting} onClick={closeInitiate}>
                Cancel
              </ActionButton>
              {initiateStep > 0 && (
                <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={submitting} onClick={() => setInitiateStep((step) => Math.max(0, step - 1))}>
                  Back
                </ActionButton>
              )}
            </div>
            <div className="online-wizard-footer-right">
              {initiateStep < INITIATE_STEPS.length - 1 ? (
                <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" onClick={advanceInitiateStep}>
                  Next
                </ActionButton>
              ) : (
                <ActionButton
                  type="button"
                  icon={<Send />}
                  className="button-primary"
                  disabled={submitting || !canCreate}
                  onClick={() => { void handleSubmit(); }}
                >
                  {submitting ? 'Submitting…' : 'Submit'}
                </ActionButton>
              )}
            </div>
          </div>
        )}
      >
        <div className="online-transaction-wizard-body">
          <ol className="online-wizard-stepper" aria-label="Online transaction steps">
            {INITIATE_STEPS.map((label, index) => {
              const state = index < initiateStep ? 'is-complete' : index === initiateStep ? 'is-active' : '';
              return (
                <li key={label} className={`online-wizard-step ${state}`.trim()}>
                  <span className="online-wizard-step-circle" aria-hidden="true">
                    {index < initiateStep ? <Check size={14} /> : index + 1}
                  </span>
                  <span className="online-wizard-step-label">{label}</span>
                  {index < INITIATE_STEPS.length - 1 && <span className="online-wizard-line" aria-hidden="true" />}
                </li>
              );
            })}
          </ol>

          {!canCreate && <p className="transaction-detail-note">Create permission (`transactions.create`) is required to submit online transactions.</p>}

          {initiateStep === 0 && (
            <div className="online-wizard-fields">
              <div className="online-wizard-field">
                <span className="online-wizard-label">Client <span className="required-marker" aria-hidden="true">*</span></span>
                <SearchableSelect
                  aria-label="Client"
                  value={clientId}
                  options={clientOptions}
                  onChange={handleSelectClient}
                  placeholder={optionsLoading ? 'Loading clients…' : 'Search client'}
                  disabled={optionsLoading}
                  emptyMessage="No clients found"
                />
              </div>
              <PopupSelect
                ariaLabel="Transaction Type"
                label="Transaction Type *"
                value={txType}
                options={TX_TYPE_OPTIONS}
                onChange={(value) => { setTxType(value as OnlineTxType | ''); setAccountId(''); }}
                floatingMenu
              />
              <div className="online-wizard-field">
                <span className="online-wizard-label">Account <span className="required-marker" aria-hidden="true">*</span></span>
                <SearchableSelect
                  aria-label="Account"
                  value={accountId}
                  options={accountOptions}
                  onChange={setAccountId}
                  placeholder={!txType ? 'Select transaction type first' : optionsLoading ? 'Loading accounts…' : 'Select account'}
                  disabled={!txType || optionsLoading}
                  emptyMessage="No matching accounts"
                />
              </div>
              <label className="online-wizard-field" htmlFor="online-tx-amount">
                <span className="online-wizard-label">Amount (TZS) <span className="required-marker" aria-hidden="true">*</span></span>
                <input
                  id="online-tx-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                />
              </label>
            </div>
          )}

          {initiateStep === 1 && (
            <div className="online-wizard-fields">
              <PopupSelect
                ariaLabel="Payment Provider"
                label="Payment Provider *"
                value={provider}
                options={PROVIDER_OPTIONS}
                onChange={setProvider}
                floatingMenu
              />
              <label className="online-wizard-field" htmlFor="online-tx-phone">
                <span className="online-wizard-label">Phone Number <span className="required-marker" aria-hidden="true">*</span></span>
                <input
                  id="online-tx-phone"
                  type="tel"
                  placeholder="+2557XXXXXXXX"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </label>
              <label className="online-wizard-field" htmlFor="online-tx-narration">
                <span className="online-wizard-label">Narration / Description</span>
                <textarea
                  id="online-tx-narration"
                  rows={3}
                  placeholder="Optional reference or narration"
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                />
              </label>
            </div>
          )}

          {initiateStep === 2 && (
            <div className="online-wizard-confirm">
              <DetailSections sections={[{
                title: 'Transaction Summary',
                fields: [
                  { label: 'Client', value: selectedClient ? (selectedClient.memberNo ? `${selectedClient.fullName} · ${selectedClient.memberNo}` : selectedClient.fullName) : '—' },
                  { label: 'Transaction Type', value: txTypeLabel(txType) },
                  { label: 'Account', value: selectedAccountLabel || '—' },
                  { label: 'Amount', value: `TZS ${Number(amountText || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                  { label: 'Payment Provider', value: provider || '—' },
                  { label: 'Phone Number', value: phoneNumber || '—' },
                  { label: 'Narration', value: narration.trim() || '—' },
                ],
              }]} />
            </div>
          )}

          {formError && <p className="form-error" role="alert">{formError}</p>}
        </div>
      </DialogShell>

      <RecordDetailModal
        open={viewingTx !== null}
        title={viewingTx ? `Online transaction ${viewingTx.internalReference || ''}` : 'Online transaction details'}
        onClose={() => setViewingTx(null)}
        sections={viewingTx ? [{
          title: 'Transaction details',
          fields: [
            { label: 'Creation date', value: viewingTx.createdAt ? formatDateTime(viewingTx.createdAt) : '—' },
            { label: 'Phone number', value: viewingTx.phoneNumber || '—' },
            { label: 'Internal reference', value: viewingTx.internalReference || '—' },
            { label: 'External reference', value: viewingTx.providerReference || '—' },
            { label: 'Payment provider', value: viewingTx.provider || '—' },
            { label: 'Transaction type', value: viewingTx.targetType || '—' },
            { label: 'Status', value: <span className={`loan-status-pill ${statusPillClass(viewingTx.status)}`}>{viewingTx.status}</span> },
            { label: 'Reconciled', value: viewingTx.status.toUpperCase() === 'COMPLETED' && viewingTx.providerReference ? 'Yes' : 'No' },
            { label: 'Amount (TZS)', value: formatAmount(viewingTx.amountMinorUnits) },
          ],
        }] : []}
      />
    </>
  );
}
