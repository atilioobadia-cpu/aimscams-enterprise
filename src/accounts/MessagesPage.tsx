import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const logsColumns = ['Delivery', 'Date', 'Type', 'Recipient', 'Sending Status', 'Message Type', 'Template', 'Credits', 'Company', 'Actions'] as const;
const messagesColumns = ['Name', 'Type', 'Date', 'Template Key', 'Enable / Disable', 'Costing', 'Template Version', 'Actions'] as const;
const segmentsColumns = ['Name', 'Alias', 'Date', 'Enable / Disable', 'Actions'] as const;
const usersColumns = ['Name', 'Phone', 'Email ID', 'Enable / Disable SMS', 'Enable / Disable Email', 'Actions'] as const;

export default function MessagesPage() {
  const [tab, setTab] = useState<'logs' | 'messages' | 'segments' | 'users'>('logs');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleLogsColumns, setVisibleLogsColumns] = useState<Set<string>>(new Set(logsColumns));
  const [visibleMessagesColumns, setVisibleMessagesColumns] = useState<Set<string>>(new Set(messagesColumns));
  const [visibleSegmentsColumns, setVisibleSegmentsColumns] = useState<Set<string>>(new Set(segmentsColumns));
  const [visibleUsersColumns, setVisibleUsersColumns] = useState<Set<string>>(new Set(usersColumns));
  const [showDateDialog, setShowDateDialog] = useState(false);
  const [showRecipientDialog, setShowRecipientDialog] = useState(false);

  const [showCreateTemplateDialog, setShowCreateTemplateDialog] = useState(false);

  function toggleColumn(visible: Set<string>, setVisible: (s: Set<string>) => void, column: string) {
    const next = new Set(visible);
    if (next.has(column)) next.delete(column); else next.add(column);
    setVisible(next);
  }

  const colVisible = (visible: Set<string>, name: string) => visible.has(name);

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Message service</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Message service">
        <div className="shell-panel-header">
          <h2 id="messages-title">Message Service</h2>
          <div className="panel-actions">
            <button type="button" className="button-secondary">Refresh</button>
            <button type="button" className="button-secondary" onClick={() => setShowCreateTemplateDialog(true)}>Create Template</button>
            <button type="button" className="button-secondary">Create Segment</button>
            <button type="button" className="button-secondary">Send Message</button>
            <button type="button" className="button-secondary">Recharge</button>
          </div>
        </div>

        {/* Credits */}
        <div style={{ display: 'flex', gap: 'var(--space-4)', padding: 'var(--space-2) var(--space-4)', fontSize: 'var(--font-size-small)' }}>
          <span>SMS Credits: <strong>0</strong></span>
          <span>Email Credits: <strong>Unlimited</strong></span>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: '0 var(--space-4)' }}>
          {(['logs', 'messages', 'segments', 'users'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => setTab(t)}>
              {t === 'logs' ? 'Logs' : t === 'messages' ? 'Messages' : t === 'segments' ? 'Segments' : 'Users'}
            </button>
          ))}
        </div>

        {/* Logs tab */}
        {tab === 'logs' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <button type="button" className="button-secondary" onClick={() => setShowDateDialog(true)}>Date</button>
              <button type="button" className="button-secondary" onClick={() => setShowRecipientDialog(true)}>Recipient</button>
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
                {logsColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleLogsColumns.has(column)} onChange={() => toggleColumn(visibleLogsColumns, setVisibleLogsColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {logsColumns.map((col) => (
                      colVisible(visibleLogsColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={logsColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Message logs pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 entries</span>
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

        {/* Messages tab */}
        {tab === 'messages' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <button type="button" className="button-secondary">Name</button>
              <button type="button" className="button-secondary">Type</button>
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
                {messagesColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleMessagesColumns.has(column)} onChange={() => toggleColumn(visibleMessagesColumns, setVisibleMessagesColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {messagesColumns.map((col) => (
                      colVisible(visibleMessagesColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={messagesColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Messages pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 entries</span>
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

        {/* Segments tab */}
        {tab === 'segments' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <button type="button" className="button-secondary">Name</button>
              <button type="button" className="button-secondary" onClick={() => setShowDateDialog(true)}>Date</button>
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
                {segmentsColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleSegmentsColumns.has(column)} onChange={() => toggleColumn(visibleSegmentsColumns, setVisibleSegmentsColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {segmentsColumns.map((col) => (
                      colVisible(visibleSegmentsColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={segmentsColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Segments pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 entries</span>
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

        {/* Users tab */}
        {tab === 'users' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <button type="button" className="button-secondary">Name</button>
              <button type="button" className="button-secondary">Phone</button>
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
                {usersColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleUsersColumns.has(column)} onChange={() => toggleColumn(visibleUsersColumns, setVisibleUsersColumns, column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {usersColumns.map((col) => (
                      colVisible(visibleUsersColumns, col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={usersColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Users pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 entries</span>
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

      {/* Create Message Template dialog */}
      {showCreateTemplateDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Create Message Template</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowCreateTemplateDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Template details</legend>
                <label>Select Type *<select required>
                  <option value="">Select Type</option>
                </select></label>
                <label>Name *<input type="text" required /></label>
                <label>Template Key<input type="text" /></label>
              </fieldset>
              <div className="loan-application-actions">
                <button type="button" className="button-secondary" onClick={() => setShowCreateTemplateDialog(false)}>Cancel</button>
                <button type="button" className="button-primary" disabled>Create</button>
              </div>
            </form>
          </div>
        </dialog>
      )}

      {/* Filter by Date dialog */}
      {showDateDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Date</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowDateDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Date filter</legend>
                <label>Condition
                  <select><option value="On">On</option></select>
                </label>
                <label>Value
                  <select><option value="">Select Date</option></select>
                </label>
              </fieldset>
              <div className="loan-application-actions">
                <button type="button" className="button-secondary" disabled>Clear</button>
                <button type="button" className="button-primary" disabled>Apply</button>
              </div>
            </form>
          </div>
        </dialog>
      )}

      {/* Filter by Recipient dialog */}
      {showRecipientDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Recipient</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowRecipientDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Recipient filter</legend>
                <label>Condition
                  <select><option value="Contains">Contains</option></select>
                </label>
                <label>Value
                  <input type="text" placeholder="Enter Recipient" />
                </label>
              </fieldset>
              <div className="loan-application-actions">
                <button type="button" className="button-secondary" disabled>Clear</button>
                <button type="button" className="button-primary" disabled>Apply</button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </>
  );
}