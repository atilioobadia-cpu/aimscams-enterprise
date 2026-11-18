import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { RowActionsMenu } from './RowActionsMenu';
import { usePagedRows } from './Pagination';
import { PageHeader, type Crumb } from './PageHeader';
import { EmptyState } from './States';
import { ToastProvider, useToast } from './Toast';
import './ui.css';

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
};

export type ResourceWorkspaceProps = {
  title: string;
  trail?: Crumb[];
  storageKey: string;
  columns: readonly ResourceColumn[];
  fields: readonly ResourceField[];
  seed: readonly ResourceRow[];
  searchKeys?: readonly string[];
  readOnly?: boolean;
  sourceLabel?: string;
  newLabel?: string;
  emptyTitle?: string;
};

function displayValue(value: ResourceValue): ReactNode {
  if (value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function readRows(storageKey: string, seed: readonly ResourceRow[]): ResourceRow[] {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed as ResourceRow[];
    }
  } catch {
    // Keep the seed when browser storage is blocked or holds stale data.
  }
  return [...seed];
}

function ResourceWorkspaceInner({
  title,
  trail,
  storageKey,
  columns,
  fields,
  seed,
  searchKeys,
  readOnly = false,
  sourceLabel = 'Synthetic development data',
  newLabel = 'New record',
  emptyTitle = 'No records yet.',
}: ResourceWorkspaceProps) {
  const { show } = useToast();
  const [rows, setRows] = useState<ResourceRow[]>(() => readRows(storageKey, seed));
  const [search, setSearch] = useState('');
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

  const { setPage, visibleRows, pagination } = usePagedRows(filtered, title);

  function openCreate() {
    const next: Record<string, ResourceValue> = {};
    for (const field of fields) {
      next[field.key] = field.type === 'checkbox' ? false : '';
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
      <PageHeader
        title={title}
        trail={trail}
        meta={<span className="ui-data-source">{sourceLabel}</span>}
        actions={!readOnly ? <button type="button" className="button-primary" onClick={openCreate}>{newLabel}</button> : undefined}
      />
      <section className="shell-panel" aria-label={`${title} records`}>
        <div className="grid-toolbar ui-filter-bar">
          <div className="grid-filters">
            <label className="ui-field" htmlFor={`${storageKey}-search`}>
              <span className="visually-hidden">Search {title}</span>
              <input
                id={`${storageKey}-search`}
                className="input"
                type="search"
                value={search}
                placeholder="Search"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState title={search ? 'No matching records.' : emptyTitle} description={search ? 'Try a different search term.' : undefined} />
        ) : (
          <>
            <div className="grid-wrap">
              <table className="data-grid">
                <caption className="visually-hidden">{title}</caption>
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column.key} scope="col" style={{ textAlign: column.align ?? 'left' }}>{column.header}</th>
                    ))}
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => (
                    <tr key={row.id}>
                      {columns.map((column) => (
                        <td key={column.key} style={{ textAlign: column.align ?? 'left' }}>
                          {column.render ? column.render(row) : displayValue(row[column.key])}
                        </td>
                      ))}
                      <td>{actions(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination}
          </>
        )}
      </section>

      <Modal
        title={viewing ? `${title} details` : editingId ? `Edit ${title}` : newLabel}
        open={viewing !== null || formOpen}
        movable
        onClose={() => { setViewing(null); setFormOpen(false); setEditingId(null); }}
        footer={viewing ? (
          <button type="button" className="button-primary" onClick={() => setViewing(null)}>Close</button>
        ) : (
          <>
            <button type="button" className="button-secondary" onClick={() => { setFormOpen(false); setEditingId(null); }}>Cancel</button>
            <button type="button" className="button-primary" onClick={save}>Save</button>
          </>
        )}
      >
        {viewing ? (
          <dl className="resource-details">
            {fields.map((field) => (
              <div key={field.key}>
                <dt>{field.label}</dt>
                <dd>{displayValue(viewing[field.key])}</dd>
              </div>
            ))}
          </dl>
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
                    <select
                      id={controlId}
                      className="input"
                      value={String(draft[field.key] ?? '')}
                      onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                      required={field.required}
                    >
                      <option value="">Select</option>
                      {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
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
            <button type="button" className="button-secondary" onClick={() => setPendingDelete(null)}>Cancel</button>
            <button type="button" className="button-primary" onClick={confirmDelete}>Delete record</button>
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
    <ToastProvider>
      <ResourceWorkspaceInner {...props} />
    </ToastProvider>
  );
}
