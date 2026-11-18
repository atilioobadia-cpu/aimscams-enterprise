import { useCallback, useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { PageHeader } from '../ui/PageHeader';
import { Modal } from '../ui/Modal';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import '../settings/branches.css';

type SavingsAccountView = {
  id: string;
  accountNumber: string;
  accountName: string | null;
  clientId: string;
  productId: string;
  type: string;
  status: string;
  createdAt: string;
};

type SavingsDraft = {
  accountNumber: string;
  accountName: string;
  clientId: string;
  productId: string;
  type: string;
  status: string;
};

const emptyDraft: SavingsDraft = {
  accountNumber: '',
  accountName: '',
  clientId: '',
  productId: '',
  type: 'Savings',
  status: 'Active',
};

export default function SavingsPage() {
  const { show } = useToast();
  const [accounts, setAccounts] = useState<SavingsAccountView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SavingsDraft>(emptyDraft);
  const [viewing, setViewing] = useState<SavingsAccountView | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavingsAccountView | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const { visibleRows, pagination } = usePagedRows(accounts, 'Savings accounts');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/access/savings-accounts', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load savings accounts.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setAccounts(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load savings accounts.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  function openCreate() {
    setDraft(emptyDraft);
    setEditingId(null);
    setActionError(null);
    setFormOpen(true);
  }

  function openEdit(account: SavingsAccountView) {
    setDraft({
      accountNumber: account.accountNumber,
      accountName: account.accountName ?? '',
      clientId: account.clientId,
      productId: account.productId,
      type: account.type,
      status: account.status,
    });
    setEditingId(account.id);
    setActionError(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setActionError(null);
  }

  async function save() {
    if (!draft.accountNumber.trim() || !draft.clientId.trim() || !draft.productId.trim()) {
      setActionError('Account number, client ID and product ID are required.');
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch(
        editingId ? `/api/access/savings-accounts/${editingId}` : '/api/access/savings-accounts',
        {
          method: editingId ? 'PUT' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
          body: JSON.stringify({
            ...draft,
            accountNumber: draft.accountNumber.trim(),
            accountName: draft.accountName.trim() || null,
            clientId: draft.clientId.trim(),
            productId: draft.productId.trim(),
          }),
        },
      );
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail?.error || 'Could not save the savings account.');
      }
      show(editingId ? 'Savings account updated.' : 'Savings account created.', 'success');
      closeForm();
      void load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not save the savings account.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/access/savings-accounts/${pendingDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail?.error || 'Could not delete the savings account.');
      }
      show('Savings account deleted.', 'success');
      setPendingDelete(null);
      void load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not delete the savings account.');
      setPendingDelete(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Savings"
        trail={[{ label: 'Accounts' }, { label: 'Savings' }]}
        meta={<span className="ui-data-source">Connected data</span>}
        actions={<button type="button" className="button-primary" onClick={openCreate}>New savings account</button>}
      />
      <section className="shell-panel" aria-label="Savings accounts">
        {forbidden ? (
          <ForbiddenState message="Your role cannot view savings accounts." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading savings accounts…" />
        ) : accounts.length === 0 ? (
          <EmptyState title="No savings accounts." description="No savings accounts are configured." />
        ) : (
          <>
            <div className="branch-table-wrap">
              <table className="branch-table">
                <caption className="visually-hidden">Savings accounts</caption>
                <thead>
                  <tr>
                    <th scope="col">Account number</th>
                    <th scope="col">Account name</th>
                    <th scope="col">Type</th>
                    <th scope="col">Status</th>
                    <th scope="col">Created</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((a) => (
                    <tr key={a.id}>
                      <th scope="row">{a.accountNumber}</th>
                      <td>{a.accountName || 'N/A'}</td>
                      <td>{a.type}</td>
                      <td>{a.status}</td>
                      <td>{new Date(a.createdAt).toLocaleDateString()}</td>
                      <td>
                        <span className="resource-row-actions">
                          <RowActionsMenu
                            ariaLabel={`Actions for savings account ${a.accountNumber}`}
                            items={[
                              {
                                ariaLabel: `View savings account ${a.accountNumber}`,
                                label: 'View',
                                onSelect: () => setViewing(a),
                              },
                              {
                                ariaLabel: `Edit savings account ${a.accountNumber}`,
                                label: 'Edit',
                                onSelect: () => openEdit(a),
                              },
                              {
                                ariaLabel: `Delete savings account ${a.accountNumber}`,
                                label: 'Delete',
                                onSelect: () => setPendingDelete(a),
                                danger: true,
                              },
                            ]}
                          />
                        </span>
                      </td>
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
        title={editingId ? 'Edit savings account' : 'New savings account'}
        open={formOpen}
        movable
        onClose={closeForm}
        footer={
          <>
            <button type="button" className="button-secondary" onClick={closeForm}>Cancel</button>
            <button type="button" className="button-primary" onClick={() => void save()} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </>
        }
      >
        <form className="resource-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <label className="resource-field">
            <span>Account number *</span>
            <input className="input" value={draft.accountNumber} onChange={(event) => setDraft({ ...draft, accountNumber: event.target.value })} required />
          </label>
          <label className="resource-field">
            <span>Account name</span>
            <input className="input" value={draft.accountName} onChange={(event) => setDraft({ ...draft, accountName: event.target.value })} />
          </label>
          <label className="resource-field">
            <span>Client ID *</span>
            <input className="input" value={draft.clientId} onChange={(event) => setDraft({ ...draft, clientId: event.target.value })} required />
          </label>
          <label className="resource-field">
            <span>Product ID *</span>
            <input className="input" value={draft.productId} onChange={(event) => setDraft({ ...draft, productId: event.target.value })} required />
          </label>
          <label className="resource-field">
            <span>Type</span>
            <select className="input" value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}>
              <option value="Savings">Savings</option>
              <option value="Current">Current</option>
              <option value="Deposit">Deposit</option>
            </select>
          </label>
          <label className="resource-field">
            <span>Status</span>
            <select className="input" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </label>
        </form>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
      </Modal>

      <Modal
        title="Savings account details"
        open={viewing !== null}
        movable
        onClose={() => setViewing(null)}
        footer={<button type="button" className="button-primary" onClick={() => setViewing(null)}>Close</button>}
      >
        <dl className="resource-details">
          <div><dt>Account number</dt><dd>{viewing?.accountNumber}</dd></div>
          <div><dt>Account name</dt><dd>{viewing?.accountName || '—'}</dd></div>
          <div><dt>Client ID</dt><dd>{viewing?.clientId}</dd></div>
          <div><dt>Product ID</dt><dd>{viewing?.productId}</dd></div>
          <div><dt>Type</dt><dd>{viewing?.type}</dd></div>
          <div><dt>Status</dt><dd>{viewing?.status}</dd></div>
          <div><dt>Created</dt><dd>{viewing ? new Date(viewing.createdAt).toLocaleString() : '—'}</dd></div>
        </dl>
      </Modal>

      <Modal
        title="Delete savings account"
        open={pendingDelete !== null}
        movable
        onClose={() => setPendingDelete(null)}
        footer={
          <>
            <button type="button" className="button-secondary" onClick={() => setPendingDelete(null)}>Cancel</button>
            <button type="button" className="button-primary" onClick={() => void confirmDelete()} disabled={saving}>Delete account</button>
          </>
        }
      >
        <p>Delete {pendingDelete?.accountNumber}? This uses the connected savings account endpoint.</p>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
      </Modal>
    </>
  );
}
