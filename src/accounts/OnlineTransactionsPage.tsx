import { useState } from 'react';
import { ArrowLeft, ArrowRight, Paperclip, Plus, Search, Send, RefreshCw, RotateCcw } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { TableColumnsSplit } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { DialogShell } from '../ui/DialogShell';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Creation Date', 'Client Name', 'Account Number', 'Transaction Reference ID', 'External Id', 'Payment Provider', 'Transaction Type', 'Status', 'Reconciled', 'Amount (TZS)', 'Actions'] as const;

const reconcileColumns = ['File', 'Statement Dates', 'Provider Name', 'Account', 'Status', 'Uploaded Date', 'Uploaded By'] as const;

export default function OnlineTransactionsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [showInitiate, setShowInitiate] = useState(false);
  const [showReconciliation, setShowReconciliation] = useState(false);
  const [initiateStep, setInitiateStep] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  // Step 1 fields
  const [client, setClient] = useState('');
  const [transactionType, setTransactionType] = useState('');
  const [account, setAccount] = useState('');
  const [amount, setAmount] = useState('');

  // Step 2 fields
  const [sourceAccountType, setSourceAccountType] = useState('');
  const [sourceMnoAccount, setSourceMnoAccount] = useState('');
  const [reconciliationProvider, setReconciliationProvider] = useState('');
  const [reconciliationFrom, setReconciliationFrom] = useState('');
  const [reconciliationTo, setReconciliationTo] = useState('');

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const { pagination } = usePagedRows([], 'Online transactions', 'online transactions');

  function closeInitiate() {
    setShowInitiate(false);
    setInitiateStep(0);
    setClient('');
    setTransactionType('');
    setAccount('');
    setAmount('');
    setSourceAccountType('');
    setSourceMnoAccount('');
    setFormError(null);
  }

  const initiateSections = ['Account confirmation', 'Provider confirmation', 'Transaction confirmation'];

  function advanceInitiateStep() {
    setFormError(null);
    if (initiateStep === 0 && (!client || !transactionType || !account || !amount)) {
      setFormError('Complete the account and transaction details before continuing.');
      return;
    }
    if (initiateStep === 1 && (!sourceAccountType || !sourceMnoAccount)) {
      setFormError('Choose a payment provider and source account before continuing.');
      return;
    }
    setInitiateStep((current) => Math.min(current + 1, initiateSections.length - 1));
  }

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Online transactions</h1>
        </div>
        <div className="panel-actions online-transaction-page-actions">
          <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowInitiate(true)}>Initiate online transaction</ActionButton>
          <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => setShowReconciliation(true)}>Online transaction reconciliation</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Online transactions">
        <div className="clients-filters accounts-list-filters online-transaction-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-online-transactions" aria-label="Search online transactions" value={search} placeholder="Search online transactions" onChange={(e) => setSearch(e.target.value)} /></span>
          </label>
          <PopupSelect ariaLabel="Status filter" label="Status" value={statusFilter} options={[
            { value: '', label: 'All statuses' }, { value: 'PENDING', label: 'Pending' }, { value: 'COMPLETED', label: 'Completed' }, { value: 'FAILED', label: 'Failed' }, { value: 'CANCELLED', label: 'Cancelled' },
          ]} onChange={setStatusFilter} floatingMenu />
          <PopupSelect ariaLabel="Payment provider filter" label="Payment provider" value={providerFilter} options={[{ value: '', label: 'All providers' }]} onChange={setProviderFilter} floatingMenu />
          <label className="accounts-filter-date" htmlFor="online-transactions-start-date"><span>Start date</span>
            <DatePicker id="online-transactions-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="online-transactions-end-date"><span>End date</span>
            <DatePicker id="online-transactions-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <div className="accounts-filter-actions">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setStatusFilter(''); setProviderFilter(''); setStartDate(''); setEndDate(''); }}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="online-transaction-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="online-transaction-columns">
          {ALL_COLUMNS.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {colVisible('Creation Date') && <th scope="col">Creation Date</th>}
                {colVisible('Client Name') && <th scope="col">Client Name</th>}
                {colVisible('Account Number') && <th scope="col">Account Number</th>}
                {colVisible('Transaction Reference ID') && <th scope="col">Transaction Reference ID</th>}
                {colVisible('External Id') && <th scope="col">External Id</th>}
                {colVisible('Payment Provider') && <th scope="col">Payment Provider</th>}
                {colVisible('Transaction Type') && <th scope="col">Transaction Type</th>}
                {colVisible('Status') && <th scope="col">Status</th>}
                {colVisible('Reconciled') && <th scope="col">Reconciled</th>}
                {colVisible('Amount (TZS)') && <th scope="col">Amount (TZS)</th>}
                {colVisible('Actions') && <th scope="col">Actions</th>}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Online transaction records will appear when the online transaction service is connected.</td>
              </tr>
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      {/* Initiate Online Transaction Dialog */}
      <DialogShell
        title="Initiate Online Transaction"
        open={showInitiate}
        onClose={closeInitiate}
        className="online-transaction-dialog"
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={closeInitiate}>Cancel</ActionButton>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={initiateStep === 0} onClick={() => setInitiateStep((step) => Math.max(0, step - 1))}>Back</ActionButton>
            <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={initiateStep === initiateSections.length - 1} onClick={advanceInitiateStep}>Next</ActionButton>
            <ActionButton type="button" icon={<Plus />} className="button-primary" disabled title="Online transaction initiation is unavailable.">Submit transaction</ActionButton>
          </>
        )}
      >
          <div className="online-transaction-wizard-body">
            {initiateStep === 0 && (
              <fieldset className="loan-application-fields online-initiate-fields">
                <legend>Account confirmation</legend>
                <PopupSelect ariaLabel="Client" label="Client *" value={client} options={[{ value: '', label: 'Client options unavailable' }]} onChange={setClient} floatingMenu disabled />
                <PopupSelect ariaLabel="Transaction type" label="Transaction type *" value={transactionType} options={[
                  { value: '', label: 'Select type' }, { value: 'DEPOSIT', label: 'Deposit' }, { value: 'WITHDRAWAL', label: 'Withdrawal' }, { value: 'TRANSFER', label: 'Transfer' },
                ]} onChange={setTransactionType} floatingMenu />
                <PopupSelect ariaLabel="Account" label="Account *" value={account} options={[{ value: '', label: 'Account options unavailable' }]} onChange={setAccount} floatingMenu disabled />
                <label><span className="required-label-text">Amount <span className="required-marker" aria-hidden="true">*</span></span><input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
              </fieldset>
            )}
            {initiateStep === 1 && (
              <fieldset className="loan-application-fields online-initiate-fields">
                <legend>Provider confirmation</legend>
                <PopupSelect ariaLabel="Source account type" label="Source account type *" value={sourceAccountType} options={[
                  { value: '', label: 'Select type' }, { value: 'MNO', label: 'Mobile money' }, { value: 'BANK', label: 'Bank' },
                ]} onChange={setSourceAccountType} floatingMenu />
                <PopupSelect ariaLabel="Source account" label="Source account *" value={sourceMnoAccount} options={[{ value: '', label: 'Provider accounts unavailable' }]} onChange={setSourceMnoAccount} floatingMenu disabled />
              </fieldset>
            )}
            {initiateStep === 2 && (
              <fieldset className="loan-application-fields">
                <legend>Transaction confirmation</legend>
                <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>Submission unavailable.</p>
              </fieldset>
            )}
            {formError && <p className="form-error" role="alert">{formError}</p>}
          </div>
      </DialogShell>

      {/* Online Transaction Reconciliation Dialog */}
      <DialogShell
        title="Online Transaction Reconciliation"
        open={showReconciliation}
        onClose={() => setShowReconciliation(false)}
        className="online-transaction-dialog"
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowReconciliation(false)}>Close</ActionButton>
            <ActionButton type="button" icon={<Send />} className="button-primary" disabled>Submit reconciliation</ActionButton>
          </>
        )}
      >
          <div className="online-transaction-wizard-body online-reconciliation-body">
            <div className="online-reconciliation-fields">
              <PopupSelect className="online-reconciliation-field" ariaLabel="Provider" label="Provider" value={reconciliationProvider} options={[
                { value: '', label: 'Select provider' }, { value: 'MPESA', label: 'MPESA' }, { value: 'MIX_BY_YAS', label: 'MIX BY YAS' }, { value: 'AIRTEL', label: 'AIRTEL' }, { value: 'NMB', label: 'NMB' },
              ]} onChange={setReconciliationProvider} floatingMenu />
              <label className="online-reconciliation-field" htmlFor="reconciliation-from-date"><span>From date</span>
                <DatePicker id="reconciliation-from-date" value={reconciliationFrom} onChange={setReconciliationFrom} />
              </label>
              <label className="online-reconciliation-field" htmlFor="reconciliation-to-date"><span>To date</span>
                <DatePicker id="reconciliation-to-date" value={reconciliationTo} onChange={setReconciliationTo} />
              </label>
              <div className="online-reconciliation-field online-reconciliation-file">
                <span>Statement file</span>
                <div className="online-reconciliation-file-control">
                  <input type="file" id="recon-attach" aria-label="Provider statement file" />
                  <ActionButton type="button" icon={<Paperclip />} className="button-secondary" onClick={() => document.getElementById('recon-attach')?.click()}>Attach statement</ActionButton>
                </div>
              </div>
            </div>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {reconcileColumns.map((col) => (
                      <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={reconcileColumns.length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No statement found here.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
      </DialogShell>
    </>
  );
}
