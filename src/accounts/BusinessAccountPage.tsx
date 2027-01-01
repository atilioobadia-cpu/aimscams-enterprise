import { useState } from 'react';
import {
  ArrowDownToLine,
  Inbox,
  Info,
  Plus,
  RotateCcw,
  Save,
  Search,
  TableColumnsSplit,
  Wallet,
  X,
} from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DialogShell } from '../ui/DialogShell';
import { usePagedRows } from '../ui/Pagination';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import '../accounts/loan-applications.css';
import './business-account-page.css';

const collectionColumns = ['Timestamp', 'Transaction Id', 'Status', 'Settlement', 'Type', 'Description', 'Amount (TZS)', 'Actions'] as const;
const quickLoanColumns = ['Timestamp', 'Transaction Id', 'Status', 'Settlement', 'Type', 'Description', 'Amount (TZS)', 'Actions'] as const;
const expenditureColumns = ['Timestamp', 'Transaction ID', 'Status', 'Type', 'Client/Member', 'Description', 'Amount (TZS)', 'Actions'] as const;
const transactionColumns = ['Timestamp', 'Transaction ID', 'Status', 'Type', 'Description', 'Amount (TZS)', 'Actions'] as const;
const invoiceColumns = ['Invoice Date', 'Invoice Id', 'Invoice Number', 'Name', 'Status', 'Duration', 'Created At', 'Invoice Amount (TZS)', 'Discount (TZS)', 'Action'] as const;

type BusinessTab = 'collection' | 'quickloan' | 'expenditure' | 'transactions' | 'feesettings' | 'invoices';

