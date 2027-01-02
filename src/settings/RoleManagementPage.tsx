import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Pencil, Save, X, Search, RotateCcw, TableColumnsSplit, ShieldCheck, Trash2 } from 'lucide-react';
import { STANDARD_ROLE_TEMPLATES } from './roleTemplates';
import { useAuth } from '../session/AuthProvider';
import { csrfHeaders } from '../api/csrf';
import { ActionButton } from '../ui/ActionButton';
import { DialogShell } from '../ui/DialogShell';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import './branches.css';
import './users.css';
import './roles.css';
import '../accounts/loan-applications.css';

const ROLE_COLUMNS = [
  { key: 'name', label: 'Role name' },
  { key: 'displayName', label: 'Display name' },
  { key: 'permissions', label: 'Permissions' },
  { key: 'source', label: 'Status' },
  { key: 'actions', label: 'Actions' },
] as const;

type RoleView = {
  id: string;
  name: string;
  displayName: string | null;
  description: string | null;
  permissions: string[];
  isTemplate?: boolean;
};

const PERMISSION_GROUPS: { group: string; permissions: { code: string; label: string }[] }[] = [
  { group: 'Settings', permissions: [
    { code: 'settings.organisation.view', label: 'Settings Organisation: Read' },
    { code: 'settings.organisation.edit', label: 'Settings Organisation: Edit' },
    { code: 'settings.regulatory.view', label: 'Institution applicability: Read' },
    { code: 'settings.regulatory.edit', label: 'Institution applicability: Submit evidence' },
    { code: 'settings.regulatory.verify', label: 'Institution applicability: Verify evidence' },
    { code: 'settings.accounting.view', label: 'Settings Accounting: Read' },
    { code: 'settings.accounting.edit', label: 'Settings Accounting: Edit' },
    { code: 'settings.accounting.delete', label: 'Settings Accounting: Delete' },
    { code: 'settings.accounting.approve', label: 'Settings Accounting: Approve' },
    { code: 'settings.branch.view', label: 'Settings Branch: Read' },
    { code: 'settings.branch.create', label: 'Settings Branch: Create' },
    { code: 'settings.branch.edit', label: 'Settings Branch: Edit' },
    { code: 'settings.branch.delete', label: 'Settings Branch: Delete' },
    { code: 'settings.user.view', label: 'Settings Users: Read' },
    { code: 'settings.user.create', label: 'Settings Users: Create' },
    { code: 'settings.user.edit', label: 'Settings Users: Edit' },
    { code: 'settings.user.delete', label: 'Settings Users: Delete' },
    { code: 'settings.user.approve', label: 'Settings Users: Approve' },
    { code: 'settings.role.view', label: 'Role: View' },
    { code: 'settings.role.create', label: 'Role: Create' },
    { code: 'settings.role.edit', label: 'Role: Edit' },
    { code: 'settings.role.delete', label: 'Role: Delete' },
    { code: 'settings.policy.view', label: 'Settings Policy: Read' },
    { code: 'settings.policy.edit', label: 'Settings Policy: Edit' },
    { code: 'settings.policy.delete', label: 'Settings Policy: Delete' },
    { code: 'settings.policy.approve', label: 'Settings Policy: Approve' },
    { code: 'settings.product.view', label: 'Settings Product: Read' },
    { code: 'settings.product.edit', label: 'Settings Product: Edit' },
    { code: 'settings.product.delete', label: 'Settings Product: Delete' },
    { code: 'settings.product.approve', label: 'Settings Product: Approve' },
    { code: 'settings.service.view', label: 'Services: Read' },
    { code: 'settings.service.edit', label: 'Services: Edit' },
    { code: 'settings.service.delete', label: 'Services: Delete' },
    { code: 'settings.autodebit.view', label: 'Auto Debit Rule: Read' },
    { code: 'settings.autodebit.edit', label: 'Auto Debit Rule: Edit' },
  ]},
  { group: 'Clients', permissions: [
    { code: 'clients.view', label: 'Client: Read' },
    { code: 'clients.edit', label: 'Client: Edit' },
    { code: 'clients.delete', label: 'Client: Delete' },
  ]},
  { group: 'Loans', permissions: [
    { code: 'loans.view', label: 'Loan Account: Read' },
    { code: 'loans.edit', label: 'Loan Account: Edit' },
    { code: 'loans.delete', label: 'Loan Account: Delete' },
    { code: 'loans.approve', label: 'Loan Account: Approve' },
    { code: 'loans.disburse', label: 'Loan: Disburse' },
    { code: 'loans.repay', label: 'Loan: Repay' },
    { code: 'loans.writeoff.approve', label: 'Loan: WriteOff Approve' },
  ]},
  { group: 'Savings', permissions: [
    { code: 'savings.view', label: 'Saving Account: Read' },
    { code: 'savings.edit', label: 'Saving Account: Edit' },
    { code: 'savings.delete', label: 'Saving Account: Delete' },
  ]},
  { group: 'Shares', permissions: [
    { code: 'shares.view', label: 'Share Account: Read' },
    { code: 'shares.create', label: 'Share Account: Create' },
    { code: 'shares.edit', label: 'Share Account: Edit' },
  ]},
  { group: 'Transactions', permissions: [
    { code: 'transactions.create', label: 'Transaction: Create' },
    { code: 'transactions.view', label: 'Transaction: Read' },
    { code: 'transactions.edit', label: 'Transaction: Edit' },
    { code: 'transactions.delete', label: 'Transaction: Delete' },
    { code: 'transactions.approve', label: 'Transaction: Approve' },
    { code: 'transactions.reversal.approve', label: 'Transaction: Reversal Approval' },
    { code: 'transactions.teller', label: 'Teller' },
    { code: 'transactions.teller.revert', label: 'Teller: Revert Transaction' },
    { code: 'transactions.online.admin', label: 'Online Transaction Admin' },
  ]},
  { group: 'Accounting', permissions: [
    { code: 'accounting.view', label: 'Accounting: Read' },
    { code: 'accounting.entries.create', label: 'General Entries: Create' },
  ]},
  { group: 'Reports', permissions: [
    { code: 'reports.view', label: 'Reports: Read' },
    { code: 'reports.edit', label: 'Reports: Edit' },
    { code: 'reports.delete', label: 'Reports: Delete' },
    { code: 'reports.download', label: 'Reports: Download' },
  ]},
  { group: 'Messages', permissions: [
    { code: 'messages.view', label: 'Message Service: Read' },
    { code: 'messages.edit', label: 'Message Service: Edit' },
  ]},
  { group: 'Requests', permissions: [
    { code: 'requests.view', label: 'Request: View' },
  ]},
  { group: 'Import', permissions: [
    { code: 'imports.view', label: 'Import: Read' },
    { code: 'imports.create', label: 'Import: Upload / Create' },
    { code: 'imports.execute', label: 'Import: Execute Batch' },
    { code: 'imports.edit', label: 'Import: Edit' },
    { code: 'imports.delete', label: 'Import: Delete' },
    { code: 'imports.approve', label: 'Import: Approve' },
  ]},
  { group: 'Dashboard', permissions: [
    { code: 'dashboard.view', label: 'Dashboard: View' },
  ]},
];

