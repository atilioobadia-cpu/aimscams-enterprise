import { useState } from 'react';
import { TableColumnsSplit, Users, BookOpen, Wallet, Layers, ArrowDownToLine, ArrowUpFromLine, PiggyBank, Banknote, Receipt, Undo2, FileText, Settings, ArrowLeftRight, DollarSign, Package } from 'lucide-react';
import '../accounts/loan-applications.css';
import '../accounts/teller.css';
import SharesDepositDialog from './SharesDepositDialog';

const historyColumns = ['Transaction Id', 'Date', 'Type', 'Account', 'Debit', 'Credit', 'Amount', 'Currency', 'Payment', 'Reference No.', 'Payment Method', 'Status'] as const;
const requestColumns = ['Date', 'Request', 'Status', 'Requester', 'Current Assignee', 'Approved by'] as const;

const categoryIcons: Record<string, React.ComponentType<{ size?: number }>> = {
  'Client Transaction': Users,
  'General Ledger': BookOpen,
  'Till Administration': Wallet,
  'Bulk Transaction': Layers,
};

const typeIcons: Record<string, React.ComponentType<{ size?: number }>> = {
  'Shares Deposit': ArrowDownToLine,
  'Shares Withdrawal': ArrowUpFromLine,
  'Savings Deposit': PiggyBank,
  'Savings Withdrawal': ArrowUpFromLine,
  'Loan Repayment': Banknote,
  'Disburse Loan': DollarSign,
  'Apply Fee / Penalty': Receipt,
  'Reverse Fee/Penalty': Undo2,
  'Loan Application Fee': FileText,
  'Error Correction': Settings,
  'Journal Entry': BookOpen,
  'Expense Posting': ArrowUpFromLine,
  'Income Posting': ArrowDownToLine,
  'Fee Application': Receipt,
  'Penalty Application': Receipt,
  'Reversal': Undo2,
  'Adjustment': Settings,
  'Correction': Settings,
  'Till Opening': Wallet,
  'Till Closing': Wallet,
  'Till Transfer': ArrowLeftRight,
  'Cash Deposit': ArrowDownToLine,
  'Cash Withdrawal': ArrowUpFromLine,
  'Bulk Savings Deposit': Package,
  'Bulk Loan Repayment': Package,
};

const categories = [
  { name: 'Client Transaction', description: 'Record transactions related to an individual client.', types: ['Shares Deposit', 'Shares Withdrawal', 'Savings Deposit', 'Savings Withdrawal', 'Loan Repayment', 'Disburse Loan', 'Apply Fee / Penalty', 'Reverse Fee/Penalty', 'Loan Application Fee', 'Error Correction'] },
  { name: 'General Ledger', description: 'Record internal entries such as expenses or journal postings.', types: ['Journal Entry', 'Expense Posting', 'Income Posting', 'Fee Application', 'Penalty Application', 'Reversal', 'Adjustment', 'Correction'] },
  { name: 'Till Administration', description: 'Manage teller till operations like open, close, and transfer.', types: ['Till Opening', 'Till Closing', 'Till Transfer', 'Cash Deposit', 'Cash Withdrawal'] },
  { name: 'Bulk Transaction', description: 'Process multiple client transactions in a single operation.', types: ['Bulk Savings Deposit', 'Bulk Loan Repayment'] },
];

