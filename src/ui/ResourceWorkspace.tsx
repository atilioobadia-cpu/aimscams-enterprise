import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Plus, Save, X, Trash2, Search, RotateCcw, TableColumnsSplit } from 'lucide-react';
import { Modal } from './Modal';
import { DetailSections } from './DetailSections';
import { ActionButton } from './ActionButton';
import { RowActionsMenu } from './RowActionsMenu';
import { usePagedRows } from './Pagination';

import { EmptyState } from './States';
import { DatePicker } from './DatePicker';
import { PopupSelect } from './PopupSelect';
import { ColumnVisibilityMenu } from './ColumnVisibilityMenu';
import type { Crumb } from './PageHeader';
import { notify } from './notify';
import './ui.css';
import '../accounts/loan-applications.css';

export type ResourceValue = string | number | boolean | undefined;

export type ResourceRow = {
  id: string;
  [key: string]: ResourceValue;
};

export type ResourceColumn = {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render?: (row: ResourceRow) => ReactNode;
};

export type ResourceField = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox';
  options?: readonly string[];
  required?: boolean;
  defaultValue?: ResourceValue;
};

export type ResourceWorkspaceProps = {
  title: string;
  trail?: Crumb[];
  storageKey: string;
  columns: readonly ResourceColumn[];
  fields: readonly ResourceField[];
  seed?: readonly ResourceRow[];
  searchKeys?: readonly string[];
  readOnly?: boolean;
  newLabel?: string;
  emptyTitle?: string;
  embedded?: boolean;
};

function displayValue(value: ResourceValue): ReactNode {
  if (value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

const syntheticSeedId = /^(?:coa|entry|ledger-entry|asset-type|asset|accounting-report|request|message|campaign|active-campaign|loan-report|savings-report|transaction-report|client-report|msp-report|statement|member-import|account-import|transaction-import|business-account|teller|online|all-txn|policy|auto-debit|service|provisioning)-\d+$/;

export function clearSyntheticWorkspaceCache() {
  if (typeof window === 'undefined') return;
  for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith('aimscams-enterprise:')) continue;
    try {
      const stored = window.localStorage.getItem(key);
      const parsed: unknown = stored ? JSON.parse(stored) : null;
      if (!Array.isArray(parsed)) continue;
      const rows = (parsed as ResourceRow[]).filter((row) => !syntheticSeedId.test(row.id));
      if (rows.length !== parsed.length) window.localStorage.setItem(key, JSON.stringify(rows));
    } catch {
      // Leave unrelated or unreadable browser storage untouched.
    }
  }
}
function readRows(storageKey: string, seed: readonly ResourceRow[] = []): ResourceRow[] {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        const rows = (parsed as ResourceRow[]).filter((row) => !syntheticSeedId.test(row.id));
        if (rows.length !== parsed.length) window.localStorage.setItem(storageKey, JSON.stringify(rows));
        return rows;
      }
    }
  } catch {
    // Keep the workspace available if browser storage is blocked or holds invalid data.
  }
  return [...seed];
}

