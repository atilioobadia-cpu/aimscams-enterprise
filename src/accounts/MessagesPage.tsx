import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Mail, RefreshCw, Send, Wallet, RotateCcw, Search, TableColumnsSplit } from 'lucide-react';
import { maskEmail } from '../ui/mask';
import { apiGet, apiRequest } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { formatDateTime } from '../ui/format';
import { DialogShell } from '../ui/DialogShell';
import { usePagedRows } from '../ui/Pagination';
import { PopupSelect } from '../ui/PopupSelect';
import { PageTabs } from '../ui/PageTabs';
import { notify } from '../ui/notify';
import { ErrorState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './messages-page.css';

type MessageTab = 'logs' | 'recipients';
type Recipient = { id: string; name: string; email: string };
type MessageLog = { id: string; date: string; recipient: string; email?: string | null; sendingStatus: string; messageType: string; template: string };
type ServiceStatus = {
  email: { ready: boolean; provider: string | null; status: string };
  sms: { ready: boolean; provider: string | null; status: string };
};
const columnsByTab: Record<MessageTab, string[]> = {
  logs: ['Date', 'Recipient', 'Email address', 'Sending Status', 'Message Type', 'Template'],
  recipients: ['Name', 'Email address', 'Email verification'],
};

export default function MessagesPage() {
  const [tab, setTab] = useState<MessageTab>('logs');
  const [logs, setLogs] = useState<MessageLog[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [serviceStatus, setServiceStatus] = useState<ServiceStatus | null>(null);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Record<MessageTab, Set<string>>>(() => ({
    logs: new Set(columnsByTab.logs), recipients: new Set(columnsByTab.recipients),
  }));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showSendDialog, setShowSendDialog] = useState(false);
  const [recipientId, setRecipientId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    setLoadError(null);
    try {
      const [status, logRows, recipientRows] = await Promise.all([
        apiGet<ServiceStatus>('/api/messages/status'),
        apiGet<MessageLog[]>('/api/messages/logs'),
        apiGet<Recipient[]>('/api/messages/email-recipients'),
      ]);
      setServiceStatus(status);
      setLogs(logRows);
      setRecipients(recipientRows);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load messaging data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      apiGet<ServiceStatus>('/api/messages/status'),
      apiGet<MessageLog[]>('/api/messages/logs'),
      apiGet<Recipient[]>('/api/messages/email-recipients'),
    ]).then(([status, logRows, recipientRows]) => {
      if (!active) return;
      setServiceStatus(status);
      setLogs(logRows);
      setRecipients(recipientRows);
    }).catch((error) => {
      if (!active) return;
      setLoadError(error instanceof Error ? error.message : 'Could not load messaging data.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (tab === 'recipients')
      return recipients.filter(row => !query || (row.name + ' ' + row.email).toLowerCase().includes(query));
    return logs.filter(row => {
      const date = row.date.slice(0, 10);
      return (!query || (row.recipient + ' ' + (row.email ?? '') + ' ' + row.sendingStatus + ' ' + row.messageType).toLowerCase().includes(query)) &&
        (!startDate || date >= startDate) && (!endDate || date <= endDate);
    });
  }, [tab, logs, recipients, search, startDate, endDate]);
  const columns = columnsByTab[tab];
  const visible = visibleColumns[tab];
  const pageRows: Array<MessageLog | Recipient> = filteredRows;
  const { pagination, visibleRows } = usePagedRows(pageRows, tab === 'logs' ? 'Message logs' : 'Email recipients', 'records');
  const recipientOptions = [
    { value: '', label: recipients.length ? 'Select a verified member email' : 'No verified member emails available' },
    ...recipients.map(item => ({ value: item.id, label: item.name + ' — ' + maskEmail(item.email) })),
  ];

  function toggleColumn(column: string) {
    setVisibleColumns(current => {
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

  async function sendEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setSendError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ message: string }>('/api/messages/email', {
        method: 'POST', body: { clientId: recipientId, subject, body },
      });
      setNotice(result.message);
      notify.success({ title: 'Message sent', message: result.message });
      setShowSendDialog(false);
      setRecipientId('');
      setSubject('');
      setBody('');
      await loadData();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Email could not be sent.';
      setSendError(message);
      notify.error({ title: 'Email could not be sent', message });
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div className="shell-heading"><div><h1>Message service</h1></div></div>
      <section className="shell-panel" aria-label="Message service">
        <div className="shell-panel-header">
          <div className="panel-actions">
            <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => void loadData()} disabled={loading}>Refresh</ActionButton>
            <ActionButton type="button" icon={<Mail />} className="button-primary" onClick={() => { setSendError(null); setShowSendDialog(true); }} disabled={!serviceStatus?.email.ready || !recipients.length}>
              Send email
            </ActionButton>
            <ActionButton type="button" icon={<Wallet />} className="button-secondary" disabled title={serviceStatus?.sms.status ?? 'SMS gateway status is loading'}>
              SMS recharge unavailable
            </ActionButton>
          </div>
        </div>

        <div className="message-credit-summary" role="status">
          <span>Email service: <strong>{serviceStatus?.email.status ?? 'Checking…'}</strong>{serviceStatus?.email.provider ? ' (' + serviceStatus.email.provider + ')' : ''}</span>
          <span>SMS service: <strong>{serviceStatus?.sms.status ?? 'Checking…'}</strong></span>
        </div>
        {notice && <p className="message-service-notice" role="status">{notice}</p>}

        <PageTabs idPrefix="message-service" ariaLabel="Message service sections" options={[
          { value: 'logs', label: 'Logs' }, { value: 'recipients', label: 'Verified email recipients' },
        ]} value={tab} onChange={value => { setTab(value as MessageTab); setShowColumnMenu(false); clearFilters(); }} />

        <div id="message-service-panel" aria-labelledby={'message-service-tab-' + tab} role="tabpanel">
          <div className="clients-filters accounts-list-filters message-filters accounts-compact-filters">
            <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" aria-label={'Search ' + tab} value={search} placeholder={tab === 'logs' ? 'Search message logs' : 'Search recipients'} onChange={event => setSearch(event.target.value)} /></span></label>
            {tab === 'logs' && <>
              <label className="accounts-filter-date" htmlFor="messages-start-date"><span>Start date</span><DatePicker id="messages-start-date" value={startDate} onChange={setStartDate} /></label>
              <label className="accounts-filter-date" htmlFor="messages-end-date"><span>End date</span><DatePicker id="messages-end-date" value={endDate} onChange={setEndDate} /></label>
            </>}
            <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu(open => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls={'message-' + tab + '-columns'}>
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <ColumnVisibilityMenu open={showColumnMenu} id={'message-' + tab + '-columns'}>
            {columns.map(column => <label key={column} className="clients-column-option"><input type="checkbox" checked={visible.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
          </ColumnVisibilityMenu>

          <div className="loan-applications-table-wrap">
            <table className="loan-applications-table">
              <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{columns.map(column => visible.has(column) && <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={columns.filter(column => visible.has(column)).length + 1}><LoadingState label="Loading messaging records" /></td></tr>
                  : loadError ? <tr><td colSpan={columns.filter(column => visible.has(column)).length + 1}><ErrorState message={loadError} onRetry={() => void loadData()} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={columns.filter(column => visible.has(column)).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>{tab === 'logs' ? 'No email messages have been sent.' : 'No active members have a verified email address.'}</td></tr>
                      : visibleRows.map((row, index) => <tr key={row.id}>
                        <td className="ui-serial-number">{index + 1}</td>
                        {columns.map(column => {
                          if (!visible.has(column)) return null;
                          let value = '';
                          if (tab === 'logs' && 'date' in row) {
                            const log = row;
                            value = column === 'Date' ? formatDateTime(log.date)
                              : column === 'Recipient' ? log.recipient
                                : column === 'Email address' ? (log.email ? maskEmail(log.email) : '—')
                                  : column === 'Sending Status' ? log.sendingStatus
                                    : column === 'Message Type' ? log.messageType : log.template;
                          } else if ('name' in row) {
                            const recipient = row;
                            value = column === 'Name' ? recipient.name : column === 'Email address' ? maskEmail(recipient.email) : 'Verified';
                          }
                          return <td key={column}>{value || '—'}</td>;
                        })}
                      </tr>)}
              </tbody>
            </table>
            {pagination}
          </div>
        </div>
      </section>

      <DialogShell title="Send email to a member" open={showSendDialog} onClose={() => setShowSendDialog(false)}
        footer={(
          <div className="panel-actions">
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowSendDialog(false)} disabled={sending}>Cancel</ActionButton>
            <ActionButton type="submit" icon={<Send />} className="button-primary" form="member-email-form" disabled={sending || !recipientId || !subject.trim() || !body.trim()}>
              {sending ? 'Sending…' : 'Send email'}
            </ActionButton>
          </div>
        )}>
        <form id="member-email-form" className="loan-application-fields message-template-fields" onSubmit={event => void sendEmail(event)}>
          <PopupSelect ariaLabel="Verified member recipient" label="Recipient *" value={recipientId} options={recipientOptions} onChange={setRecipientId} floatingMenu disabled={!recipients.length || sending} />
          <label>Subject *<input type="text" value={subject} maxLength={200} required onChange={event => setSubject(event.target.value)} /></label>
          <label>Message *<textarea value={body} maxLength={10000} rows={8} required onChange={event => setBody(event.target.value)} /></label>
          {sendError && <p role="alert" className="message-service-error">{sendError}</p>}
          <p className="message-service-note">The result records SMTP acceptance; it cannot confirm delivery to the recipient’s mailbox.</p>
        </form>
      </DialogShell>
    </>
  );
}