export default function TellerPage() {
  const [tab, setTab] = useState<'new' | 'history' | 'requests'>('new');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [showSharesDeposit, setShowSharesDeposit] = useState(false);
  const [showHistoryColumns, setShowHistoryColumns] = useState(false);
  const [showRequestColumns, setShowRequestColumns] = useState(false);
  const [visibleHistoryColumns, setVisibleHistoryColumns] = useState<Set<string>>(new Set(historyColumns));
  const [visibleRequestColumns, setVisibleRequestColumns] = useState<Set<string>>(new Set(requestColumns));

  const expanded = categories.find((c) => c.name === expandedCategory);

  function toggleHistoryColumn(column: string) {
    setVisibleHistoryColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function toggleRequestColumn(column: string) {
    setVisibleRequestColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const historyColVisible = (name: string) => visibleHistoryColumns.has(name);
  const requestColVisible = (name: string) => visibleRequestColumns.has(name);

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Teller transactions</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Teller transactions">
        <div className="shell-panel-header">
          <h2 id="teller-title">Teller transactions</h2>
          <div className="panel-actions">
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: 'var(--space-3) var(--space-4)' }}>
          {(['new', 'history', 'requests'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => { setTab(t); setExpandedCategory(null); setSelectedType(null); }}>
              {t === 'new' ? 'New Transaction' : t === 'history' ? 'History' : 'Requests'}
            </button>
          ))}
        </div>

        {tab === 'new' && (
          <div style={{ padding: 'var(--space-3) var(--space-4)' }}>
            {!expandedCategory ? (
              <>
                <h3 style={{ margin: '0 0 var(--space-3)', color: 'var(--color-text)', fontSize: 'var(--font-size-base)', fontWeight: 600 }}>Choose Category</h3>
                <div className="teller-categories">
                  {categories.map((cat) => {
                    const Icon = categoryIcons[cat.name];
                    return (
                      <button key={cat.name} type="button" className="teller-category" onClick={() => setExpandedCategory(cat.name)}>
                        {Icon && <Icon size={24} />}
                        <span className="teller-category-name">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="teller-back-bar">
                  <button type="button" className="button-secondary" onClick={() => { setExpandedCategory(null); setSelectedType(null); }}>Back to categories</button>
                  <h3>{expanded?.name}</h3>
                </div>
                {!selectedType ? (
                  <div className="teller-types">
                    {expanded?.types.map((type) => {
                      const Icon = typeIcons[type];
                      return (
                        <button key={type} type="button" className="teller-type" onClick={() => {
                          if (type === 'Shares Deposit') {
                            setShowSharesDeposit(true);
                          } else {
                            setSelectedType(type);
                          }
                        }}>
                          {Icon && <Icon size={20} />}
                          <span className="teller-type-name">{type}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="teller-form-placeholder">
                    <h4>{selectedType}</h4>
                    <p>Transaction form for {selectedType} will be available when backend is connected.</p>
                    <button type="button" className="button-secondary" onClick={() => setSelectedType(null)}>Back to types</button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'history' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search loaded transactions
                <input type="search" />
              </label>
              <button type="button" onClick={() => {}}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowHistoryColumns((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showHistoryColumns && (
              <div className="clients-column-menu">
                {historyColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleHistoryColumns.has(column)} onChange={() => toggleHistoryColumn(column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {historyColumns.map((col) => (
                      historyColVisible(col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={historyColumns.filter(historyColVisible).length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No transactions match the filters.</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Teller history pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 transactions</span>
                </div>
                <div className="ui-pagination-controls">
                  <button type="button" aria-label="Previous page" disabled>Previous</button>
                  <span>Page 1 of 1</span>
                  <button type="button" aria-label="Next page" disabled>Next</button>
                </div>
              </nav>
            </div>
          </>
        )}

        {tab === 'requests' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search loaded requests
                <input type="search" />
              </label>
              <button type="button" onClick={() => {}}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowRequestColumns((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showRequestColumns && (
              <div className="clients-column-menu">
                {requestColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleRequestColumns.has(column)} onChange={() => toggleRequestColumn(column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {requestColumns.map((col) => (
                      requestColVisible(col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={requestColumns.filter(requestColVisible).length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No requests match the filters.</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Teller requests pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 requests</span>
                </div>
                <div className="ui-pagination-controls">
                  <button type="button" aria-label="Previous page" disabled>Previous</button>
                  <span>Page 1 of 1</span>
                  <button type="button" aria-label="Next page" disabled>Next</button>
                </div>
              </nav>
            </div>
          </>
        )}
      </section>
      {showSharesDeposit && <SharesDepositDialog onClose={() => setShowSharesDeposit(false)} />}
    </>
  );
}