export default function RoleManagementPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const { can } = useAuth();
  const canDeleteRoles = can('settings.role.delete');
  const [roles, setRoles] = useState<RoleView[]>([]);
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ROLE_COLUMNS.map((column) => column.key)));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showTemplateConfirm, setShowTemplateConfirm] = useState(false);
  const [seedingRoles, setSeedingRoles] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<RoleView | null>(null);
  const [viewingRole, setViewingRole] = useState<RoleView | null>(null);
  const [deletingRole, setDeletingRole] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tab, setTab] = useState<'details' | 'permissions'>('details');

  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [description, setDescription] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const visibleRoleCatalog = useMemo<RoleView[]>(() => {
    const savedNames = new Set(roles.map((role) => role.name.trim().toLowerCase()));
    const saved = roles.map((role) => ({ ...role, isTemplate: false }));
    const templates = STANDARD_ROLE_TEMPLATES
      .filter((template) => !savedNames.has(template.name.toLowerCase()))
      .map((template) => ({
        id: `template:${template.name}`,
        name: template.name,
        displayName: template.name,
        description: 'Recommended least-privilege role template; not yet saved.',
        permissions: template.permissions,
        isTemplate: true,
      }));
    return [...saved, ...templates].sort((a, b) => a.name.localeCompare(b.name));
  }, [roles]);
  const filteredRoles = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return visibleRoleCatalog;
    return visibleRoleCatalog.filter((role) => [role.name, role.displayName ?? '', role.description ?? '', role.isTemplate ? 'template not saved' : 'saved', ...role.permissions].join(' ').toLowerCase().includes(term));
  }, [visibleRoleCatalog, search]);
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filteredRoles, 'Roles', 'roles', { showBoundaryControls: true });

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/roles/details', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load roles.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setRoles(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load roles.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  async function openEdit(id: string) {
    try {
      const res = await fetch(`/api/settings/roles/${id}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load role.');
      const data = await res.json();
      setEditingId(id);
      setName(data.name || '');
      setDisplayName(data.displayName || data.name || '');
      setDescription(data.description || '');
      setPermissions(data.permissions || []);
      setTab('details');
      setShowForm(true);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to load role.', 'error');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await notify.confirm({ title: editingId ? 'Update this role?' : 'Create this role?', message: editingId ? 'Role will be updated.' : 'A new role will be created.', destructive: false });
    if (!ok) return;
    setSaving(true);
    try {
      const body = { name, displayName, description, permissions };
      const url = editingId ? `/api/settings/roles/${editingId}` : '/api/settings/roles';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to save role.');
      }
      show(editingId ? 'Role updated.' : 'Role created.', 'success');
      setShowForm(false);
      resetForm();
      void load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to save role.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteRole() {
    if (!pendingDelete) return;
    const ok = await notify.confirm({ title: 'Delete this role?', message: `Role ${pendingDelete?.name ?? ''}. This cannot be undone.`, destructive: true });
    if (!ok) return;
    setDeletingRole(true);
    try {
      const res = await fetch(`/api/settings/roles/${encodeURIComponent(pendingDelete.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: await csrfHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Could not delete role.');
      }
      show('Role deleted.', 'success');
      setPendingDelete(null);
      await load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Could not delete role.', 'error');
    } finally {
      setDeletingRole(false);
    }
  }

  async function addMissingStandardRoles() {
    const knownNames = new Set(roles.map((role) => role.name.trim().toLowerCase()));
    const missing = STANDARD_ROLE_TEMPLATES.filter((template) => !knownNames.has(template.name.toLowerCase()));
    setShowTemplateConfirm(false);
    if (missing.length === 0) {
      show('All 17 standard roles already exist.', 'success');
      return;
    }

    setSeedingRoles(true);
    let created = 0;
    let failure: string | null = null;
    try {
      for (const template of missing) {
        const res = await fetch('/api/settings/roles', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
          body: JSON.stringify({
            name: template.name,
            displayName: template.name,
            description: 'Least-privilege standard role template.',
            permissions: template.permissions,
          }),
        });
        if (res.status === 409) continue;
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          failure = err?.error || (`Could not create ${template.name}.`);
          break;
        }
        created += 1;
      }
      if (created > 0) await load();
      if (failure) {
        show(created ? (`${created} roles added; stopped at an error: ${failure}`) : failure, 'error');
      } else {
        show(created ? (`${created} missing standard roles added. Existing roles were left unchanged.`) : 'No new roles were needed.', 'success');
      }
    } catch {
      if (created > 0) await load();
      show(created ? (`${created} roles added before the request failed.`) : 'Could not add standard roles.', 'error');
    } finally {
      setSeedingRoles(false);
    }
  }

  function resetForm() {
    setName(''); setDisplayName(''); setDescription(''); setPermissions([]);
    setEditingId(null); setTab('details');
  }

  function togglePermission(code: string) {
    setPermissions((prev) => (prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]));
  }

  function toggleAll() {
    const all = PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.code));
    if (permissions.length === all.length) {
      setPermissions([]);
    } else {
      setPermissions(all);
    }
  }

  return (
    <>
      <PageHeader
        title="Role Management"
        icon={<ShieldCheck size={20} />}
        trail={[{ label: 'Settings' }, { label: 'Roles' }]}
        actions={<><ActionButton type="button" icon={<ShieldCheck />} className="button-secondary" disabled={loading || !!error || forbidden || seedingRoles} onClick={() => setShowTemplateConfirm(true)}>Add standard roles</ActionButton><ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => { setEditingId(null); resetForm(); setShowForm(true); }}>New role</ActionButton></>}
      />
      <section className="shell-panel clients-panel role-panel" aria-label="Role management">
        {!forbidden && !error && !loading && <>
          <div className="clients-filters role-list-filters">
            <label className="clients-filter-search">
              <span className="clients-filter-label">Search</span>
              <span className="clients-search-field">
                <Search size={16} aria-hidden="true" />
                <input type="search" id="search-roles" name="search-roles" aria-label="Search roles" value={search} placeholder="Search roles" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </span>
            </label>
            <div className="clients-filter-actions">
              <button type="button" className="clients-clear-filters" onClick={() => { setSearch(''); setPage(1); }}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>
              <button type="button" className="button-secondary clients-columns-toggle" onClick={() => setShowColumnMenu((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="roles-columns"><TableColumnsSplit size={16} aria-hidden="true" /></button>
            </div>
          </div>
          <ColumnVisibilityMenu open={showColumnMenu} id="roles-columns">{ROLE_COLUMNS.map((column) => <label key={column.key} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column.key)} onChange={() => setVisibleColumns((current) => { const next = new Set(current); if (next.has(column.key)) next.delete(column.key); else next.add(column.key); return next; })} />{column.label}</label>)}</ColumnVisibilityMenu>
        </>}

        {forbidden ? (
          <ForbiddenState message="Your role cannot view roles. Ask an administrator for the role view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading roles…" />
        ) : (
          <div className="clients-grid-area role-grid-area">
            <div className="grid-wrap clients-table-scroll">
              <table className="data-grid role-list-table">
                <caption className="visually-hidden">Roles</caption>
                <thead>
                  <tr>
                    <th scope="col" className="clients-serial-heading">S/N</th>
                    {ROLE_COLUMNS.map((column) => visibleColumns.has(column.key) && <th key={column.key} scope="col">{column.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r, index) => (
                    <tr key={r.id} {...clickableRowProps(() => setViewingRole(r))}>
                      <td className="clients-serial">{(page - 1) * pageSize + index + 1}</td>
                    {visibleColumns.has('name') && <th scope="row">{r.name}</th>}
                    {visibleColumns.has('displayName') && <td>{r.displayName || r.name}</td>}
                    {visibleColumns.has('permissions') && <td>
                      {r.permissions.length ? <details className="role-permissions-preview"><summary>{r.permissions.length} grants</summary><ul>{r.permissions.map((permission) => <li key={permission}><code>{permission}</code></li>)}</ul></details> : <span className="role-no-permissions">No staff permissions</span>}
                    </td>}
                    {visibleColumns.has('source') && <td><span className={r.isTemplate ? 'loan-status-pill is-neutral' : 'loan-status-pill is-active'}>{r.isTemplate ? 'Not created' : 'Active'}</span></td>}
                    {visibleColumns.has('actions') && <td>
                      {r.isTemplate ? <span className="role-template-hint">Add standard roles to activate</span> : <span className="resource-row-actions">
                        <RowActionsMenu
                          ariaLabel={`Actions for role ${r.name}`}
                          items={[{
                            ariaLabel: `Edit role ${r.name}`,
                            label: 'Edit',
                            onSelect: () => { void openEdit(r.id); },
                          }, ...(canDeleteRoles ? [{
                            ariaLabel: `Delete role ${r.name}`,
                            label: 'Delete',
                            onSelect: () => setPendingDelete(r),
                          }] : [])]}
                        />
                      </span>}
                    </td>}
                  </tr>
                ))}
                  {visibleRows.length === 0 && <tr><td colSpan={ROLE_COLUMNS.filter((column) => visibleColumns.has(column.key)).length + 1} className="grid-empty role-empty-cell">{search ? 'No roles match this search.' : 'No roles or standard templates are available.'}</td></tr>}
                </tbody>
              </table>
            </div>
            {pagination}
          </div>
        )}
      </section>

      <DialogShell
        title={editingId ? 'Edit role' : 'Create new role'}
        open={showForm}
        onClose={() => { setShowForm(false); resetForm(); }}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => { setShowForm(false); resetForm(); }}>Cancel</ActionButton>
            <ActionButton type="submit" icon={<Save />} form="role-form" className="button-primary" disabled={saving}>
              {saving ? <><span className="ui-spinner ui-spinner--inline" aria-hidden="true" /> Saving…</> : 'Save'}
            </ActionButton>
          </>
        }
      >
        <div className="role-modal-tabs">
          <button type="button" className={tab === 'details' ? 'is-active' : ''} onClick={() => setTab('details')}>Details</button>
          <button type="button" className={tab === 'permissions' ? 'is-active' : ''} onClick={() => setTab('permissions')}>Permissions</button>
        </div>
        <form id="role-form" onSubmit={handleSubmit}>
          {tab === 'details' && (
            <fieldset className="role-form-details">
              <legend>Details</legend>
              <label><span className="required-label-text">Name <span className="required-marker" aria-hidden="true">*</span></span><input className="input" value={name} onChange={(e) => setName(e.target.value)} required disabled={!!editingId} /></label>
              <label><span className="required-label-text">Display Name <span className="required-marker" aria-hidden="true">*</span></span><input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></label>
              <label className="role-field-full"><span>Role description</span><textarea className="input" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
            </fieldset>
          )}
          {tab === 'permissions' && (
            <fieldset className="role-form-permissions">
              <legend>Permissions</legend>
              <label><input type="checkbox" checked={permissions.length === PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.code)).length} onChange={toggleAll} /> Select All</label>
              {PERMISSION_GROUPS.map((group) => (
                <div key={group.group}>
                  <strong>{group.group}</strong>
                  {group.permissions.map((p) => (
                    <label key={p.code}><input type="checkbox" checked={permissions.includes(p.code)} onChange={() => togglePermission(p.code)} /> {p.label}</label>
                  ))}
                </div>
              ))}
            </fieldset>
          )}
        </form>
      </DialogShell>
      <DialogShell
        title="Add standard roles"
        open={showTemplateConfirm}
        onClose={() => { if (!seedingRoles) setShowTemplateConfirm(false); }}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" disabled={seedingRoles} onClick={() => setShowTemplateConfirm(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<ShieldCheck />} className="button-primary" disabled={seedingRoles} onClick={() => void addMissingStandardRoles()}>
              {seedingRoles ? <><span className="ui-spinner ui-spinner--inline" aria-hidden="true" /> Adding…</> : 'Add missing roles'}
            </ActionButton>
          </>
        }
      >
        <p>Creates the 17 recommended role templates with least-privilege grants. Existing roles and permissions remain unchanged.</p>
      </DialogShell>
      <RecordDetailModal
        open={viewingRole !== null}
        title={viewingRole ? `Role: ${viewingRole.displayName || viewingRole.name}` : 'Role details'}
        onClose={() => setViewingRole(null)}
        sections={viewingRole ? [{
          title: 'Role summary',
          fields: [
            { label: 'Role name', value: viewingRole.name },
            { label: 'Display name', value: viewingRole.displayName || viewingRole.name },
            { label: 'Status', value: viewingRole.isTemplate ? 'Not created (template)' : 'Active' },
            { label: 'Permission count', value: String(viewingRole.permissions.length) },
          ],
        }] : []}
        extraContent={viewingRole && viewingRole.permissions.length > 0 ? (
          <div className="record-detail-body-box">
            {viewingRole.permissions.join(', ')}
          </div>
        ) : undefined}
        actions={viewingRole && !viewingRole.isTemplate ? (
          <ActionButton
            type="button"
            icon={<Pencil />}
            className="button-primary"
            onClick={() => {
              const id = viewingRole.id;
              setViewingRole(null);
              void openEdit(id);
            }}
          >
            Edit role
          </ActionButton>
        ) : undefined}
      />

      <DialogShell
        title="Delete role"
        open={pendingDelete !== null}
        onClose={() => { if (!deletingRole) setPendingDelete(null); }}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" disabled={deletingRole} onClick={() => setPendingDelete(null)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={deletingRole} onClick={() => void confirmDeleteRole()}>{deletingRole ? 'Deleting…' : 'Delete role'}</ActionButton>
          </>
        }
      >
        <p>Delete role {pendingDelete?.name}? A role assigned to a user cannot be deleted.</p>
      </DialogShell>
    </>
  );
}
