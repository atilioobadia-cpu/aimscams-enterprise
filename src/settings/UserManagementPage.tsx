import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Camera, ChevronDown, Mail, Pencil, Plus, Save, X, Search, RotateCcw, TableColumnsSplit, Users } from 'lucide-react';
import { apiGet, apiGetCached, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { csrfHeaders } from '../api/csrf';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { SearchableSelect } from '../ui/SearchableSelect';
import { SearchableMultiSelect } from '../ui/SearchableMultiSelect';
import { UserAvatar } from '../ui/UserAvatar';
import { ProfilePhotoModal } from '../ui/ProfilePhotoModal';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { useAuth } from '../session/AuthProvider';
import { notify } from '../ui/notify';
import './branches.css';
import './users.css';
import '../accounts/loan-applications.css';

type UserView = {
  id: string;
  email: string;
  fullName: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  isActive: boolean;
  emailConfirmed: boolean;
  roleNames: string[];
  avatarUrl?: string | null;
};

type RoleOption = { value: string; label: string };
type BranchOption = { value: string; label: string };
type LedgerOption = { value: string; label: string };
const USER_COLUMNS = [
  { key: 'email', label: 'Email address' },
  { key: 'fullName', label: 'Full name' },
  { key: 'phone', label: 'Phone number' },
  { key: 'status', label: 'Status' },
  { key: 'roles', label: 'Roles' },
  { key: 'actions', label: 'Actions' },
] as const;

const COUNTRY_CODES = [{ value: '+255', label: '+255 (Tanzania)' }];

const TRANSACTION_MODES = ['Cash', 'MNO', 'Bank', 'Transfer'];
const CLIENT_TX_PERMS = ['Deposit', 'Withdraw', 'Loan Repayment', 'Disburse Loan', 'Apply Fee/Penalty', 'Reverse Fee/Penalty', 'Error Correction'];
const GL_TX_PERMS = ['Record Receipt', 'Other Income', 'Record Payment', 'Record Expense', 'Pay Corporate Tax', 'Bank/Cash Transfer', 'Journal Entry', 'Reverse General Ledger Entry'];
const OPENING_HOURS = ['Inside Opening Hours Only', 'Any Time'];
const BACKDATED_OPTIONS = ['Today', 'Within X days', 'Current month', 'Current year', 'All time'];

export default function UserManagementPage() {
  const { user: currentUser, refresh: refreshAuth } = useAuth();
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [users, setUsers] = useState<UserView[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(USER_COLUMNS.map((column) => column.key)));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingUser, setViewingUser] = useState<UserView | null>(null);
  const [editingAvatarUrl, setEditingAvatarUrl] = useState<string | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    details: true,
    roles: true,
    branch: true,
    business: false,
    teller: false,
  });
  function toggleSection(key: string) {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }
  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesStatus = !statusFilter || (statusFilter === 'active' ? user.isActive : !user.isActive);
      const text = [user.email, user.fullName ?? '', user.phoneNumber ?? '', ...user.roleNames].join(' ').toLowerCase();
      return matchesStatus && (!term || text.includes(term));
    });
  }, [users, search, statusFilter]);
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filteredUsers, 'Users', 'users');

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
  const [sendingInviteUserId, setSendingInviteUserId] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const lookupsLoadedRef = useRef(false);

  const loadFormLookups = useCallback(async () => {
    if (lookupsLoadedRef.current) return;
    lookupsLoadedRef.current = true;
    const [rolesRes, branchesRes, ledgersRes] = await Promise.allSettled([
      apiGetCached<string[]>('/api/settings/roles', 60_000),
      apiGetCached<{ id: string; name: string }[]>('/api/settings/branches', 60_000),
      apiGetCached<{ id: string; code: string; name: string }[]>('/api/accounting/ledgers?search=', 60_000),
    ]);
    if (rolesRes.status === 'fulfilled' && Array.isArray(rolesRes.value)) {
      setAvailableRoles(rolesRes.value.map((r) => ({ value: r, label: r })));
    } else {
      lookupsLoadedRef.current = false;
    }
    if (branchesRes.status === 'fulfilled' && Array.isArray(branchesRes.value)) {
      setAvailableBranches(branchesRes.value.map((b) => ({ value: b.id, label: b.name })));
    } else {
      lookupsLoadedRef.current = false;
    }
    if (ledgersRes.status === 'fulfilled' && Array.isArray(ledgersRes.value)) {
      setLedgers(ledgersRes.value.map((l) => ({ value: l.id, label: `[${l.code}] ${l.name}` })));
    } else {
      lookupsLoadedRef.current = false;
    }
  }, []);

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

  async function openEdit(id: string) {
    void loadFormLookups();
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
      setEditingAvatarUrl(typeof data.avatarUrl === 'string' ? data.avatarUrl : null);
      setOpenSections({
        details: true,
        roles: true,
        branch: true,
        business: Boolean(data.hasWBAAccess),
        teller: Boolean(data.isTeller),
      });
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
    if (isTeller) {
      const missingTellerSettings = [
        !tellerName.trim() && 'teller name',
        !tellerBranch && 'branch',
        !generalLedger && 'general ledger',
        !overageLedger && 'overage ledger',
        !shortageLedger && 'shortage ledger',
        txModes.length === 0 && 'transaction mode',
        !openingHours && 'opening hours',
        !backdated && 'backdated posting restriction',
        backdated === 'Within X days' && (!backdatedDays || Number(backdatedDays) < 1) && 'allowed backdated days',
      ].filter((field): field is string => typeof field === 'string');

      if (missingTellerSettings.length > 0) {
        show(`Complete teller setup. Select or enter: ${missingTellerSettings.join(', ')}.`, 'error');
        return;
      }
    }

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
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null) as Record<string, unknown> | null;
        const responseError = err ?? {};
        const validationMessage = err?.errors && typeof err.errors === 'object'
          ? Object.values(err.errors as Record<string, unknown>).flat().find((value): value is string => typeof value === 'string')
          : undefined;
        const serverMessage = [responseError.error, responseError.detail, responseError.message]
          .find((value): value is string => typeof value === 'string' && value.trim().length > 0);
        const message = serverMessage
          ?? validationMessage
          ?? (typeof responseError.title === 'string' && !/^(bad request|internal server error)$/i.test(responseError.title)
            ? responseError.title
            : null)
          ?? (res.status === 401
            ? 'Your sign-in has expired. Sign in again, then retry.'
            : res.status === 403
              ? 'You do not have permission to update users.'
              : res.status === 400
                ? 'Check the required user and teller settings, then try again.'
                : res.status === 404
                  ? 'This user is no longer available. Refresh the list and try again.'
                  : res.status === 409
                    ? 'These user settings conflict with an existing record. Review the selected roles, branches, and teller ledgers.'
                    : res.status === 503 && !editingId
                      ? 'Invitation email is unavailable. Check the mail delivery settings and try again.'
                      : `The server could not save this user (HTTP ${res.status}). Retry; if it continues, share this status with support.`);
        throw new Error(message);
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

  async function resendInvitation(user: UserView) {
    if (sendingInviteUserId === user.id) return;
    setSendingInviteUserId(user.id);
    try {
      const response = await fetch(`/api/settings/users/${user.id}/resend-invitation`, {
        method: 'POST',
        credentials: 'include',
        headers: await csrfHeaders(),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        const message = typeof body?.detail === 'string'
          ? body.detail
          : typeof body?.error === 'string'
            ? body.error
            : response.status === 403
              ? 'You do not have permission to send invitations.'
              : response.status === 503
                ? 'Invitation email is unavailable. Check the mail delivery settings and try again.'
                : 'Could not send the invitation.';
        throw new Error(message);
      }
      show(`Invitation email sent to ${user.email}.`, 'success');
    } catch (err) {
      show(err instanceof Error ? err.message : 'Could not send the invitation.', 'error');
    } finally {
      setSendingInviteUserId((current) => (current === user.id ? null : current));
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
    setEditingAvatarUrl(null);
    setPhotoModalOpen(false);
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

  if (showForm) {
    return (
      <section className="pw-page" aria-labelledby="user-editor-title" aria-busy={saving}>
        <header className="pw-header-card">
          <h1 id="user-editor-title" className="pw-header-title">
            <Users size={22} className="pw-header-icon" aria-hidden="true" />
            <span>{editingId ? 'Edit User' : 'New User'}</span>
          </h1>
          <button
            type="button"
            className="pw-back-btn"
            disabled={saving}
            onClick={() => { if (!saving) { setShowForm(false); resetForm(); } }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Cancel</span>
          </button>
        </header>

        <div className="pw-card">
          <form id="user-form" onSubmit={handleSubmit}>
            <section className="pw-accordion" aria-label="User settings sections">
              {/* User Details */}
              <section className={`pw-section${openSections.details ? ' is-open' : ''}`}>
                <button type="button" className={`pw-section-trigger${openSections.details ? ' is-open' : ''}`} aria-expanded={openSections.details} onClick={() => toggleSection('details')}>
                  <span className="pw-section-title-wrap"><span>User Details</span></span>
                  <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                </button>
                {openSections.details && (
                  <fieldset className="pw-section-body pw-grid-2">
                    <legend>User Details</legend>
                    {editingId && (
                      <div className="user-photo-strip">
                        <UserAvatar
                          name={[firstName, middleName, surname].filter(Boolean).join(' ') || email}
                          email={email}
                          avatarUrl={editingAvatarUrl}
                          size={52}
                        />
                        <div className="user-photo-strip-meta">
                          <strong>Profile photo</strong>
                          <span>Shown in the sidebar, header, and staff directory.</span>
                        </div>
                        <ActionButton
                          type="button"
                          icon={<Camera />}
                          className="button-secondary"
                          onClick={() => setPhotoModalOpen(true)}
                        >
                          {editingAvatarUrl ? 'Change photo' : 'Upload photo'}
                        </ActionButton>
                      </div>
                    )}
                    <label className="pw-field"><span className="required-label-text">Name <span className="required-marker" aria-hidden="true">*</span></span><input value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></label>
                    <label className="pw-field"><span>Middle Name</span><input value={middleName} onChange={(e) => setMiddleName(e.target.value)} /></label>
                    <label className="pw-field"><span className="required-label-text">Surname <span className="required-marker" aria-hidden="true">*</span></span><input value={surname} onChange={(e) => setSurname(e.target.value)} required /></label>
                    <label className="pw-field"><span className="required-label-text">Email Address <span className="required-marker" aria-hidden="true">*</span></span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={!!editingId} /></label>
                    <div className="user-field">
                      <label htmlFor="country-code"><span className="required-label-text">Country Code <span className="required-marker" aria-hidden="true">*</span></span></label>
                      <SearchableSelect id="country-code" options={COUNTRY_CODES} value={countryCode} onChange={setCountryCode} aria-label="Country code" />
                    </div>
                    <label className="pw-field"><span className="required-label-text">Phone Number <span className="required-marker" aria-hidden="true">*</span></span><input value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>
                    <label className="pw-checkbox-field"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> <span>Is Active</span></label>
                  </fieldset>
                )}
              </section>

              {/* Roles */}
              <section className={`pw-section${openSections.roles ? ' is-open' : ''}`}>
                <button type="button" className={`pw-section-trigger${openSections.roles ? ' is-open' : ''}`} aria-expanded={openSections.roles} onClick={() => toggleSection('roles')}>
                  <span className="pw-section-title-wrap"><span>Roles</span></span>
                  <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                </button>
                {openSections.roles && (
                  <fieldset className="pw-section-body">
                    <legend>Roles</legend>
                    <div className="pw-checkbox-grid">
                      {[...availableRoles].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })).map((r) => (
                        <label key={r.value} className="pw-checkbox-item">
                          <input type="checkbox" checked={roles.includes(r.value)} onChange={() => toggleRole(r.value)} />
                          <span>{r.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </section>

              {/* Branch Access */}
              <section className={`pw-section${openSections.branch ? ' is-open' : ''}`}>
                <button type="button" className={`pw-section-trigger${openSections.branch ? ' is-open' : ''}`} aria-expanded={openSections.branch} onClick={() => toggleSection('branch')}>
                  <span className="pw-section-title-wrap"><span>Branch Access</span></span>
                  <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                </button>
                {openSections.branch && (
                  <fieldset className="pw-section-body pw-grid-2">
                    <legend>Branch Access</legend>
                    <div className="user-field pw-field-full">
                      <label htmlFor="branch-access">Select Branches</label>
                      <SearchableMultiSelect id="branch-access" options={availableBranches} value={branchIds} onChange={setBranchIds} ariaLabel="Branch access" placeholder="Select branches" />
                    </div>
                  </fieldset>
                )}
              </section>

              {/* Business Account Access */}
              <section className={`pw-section${openSections.business ? ' is-open' : ''}`}>
                <button type="button" className={`pw-section-trigger${openSections.business ? ' is-open' : ''}`} aria-expanded={openSections.business} onClick={() => toggleSection('business')}>
                  <span className="pw-section-title-wrap"><span>Business Account Access</span></span>
                  <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                </button>
                {openSections.business && (
                  <fieldset className="pw-section-body">
                    <legend>Business Account Access</legend>
                    <label className="pw-checkbox-field"><input type="checkbox" checked={hasWba} onChange={(e) => setHasWba(e.target.checked)} /> <span>Has Business Account Access</span></label>
                  </fieldset>
                )}
              </section>

              {/* Teller */}
              <section className={`pw-section${openSections.teller ? ' is-open' : ''}`}>
                <button type="button" className={`pw-section-trigger${openSections.teller ? ' is-open' : ''}`} aria-expanded={openSections.teller} onClick={() => toggleSection('teller')}>
                  <span className="pw-section-title-wrap"><span>Teller</span></span>
                  <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                </button>
                {openSections.teller && (
                  <fieldset className="pw-section-body pw-grid-2">
                    <legend>Teller</legend>
                    <label className="pw-checkbox-field"><input type="checkbox" checked={isTeller} onChange={(e) => setIsTeller(e.target.checked)} /> <span>Is Teller</span></label>
                    {isTeller && (
                      <>
                        <label className="pw-field"><span className="required-label-text">Teller Name <span className="required-marker" aria-hidden="true">*</span></span><input value={tellerName} onChange={(e) => setTellerName(e.target.value)} required /></label>
                        <div className="user-teller-field"><label htmlFor="teller-branch"><span className="required-label-text">Branch <span className="required-marker" aria-hidden="true">*</span></span></label><SearchableSelect id="teller-branch" options={availableBranches} value={tellerBranch} onChange={setTellerBranch} aria-label="Teller branch" /></div>
                        <div className="user-teller-field"><label htmlFor="general-ledger"><span className="required-label-text">General Ledger Code <span className="required-marker" aria-hidden="true">*</span></span></label><SearchableSelect id="general-ledger" options={ledgers} value={generalLedger} onChange={setGeneralLedger} aria-label="General ledger" /></div>
                        <div className="user-teller-field"><label htmlFor="reserve-ledger">Reserve Ledger Code</label><SearchableSelect id="reserve-ledger" options={ledgers} value={reserveLedger} onChange={setReserveLedger} aria-label="Reserve ledger" /></div>
                        <div className="user-teller-field"><label htmlFor="overage-ledger"><span className="required-label-text">Overage Ledger Code <span className="required-marker" aria-hidden="true">*</span></span></label><SearchableSelect id="overage-ledger" options={ledgers} value={overageLedger} onChange={setOverageLedger} aria-label="Overage ledger" /></div>
                        <div className="user-teller-field"><label htmlFor="shortage-ledger"><span className="required-label-text">Shortage Ledger Code <span className="required-marker" aria-hidden="true">*</span></span></label><SearchableSelect id="shortage-ledger" options={ledgers} value={shortageLedger} onChange={setShortageLedger} aria-label="Shortage ledger" /></div>

                        <div className="pw-checkbox-grid">
                          <label className="pw-checkbox-item"><input type="checkbox" checked={postSeparately} onChange={(e) => setPostSeparately(e.target.checked)} /> Post Principal, Interest, and Penalty Separately</label>
                          <label className="pw-checkbox-item"><input type="checkbox" checked={interBranchLookup} onChange={(e) => setInterBranchLookup(e.target.checked)} /> Allow Inter-Branch Accounts LookUp</label>
                          <label className="pw-checkbox-item"><input type="checkbox" checked={interBranchTx} onChange={(e) => setInterBranchTx(e.target.checked)} /> Allow Inter-Branch Transactions</label>
                        </div>

                        <div className="pw-perm-grid">
                          <div className="pw-perm-card">
                            <p className="pw-perm-card-title">Client Transactions</p>
                            {CLIENT_TX_PERMS.map((p) => <label key={p} className="pw-checkbox-item"><input type="checkbox" checked={clientTxPerms.includes(p)} onChange={() => toggleClientPerm(p)} /> {p}</label>)}
                          </div>
                          <div className="pw-perm-card">
                            <p className="pw-perm-card-title">General Ledger Transactions</p>
                            {GL_TX_PERMS.map((p) => <label key={p} className="pw-checkbox-item"><input type="checkbox" checked={glTxPerms.includes(p)} onChange={() => toggleGlPerm(p)} /> {p}</label>)}
                          </div>
                          <div className="pw-perm-card">
                            <p className="pw-perm-card-title">Transaction Mode Permissions <span className="required-marker" aria-hidden="true">*</span></p>
                            {TRANSACTION_MODES.map((m) => <label key={m} className="pw-checkbox-item"><input type="checkbox" checked={txModes.includes(m)} onChange={() => toggleTxMode(m)} /> {m}</label>)}
                          </div>
                        </div>

                        <div className="user-teller-field"><label htmlFor="opening-hours"><span className="required-label-text">Opening Hours Allowed Posting Time <span className="required-marker" aria-hidden="true">*</span></span></label><SearchableSelect id="opening-hours" options={OPENING_HOURS.map((o) => ({ value: o, label: o }))} value={openingHours} onChange={setOpeningHours} aria-label="Opening hours" /></div>
                        <div className="user-teller-field"><label htmlFor="backdated"><span className="required-label-text">Backdated Posting Restriction Type <span className="required-marker" aria-hidden="true">*</span></span></label><SearchableSelect id="backdated" options={BACKDATED_OPTIONS.map((o) => ({ value: o, label: o }))} value={backdated} onChange={setBackdated} aria-label="Backdated restriction" /></div>
                        {backdated === 'Within X days' && <label className="pw-field"><span className="required-label-text">Backdated Allowed Days <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min={1} max={365} value={backdatedDays} onChange={(e) => setBackdatedDays(e.target.value)} required /></label>}
                      </>
                    )}
                  </fieldset>
                )}
              </section>
            </section>

            <footer className="pw-footer">
              <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => { setShowForm(false); resetForm(); }}>Cancel</ActionButton>
              <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>{saving ? <><span className="ui-spinner ui-spinner--inline" aria-hidden="true" /> Saving…</> : 'Save'}</ActionButton>
            </footer>
          </form>
        </div>

        {editingId && (
          <ProfilePhotoModal
            open={photoModalOpen}
            onClose={() => setPhotoModalOpen(false)}
            currentAvatarUrl={editingAvatarUrl}
            displayName={[firstName, middleName, surname].filter(Boolean).join(' ') || email}
            email={email}
            uploadEndpoint={`/api/settings/users/${editingId}/avatar`}
            title="Staff profile photo"
            onUpdated={async (nextUrl) => {
              setEditingAvatarUrl(nextUrl);
              await load();
              if (currentUser?.id === editingId) {
                await refreshAuth();
              }
            }}
          />
        )}
      </section>
    );
  }

  return (
    <>
      <PageHeader
        title="User Management"
        icon={<Users size={20} />}
        trail={[{ label: 'Settings' }, { label: 'Users' }]}
        actions={<ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => { void loadFormLookups(); setEditingId(null); resetForm(); setShowForm(true); }}>New user</ActionButton>}
      />
      <section className="shell-panel" aria-label="User management">
        {!forbidden && !error && !loading && <>
          <div className="clients-filters accounts-list-filters user-list-filters accounts-compact-filters">
            <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-users" aria-label="Search users" value={search} placeholder="Search users" onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></span></label>
            <PopupSelect ariaLabel="User status filter" label="Status" value={statusFilter} options={[{ value: '', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} onChange={(value) => { setStatusFilter(value); setPage(1); }} floatingMenu />
            <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setStatusFilter(''); setPage(1); }}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="users-columns"><TableColumnsSplit size={16} aria-hidden="true" /></button>
            </div>
          </div>
          <ColumnVisibilityMenu open={showColumnMenu} id="users-columns">{USER_COLUMNS.map((column) => <label key={column.key} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column.key)} onChange={() => setVisibleColumns((current) => { const next = new Set(current); if (next.has(column.key)) next.delete(column.key); else next.add(column.key); return next; })} />{column.label}</label>)}</ColumnVisibilityMenu>
        </>}

        {forbidden ? (
          <ForbiddenState message="Your role cannot view users. Ask an administrator for the user view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading users…" />
        ) : (
          <div className="branch-table-wrap table-scroll">
            <table className="branch-table">
              <caption className="visually-hidden">Staff users</caption>
              <thead>
                <tr>
                  <th scope="col" className="ui-serial-number">S/N</th>
                  {USER_COLUMNS.map((column) => visibleColumns.has(column.key) && <th key={column.key} scope="col">{column.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((u, index) => (
                  <tr key={u.id} {...clickableRowProps(() => setViewingUser(u))}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    {visibleColumns.has('email') && <th scope="row">{u.email}</th>}
                    {visibleColumns.has('fullName') && <td><span className="loan-person-cell"><UserAvatar name={u.fullName || u.email} email={u.email} avatarUrl={u.avatarUrl} size={30} /><span>{u.fullName || 'N/A'}</span></span></td>}
                    {visibleColumns.has('phone') && <td>{u.phoneNumber || 'N/A'}</td>}
                    {visibleColumns.has('status') && <td>{!u.isActive ? <span className="loan-status-pill is-rejected">Inactive</span> : !u.emailConfirmed ? <span className="loan-status-pill is-pending">Pending</span> : <span className="loan-status-pill is-active">Active</span>}</td>}
                    {visibleColumns.has('roles') && <td>{u.roleNames.join(', ')}</td>}
                    {visibleColumns.has('actions') && <td>
                      <span className="resource-row-actions">
                        <RowActionsMenu
                          ariaLabel={`Actions for user ${u.email}`}
                          items={[{
                            ariaLabel: `Edit user ${u.email}`,
                            label: 'Edit',
                            onSelect: () => { void openEdit(u.id); },
                          }, ...(u.isActive ? [{
                            ariaLabel: `${u.emailConfirmed ? 'Send' : 'Resend'} invitation to ${u.email}`,
                            label: sendingInviteUserId === u.id
                              ? 'Sending invitation…'
                              : u.emailConfirmed
                                ? 'Send invitation'
                                : 'Resend invitation',
                            onSelect: () => { void resendInvitation(u); },
                          }] : [])]}
                        />
                      </span>
                    </td>}
                  </tr>
                ))}
                {visibleRows.length === 0 && <tr><td colSpan={Math.max(1, USER_COLUMNS.filter((column) => visibleColumns.has(column.key)).length + 1)} className="user-empty-cell table-empty-row">{search || statusFilter ? 'No users match these filters.' : 'No staff users are configured for this institution.'}</td></tr>}
              </tbody>
            </table>
            {visibleRows.length > 0 && pagination}
          </div>
        )}
      </section>

      <RecordDetailModal
        open={viewingUser !== null}
        title="Staff user details"
        onClose={() => setViewingUser(null)}
        headerExtra={viewingUser ? (
          <>
            <UserAvatar
              name={viewingUser.fullName || viewingUser.email}
              email={viewingUser.email}
              avatarUrl={viewingUser.avatarUrl}
              size={56}
            />
            <div className="record-detail-header-meta">
              <strong>{viewingUser.fullName || 'Unnamed user'}</strong>
              <span>{viewingUser.email}</span>
            </div>
            {!viewingUser.isActive
              ? <span className="loan-status-pill is-rejected">Inactive</span>
              : !viewingUser.emailConfirmed
                ? <span className="loan-status-pill is-pending">Pending</span>
                : <span className="loan-status-pill is-active">Active</span>}
          </>
        ) : undefined}
        sections={viewingUser ? [{
          title: 'Account details',
          fields: [
            { label: 'Full name', value: viewingUser.fullName || 'N/A' },
            { label: 'Email address', value: viewingUser.email },
            { label: 'Phone number', value: viewingUser.phoneNumber || 'N/A' },
            { label: 'Country code', value: viewingUser.countryCode || 'N/A' },
            { label: 'Email confirmed', value: viewingUser.emailConfirmed ? 'Yes' : 'No' },
            { label: 'Roles', value: viewingUser.roleNames.length ? viewingUser.roleNames.join(', ') : 'None assigned', wide: true },
          ],
        }] : []}
        actions={viewingUser ? (
          <>
            {viewingUser.isActive && (
              <ActionButton
                type="button"
                icon={<Mail />}
                className="button-secondary"
                disabled={sendingInviteUserId === viewingUser.id}
                onClick={() => { void resendInvitation(viewingUser); }}
              >
                {sendingInviteUserId === viewingUser.id
                  ? 'Sending…'
                  : viewingUser.emailConfirmed
                    ? 'Send invitation'
                    : 'Resend invitation'}
              </ActionButton>
            )}
            <ActionButton
              type="button"
              icon={<Pencil />}
              className="button-primary"
              onClick={() => {
                const id = viewingUser.id;
                setViewingUser(null);
                void openEdit(id);
              }}
            >
              Edit user
            </ActionButton>
          </>
        ) : undefined}
      />
    </>
  );
}
