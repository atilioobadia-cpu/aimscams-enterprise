import { useState } from 'react';
import { ArrowDownToLine, Plus, Save, TableColumnsSplit, Search, RotateCcw, ArrowLeft, Wallet } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';
import '../accounts/loan-applications.css';
import './business-account-page.css';

const collectionColumns = ['Timestamp', 'Transaction Id', 'Status', 'Settlement', 'Type', 'Description', 'Amount (TSh)', 'Actions'] as const;
const quickLoanColumns = ['Timestamp', 'Transaction Id', 'Status', 'Settlement', 'Type', 'Description', 'Amount (TSh)', 'Actions'] as const;
const expenditureColumns = ['Timestamp', 'Transaction ID', 'Status', 'Type', 'Client/Member', 'Description', 'Amount (TSh)', 'Actions'] as const;
const transactionColumns = ['Timestamp', 'Transaction ID', 'Status', 'Type', 'Description', 'Amount (TSh)', 'Actions'] as const;
const invoiceColumns = ['Invoice Date', 'Invoice Id', 'Invoice Number', 'Name', 'Status', 'Duration', 'Created At', 'Invoice Amount (TSh)', 'Discount (TSh)', 'Action'] as const;

export default function BusinessAccountPage() {
  const [tab, setTab] = useState<'collection' | 'quickloan' | 'expenditure' | 'transactions' | 'feesettings' | 'invoices'>('collection');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleCollectionColumns, setVisibleCollectionColumns] = useState<Set<string>>(new Set(collectionColumns));
  const [visibleQuickLoanColumns, setVisibleQuickLoanColumns] = useState<Set<string>>(new Set(quickLoanColumns));
  const [visibleExpenditureColumns, setVisibleExpenditureColumns] = useState<Set<string>>(new Set(expenditureColumns));
  const [visibleTransactionColumns, setVisibleTransactionColumns] = useState<Set<string>>(new Set(transactionColumns));

  const [showAddFundsDialog, setShowAddFundsDialog] = useState(false);
  const [convenienceFee, setConvenienceFee] = useState(true);
  const [fundType, setFundType] = useState('TOP_UP');
  const [provider, setProvider] = useState('');
  const pageLabel = tab === 'collection' ? 'Collections and disbursements' : tab === 'quickloan' ? 'Quick loan transactions' : tab === 'expenditure' ? 'Expenditure' : tab === 'transactions' ? 'Transactions' : 'Invoices';
  const { pagination } = usePagedRows([], pageLabel, pageLabel.toLowerCase());

  function toggleColumn(visible: Set<string>, setVisible: (s: Set<string>) => void, column: string) {
    const next = new Set(visible);
    if (next.has(column)) next.delete(column); else next.add(column);
    setVisible(next);
  }

  const colVisible = (visible: Set<string>, name: string) => visible.has(name);

  const tabs = [
    { key: 'collection' as const, label: 'Collection and Disbursements' },
    { key: 'quickloan' as const, label: 'Quick Loan' },
    { key: 'expenditure' as const, label: 'Expenditure' },
    { key: 'transactions' as const, label: 'Transactions' },
    { key: 'feesettings' as const, label: 'Fee Settings' },
    { key: 'invoices' as const, label: 'Invoices' },
  ];

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Business account</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Business account">
        <div className="shell-panel-header">
          <h2 id="business-account-title">Business Account</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAddFundsDialog(true)}>Add Funds</ActionButton>
            <ActionButton type="button" icon={<ArrowDownToLine />} className="button-secondary" disabled title="Statement download is unavailable until the Business Account API is connected">Statement download</ActionButton>
          </div>
        </div>

        {/* Account info */}
        <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
            <span>Account ID: <strong>—</strong></span>
            <span>Fees wallet (TSh): <strong>—</strong></span>
            <span>Due amount (TSh): <strong>—</strong></span>
            <span>Status: <strong>—</strong></span>
          </div>
          <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-1)' }}>
            The Business Account service is not connected. Account details, balances, settlements, and transaction history will appear here when it is available.
          </div>
          <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>
            Settlement details will appear here when available.
          </div>
        </div>

        {/* Summary cards */}
        <div style={{ display: 'flex', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)' }}>
          <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: 'var(--space-3)', textAlign: 'center', minWidth: '140px', background: 'var(--color-surface-2)' }}>
            <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Balance</div>
            <div style={{ fontWeight: 700 }}>—</div>
          </div>
          <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: 'var(--space-3)', textAlign: 'center', minWidth: '140px', background: 'var(--color-surface-2)' }}>
            <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Pending Settlement</div>
            <div style={{ fontWeight: 700 }}>—</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: '0 var(--space-4)' }}>
          {tabs.map((t) => (
            <button key={t.key} type="button" className={tab === t.key ? 'button-primary' : 'button-secondary'} onClick={() => { setTab(t.key); setShowColumnMenu(false); setSearch(''); }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Collection and Disbursements tab */}
        {tab === 'collection' && (
          <>
            <div className="clients-filters accounts-list-filters">
              <label className="clients-search accounts-search"><span className="visually-hidden">Search collections and disbursements</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search transactions" onChange={(event) => setSearch(event.target.value)} /></span></label>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-collection-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-collection-columns">{collectionColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleCollectionColumns.has(column)} onChange={() => toggleColumn(visibleCollectionColumns, setVisibleCollectionColumns, column)} />{column}</label>)}</ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {collectionColumns.map((col) => (
                      colVisible(visibleCollectionColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={collectionColumns.filter((column) => colVisible(visibleCollectionColumns, column)).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Collections and disbursements will appear when the Business Account service is connected.</td>
                  </tr>
                </tbody>
              </table>
              {pagination}
            </div>
          </>
        )}

        {/* Quick Loan tab */}
        {tab === 'quickloan' && (
          <>
            <div className="clients-filters accounts-list-filters">
              <label className="clients-search accounts-search"><span className="visually-hidden">Search quick loan transactions</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search transactions" onChange={(event) => setSearch(event.target.value)} /></span></label>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-quickloan-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-quickloan-columns">{quickLoanColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleQuickLoanColumns.has(column)} onChange={() => toggleColumn(visibleQuickLoanColumns, setVisibleQuickLoanColumns, column)} />{column}</label>)}</ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {quickLoanColumns.map((col) => (
                      colVisible(visibleQuickLoanColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={quickLoanColumns.filter((column) => colVisible(visibleQuickLoanColumns, column)).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Quick loan transactions will appear when the Business Account service is connected.</td>
                  </tr>
                </tbody>
              </table>
              {pagination}
            </div>
          </>
        )}

        {/* Expenditure tab */}
        {tab === 'expenditure' && (
          <>
            <div className="clients-filters accounts-list-filters">
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <input type="checkbox" checked={convenienceFee} onChange={() => setConvenienceFee(!convenienceFee)} />
                Convenience Fee
              </label>
              <label className="clients-search accounts-search"><span className="visually-hidden">Search expenditure</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search expenditure" onChange={(event) => setSearch(event.target.value)} /></span></label>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-expenditure-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-expenditure-columns">{expenditureColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleExpenditureColumns.has(column)} onChange={() => toggleColumn(visibleExpenditureColumns, setVisibleExpenditureColumns, column)} />{column}</label>)}</ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {expenditureColumns.map((col) => (
                      colVisible(visibleExpenditureColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={expenditureColumns.filter((column) => colVisible(visibleExpenditureColumns, column)).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Expenditure records will appear when the Business Account service is connected.</td>
                  </tr>
                </tbody>
              </table>
              {pagination}
            </div>
          </>
        )}

        {/* Transactions tab */}
        {tab === 'transactions' && (
          <>
            <div className="clients-filters accounts-list-filters">
              <label className="clients-search accounts-search"><span className="visually-hidden">Search business transactions</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search transactions" onChange={(event) => setSearch(event.target.value)} /></span></label>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="business-transaction-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="business-transaction-columns">{transactionColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleTransactionColumns.has(column)} onChange={() => toggleColumn(visibleTransactionColumns, setVisibleTransactionColumns, column)} />{column}</label>)}</ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {transactionColumns.map((col) => (
                      colVisible(visibleTransactionColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={transactionColumns.filter((column) => colVisible(visibleTransactionColumns, column)).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Business account transactions will appear when the service is connected.</td>
                  </tr>
                </tbody>
              </table>
              {pagination}
            </div>
          </>
        )}

        {/* Fee Settings tab */}
        {tab === 'feesettings' && (
          <div style={{ padding: 'var(--space-4)' }}>
            <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-3)' }}>Accounting Setting</h3>
            <div style={{ marginBottom: 'var(--space-3)', padding: 'var(--space-3)', border: '1px solid var(--color-border)' }}>
              <h4 style={{ fontSize: 'var(--font-size-small)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Wakandi Business Account</h4>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-2)' }}>Wakandi Business Account is used for all inwards transactions.</p>
              <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: 'var(--font-size-small)' }}>
                <span>WBA Ledger Code: <strong>—</strong></span>
                <span>WBA Ledger Name: <strong>—</strong></span>
              </div>
            </div>
            <div style={{ marginBottom: 'var(--space-3)', padding: 'var(--space-3)', border: '1px solid var(--color-border)' }}>
              <h4 style={{ fontSize: 'var(--font-size-small)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Expense Account</h4>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-2)' }}>Transaction charges paid by sacco are recorded under this ledger.</p>
              <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-2)' }}>
                <span>Charge Ledger Code: <strong>—</strong></span>
                <span>Charge Ledger Name: <strong>—</strong></span>
              </div>
              <ActionButton type="button" icon={<Wallet />} className="button-secondary" disabled title="Ledger transfer is unavailable until Business Account services are connected">Move fees to system expense</ActionButton>
            </div>
            <div style={{ padding: 'var(--space-3)', border: '1px solid var(--color-border)' }}>
              <h4 style={{ fontSize: 'var(--font-size-small)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Liability Account</h4>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-2)' }}>Transaction charges paid by member are recorded under this ledger.</p>
              <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: 'var(--font-size-small)' }}>
                <span>Liability Ledger Code: <strong>—</strong></span>
                <span>Liability Ledger Name: <strong>—</strong></span>
              </div>
            </div>
          </div>
        )}

        {/* Invoices tab */}
        {tab === 'invoices' && (
          <>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {invoiceColumns.map((col) => (
                      <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={invoiceColumns.length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Invoices will appear when the Business Account service is connected.</td>
                  </tr>
                </tbody>
              </table>
              {pagination}
            </div>
          </>
        )}
      </section>

      <Modal
        title="Add funds"
        open={showAddFundsDialog}
        onClose={() => setShowAddFundsDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowAddFundsDialog(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled title="Adding funds is unavailable until the Business Account API is connected">Add funds</ActionButton>
          </>
        )}
      >
              <p className="business-account-service-note" role="status">Adding funds is unavailable until the Business Account API is connected. This form will not submit or move money.</p>
              <fieldset className="loan-application-fields business-account-fund-fields">
                <legend>Add funds</legend>
                <PopupSelect ariaLabel="Transaction type" label="Transaction type *" value={fundType} options={[
                  { value: 'TOP_UP', label: 'Top up' }, { value: 'DEPOSIT', label: 'Deposit' }, { value: 'QUICK_LOAN_TOP_UP', label: 'Quick loan top up' },
                ]} onChange={setFundType} floatingMenu />
                <label>Amount *<input type="number" defaultValue="0" min="1" max="10000000000" required /></label>
                <label>Payer *<input type="text" required /></label>
                <PopupSelect ariaLabel="Provider" label="Provider *" value={provider} options={[{ value: '', label: 'Select a provider' }, { value: 'MIX_BY_YAS', label: 'MIX BY YAS' }, { value: 'AIRTEL', label: 'AIRTEL' }]} onChange={setProvider} floatingMenu />
                <label>Message<textarea></textarea></label>
              </fieldset>
      </Modal>
    </>
  );
}
