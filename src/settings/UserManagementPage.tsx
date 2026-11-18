import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { apiGet, isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { SearchableSelect } from '../ui/SearchableSelect';
import { useToast } from '../ui/Toast';
import './branches.css';
import './users.css';

type UserView = {
  id: string;
  email: string;
  fullName: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  isActive: boolean;
  roleNames: string[];
};

type RoleOption = { value: string; label: string };
type BranchOption = { value: string; label: string };
type LedgerOption = { value: string; label: string };

const COUNTRY_CODES = [{ value: '+255', label: '+255 (Tanzania)' }];

const TRANSACTION_MODES = ['Cash', 'MNO', 'Bank', 'Transfer'];
const CLIENT_TX_PERMS = ['Deposit', 'Withdraw', 'Loan Repayment', 'Disburse Loan', 'Apply Fee/Penalty', 'Reverse Fee/Penalty', 'Error Correction'];
const GL_TX_PERMS = ['Record Receipt', 'Other Income', 'Record Payment', 'Record Expense', 'Pay Corporate Tax', 'Bank/Cash Transfer', 'Journal Entry', 'Reverse General Ledger Entry'];
const OPENING_HOURS = ['Inside Opening Hours Only', 'Any Time'];
const BACKDATED_OPTIONS = ['Today', 'Within X days', 'Current month', 'Current year', 'All time'];

export default function UserManagementPage() {
  const { show } = useToast();
  const [users, setUsers] = useState<UserView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [dialogOffset, setDialogOffset] = useState({ x: 0, y: 0 });
  const offsetRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);

  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [surname, setSurname] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+255');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [roles, setRoles] = useState<string[]>([]);
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>([]);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [availableBranches, setAvailableBranches] = useState<BranchOption[]>([]);
  const [hasWba, setHasWba] = useState(false);
  const [isTeller, setIsTeller] = useState(false);

  const [tellerName, setTellerName] = useState('');
  const [tellerBranch, setTellerBranch] = useState('');
  const [generalLedger, setGeneralLedger] = useState('');
  const [reserveLedger, setReserveLedger] = useState('');
  const [overageLedger, setOverageLedger] = useState('');
  const [shortageLedger, setShortageLedger] = useState('');
  const [postSeparately, setPostSeparately] = useState(false);
  const [interBranchLookup, setInterBranchLookup] = useState(false);
  const [interBranchTx, setInterBranchTx] = useState(false);
  const [txModes, setTxModes] = useState<string[]>([]);
  const [clientTxPerms, setClientTxPerms] = useState<string[]>([]);
  const [glTxPerms, setGlTxPerms] = useState<string[]>([]);
  const [openingHours, setOpeningHours] = useState('');
  const [backdated, setBackdated] = useState('');
  const [backdatedDays, setBackdatedDays] = useState('');
  const [ledgers, setLedgers] = useState<LedgerOption[]>([]);

  const [saving, setSaving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<UserView[]>('/api/settings/users', controller.signal);
      if (controller.signal.aborted) return;
      setUsers(data);
    } catch (reason) {
      if (controller.signal.aborted) return;
      if (isApiError(reason) && reason.status === 401) return;
      if (isApiError(reason) && reason.status === 403) setForbidden(true);
      else setError('Could not load users.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  useEffect(() => {
    if (!showForm) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [showForm]);

  useEffect(() => {
    function resetPosition() {
      offsetRef.current = { x: 0, y: 0 };
      setDialogOffset(offsetRef.current);
    }
    window.addEventListener('resize', resetPosition);
    return () => window.removeEventListener('resize', resetPosition);
  }, []);

  useEffect(() => {
    fetch('/api/settings/roles', { credentials: 'include' })
      .then((r) => r.json())
      .then((data: string[]) => setAvailableRoles(data.map((r) => ({ value: r, label: r }))))
      .catch(() => {});
    fetch('/api/settings/branches', { credentials: 'include' })
      .then((r) => r.json())
      .then((data: { id: string; name: string }[]) =>
        setAvailableBranches(data.map((b) => ({ value: b.id, label: b.name }))))
      .catch(() => {});
    fetch('/api/accounting/ledgers?search=', { credentials: 'include' })
      .then((r) => r.json())
      .then((data: { id: string; code: string; name: string }[]) =>
        setLedgers(data.map((l) => ({ value: l.id, label: `[${l.code}] ${l.name}` }))))
      .catch(() => {});
  }, []);

  async function openEdit(id: string) {
    try {
      const res = await fetch(`/api/settings/users/${id}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load user.');
      const data = await res.json();
      setEditingId(id);
      setFirstName(data.firstName || '');
      setMiddleName(data.middleName || '');
      setSurname(data.surname || '');
      setEmail(data.email || '');
      setCountryCode(data.countryCode || '+255');
      setPhone(data.phoneNumber || '');
      setIsActive(data.isActive);
      setRoles(data.roleNames || []);
      setBranchIds(data.branchIds || []);
      setHasWba(data.hasWBAAccess || false);
      setIsTeller(data.isTeller || false);
      if (data.tellerInfo) {
        const t = data.tellerInfo;
        setTellerName(t.tellerName || '');
        setTellerBranch(t.branchId || '');
        setGeneralLedger(t.generalLedgerId || '');
        setReserveLedger(t.reserveLedgerId || '');
        setOverageLedger(t.overageLedgerId || '');
        setShortageLedger(t.shortageLedgerId || '');
        setPostSeparately(t.postPrincipalInterestPenaltySeparately || false);
        setInterBranchLookup(t.allowInterBranchAccountsLookup || false);
        setInterBranchTx(t.allowInterBranchTransactions || false);
        setTxModes(t.transactionModes || []);
        setClientTxPerms(t.clientTransactionPermissions || []);
        setGlTxPerms(t.generalLedgerTransactionPermissions || []);
        setOpeningHours(t.openingHoursPosting || '');
        setBackdated(t.backdatedRestriction || '');
        setBackdatedDays(t.backdatedAllowedDays ? String(t.backdatedAllowedDays) : '');
      }
      setShowForm(true);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to load user.', 'error');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        firstName,
        middleName: middleName || null,
        surname,
        email,
        countryCode,
        phoneNumber: phone,
        roleNames: roles,
        branchIds: branchIds,
        hasWBAAccess: hasWba,
        isTeller,
        isActive,
        tellerInfo: isTeller
          ? {
              branchId: tellerBranch,
              tellerName,
              generalLedgerId: generalLedger,
              reserveLedgerId: reserveLedger || null,
              overageLedgerId: overageLedger,
              shortageLedgerId: shortageLedger,
              postPrincipalInterestPenaltySeparately: postSeparately,
              allowInterBranchAccountsLookup: interBranchLookup,
              allowInterBranchTransactions: interBranchTx,
              transactionModes: txModes,
              openingHoursPosting: openingHours,
              backdatedRestriction: backdated,
              backdatedAllowedDays: backdated === 'Within X days' ? Number(backdatedDays) : null,
              clientTransactionPermissions: clientTxPerms,
              generalLedgerTransactionPermissions: glTxPerms,
            }
          : null,
      };
      const url = editingId ? `/api/settings/users/${editingId}` : '/api/settings/users/invite';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to save user.');
      }
      show(editingId ? 'User updated.' : 'Invitation sent.', 'success');
      setShowForm(false);
      resetForm();
      void load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to save user.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setFirstName(''); setMiddleName(''); setSurname(''); setEmail('');
    setCountryCode('+255'); setPhone(''); setIsActive(true);
    setRoles([]); setBranchIds([]); setHasWba(false); setIsTeller(false);
    setTellerName(''); setTellerBranch(''); setGeneralLedger(''); setReserveLedger('');
    setOverageLedger(''); setShortageLedger(''); setPostSeparately(false);
    setInterBranchLookup(false); setInterBranchTx(false); setTxModes([]);
    setClientTxPerms([]); setGlTxPerms([]); setOpeningHours(''); setBackdated(''); setBackdatedDays('');
    setEditingId(null);
    offsetRef.current = { x: 0, y: 0 };
    setDialogOffset(offsetRef.current);
  }

  function moveDialog(x: number, y: number) {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const baseX = rect.left - offsetRef.current.x;
    const baseY = rect.top - offsetRef.current.y;
    const next = {
      x: Math.max(-baseX, Math.min(x, window.innerWidth - rect.width - baseX)),
      y: Math.max(-baseY, Math.min(y, window.innerHeight - rect.height - baseY)),
    };
    offsetRef.current = next;
    setDialogOffset(next);
  }

  function startDragging(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    dragRef.current = { x: event.clientX, y: event.clientY, offsetX: offsetRef.current.x, offsetY: offsetRef.current.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragDialog(event: PointerEvent<HTMLDivElement>) {
    const start = dragRef.current;
    if (!start) return;
    moveDialog(start.offsetX + event.clientX - start.x, start.offsetY + event.clientY - start.y);
  }

  function toggleRole(r: string) {
    setRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  }

  function toggleTxMode(m: string) {
    setTxModes((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }

  function toggleClientPerm(p: string) {
    setClientTxPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  function toggleGlPerm(p: string) {
    setGlTxPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  const pageCount = Math.max(1, Math.ceil(users.length / 10));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleUsers = users.slice(currentPage * 10, currentPage * 10 + 10);

  return (
    <>
      <PageHeader title="Users" trail={[{ label: 'Settings' }, { label: 'Users' }]} />
      <section className="shell-panel" aria-label="User management">
        <div className="user-toolbar">
          <h2>Staff users</h2>
          <button type="button" className="button-primary" onClick={() => { setEditingId(null); resetForm(); setShowForm(true); }}>
            New user
          </button>
        </div>

        {forbidden ? (
          <ForbiddenState message="Your role cannot view users. Ask an administrator for the user view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading users…" />
        ) : users.length === 0 ? (
          <EmptyState title="No users." description="No staff users are configured for this institution." />
        ) : (
          <div className="branch-table-wrap">
            <table className="branch-table">
              <caption className="visually-hidden">Staff users</caption>
              <thead>
                <tr>
                  <th scope="col">Email address</th>
                  <th scope="col">Full name</th>
                  <th scope="col">Phone number</th>
                  <th scope="col">Status</th>
                  <th scope="col">Roles</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((u) => (
                  <tr key={u.id}>
                    <th scope="row">{u.email}</th>
                    <td>{u.fullName || 'N/A'}</td>
                    <td>{u.phoneNumber || 'N/A'}</td>
                    <td>{u.isActive ? 'Active' : 'Inactive'}</td>
                    <td>{u.roleNames.join(', ')}</td>
                    <td><button type="button" className="button-secondary" onClick={() => void openEdit(u.id)}>Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="user-pagination">
              <p className="branch-row-count" role="status">
                {currentPage * 10 + 1}–{Math.min((currentPage + 1) * 10, users.length)} of {users.length} {users.length === 1 ? 'user' : 'users'}
              </p>
              <nav aria-label="User pages">
                <button type="button" className="button-secondary" aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
                <span>Page {currentPage + 1} of {pageCount}</span>
                <button type="button" className="button-secondary" aria-label="Next page" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>Next</button>
              </nav>
            </div>
          </div>
        )}
      </section>

      {showForm && (
        <dialog ref={dialogRef} className="user-editor" style={{ transform: `translate(${dialogOffset.x}px, ${dialogOffset.y}px)` }} aria-labelledby="user-editor-title" onCancel={(event) => { event.preventDefault(); if (!saving) { setShowForm(false); resetForm(); } }}>
          <div className="user-editor-header">
            <div className="user-editor-drag-handle" onPointerDown={startDragging} onPointerMove={dragDialog} onPointerUp={() => { dragRef.current = null; }} onPointerCancel={() => { dragRef.current = null; }}>
              <h2 id="user-editor-title">{editingId ? 'Edit user' : 'New user'}</h2>
              <p>Drag to move · Fields marked * are required.</p>
            </div>
            <div className="user-editor-move">
              <button type="button" aria-label="Move dialog left" onClick={() => moveDialog(offsetRef.current.x - 40, offsetRef.current.y)}>←</button>
              <button type="button" aria-label="Move dialog up" onClick={() => moveDialog(offsetRef.current.x, offsetRef.current.y - 40)}>↑</button>
              <button type="button" aria-label="Move dialog down" onClick={() => moveDialog(offsetRef.current.x, offsetRef.current.y + 40)}>↓</button>
              <button type="button" aria-label="Move dialog right" onClick={() => moveDialog(offsetRef.current.x + 40, offsetRef.current.y)}>→</button>
              <button type="button" aria-label="Center dialog" onClick={() => moveDialog(0, 0)}>Center</button>
            </div>
          </div>
          <div className="user-editor-body">
            <form onSubmit={handleSubmit}>
              <fieldset className="user-details">
                <legend>User details</legend>
                <label>Name *<input value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></label>
                <label>Middle Name<input value={middleName} onChange={(e) => setMiddleName(e.target.value)} /></label>
                <label>Surname *<input value={surname} onChange={(e) => setSurname(e.target.value)} required /></label>
                <label>Email Address *<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={!!editingId} /></label>
                <div className="user-field"><label htmlFor="country-code">Country code *</label>
                <SearchableSelect id="country-code" options={COUNTRY_CODES} value={countryCode} onChange={setCountryCode} aria-label="Country code" /></div>
                <label>Phone Number *<input value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>
                <label><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Is Active</label>
              </fieldset>

              <fieldset className="user-choices">
                <legend>Roles</legend>
                {availableRoles.map((r) => (
                  <label key={r.value}><input type="checkbox" checked={roles.includes(r.value)} onChange={() => toggleRole(r.value)} /> {r.label}</label>
                ))}
              </fieldset>

              <fieldset className="user-branch">
                <legend>Branch Access</legend>
                <label htmlFor="branch-access">Select branches</label>
                <SearchableSelect id="branch-access" options={availableBranches} value={branchIds[0] || ''} onChange={(v) => setBranchIds(v ? [v] : [])} aria-label="Branch access" />
              </fieldset>

              <fieldset className="user-choices">
                <legend>WBA Access</legend>
                <label><input type="checkbox" checked={hasWba} onChange={(e) => setHasWba(e.target.checked)} /> Has WBA Access</label>
              </fieldset>

              <fieldset className="user-teller">
                <legend>Teller access</legend>
                <label><input type="checkbox" checked={isTeller} onChange={(e) => setIsTeller(e.target.checked)} /> Is teller</label>
                {isTeller && (
                  <>
                    <label>Teller Name *<input value={tellerName} onChange={(e) => setTellerName(e.target.value)} required /></label>
                    <label htmlFor="teller-branch">Branch *</label>
                    <SearchableSelect id="teller-branch" options={availableBranches} value={tellerBranch} onChange={setTellerBranch} aria-label="Teller branch" />
                    <label htmlFor="general-ledger">General Ledger Code *</label>
                    <SearchableSelect id="general-ledger" options={ledgers} value={generalLedger} onChange={setGeneralLedger} aria-label="General ledger" />
                    <label htmlFor="reserve-ledger">Reserve Ledger Code</label>
                    <SearchableSelect id="reserve-ledger" options={ledgers} value={reserveLedger} onChange={setReserveLedger} aria-label="Reserve ledger" />
                    <label htmlFor="overage-ledger">Overage Ledger Code *</label>
                    <SearchableSelect id="overage-ledger" options={ledgers} value={overageLedger} onChange={setOverageLedger} aria-label="Overage ledger" />
                    <label htmlFor="shortage-ledger">Shortage Ledger Code *</label>
                    <SearchableSelect id="shortage-ledger" options={ledgers} value={shortageLedger} onChange={setShortageLedger} aria-label="Shortage ledger" />
                    <label><input type="checkbox" checked={postSeparately} onChange={(e) => setPostSeparately(e.target.checked)} /> Post Principal, Interest, and Penalty Separately</label>
                    <label><input type="checkbox" checked={interBranchLookup} onChange={(e) => setInterBranchLookup(e.target.checked)} /> Allow Inter-Branch Accounts LookUp</label>
                    <label><input type="checkbox" checked={interBranchTx} onChange={(e) => setInterBranchTx(e.target.checked)} /> Allow Inter-Branch Transactions</label>
                    <div>Client Transactions
                      {CLIENT_TX_PERMS.map((p) => (
                        <label key={p}><input type="checkbox" checked={clientTxPerms.includes(p)} onChange={() => toggleClientPerm(p)} /> {p}</label>
                      ))}
                    </div>
                    <div>General Ledger Transactions
                      {GL_TX_PERMS.map((p) => (
                        <label key={p}><input type="checkbox" checked={glTxPerms.includes(p)} onChange={() => toggleGlPerm(p)} /> {p}</label>
                      ))}
                    </div>
                    <div>Transaction Mode Permissions *
                      {TRANSACTION_MODES.map((m) => (
                        <label key={m}><input type="checkbox" checked={txModes.includes(m)} onChange={() => toggleTxMode(m)} /> {m}</label>
                      ))}
                    </div>
                    <label htmlFor="opening-hours">Opening Hours Allowed Posting Time *</label>
                    <SearchableSelect id="opening-hours" options={OPENING_HOURS.map((o) => ({ value: o, label: o }))} value={openingHours} onChange={setOpeningHours} aria-label="Opening hours" />
                    <label htmlFor="backdated">Backdated Posting Restriction Type *</label>
                    <SearchableSelect id="backdated" options={BACKDATED_OPTIONS.map((o) => ({ value: o, label: o }))} value={backdated} onChange={setBackdated} aria-label="Backdated restriction" />
                    {backdated === 'Within X days' && (
                      <label>Backdated Allowed Days *<input type="number" min={1} max={365} value={backdatedDays} onChange={(e) => setBackdatedDays(e.target.value)} required /></label>
                    )}
                  </>
                )}
              </fieldset>

              <div className="user-form-actions">
                <button type="button" className="button-secondary" onClick={() => { setShowForm(false); resetForm(); }}>Cancel</button>
                <button type="submit" className="button-primary" disabled={saving}>{saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving…</> : 'Save'}</button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </>
  );
}
