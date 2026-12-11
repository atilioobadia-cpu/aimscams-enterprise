import { useState } from 'react';
import { ArrowLeft, FileText, Plus, RotateCcw, Send, TableColumnsSplit, Users, Wallet, RefreshCw, Search } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { Modal } from '../ui/Modal';
import { usePagedRows } from '../ui/Pagination';
import { PopupSelect } from '../ui/PopupSelect';
import { PageTabs } from '../ui/PageTabs';
import '../accounts/loan-applications.css';
import './messages-page.css';

const columnsByTab = {
  logs: ['Delivery', 'Date', 'Type', 'Recipient', 'Sending Status', 'Message Type', 'Template', 'Credits', 'Company', 'Actions'],
  messages: ['Name', 'Type', 'Date', 'Template Key', 'Enable / Disable', 'Costing', 'Template Version', 'Actions'],
  segments: ['Name', 'Alias', 'Date', 'Enable / Disable', 'Actions'],
  users: ['Name', 'Phone', 'Email ID', 'Enable / Disable SMS', 'Enable / Disable Email', 'Actions'],
} as const;
type MessageTab = keyof typeof columnsByTab;

const tabLabels: Record<MessageTab, string> = { logs: 'Logs', messages: 'Messages', segments: 'Segments', users: 'Users' };
const tabEmptyLabels: Record<MessageTab, string> = { logs: 'message logs', messages: 'message templates', segments: 'segments', users: 'message users' };

export default function MessagesPage() {
  const [tab, setTab] = useState<MessageTab>('logs');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Record<MessageTab, Set<string>>>(() => ({
    logs: new Set(columnsByTab.logs), messages: new Set(columnsByTab.messages), segments: new Set(columnsByTab.segments), users: new Set(columnsByTab.users),
  }));
  const [showCreateTemplateDialog, setShowCreateTemplateDialog] = useState(false);
  const [templateType, setTemplateType] = useState('');
  const columns = columnsByTab[tab];
  const visible = visibleColumns[tab];
  const { pagination } = usePagedRows([], tabLabels[tab], tabEmptyLabels[tab]);

  function toggleColumn(column: string) {
    setVisibleColumns((current) => {
      const next = new Set(current[tab]);
      if (next.has(column)) next.delete(column); else next.add(column);
      return { ...current, [tab]: next };
    });
  }

  function clearFilters() {
    setSearch('');
    setStartDate('');
    setEndDate('');
  }

  return (
    <>
      <div className="shell-heading"><div><h1>Message service</h1></div></div>
      <section className="shell-panel" aria-label="Message service">
        <div className="shell-panel-header">
          <div className="panel-actions">
            <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" disabled title="Refresh is unavailable until the messaging service is connected">Refresh</ActionButton>
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowCreateTemplateDialog(true)}>Create template</ActionButton>
            <ActionButton type="button" icon={<Users />} className="button-secondary" disabled title="Segments are unavailable until the messaging service is connected">Create segment</ActionButton>
            <ActionButton type="button" icon={<Send />} className="button-secondary" disabled title="Sending is unavailable until the messaging service is connected">Send message</ActionButton>
            <ActionButton type="button" icon={<Wallet />} className="button-secondary" disabled title="Credit recharge is unavailable until the messaging service is connected">Recharge</ActionButton>
          </div>
        </div>

        <div className="message-credit-summary">
          <span>SMS credits <strong>—</strong></span>
          <span>Email credits <strong>—</strong></span>
        </div>

        <PageTabs idPrefix="message-service" ariaLabel="Message service sections" options={(Object.keys(tabLabels) as MessageTab[]).map((key) => ({ value: key, label: tabLabels[key] }))} value={tab} onChange={(key) => { setTab(key); setShowColumnMenu(false); clearFilters(); }} />

        <div id="message-service-panel" aria-labelledby={`message-service-tab-${tab}`} role="tabpanel">
        <div className="clients-filters accounts-list-filters message-filters accounts-compact-filters">
          <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name={`search-${tab}-messages`} aria-label={`Search ${tabEmptyLabels[tab]}`} value={search} placeholder={`Search ${tabEmptyLabels[tab]}`} onChange={(event) => setSearch(event.target.value)} /></span></label>
          {(tab === 'logs' || tab === 'messages' || tab === 'segments') && <label className="accounts-filter-date" htmlFor="messages-start-date"><span>Start date</span><DatePicker id="messages-start-date" value={startDate} onChange={setStartDate} /></label>}
          {(tab === 'logs' || tab === 'messages' || tab === 'segments') && <label className="accounts-filter-date" htmlFor="messages-end-date"><span>End date</span><DatePicker id="messages-end-date" value={endDate} onChange={setEndDate} /></label>}
          {(tab === 'logs' || tab === 'messages') && <PopupSelect ariaLabel="Message type filter" label="Type" value="" options={[{ value: '', label: 'Types unavailable' }]} onChange={() => undefined} floatingMenu disabled />}
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
            <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls={`message-${tab}-columns`}>
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id={`message-${tab}-columns`}>
          {columns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visible.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
        </ColumnVisibilityMenu>

        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{columns.map((column) => visible.has(column) && <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody><tr><td colSpan={columns.filter((column) => visible.has(column)).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>{tabEmptyLabels[tab]} will appear here when the messaging service is connected.</td></tr></tbody>
          </table>
          {pagination}
        </div>
        </div>
      </section>

      <Modal
        title="Create message template"
        open={showCreateTemplateDialog}
        onClose={() => setShowCreateTemplateDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowCreateTemplateDialog(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<FileText />} className="button-primary" disabled title="Creating templates is unavailable until the messaging service is connected">Create template</ActionButton>
          </>
        )}
      >
        <fieldset className="loan-application-fields message-template-fields">
          <legend>Template details</legend>
          <PopupSelect ariaLabel="Template type" label="Select type *" value={templateType} options={[{ value: '', label: 'Template types unavailable' }]} onChange={setTemplateType} floatingMenu disabled />
          <label><span className="required-label-text">Name <span className="required-marker" aria-hidden="true">*</span></span><input type="text" required /></label>
          <label>Template key<input type="text" /></label>
        </fieldset>
      </Modal>
    </>
  );
}