export default function BusinessAccountPage() {
  const [tab, setTab] = useState<BusinessTab>('collection');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleCollectionColumns, setVisibleCollectionColumns] = useState<Set<string>>(() => new Set(collectionColumns));
  const [visibleQuickLoanColumns, setVisibleQuickLoanColumns] = useState<Set<string>>(() => new Set(quickLoanColumns));
  const [visibleExpenditureColumns, setVisibleExpenditureColumns] = useState<Set<string>>(() => new Set(expenditureColumns));
  const [visibleTransactionColumns, setVisibleTransactionColumns] = useState<Set<string>>(() => new Set(transactionColumns));

  const [showAddFundsDialog, setShowAddFundsDialog] = useState(false);
  const [convenienceFee, setConvenienceFee] = useState(true);
  const [fundType, setFundType] = useState('TOP_UP');
  const [provider, setProvider] = useState('');
  const pageLabel = tab === 'collection'
    ? 'Collections and disbursements'
    : tab === 'quickloan'
      ? 'Quick loan transactions'
      : tab === 'expenditure'
        ? 'Expenditure'
        : tab === 'transactions'
          ? 'Transactions'
          : 'Invoices';
  const businessRows: readonly never[] = [];
  const { pagination } = usePagedRows(businessRows, pageLabel, pageLabel.toLowerCase());
  const hasBusinessRows = businessRows.length > 0;

  function toggleColumn(visible: Set<string>, setVisible: (s: Set<string>) => void, column: string) {
    const next = new Set(visible);
    if (next.has(column)) next.delete(column); else next.add(column);
    setVisible(next);
  }

  const colVisible = (visible: Set<string>, name: string) => visible.has(name);

  const tabs: Array<{ value: BusinessTab; label: string }> = [
    { value: 'collection', label: 'Collection and Disbursements' },
    { value: 'quickloan', label: 'Quick Loan' },
    { value: 'expenditure', label: 'Expenditure' },
    { value: 'transactions', label: 'Transactions' },
    { value: 'feesettings', label: 'Fee Settings' },
    { value: 'invoices', label: 'Invoices' },
  ];

  function renderEmptyRow(colSpan: number, message: string) {
    return (
      <tr>
        <td colSpan={colSpan}>
          <div className="client-empty-state" role="status">
            <Inbox size={28} aria-hidden="true" />
            <span>{message}</span>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <>
      <div className="shell-heading loans-page-heading business-account-hero">
        <div className="business-hero-left">
          <span className="business-org-badge" aria-hidden="true">MF</span>
          <div className="business-hero-title-group">
            <h1>Business Account</h1>
            <span className="business-hero-sub">Account ID: —</span>
          </div>
          <div className="business-hero-metrics">
            <div className="business-hero-metric">
              <span className="business-hero-metric-label">Fees Wallet (TZS)</span>
              <span className="business-hero-metric-value">0.00</span>
            </div>
            <div className="business-hero-metric">
              <span className="business-hero-metric-label">Due Amount (TZS)</span>
              <span className="business-hero-metric-value">0.00</span>
            </div>
            <div className="business-hero-metric">
              <span className="business-hero-metric-label">Status</span>
              <span className="loan-status-pill is-neutral">Not connected</span>
            </div>
          </div>
        </div>
        <div className="accounts-heading-actions panel-actions">
          <ActionButton
            type="button"
            icon={<Plus />}
            className="accounts-outline-action"
            onClick={() => setShowAddFundsDialog(true)}
          >
            Add Funds
          </ActionButton>
          <ActionButton
            type="button"
            icon={<ArrowDownToLine />}
            className="accounts-outline-action"
            disabled
            title="Statement download is unavailable until the Business Account API is connected"
          >
            Statement Download
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="Business account">
        <div className="loan-applications-toolbar">
          <PageTabs
            idPrefix="business-account"
            className="loan-applications-tabs"
            ariaLabel="Business account sections"
            options={tabs}
            value={tab}
            onChange={(next) => { setTab(next); setShowColumnMenu(false); setSearch(''); }}
          />
        </div>

        {(tab === 'collection' || tab === 'quickloan') && (
          <>
            <div className="business-account-summary">
              <div className="business-account-summary-card">
                <span className="business-summary-label">Balance</span>
                <span className="business-summary-value">0.00</span>
              </div>
              <div className="business-account-summary-card">
                <span className="business-summary-label">Pending Settlement</span>
                <span className="business-summary-value">0.00</span>
              </div>
            </div>
            <div className="business-info-banner" role="status">
              <Info size={16} aria-hidden="true" />
              <span>Only amounts shown in &ldquo;Pending Settlement&rdquo; are transferred to your bank account in the next settlement cycle once connected.</span>
            </div>
          </>
        )}

        {tab === 'collection' && (
          <>
            <div className="clients-filters accounts-list-filters business-list-filters accounts-compact-filters">
              <label className="clients-search accounts-search">
                <span className="accounts-filter-label">Search</span>
                <span className="clients-search-field">
                  <Search size={16} aria-hidden="true" />
                  <input type="search" aria-label="Search collections and disbursements" value={search} placeholder="Search transactions" onChange={(e) => setSearch(e.target.value)} />
                </span>
              </label>
              <div className="accounts-filter-actions">
                <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
                <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-collection-columns">
                  <TableColumnsSplit size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-collection-columns">
              {collectionColumns.map((column) => (
                <label key={column} className="clients-column-option">
                  <input type="checkbox" checked={visibleCollectionColumns.has(column)} onChange={() => toggleColumn(visibleCollectionColumns, setVisibleCollectionColumns, column)} />
                  {column}
                </label>
              ))}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap table-scroll">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {collectionColumns.map((col) => colVisible(visibleCollectionColumns, col) && (
                      <th key={col} scope="col" className={col === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {renderEmptyRow(Math.max(1, collectionColumns.filter((col) => colVisible(visibleCollectionColumns, col)).length + 1), 'No data available')}
                </tbody>
              </table>
              {hasBusinessRows && pagination}
            </div>
          </>
        )}

        {tab === 'quickloan' && (
          <>
            <div className="clients-filters accounts-list-filters business-list-filters accounts-compact-filters">
              <label className="clients-search accounts-search">
                <span className="accounts-filter-label">Search</span>
                <span className="clients-search-field">
                  <Search size={16} aria-hidden="true" />
                  <input type="search" aria-label="Search quick loan transactions" value={search} placeholder="Search transactions" onChange={(e) => setSearch(e.target.value)} />
                </span>
              </label>
              <div className="accounts-filter-actions">
                <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
                <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-quickloan-columns">
                  <TableColumnsSplit size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-quickloan-columns">
              {quickLoanColumns.map((column) => (
                <label key={column} className="clients-column-option">
                  <input type="checkbox" checked={visibleQuickLoanColumns.has(column)} onChange={() => toggleColumn(visibleQuickLoanColumns, setVisibleQuickLoanColumns, column)} />
                  {column}
                </label>
              ))}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap table-scroll">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {quickLoanColumns.map((col) => colVisible(visibleQuickLoanColumns, col) && (
                      <th key={col} scope="col" className={col === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {renderEmptyRow(Math.max(1, quickLoanColumns.filter((col) => colVisible(visibleQuickLoanColumns, col)).length + 1), 'No data available')}
                </tbody>
              </table>
              {hasBusinessRows && pagination}
            </div>
          </>
        )}

        {tab === 'expenditure' && (
          <>
            <div className="clients-filters accounts-list-filters business-list-filters accounts-compact-filters">
              <label className="business-checkbox-label">
                <input type="checkbox" checked={convenienceFee} onChange={() => setConvenienceFee(!convenienceFee)} />
                Convenience Fee
              </label>
              <label className="clients-search accounts-search">
                <span className="accounts-filter-label">Search</span>
                <span className="clients-search-field">
                  <Search size={16} aria-hidden="true" />
                  <input type="search" aria-label="Search expenditure" value={search} placeholder="Search expenditure" onChange={(e) => setSearch(e.target.value)} />
                </span>
              </label>
              <div className="accounts-filter-actions">
                <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
                <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-expenditure-columns">
                  <TableColumnsSplit size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-expenditure-columns">
              {expenditureColumns.map((column) => (
                <label key={column} className="clients-column-option">
                  <input type="checkbox" checked={visibleExpenditureColumns.has(column)} onChange={() => toggleColumn(visibleExpenditureColumns, setVisibleExpenditureColumns, column)} />
                  {column}
                </label>
              ))}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap table-scroll">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {expenditureColumns.map((col) => colVisible(visibleExpenditureColumns, col) && (
                      <th key={col} scope="col" className={col === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {renderEmptyRow(Math.max(1, expenditureColumns.filter((col) => colVisible(visibleExpenditureColumns, col)).length + 1), 'No data available')}
                </tbody>
              </table>
              {hasBusinessRows && pagination}
            </div>
          </>
        )}

        {tab === 'transactions' && (
          <>
            <div className="clients-filters accounts-list-filters business-list-filters accounts-compact-filters">
              <label className="clients-search accounts-search">
                <span className="accounts-filter-label">Search</span>
                <span className="clients-search-field">
                  <Search size={16} aria-hidden="true" />
                  <input type="search" aria-label="Search business transactions" value={search} placeholder="Search transactions" onChange={(e) => setSearch(e.target.value)} />
                </span>
              </label>
              <div className="accounts-filter-actions">
                <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
                <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-transaction-columns">
                  <TableColumnsSplit size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-transaction-columns">
              {transactionColumns.map((column) => (
                <label key={column} className="clients-column-option">
                  <input type="checkbox" checked={visibleTransactionColumns.has(column)} onChange={() => toggleColumn(visibleTransactionColumns, setVisibleTransactionColumns, column)} />
                  {column}
                </label>
              ))}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap table-scroll">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {transactionColumns.map((col) => colVisible(visibleTransactionColumns, col) && (
                      <th key={col} scope="col" className={col === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {renderEmptyRow(Math.max(1, transactionColumns.filter((col) => colVisible(visibleTransactionColumns, col)).length + 1), 'No data available')}
                </tbody>
              </table>
              {hasBusinessRows && pagination}
            </div>
          </>
        )}

        {tab === 'feesettings' && (
          <div className="business-fee-settings">
            <h3 className="business-fee-settings-heading">
              <Info size={16} aria-hidden="true" />
              Accounting Setting
            </h3>
            <div className="business-fee-card">
              <h4>Settlement Account</h4>
              <p>Settlement account is used for all inward digital transactions.</p>
              <div className="business-fee-grid">
                <span>Settlement Ledger Code<strong>—</strong></span>
                <span>Settlement Ledger Name<strong>—</strong></span>
              </div>
            </div>
            <div className="business-fee-card">
              <h4>Expense Account</h4>
              <p>Transaction charges paid by the institution are recorded under this ledger.</p>
              <div className="business-fee-grid">
                <span>Charge Ledger Code<strong>—</strong></span>
                <span>Charge Ledger Name<strong>—</strong></span>
              </div>
              <ActionButton
                type="button"
                icon={<Wallet />}
                className="accounts-outline-action"
                disabled
                title="Ledger transfer is unavailable until Business Account services are connected"
              >
                Move Fees to System Expense
              </ActionButton>
            </div>
            <div className="business-fee-card">
              <h4>Liability Account</h4>
              <p>Transaction charges paid by the member are recorded under this ledger.</p>
              <div className="business-fee-grid">
                <span>Liability Ledger Code<strong>—</strong></span>
                <span>Liability Ledger Name<strong>—</strong></span>
              </div>
            </div>
          </div>
        )}

        {tab === 'invoices' && (
          <div className="loan-applications-table-wrap table-scroll">
            <table className="loan-applications-table">
              <thead>
                <tr>
                  <th scope="col" className="ui-serial-number">S/N</th>
                  {invoiceColumns.map((col) => (
                    <th key={col} scope="col" className={col.includes('Amount') || col.includes('Discount') ? 'loan-money-cell' : undefined}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renderEmptyRow(Math.max(1, invoiceColumns.length + 1), 'No data available')}
              </tbody>
            </table>
            {hasBusinessRows && pagination}
          </div>
        )}
      </section>

      <DialogShell
        title="Add Funds"
        className="business-account-fund-modal"
        open={showAddFundsDialog}
        onClose={() => setShowAddFundsDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowAddFundsDialog(false)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              icon={<Save />}
              className="button-primary"
              disabled
              title="Adding funds is unavailable until the Business Account API is connected"
            >
              Save
            </ActionButton>
          </>
        )}
      >
        <form className="business-account-fund-form" onSubmit={(event) => event.preventDefault()}>
          <p className="business-account-service-note" role="status">
            Adding funds is unavailable until the Business Account API is connected. This form will not submit or move money.
          </p>
          <fieldset className="business-account-fund-fields">
            <legend>Add funds</legend>
            <PopupSelect
              ariaLabel="Transaction type"
              label="Transaction type *"
              value={fundType}
              options={[
                { value: 'TOP_UP', label: 'Top up' },
                { value: 'DEPOSIT', label: 'Deposit' },
                { value: 'QUICK_LOAN_TOP_UP', label: 'Quick loan top up' },
              ]}
              onChange={setFundType}
              floatingMenu
            />
            <label>
              <span className="required-label-text">Amount <span className="required-marker" aria-hidden="true">*</span></span>
              <input type="number" defaultValue="0" min="1" max="10000000000" required />
            </label>
            <label>
              <span className="required-label-text">Payer <span className="required-marker" aria-hidden="true">*</span></span>
              <input type="text" required />
            </label>
            <PopupSelect
              ariaLabel="Provider"
              label="Provider *"
              value={provider}
              options={[
                { value: '', label: 'Select a provider' },
                { value: 'MPESA', label: 'MPESA' },
                { value: 'MIX_BY_YAS', label: 'MIX BY YAS' },
                { value: 'AIRTEL', label: 'AIRTEL' },
              ]}
              onChange={setProvider}
              floatingMenu
            />
            <label>
              <span>Message</span>
              <textarea rows={3} />
            </label>
          </fieldset>
        </form>
      </DialogShell>
    </>
  );
}
