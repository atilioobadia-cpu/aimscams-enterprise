import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Building2, Calendar, Clock3, Copy, Plus, Save, Trash2, X } from 'lucide-react';
import { isApiError } from '../api/client';
import { Link, useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { PageHeader } from '../ui/PageHeader';
import { DatePicker } from '../ui/DatePicker';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import {
  createBranch,
  draftFromBranch,
  draftPayload,
  emptyDraft,
  getBranch,
  updateBranch,
  validateBranch,
  type Branch,
  type BranchDraft,
  type BranchSpecialDateDraft,
  type Weekday,
} from './branches';
import './branches.css';

type BranchWizardPageProps = {
  branchId?: string;
};

export default function BranchWizardPage({ branchId }: BranchWizardPageProps) {
  const editing = Boolean(branchId);
  const { can } = useAuth();
  const { navigate } = useRouter();
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };

  const [branch, setBranch] = useState<Branch | null>(null);
  const [draft, setDraft] = useState<BranchDraft>(() => emptyDraft(false));
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadBranch = useCallback(async () => {
    if (!branchId) {
      setLoading(false);
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setLoadError(null);
    setNotFound(false);
    setForbidden(false);

    try {
      const loaded = await getBranch(branchId, controller.signal);
      if (controller.signal.aborted) return;
      setBranch(loaded);
      setDraft(draftFromBranch(loaded));
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (isApiError(failure) && failure.status === 404) {
        setNotFound(true);
      } else if (isApiError(failure) && failure.status === 403) {
        setForbidden(true);
      } else {
        setLoadError(isApiError(failure) ? failure.message : 'Could not load this branch.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    void loadBranch();
    return () => controllerRef.current?.abort();
  }, [loadBranch]);

  function update(patch: Partial<BranchDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setSaveError(null);
  }

  function updateSchedule(day: Weekday, patch: Partial<BranchDraft['schedule'][number]>) {
    update({
      schedule: draft.schedule.map((row) => (row.day === day ? { ...row, ...patch } : row)),
    });
  }

  function updateSpecialDate(index: number, patch: Partial<BranchSpecialDateDraft>) {
    update({
      specialDates: draft.specialDates.map((row, position) => (
        position === index ? { ...row, ...patch } : row
      )),
    });
  }

  function addSpecialDate() {
    update({
      specialDates: [
        ...draft.specialDates,
        { id: crypto.randomUUID(), date: '', name: '', isClosed: true, open: '', close: '' },
      ],
    });
  }

  function removeSpecialDate(index: number) {
    update({ specialDates: draft.specialDates.filter((_row, position) => position !== index) });
  }

  function copyMondayToAll() {
    const monday = draft.schedule[0];
    if (!monday) return;
    update({
      schedule: draft.schedule.map((row, idx) => (
        idx === 0 ? row : { ...row, isOpen: monday.isOpen, open: monday.open, close: monday.close }
      )),
    });
    notify.info({ title: 'Schedule copied', message: 'Monday opening hours were applied to all days.' });
  }

  async function save() {
    if (saving) return;

    const nextErrors = validateBranch(draft);
    setErrors(nextErrors);
    setSaveError(null);
    const firstKey = Object.keys(nextErrors)[0];
    if (firstKey) {
      const message = nextErrors[firstKey] || 'Complete the required fields before saving.';
      setSaveError(message);
      notify.error({ title: 'Complete required fields', message });
      return;
    }

    setSaving(true);
    try {
      if (branchId) {
        await updateBranch(branchId, draftPayload(draft));
        show('Branch saved.', 'success');
      } else {
        await createBranch(draftPayload(draft));
        show('Branch created.', 'success');
      }
      navigate('/settings/branch');
    } catch (failure) {
      const message = isApiError(failure) ? failure.message : 'Could not save this branch.';
      setSaveError(message);
      notify.error({ title: 'Branch could not be saved', message });
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save();
  }

  const title = editing ? (branch?.name ?? 'Edit Branch') : 'Add Branch';
  const canEdit = can('settings.branch.edit');
  const canCreate = can('settings.branch.create');
  const denied = editing ? !canEdit : !canCreate;

  if (denied || forbidden || loading || notFound || loadError) {
    return (
      <>
        <PageHeader
          title={title}
          icon={<Building2 size={20} />}
          trail={[
            { label: 'Settings' },
            { label: 'Branches', to: '/settings/branch' },
            { label: editing ? 'Edit branch' : 'Add branch' },
          ]}
          actions={(
            <Link className="button-secondary" to="/settings/branch">
              <ArrowLeft size={14} aria-hidden="true" />
              Back to branches
            </Link>
          )}
        />
        {denied ? (
          <ForbiddenState message={editing
            ? 'Your role cannot edit branches. Ask an administrator for the branch edit permission.'
            : 'Your role cannot create branches. Ask an administrator for the branch create permission.'} />
        ) : forbidden ? (
          <ForbiddenState message="Your role cannot view this branch. Ask an administrator for the branch view permission." />
        ) : loading ? (
          <LoadingState label="Loading branch…" />
        ) : notFound ? (
          <EmptyState
            title="Branch not found."
            description="This branch does not exist in this institution, or it was removed."
          />
        ) : (
          <ErrorState message={loadError ?? 'Could not load this branch.'} onRetry={() => void loadBranch()} />
        )}
      </>
    );
  }

  return (
    <section className="pw-page" aria-labelledby="branch-wizard-title" aria-busy={saving}>
      <header className="pw-header-card">
        <h1 id="branch-wizard-title" className="pw-header-title">
          <Building2 size={22} className="pw-header-icon" aria-hidden="true" />
          <span>{title}</span>
        </h1>
        <button type="button" className="pw-back-btn" disabled={saving} onClick={() => navigate('/settings/branch')}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </header>

      {saveError && (
        <div className="pw-alert" role="alert">
          <span className="pw-alert-content">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{saveError}</span>
          </span>
          <button type="button" className="pw-alert-dismiss" aria-label="Dismiss error" onClick={() => setSaveError(null)}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      <form id="branch-wizard-form" noValidate onSubmit={handleFormSubmit}>
        <section className="pw-section-card">
          <header className="pw-section-card-header">
            <div>
              <h2 className="pw-section-card-title">Details</h2>
            </div>
          </header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field">
                <span>Branch Name <span className="required-marker" aria-hidden="true">*</span></span>
                <input
                  value={draft.name}
                  maxLength={64}
                  required
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'branch-name-error' : undefined}
                  onChange={(event) => update({ name: event.target.value })}
                />
                {errors.name && <small className="pw-field-error" id="branch-name-error">{errors.name}</small>}
              </label>

              <label className="pw-field">
                <span>Branch Code</span>
                <input
                  value={draft.code}
                  maxLength={15}
                  aria-invalid={Boolean(errors.code)}
                  aria-describedby={errors.code ? 'branch-code-error' : undefined}
                  onChange={(event) => update({ code: event.target.value.toUpperCase() })}
                />
                {errors.code && <small className="pw-field-error" id="branch-code-error">{errors.code}</small>}
              </label>

              <label className="pw-field pw-field-full">
                <span>Branch Address</span>
                <textarea
                  value={draft.address}
                  maxLength={256}
                  rows={2}
                  aria-invalid={Boolean(errors.address)}
                  onChange={(event) => update({ address: event.target.value })}
                />
                {errors.address && <small className="pw-field-error">{errors.address}</small>}
              </label>

              <label className="pw-field">
                <span>Number Of Employees</span>
                <input
                  type="number"
                  min={0}
                  max={999999999}
                  step={1}
                  value={draft.employees}
                  aria-invalid={Boolean(errors.employees)}
                  onChange={(event) => update({ employees: event.target.value })}
                />
                {errors.employees && <small className="pw-field-error">{errors.employees}</small>}
              </label>

              <label className="pw-field">
                <span>Region / State <span className="required-marker" aria-hidden="true">*</span></span>
                <input
                  value={draft.region}
                  maxLength={64}
                  required
                  aria-invalid={Boolean(errors.region)}
                  onChange={(event) => update({ region: event.target.value })}
                />
                {errors.region && <small className="pw-field-error">{errors.region}</small>}
              </label>

              <label className="pw-field">
                <span>District / City <span className="required-marker" aria-hidden="true">*</span></span>
                <input
                  value={draft.district}
                  maxLength={64}
                  required
                  aria-invalid={Boolean(errors.district)}
                  onChange={(event) => update({ district: event.target.value })}
                />
                {errors.district && <small className="pw-field-error">{errors.district}</small>}
              </label>

              <label className="pw-field">
                <span>Ward</span>
                <input
                  value={draft.ward}
                  maxLength={64}
                  aria-invalid={Boolean(errors.ward)}
                  onChange={(event) => update({ ward: event.target.value })}
                />
                {errors.ward && <small className="pw-field-error">{errors.ward}</small>}
              </label>

              <label className="pw-checkbox-field">
                <input
                  type="checkbox"
                  checked={draft.isDefault}
                  disabled={editing && branch?.isDefault === true}
                  onChange={(event) => update({ isDefault: event.target.checked })}
                />
                <span>Set as Default Branch</span>
              </label>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header">
            <div>
              <h2 className="pw-section-card-title"><Clock3 size={16} aria-hidden="true" /> Opening Hours</h2>
              <p className="pw-section-card-subtitle">Configure your weekly schedule. Closed days need no times.</p>
            </div>
            <button type="button" className="pw-inline-btn" onClick={copyMondayToAll}>
              <Copy size={14} aria-hidden="true" /> Copy Mon to All
            </button>
          </header>
          <div className="pw-section-card-body">
            <div className="pw-subtable-wrap">
              <table className="pw-subtable">
                <caption className="visually-hidden">Weekly opening hours</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Closed</th>
                    <th scope="col">Opens</th>
                    <th scope="col">Closes</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.schedule.map((row) => (
                    <tr key={row.day}>
                      <th scope="row">{row.day}</th>
                      <td>
                        <input
                          type="checkbox"
                          checked={!row.isOpen}
                          aria-label={`Closed on ${row.day}`}
                          onChange={(event) => updateSchedule(row.day, {
                            isOpen: !event.target.checked,
                            open: event.target.checked ? '' : (row.open || '08:00'),
                            close: event.target.checked ? '' : (row.close || '17:00'),
                          })}
                        />
                      </td>
                      <td>
                        <input
                          type="time"
                          value={row.open}
                          disabled={!row.isOpen}
                          aria-label={`${row.day} opening time`}
                          onChange={(event) => updateSchedule(row.day, { open: event.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          type="time"
                          value={row.close}
                          disabled={!row.isOpen}
                          aria-label={`${row.day} closing time`}
                          onChange={(event) => updateSchedule(row.day, { close: event.target.value })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {errors.schedule && <p className="pw-field-error" role="alert">{errors.schedule}</p>}
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header">
            <div>
              <h2 className="pw-section-card-title"><Calendar size={16} aria-hidden="true" /> Special Dates &amp; Holidays</h2>
              <p className="pw-section-card-subtitle">Add exceptions for public holidays or specific events.</p>
            </div>
            <button type="button" className="pw-inline-btn" onClick={addSpecialDate}>
              <Plus size={14} aria-hidden="true" /> Add Date
            </button>
          </header>
          <div className="pw-section-card-body">
            {draft.specialDates.length === 0 ? (
              <p className="pw-muted-note">No special dates recorded.</p>
            ) : (
              <div className="pw-subtable-wrap">
                <table className="pw-subtable">
                  <caption className="visually-hidden">Special dates and holidays</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Name</th>
                      <th scope="col">Closed</th>
                      <th scope="col">Opens</th>
                      <th scope="col">Closes</th>
                      <th scope="col"><span className="visually-hidden">Remove</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.specialDates.map((row, index) => (
                      <tr key={row.id}>
                        <td>
                          <DatePicker
                            value={row.date}
                            ariaLabel={`Special date ${index + 1} date`}
                            onChange={(date) => updateSpecialDate(index, { date })}
                          />
                        </td>
                        <td>
                          <input
                            value={row.name}
                            maxLength={64}
                            placeholder="e.g. Public Holiday"
                            aria-label={`Special date ${index + 1} name`}
                            onChange={(event) => updateSpecialDate(index, { name: event.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={row.isClosed}
                            aria-label={`Closed on special date ${index + 1}`}
                            onChange={(event) => updateSpecialDate(index, {
                              isClosed: event.target.checked,
                              open: event.target.checked ? '' : (row.open || '08:00'),
                              close: event.target.checked ? '' : (row.close || '17:00'),
                            })}
                          />
                        </td>
                        <td>
                          <input
                            type="time"
                            value={row.open}
                            disabled={row.isClosed}
                            aria-label={`Special date ${index + 1} opening time`}
                            onChange={(event) => updateSpecialDate(index, { open: event.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="time"
                            value={row.close}
                            disabled={row.isClosed}
                            aria-label={`Special date ${index + 1} closing time`}
                            onChange={(event) => updateSpecialDate(index, { close: event.target.value })}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="pw-icon-btn"
                            aria-label={`Remove special date ${index + 1}`}
                            title="Remove special date"
                            onClick={() => removeSpecialDate(index)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {errors.specialDates && <p className="pw-field-error" role="alert">{errors.specialDates}</p>}
            <p className="pw-hint">Tip: Specific dates override the weekly schedule. If December 25th falls on a Monday, the settings in Special Dates will be used instead of standard Monday hours.</p>
          </div>
        </section>

        <footer className="pw-footer-card">
          <Link className="button-secondary" to="/settings/branch"><X size={15} aria-hidden="true" /> Cancel</Link>
          <button type="submit" className="button-primary" disabled={saving}>
            <Save size={15} aria-hidden="true" /> {saving ? 'Saving…' : editing ? 'Save branch' : 'Create branch'}
          </button>
        </footer>
      </form>
    </section>
  );
}
