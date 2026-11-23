import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const historyColumns = ['Transaction Id', 'Date', 'Type', 'Account', 'Debit', 'Credit', 'Amount', 'Currency', 'Payment', 'Reference No.', 'Payment Method', 'Status'] as const;
const requestColumns = ['Date', 'Request', 'Status', 'Requester', 'Current Assignee', 'Approved by'] as const;

const categories = [
  { name: 'Client Transaction', description: 'Record transactions related to an individual client.' },
  { name: 'General Ledger', description: 'Record internal entries such as expenses or journal postings.' },
  { name: 'Till Administration', description: 'Manage teller till operations like open, close, and transfer.' },
  { name: 'Bulk Transaction', description: 'Process multiple client transactions in a single operation.' },
];

const clientTransactionTypes = [
  'Shares Deposit', 'Shares Withdrawal', 'Savings Deposit', 'Savings Withdrawal',
  'Loan Repayment', 'Disburse Loan', 'Apply Fee / Penalty', 'Reverse Fee/Penalty',
  'Loan Application Fee', 'Error Correction',
];

export default function TellerPage() {
  const [tab, setTab] = useState<'new' | 'history' | 'requests'>('new');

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
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => setTab(t)}>
              {t === 'new' ? 'New Transaction' : t === 'history' ? 'History' : 'Requests'}
            </button>
          ))}
        </div>

        {tab === 'new' && (
          <div style={{ padding: 'var(--space-3) var(--space-4)' }}>
            <h3 style={{ margin: '0 0 var(--space-3)', color: 'var(--color-text)', fontSize: 'var(--font-size-base)', fontWeight: 600 }}>Choose Category</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-3)' }}>
              {categories.map((cat) => (
                <div key={cat.name} style={{ border: '1px solid #777', padding: 'var(--space-3)', background: 'var(--color-surface-2)' }}>
                  <h4 style={{ margin: '0 0 var(--space-1)', color: 'var(--color-text)', fontSize: 'var(--font-size-base)', fontWeight: 600 }}>{cat.name}</h4>
                  <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{cat.description}</p>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 'var(--space-4)' }}>
              <h4 style={{ margin: '0 0 var(--space-2)', color: 'var(--color-text)', fontSize: 'var(--font-size-small)', fontWeight: 600 }}>Client Transaction Types</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--space-2)' }}>
                {clientTransactionTypes.map((type) => (
                  <button key={type} type="button" className="button-secondary" style={{ textAlign: 'left', padding: 'var(--space-2) var(--space-3)', minHeight: '32px' }}>
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'history' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search loaded transactions
                <input type="search" />
              </label>
              <button type="button" onClick={() => {}}>Clear filters</button>
              <button type="button" className="button-secondary" aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {historyColumns.map((col) => (
                      <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={historyColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No transactions match the filters.</td>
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
              <button type="button" className="button-secondary" aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {requestColumns.map((col) => (
                      <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={requestColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No requests match the filters.</td>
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
    </>
  );
}