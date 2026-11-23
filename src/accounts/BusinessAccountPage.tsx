import { useState } from 'react';
import { ArrowDownToLine, Plus, Save, TableColumnsSplit, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import '../accounts/loan-applications.css';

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
            <ActionButton type="button" icon={<ArrowDownToLine />} className="button-secondary">Statement Download</ActionButton>
          </div>
        </div>

        {/* Account info */}
        <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
            <span>Account ID: <strong>101457</strong></span>
            <span>Fees Wallet (TSh): <strong>0.00</strong></span>
            <span>Due Amount (TSh): <strong>4,200.00</strong></span>
            <span>Status: <strong>ACTIVE</strong></span>
          </div>
          <div style={{ color: 'var(--color-warning, #f59e0b)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-1)' }}>
            Your wallet balance is low. Please top up to continue uninterrupted service.
          </div>
          <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>
            Please note that only the amount shown in 'Pending Settlement' will be transferred to your bank account in the next settlement cycle
          </div>
        </div>

        {/* Summary cards */}
        <div style={{ display: 'flex', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)' }}>
          <div style={{ border: '1px solid #777', padding: 'var(--space-3)', textAlign: 'center', minWidth: '120px' }}>
            <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Balance</div>
            <div style={{ fontWeight: 700 }}>0.00</div>
          </div>
          <div style={{ border: '1px solid #777', padding: 'var(--space-3)', textAlign: 'center', minWidth: '120px' }}>
            <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Pending Settlement</div>
            <div style={{ fontWeight: 700 }}>0.00</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: '0 var(--space-4)' }}>
          {tabs.map((t) => (
            <button key={t.key} type="button" className={tab === t.key ? 'button-primary' : 'button-secondary'} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Collection and Disbursements tab */}
        {tab === 'collection' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {collectionColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleCollectionColumns.has(column)} onChange={() => toggleColumn(visibleCollectionColumns, setVisibleCollectionColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {collectionColumns.map((col) => (
                      colVisible(visibleCollectionColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={collectionColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Quick Loan tab */}
        {tab === 'quickloan' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <select defaultValue="Add Filters">
                <option value="Add Filters">Add Filters</option>
              </select>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {quickLoanColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleQuickLoanColumns.has(column)} onChange={() => toggleColumn(visibleQuickLoanColumns, setVisibleQuickLoanColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {quickLoanColumns.map((col) => (
                      colVisible(visibleQuickLoanColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={quickLoanColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Expenditure tab */}
        {tab === 'expenditure' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <input type="checkbox" checked={convenienceFee} onChange={() => setConvenienceFee(!convenienceFee)} />
                Convenience Fee
              </label>
              <label>Search
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {expenditureColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleExpenditureColumns.has(column)} onChange={() => toggleColumn(visibleExpenditureColumns, setVisibleExpenditureColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {expenditureColumns.map((col) => (
                      colVisible(visibleExpenditureColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={expenditureColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Transactions tab */}
        {tab === 'transactions' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <select defaultValue="Add Filters">
                <option value="Add Filters">Add Filters</option>
              </select>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {transactionColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleTransactionColumns.has(column)} onChange={() => toggleColumn(visibleTransactionColumns, setVisibleTransactionColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {transactionColumns.map((col) => (
                      colVisible(visibleTransactionColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={transactionColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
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
                <span>WBA Ledger Code: <strong>1001</strong></span>
                <span>WBA Ledger Name: <strong>Wakandi</strong></span>
              </div>
            </div>
            <div style={{ marginBottom: 'var(--space-3)', padding: 'var(--space-3)', border: '1px solid var(--color-border)' }}>
              <h4 style={{ fontSize: 'var(--font-size-small)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Expense Account</h4>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-2)' }}>Transaction charges paid by sacco are recorded under this ledger.</p>
              <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-2)' }}>
                <span>Charge Ledger Code: <strong>5501</strong></span>
                <span>Charge Ledger Name: <strong>Wakandi Fees</strong></span>
              </div>
              <button type="button" className="button-secondary">MoveWakandiFeesToSystemExpense</button>
            </div>
            <div style={{ padding: 'var(--space-3)', border: '1px solid var(--color-border)' }}>
              <h4 style={{ fontSize: 'var(--font-size-small)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Liability Account</h4>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-2)' }}>Transaction charges paid by member are recorded under this ledger.</p>
              <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: 'var(--font-size-small)' }}>
                <span>Liability Ledger Code: <strong>2002</strong></span>
                <span>Liability Ledger Name: <strong>Wakandi Charges</strong></span>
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
                    {invoiceColumns.map((col) => (
                      <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={invoiceColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {showAddFundsDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Add Funds</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowAddFundsDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Add funds</legend>
                <label>Transaction type
                  <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                    <label><input type="radio" name="txnType" defaultChecked /> Top Up</label>
                    <label><input type="radio" name="txnType" /> Deposit</label>
                    <label><input type="radio" name="txnType" /> QuickLoan Top Up</label>
                  </div>
                </label>
                <label>Amount *<input type="number" defaultValue="0" min="1" max="10000000000" required /></label>
                <label>Payer *<input type="text" required /></label>
                <label>Provider *<select required>
                  <option value="">select a provider</option>
                  <option value="MIX_BY_YAS">MIX BY YAS</option>
                  <option value="AIRTEL">AIRTEL</option>
                </select></label>
                <label>Message<textarea></textarea></label>
              </fieldset>
              <div className="loan-application-actions">
                <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowAddFundsDialog(false)}>Cancel</ActionButton>
                <ActionButton type="button" icon={<Save />} className="button-primary" disabled>Save</ActionButton>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </>
  );
}
