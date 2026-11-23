import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import './clients-preview.css';
import { apiGet, isApiError } from './api/client';
import { usePagedRows } from './ui/Pagination';
import { RowActionsMenu, type RowAction } from './ui/RowActionsMenu';
import { ChevronDown, Search, TableColumnsSplit } from 'lucide-react';
import ClientPreviewDialog from './ClientPreviewDialog';
import GroupPreviewDialog from './GroupPreviewDialog';
import ClientDetailDialog from './ClientDetailDialog';

type Client = {
  id: string;
  fullName: string;
  clientType: string;
  status: string;
  referenceNo: string;
  phone: string | null;
  email: string | null;
};

type ClientFilterSelectProps = {
  label: string;
  value: string;
  placeholder: string;
  options: string[];
  onChange: (value: string) => void;
};

function ClientFilterSelect({ label, value, placeholder, options, onChange }: ClientFilterSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const menuOptions = [{ value: '', label: placeholder }, ...options.map((option) => ({ value: option, label: option }))];
  const selectedIndex = Math.max(0, menuOptions.findIndex((option) => option.value === value));

  useEffect(() => {
    if (!open) return;
    optionRefs.current[selectedIndex]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open, selectedIndex]);

  function focusOption(index: number) {
    const boundedIndex = Math.max(0, Math.min(index, menuOptions.length - 1));
    optionRefs.current[boundedIndex]?.focus();
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
    }
  }

  function onListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const activeIndex = optionRefs.current.indexOf(document.activeElement as HTMLDivElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusOption((activeIndex + 1) % menuOptions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusOption((activeIndex - 1 + menuOptions.length) % menuOptions.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusOption(menuOptions.length - 1);
    }
  }

  function choose(valueToSet: string) {
    onChange(valueToSet);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="clients-filter-select">
      <span id={labelId} className="clients-filter-label">{label}</span>
      <div ref={rootRef} className={`clients-select-field${open ? ' is-open' : ''}`}>
        <button
          ref={triggerRef}
          type="button"
          className="clients-select-trigger"
          aria-labelledby={labelId}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((wasOpen) => !wasOpen)}
          onKeyDown={onTriggerKeyDown}
        >
          <span>{menuOptions[selectedIndex]?.label ?? placeholder}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {open && (
          <div id={listId} className="clients-select-menu" role="listbox" aria-labelledby={labelId} onKeyDown={onListKeyDown}>
            {menuOptions.map((option, index) => (
              <div
                key={option.value || 'all'}
                ref={(node) => { optionRefs.current[index] = node; }}
                className="clients-select-option"
                role="option"
                aria-selected={option.value === value}
                tabIndex={option.value === value ? 0 : -1}
                onClick={() => choose(option.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    choose(option.value);
                  }
                }}
              >
                <span>{option.label}</span>
                {option.value === value && <span className="clients-select-check" aria-hidden="true">✓</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const ALL_COLUMNS = ['Member ID', 'Full name', 'Reference number', 'National ID', 'Type', 'Phone number', 'Email address', 'Status', 'KYC status', 'Date of joining', 'Group name'] as const;

export default function ClientsPreview() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showGroupPreview, setShowGroupPreview] = useState(false);
  const [detailClientId, setDetailClientId] = useState<string | null>(null);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const query = search.trim().toLocaleLowerCase();
  const filteredClients = clients.filter((client) => {
    const matchesSearch = [client.fullName, client.referenceNo, client.phone, client.email]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    return matchesSearch && (!type || client.clientType === type) && (!status || client.status === status);
  });
  const { visibleRows, pagination, setPage, page, pageSize } = usePagedRows(filteredClients, 'Clients', 'clients');
  const types = [...new Set(clients.map((client) => client.clientType))].sort();
  const statuses = [...new Set(clients.map((client) => client.status))].sort();

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const data = await apiGet<unknown>('/api/clients', controller.signal);
        if (controller.signal.aborted) return;
        if (!Array.isArray(data)) throw new Error('Unexpected clients response');
        setClients(data);
        setLoading(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = isApiError(error) ? error.status : null;
        setError(status === 401 ? 'Sign in to view clients.'
          : status === 403 ? 'You do not have access to clients.'
          : 'Could not load clients.');
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const visibleColumnCount = ALL_COLUMNS.filter(colVisible).length + 2;

  return (
    <>
      <div className="shell-heading clients-page-heading">
        <h1 id="clients-title">Clients</h1>
        <div className="panel-actions">
          {!loading && !error && <button type="button" className="button-primary" onClick={() => setShowPreview(true)}>Add Client</button>}
          {!loading && !error && <button type="button" className="button-secondary" onClick={() => setShowGroupPreview(true)}>Add Group</button>}
        </div>
      </div>
      <section className="shell-panel clients-panel" aria-labelledby="clients-title">
        {!loading && !error && (
          <div className="clients-filters">
            <label className="clients-search">
              <span className="clients-search-field">
                <Search size={16} aria-hidden="true" />
                <input type="search" aria-label="Search clients" placeholder="Search clients" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </span>
            </label>
            <ClientFilterSelect label="Type" value={type} placeholder="All types" options={types} onChange={(value) => { setType(value); setPage(1); }} />
            <ClientFilterSelect label="Status" value={status} placeholder="All statuses" options={statuses} onChange={(value) => { setStatus(value); setPage(1); }} />
            <div className="clients-filter-actions">
              <button type="button" className="clients-clear-filters" onClick={() => { setSearch(''); setType(''); setStatus(''); setPage(1); }}>Clear filters</button>
              <button type="button" className="button-secondary clients-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" aria-expanded={showColumnMenu} title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        {showColumnMenu && !loading && !error && (
          <fieldset className="clients-column-menu">
            <legend>Visible table columns</legend>
            {ALL_COLUMNS.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
          </fieldset>
        )}
        <div className="grid-wrap">
          <table className="data-grid">
              <thead>
                <tr>
                  <th scope="col" className="clients-serial-heading">S/N</th>
                  {colVisible('Member ID') && <th scope="col">Member ID</th>}
                  {colVisible('Full name') && <th scope="col">Full name</th>}
                  {colVisible('Reference number') && <th scope="col">Reference number</th>}
                  {colVisible('National ID') && <th scope="col">National ID</th>}
                  {colVisible('Type') && <th scope="col">Type</th>}
                  {colVisible('Phone number') && <th scope="col">Phone number</th>}
                  {colVisible('Email address') && <th scope="col">Email address</th>}
                  {colVisible('Status') && <th scope="col">Status</th>}
                  {colVisible('KYC status') && <th scope="col">KYC status</th>}
                  {colVisible('Date of joining') && <th scope="col">Date of joining</th>}
                  {colVisible('Group name') && <th scope="col">Group name</th>}
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(loading || error || filteredClients.length === 0) && (
                  <tr>
                    <td className="grid-empty" colSpan={visibleColumnCount} role={error ? 'alert' : 'status'}>
                      {loading ? 'Loading clients…' : error ?? (clients.length === 0 ? 'No clients found.' : 'No clients match the filters.')}
                    </td>
                  </tr>
                )}
                {visibleRows.map((c, index) => {
                  const actions: RowAction[] = [
                    { ariaLabel: `View ${c.fullName}`, label: 'View', onSelect: () => setDetailClientId(c.id) },
                    { ariaLabel: `Edit ${c.fullName}`, label: 'Edit', onSelect: () => {} },
                  ];
                  return (
                    <tr key={c.id} className="client-row-clickable" onClick={() => setDetailClientId(c.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetailClientId(c.id); } }}>
                      <td className="clients-serial">{(page - 1) * pageSize + index + 1}</td>
                      {colVisible('Member ID') && <td>Not displayed</td>}
                      {colVisible('Full name') && <td>{c.fullName}</td>}
                      {colVisible('Reference number') && <td>{c.referenceNo}</td>}
                      {colVisible('National ID') && <td>Not displayed</td>}
                      {colVisible('Type') && <td>{c.clientType}</td>}
                      {colVisible('Phone number') && <td>{c.phone ?? '—'}</td>}
                      {colVisible('Email address') && <td>{c.email ?? '—'}</td>}
                      {colVisible('Status') && <td>{c.status}</td>}
                      {colVisible('KYC status') && <td>Not displayed</td>}
                      {colVisible('Date of joining') && <td>Not displayed</td>}
                      {colVisible('Group name') && <td>Not displayed</td>}
                      <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><RowActionsMenu ariaLabel={`Actions for ${c.fullName}`} items={actions} orientation="vertical" triggerClassName="client-row-actions-trigger" /></td>
                    </tr>
                  );
                })}
              </tbody>
          </table>
          {pagination}
        </div>
      </section>
      {showPreview && <ClientPreviewDialog onClose={() => setShowPreview(false)} />}
      {showGroupPreview && <GroupPreviewDialog onClose={() => setShowGroupPreview(false)} />}
      {detailClientId && <ClientDetailDialog clientId={detailClientId} onClose={() => setDetailClientId(null)} />}
    </>
  );
}
