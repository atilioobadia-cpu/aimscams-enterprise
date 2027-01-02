import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Inbox,
  Mail,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  TableColumnsSplit,
  Wallet,
  X,
} from 'lucide-react';
import { apiGet, apiGetCached, apiRequest } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { DialogShell } from '../ui/DialogShell';
import { formatDateTime } from '../ui/format';
import { maskEmail } from '../ui/mask';
import { notify } from '../ui/notify';
import { usePagedRows } from '../ui/Pagination';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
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

const AVATAR_PALETTE = [
  '#087bb5',
  '#0369a1',
  '#1d4ed8',
  '#2563eb',
  '#0284c7',
  '#4f46e5',
  '#334155',
  '#0e7490',
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function statusPillClass(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized.includes('sent') || normalized.includes('deliver') || normalized.includes('verified') || normalized.includes('success')) return 'is-active';
  if (normalized.includes('pending') || normalized.includes('queue')) return 'is-pending';
  if (normalized.includes('fail') || normalized.includes('error') || normalized.includes('reject')) return 'is-rejected';
  return 'is-neutral';
}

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
    logs: new Set(columnsByTab.logs),
    recipients: new Set(columnsByTab.recipients),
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
  const [viewing, setViewing] = useState<MessageLog | Recipient | null>(null);
  const recipientsLoadedRef = useRef(false);

  const loadRecipients = useCallback(async (force = false) => {
    if (!force && recipientsLoadedRef.current) return;
    try {
      const recipientRows = await apiGetCached<Recipient[]>('/api/messages/email-recipients', 60_000);
      setRecipients(Array.isArray(recipientRows) ? recipientRows : []);
      recipientsLoadedRef.current = true;
    } catch (error) {
      if (tab === 'recipients') {
        setLoadError(error instanceof Error ? error.message : 'Could not load email recipients.');
      }
    }
  }, [tab]);

  async function loadData() {
    setLoading(true);
    setLoadError(null);
    try {
      const [status, logRows] = await Promise.all([
        apiGet<ServiceStatus>('/api/messages/status'),
        apiGet<MessageLog[]>('/api/messages/logs'),
      ]);
      setServiceStatus(status);
      setLogs(Array.isArray(logRows) ? logRows : []);
      if (tab === 'recipients' || recipientsLoadedRef.current) {
        await loadRecipients(true);
      }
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
    ]).then(([status, logRows]) => {
      if (!active) return;
      setServiceStatus(status);
      setLogs(Array.isArray(logRows) ? logRows : []);
    }).catch((error) => {
      if (!active) return;
      setLoadError(error instanceof Error ? error.message : 'Could not load messaging data.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (tab === 'recipients' || showSendDialog) {
      void loadRecipients();
    }
  }, [tab, showSendDialog, loadRecipients]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (tab === 'recipients') {
      return recipients.filter((row) => !query || (`${row.name} ${row.email}`).toLowerCase().includes(query));
    }
    return logs.filter((row) => {
      const date = row.date.slice(0, 10);
      return (!query || (`${row.recipient} ${row.email ?? ''} ${row.sendingStatus} ${row.messageType}`).toLowerCase().includes(query))
        && (!startDate || date >= startDate)
        && (!endDate || date <= endDate);
    });
  }, [tab, logs, recipients, search, startDate, endDate]);

  const columns = columnsByTab[tab];
  const visible = visibleColumns[tab];
  const visibleColumnCount = columns.filter((column) => visible.has(column)).length + 1;
  const pageRows: Array<MessageLog | Recipient> = filteredRows;
  const { pagination, visibleRows, page, pageSize } = usePagedRows(pageRows, tab === 'logs' ? 'Message logs' : 'Email recipients', 'records');
  const recipientOptions = [
    { value: '', label: recipients.length ? 'Select a verified member email' : 'No verified member emails available' },
    ...recipients.map((item) => ({ value: item.id, label: `${item.name} — ${maskEmail(item.email)}` })),
  ];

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

  async function sendEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setSendError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ message: string }>('/api/messages/email', {
        method: 'POST',
        body: { clientId: recipientId, subject, body },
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
      <div className="shell-heading loans-page-heading messages-page-heading">
        <div className="messages-heading-left">
          <h1>
            <Mail className="loans-title-icon" size={22} aria-hidden="true" />
            Message Service
          </h1>
          <div className="messages-status-strip" role="status">
            <div className="messages-status-metric">
              <span className="messages-status-label">SMS Service</span>
              <span className={`messages-status-value${serviceStatus?.sms.ready ? '' : ' is-muted'}`}>
                {serviceStatus?.sms.status ?? 'Checking…'}
              </span>
            </div>
            <div className="messages-status-metric">
              <span className="messages-status-label">Email Service</span>
              <span className={`messages-status-value${serviceStatus?.email.ready ? '' : ' is-muted'}`}>
                {serviceStatus?.email.status ?? 'Checking…'}
                {serviceStatus?.email.provider ? ` (${serviceStatus.email.provider})` : ''}
              </span>
            </div>
          </div>
        </div>
        <div className="accounts-heading-actions panel-actions">
          <ActionButton
            type="button"
            icon={<RefreshCw />}
            className="accounts-outline-action"
            onClick={() => { void loadData(); }}
            disabled={loading}
          >
            Refresh
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Send />}
            className="accounts-outline-action"
            onClick={() => { setSendError(null); setShowSendDialog(true); }}
            disabled={!serviceStatus?.email.ready || !recipients.length}
            title={!serviceStatus?.email.ready ? 'Email service is not configured yet' : !recipients.length ? 'No active members have a verified email address' : undefined}
          >
            Send Message
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Wallet />}
            className="accounts-outline-action"
            disabled
            title={serviceStatus?.sms.status ?? 'SMS gateway status is loading'}
          >
            Recharge
          </ActionButton>
        </div>
      </div>

      {notice && <p className="message-service-notice" role="status">{notice}</p>}

      <section className="shell-panel" aria-label="Message service">
        <div className="loan-applications-toolbar">
          <PageTabs
            idPrefix="message-service"
            className="loan-applications-tabs"
            ariaLabel="Message service sections"
            options={[
              { value: 'logs', label: 'Logs' },
              { value: 'recipients', label: 'Verified Email Recipients' },
            ]}
            value={tab}
            onChange={(value) => { setTab(value as MessageTab); setShowColumnMenu(false); clearFilters(); }}
          />
        </div>

        <div id="message-service-panel" aria-labelledby={`message-service-tab-${tab}`} role="tabpanel">
          <div className="clients-filters accounts-list-filters message-filters accounts-compact-filters">
            <label className="clients-search accounts-search">
              <span className="accounts-filter-label">Search</span>
              <span className="clients-search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  aria-label={`Search ${tab}`}
                  value={search}
                  placeholder={tab === 'logs' ? 'Search message logs' : 'Search recipients'}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </span>
            </label>
            {tab === 'logs' && (
              <>
                <label className="accounts-filter-date" htmlFor="messages-start-date">
                  <span>Start date</span>
                  <DatePicker id="messages-start-date" value={startDate} onChange={setStartDate} />
                </label>
                <label className="accounts-filter-date" htmlFor="messages-end-date">
                  <span>End date</span>
                  <DatePicker id="messages-end-date" value={endDate} onChange={setEndDate} />
                </label>
              </>
            )}
            <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>
                Clear filters
              </ActionButton>
              <button
                type="button"
                className="button-secondary accounts-columns-toggle"
                onClick={() => setShowColumnMenu((open) => !open)}
                aria-label="Show or hide columns"
                title="Columns"
                aria-expanded={showColumnMenu}
                aria-controls={`message-${tab}-columns`}
              >
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <ColumnVisibilityMenu open={showColumnMenu} id={`message-${tab}-columns`}>
            {columns.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visible.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
          </ColumnVisibilityMenu>

          <div className="loan-applications-table-wrap">
            <table className="loan-applications-table">
              <thead>
                <tr>
                  <th scope="col" className="ui-serial-number">S/N</th>
                  {columns.map((column) => visible.has(column) && <th key={column} scope="col">{column}</th>)}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={visibleColumnCount}><LoadingState label="Loading messaging records" /></td></tr>
                ) : loadError ? (
                  <tr><td colSpan={visibleColumnCount}><ErrorState message={loadError} onRetry={() => { void loadData(); }} /></td></tr>
                ) : visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={visibleColumnCount}>
                      <div className="client-empty-state" role="status">
                        <Inbox size={28} aria-hidden="true" />
                        <span>{tab === 'logs' ? 'No email messages have been sent.' : 'No active members have a verified email address.'}</span>
                      </div>
                    </td>
                  </tr>
                ) : visibleRows.map((row, index) => (
                  <tr key={row.id} {...clickableRowProps(() => setViewing(row))}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    {columns.map((column) => {
                      if (!visible.has(column)) return null;
                      if (tab === 'logs' && 'date' in row) {
                        if (column === 'Date') return <td key={column}>{formatDateTime(row.date)}</td>;
                        if (column === 'Recipient') {
                          const display = row.recipient || 'Recipient';
                          return (
                            <td key={column}>
                              <span className="loan-person-cell">
                                <span className="loan-avatar-badge" style={{ background: avatarColor(display) }} aria-hidden="true">{initialsFor(display)}</span>
                                <span>{display}</span>
                              </span>
                            </td>
                          );
                        }
                        if (column === 'Email address') return <td key={column}>{row.email ? maskEmail(row.email) : '—'}</td>;
                        if (column === 'Sending Status') {
                          return (
                            <td key={column}>
                              <span className={`loan-status-pill ${statusPillClass(row.sendingStatus)}`}>{row.sendingStatus}</span>
                            </td>
                          );
                        }
                        if (column === 'Message Type') return <td key={column}>{row.messageType || '—'}</td>;
                        return <td key={column}>{row.template || '—'}</td>;
                      }
                      if ('name' in row) {
                        if (column === 'Name') {
                          return (
                            <td key={column}>
                              <span className="loan-person-cell">
                                <span className="loan-avatar-badge" style={{ background: avatarColor(row.name) }} aria-hidden="true">{initialsFor(row.name)}</span>
                                <span>{row.name}</span>
                              </span>
                            </td>
                          );
                        }
                        if (column === 'Email address') return <td key={column}>{maskEmail(row.email)}</td>;
                        return <td key={column}><span className="loan-status-pill is-active">Verified</span></td>;
                      }
                      return <td key={column}>—</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination}
          </div>
        </div>
      </section>

      <RecordDetailModal
        open={viewing !== null}
        title={viewing && 'date' in viewing ? 'Message log details' : 'Recipient details'}
        onClose={() => setViewing(null)}
        sections={viewing && 'date' in viewing ? [{
          title: 'Delivery details',
          fields: [
            { label: 'Date', value: formatDateTime(viewing.date) },
            { label: 'Recipient', value: viewing.recipient || '—' },
            { label: 'Email address', value: viewing.email ? maskEmail(viewing.email) : '—' },
            { label: 'Sending status', value: <span className={`loan-status-pill ${statusPillClass(viewing.sendingStatus)}`}>{viewing.sendingStatus}</span> },
            { label: 'Message type', value: viewing.messageType || '—' },
            { label: 'Template', value: viewing.template || '—', wide: true },
          ],
        }] : viewing && 'name' in viewing ? [{
          title: 'Verified email recipient',
          fields: [
            { label: 'Full name', value: viewing.name },
            { label: 'Email address', value: maskEmail(viewing.email) },
            { label: 'Email verification', value: <span className="loan-status-pill is-active">Verified</span> },
          ],
        }] : []}
      />

      <DialogShell
        title="Send email to a member"
        className="message-send-modal"
        open={showSendDialog}
        onClose={() => setShowSendDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowSendDialog(false)} disabled={sending}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              icon={<Send />}
              className="button-primary"
              form="member-email-form"
              disabled={sending || !recipientId || !subject.trim() || !body.trim()}
            >
              {sending ? 'Sending…' : 'Send email'}
            </ActionButton>
          </>
        )}
      >
        <form id="member-email-form" className="message-template-fields" onSubmit={(event) => { void sendEmail(event); }}>
          <PopupSelect
            ariaLabel="Verified member recipient"
            label="Recipient *"
            value={recipientId}
            options={recipientOptions}
            onChange={setRecipientId}
            floatingMenu
            disabled={!recipients.length || sending}
          />
          <label>
            Subject *
            <input type="text" value={subject} maxLength={200} required onChange={(event) => setSubject(event.target.value)} />
          </label>
          <label>
            Message *
            <textarea value={body} maxLength={10000} rows={8} required onChange={(event) => setBody(event.target.value)} />
          </label>
          {sendError && <p role="alert" className="message-service-error">{sendError}</p>}
          <p className="message-service-note">The result records SMTP acceptance; it cannot confirm delivery to the recipient’s mailbox.</p>
        </form>
      </DialogShell>
    </>
  );
}