function ResourceWorkspaceInner({
  title,
  storageKey,
  columns,
  fields,
  seed = [],
  searchKeys,
  readOnly = false,
  newLabel = 'New record',
  emptyTitle = 'No records yet.',
  embedded = false,
}: ResourceWorkspaceProps) {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [rows, setRows] = useState<ResourceRow[]>(() => readRows(storageKey, seed));
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    () => new Set([...columns.map((column) => column.key), 'Actions']),
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, ResourceValue>>({});
  const [viewing, setViewing] = useState<ResourceRow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ResourceRow | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(rows));
    } catch {
      // The grid remains usable in memory if storage is unavailable.
    }
  }, [rows, storageKey]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    const keys = searchKeys ?? Object.keys(seed[0] ?? { id: '' });
    return rows.filter((row) =>
      keys.some((key) => String(row[key] ?? '').toLowerCase().includes(term)));
  }, [rows, search, searchKeys, seed]);

  const { setPage, page, pageSize, visibleRows, pagination } = usePagedRows(filtered, title);
  const colVisible = (key: string) => visibleColumns.has(key);

  function toggleColumn(key: string) {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function openCreate() {
    const next: Record<string, ResourceValue> = {};
    for (const field of fields) {
      next[field.key] = field.defaultValue ?? (field.type === 'checkbox' ? false : '');
    }
    setDraft(next);
    setEditingId(null);
    setFormOpen(true);
  }

  function openEdit(row: ResourceRow) {
    setDraft({ ...row });
    setEditingId(row.id);
    setFormOpen(true);
  }

  function save() {
    const missing = fields.find((field) => field.required && !draft[field.key]);
    if (missing) {
      show(`${missing.label} is required.`, 'error');
      return;
    }
    if (editingId) {
      setRows((current) => current.map((row) => row.id === editingId ? { ...row, ...draft } : row));
      show('Record updated.', 'success');
    } else {
      setRows((current) => [{ id: `local-${Date.now()}`, ...draft }, ...current]);
      show('Record created.', 'success');
    }
    setFormOpen(false);
    setEditingId(null);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    setRows((current) => current.filter((row) => row.id !== pendingDelete.id));
    setPendingDelete(null);
    show('Record deleted.', 'success');
  }

  const actions = (row: ResourceRow) => {
    const name = String(row.name ?? row.id);
    const items = [
      {
        ariaLabel: `View ${title} ${name}`,
        label: 'View',
        onSelect: () => setViewing(row),
      },
      ...(!readOnly ? [
        {
          ariaLabel: `Edit ${title} ${name}`,
          label: 'Edit',
          onSelect: () => openEdit(row),
        },
        {
          ariaLabel: `Delete ${title} ${name}`,
          label: 'Delete',
          onSelect: () => setPendingDelete(row),
          danger: true,
        },
      ] : []),
    ];

    return (
      <span className="resource-row-actions">
        <RowActionsMenu ariaLabel={`Actions for ${title} ${name}`} items={items} />
      </span>
    );
  };

  return (
    <>
      {!embedded && <div className="shell-heading">
        <div>
          <h1>{title}</h1>
        </div>
      </div>}
      <section className={`shell-panel${embedded ? ' resource-workspace--embedded' : ''}`} aria-label={`${title} records`}>
        <div className="shell-panel-header">
          <div className="panel-actions">
            {!readOnly && <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={openCreate}>{newLabel}</ActionButton>}
          </div>
        </div>
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input type="search" name={`${storageKey}-search`} aria-label={`Search ${title.toLowerCase()}`} value={search} placeholder={`Search ${title.toLowerCase()}`} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </span>
          </label>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setPage(1); }}>Clear filters</ActionButton>
            <button
              type="button"
              className="button-secondary accounts-columns-toggle"
              onClick={() => setShowColumnMenu((open) => !open)}
              aria-label="Show or hide columns"
              title="Columns"
              aria-expanded={showColumnMenu}
              aria-controls={`${storageKey}-columns`}
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id={`${storageKey}-columns`}>
          {[...columns.map((column) => ({ key: column.key, label: column.header })), { key: 'Actions', label: 'Actions' }].map((column) => (
            <label key={column.key} className="clients-column-option">
              <input type="checkbox" name={`${storageKey}-column-${column.key}`} checked={colVisible(column.key)} onChange={() => toggleColumn(column.key)} />
              {column.label}
            </label>
          ))}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {columns.map((column) => colVisible(column.key) && (
                  <th key={column.key} scope="col" style={{ textAlign: column.align ?? 'left' }}>{column.header}</th>
                ))}
                {colVisible('Actions') && <th scope="col">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => (
                <tr key={row.id}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  {columns.map((column) => colVisible(column.key) && (
                    <td key={column.key} style={{ textAlign: column.align ?? 'left' }}>
                      {column.render ? column.render(row) : displayValue(row[column.key])}
                    </td>
                  ))}
                  {colVisible('Actions') && <td>{actions(row)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <EmptyState title={search ? 'No matching records.' : emptyTitle} description={search ? 'Try a different search term.' : undefined} />
          ) : visibleRows.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
              <p className="clients-state" role="status" style={{ textAlign: 'center' }}>No records match the filters.</p>
            </div>
          ) : null}
        </div>
        {visibleRows.length === 0 ? (
          <nav className="grid-footer ui-pagination" aria-label={`${title} pages`}>
            <div className="ui-page-size">
              <span role="status">0 of 0 records</span>
            </div>
            <div className="ui-pagination-controls">
              <button type="button" aria-label="Previous page" disabled>Previous</button>
              <span>Page 1 of 1</span>
              <button type="button" aria-label="Next page" disabled>Next</button>
            </div>
          </nav>
        ) : pagination}
      </section>

      <Modal
        title={viewing ? `${title} details` : editingId ? `Edit ${title}` : newLabel}
        open={viewing !== null || formOpen}
        movable
        onClose={() => { setViewing(null); setFormOpen(false); setEditingId(null); }}
        footer={viewing ? (
          <ActionButton type="button" icon={<X />} className="button-primary" onClick={() => setViewing(null)}>Close</ActionButton>
        ) : (
          <>
            <ActionButton
              type="button"
              icon={<X />}
              className="button-secondary"
              onClick={() => { setFormOpen(false); setEditingId(null); }}
            >
              Cancel
            </ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" onClick={save}>Save</ActionButton>
          </>
        )}
      >
        {viewing ? (
          <DetailSections sections={[{
            title: 'Details',
            fields: fields.map((field) => ({ label: field.label, value: displayValue(viewing[field.key]) })),
          }]} />
        ) : (
          <form className="resource-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
            {fields.map((field) => {
              const controlId = `${storageKey}-${field.key}`;
              return (
                <div key={field.key} className="resource-field">
                  <label htmlFor={controlId}>{field.label}{field.required ? ' *' : ''}</label>
                  {field.type === 'textarea' ? (
                    <textarea
                      id={controlId}
                      className="input"
                      value={String(draft[field.key] ?? '')}
                      onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                      required={field.required}
                    />
                  ) : field.type === 'checkbox' ? (
                    <input
                      id={controlId}
                      type="checkbox"
                      checked={Boolean(draft[field.key])}
                      onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.checked }))}
                    />
                  ) : field.type === 'select' ? (
                    <PopupSelect
                      ariaLabel={field.label}
                      value={String(draft[field.key] ?? '')}
                      onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value }))}
                      options={[
                        { value: '', label: 'Select' },
                        ...(field.options ?? []).map((option) => ({ value: option, label: option })),
                      ]}
                    />
                  ) : field.type === 'date' ? (
                    <DatePicker
                      id={controlId}
                      value={String(draft[field.key] ?? '')}
                      onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value }))}
                      required={field.required}
                    />
                  ) : (
                    <input
                      id={controlId}
                      className="input"
                      type={field.type ?? 'text'}
                      value={String(draft[field.key] ?? '')}
                      onChange={(event) => setDraft((current) => ({
                        ...current,
                        [field.key]: field.type === 'number' ? Number(event.target.value) : event.target.value,
                      }))}
                      required={field.required}
                    />
                  )}
                </div>
              );
            })}
          </form>
        )}
      </Modal>

      <Modal
        title="Delete record"
        open={pendingDelete !== null}
        movable
        onClose={() => setPendingDelete(null)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setPendingDelete(null)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Trash2 />} className="button-primary" onClick={confirmDelete}>Delete record</ActionButton>
          </>
        }
      >
        <p>Delete {String(pendingDelete?.name ?? pendingDelete?.id ?? 'this record')}? This removes the local development record.</p>
      </Modal>
    </>
  );
}

export function ResourceWorkspace(props: ResourceWorkspaceProps) {
  return (
    <ResourceWorkspaceInner {...props} />
  );
}
