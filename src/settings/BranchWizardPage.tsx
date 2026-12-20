import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Building2, CalendarDays, CheckCircle2, Clock3, MapPin, Plus, Save, Trash2, AlertCircle } from 'lucide-react';
import { isApiError } from '../api/client';
import { Link, useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { PageHeader } from '../ui/PageHeader';
import { Modal } from '../ui/Modal';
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

const STEPS = ['Details', 'Opening hours', 'Special dates'] as const;
const STEP_ICONS = [Building2, Clock3, CalendarDays];

const STEP_FIELDS: readonly (readonly string[])[] = [
  ['name', 'code', 'address', 'region', 'district', 'ward', 'employees'],
  ['schedule'],
  ['specialDates'],
];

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
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);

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

  function stepHasError(nextErrors: Record<string, string>, candidate: number) {
    return STEP_FIELDS[candidate].some((field) => Boolean(nextErrors[field]));
  }

  function continueStep() {
    const nextErrors = validateBranch(draft);
    setErrors(nextErrors);
    if (stepHasError(nextErrors, step)) {
      const firstField = STEP_FIELDS[step].find((field) => nextErrors[field]);
      setStepError(firstField ? nextErrors[firstField] : 'Complete the required fields before continuing.');
      return;
    }
    setStepError(null);
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  async function save() {
    if (saving) return;

    const nextErrors = validateBranch(draft);
    setErrors(nextErrors);
    setSaveError(null);
    const firstInvalid = STEP_FIELDS.findIndex((_fields, index) => stepHasError(nextErrors, index));
    if (firstInvalid >= 0) {
      setStep(firstInvalid);
      const firstField = STEP_FIELDS[firstInvalid].find((field) => nextErrors[field]);
      setStepError(firstField ? nextErrors[firstField] : 'Complete the required fields before saving.');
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
      setSaveError(isApiError(failure) ? failure.message : 'Could not save this branch.');
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < STEPS.length - 1) {
      continueStep();
      return;
    }
    void save();
  }

  const title = editing ? (branch?.name ?? 'Edit branch') : 'Add branch';
  const canEdit = can('settings.branch.edit');
  const canCreate = can('settings.branch.create');
  const denied = editing ? !canEdit : !canCreate;

  return (
    <>
      {(denied || forbidden || loading || notFound || loadError) && (
        <PageHeader
          title={title}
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
      )}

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
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => void loadBranch()} />
      ) : (
        <Modal
            title={title}
            open
            onClose={() => navigate('/settings/branch')}
            className="branch-wizard-modal"
            footer={(
              <>
                <Link className="button-secondary" to="/settings/branch">Cancel</Link>
                {step > 0 && <button type="button" className="button-secondary" onClick={() => setStep((current) => current - 1)}><ArrowLeft size={14} aria-hidden="true" />Back</button>}
                {step < STEPS.length - 1 ? (
                  <button key="continue" type="button" className="button-primary" onClick={continueStep}>Continue<ArrowRight size={14} aria-hidden="true" /></button>
                ) : (
                  <button key="save" type="button" className="button-primary" disabled={saving} onClick={() => void save()}><Save size={14} aria-hidden="true" />{saving ? 'Saving…' : editing ? 'Save branch' : 'Create branch'}</button>
                )}
              </>
            )}
          >
          <ol className="branch-stepper branch-icon-stepper" aria-label="Branch steps">
            {STEPS.map((label, index) => (
              <li
                key={label}
                className={index === step ? 'is-current' : index < step ? 'is-complete' : undefined}
                aria-current={index === step ? 'step' : undefined}
              >
                <span className="branch-step-number" aria-hidden="true">{index < step ? <CheckCircle2 size={14} /> : (() => { const Icon = STEP_ICONS[index]; return <Icon size={14} />; })()}</span>
                <span>{label}</span>
              </li>
            ))}
          </ol>

          {stepError && (
            <div className="branch-step-validation-backdrop" role="presentation">
              <div className="branch-step-validation-dialog" role="alertdialog" aria-modal="true" aria-label="Required field">
                <span className="branch-step-validation-icon"><AlertCircle size={18} aria-hidden="true" /></span>
                <strong>Complete required fields</strong>
                <p>{stepError}</p>
                <button type="button" className="button-primary" onClick={() => setStepError(null)}>Close</button>
              </div>
            </div>
          )}

          <form id="branch-wizard-form" className="branch-form" noValidate onSubmit={handleFormSubmit}>
            {saveError && !stepError && (
              <div className="branch-error-summary" role="alert">
                <strong>Could not save this branch.</strong>
                <p>{saveError}</p>
              </div>
            )}

            <section className="shell-panel branch-section">
              <header className="shell-panel-header">
                <h2>Details</h2>
              </header>
                <div className="branch-section-body branch-grid branch-grid--two">
                  <label className="branch-field">
                    <span>Branch name <span className="branch-required" aria-hidden="true">{'*'}</span></span>
                    <input
                      className="input"
                      value={draft.name}
                      maxLength={64}
                      required
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'branch-name-error' : undefined}
                      onChange={(event) => update({ name: event.target.value })}
                    />
                    {errors.name && <small className="branch-field-error" id="branch-name-error">{errors.name}</small>}
                  </label>

                  <label className="branch-field">
                    <span>Branch code</span>
                    <input
                      className="input"
                      value={draft.code}
                      maxLength={15}
                      aria-invalid={Boolean(errors.code)}
                      aria-describedby={errors.code ? 'branch-code-error' : undefined}
                      onChange={(event) => update({ code: event.target.value.toUpperCase() })}
                    />
                    {errors.code && <small className="branch-field-error" id="branch-code-error">{errors.code}</small>}
                  </label>

                  <label className="branch-field branch-grid-span">
                    <span>Street address</span>
                    <textarea
                      className="input branch-textarea"
                      value={draft.address}
                      maxLength={256}
                      rows={2}
                      aria-invalid={Boolean(errors.address)}
                      onChange={(event) => update({ address: event.target.value })}
                    />
                    {errors.address && <small className="branch-field-error">{errors.address}</small>}
                  </label>

                  <label className="branch-field">
                    <span>Region <span className="branch-required" aria-hidden="true">{'*'}</span></span>
                    <input
                      className="input"
                      value={draft.region}
                      maxLength={64}
                      required
                      aria-invalid={Boolean(errors.region)}
                      onChange={(event) => update({ region: event.target.value })}
                    />
                    {errors.region && <small className="branch-field-error">{errors.region}</small>}
                  </label>

                  <label className="branch-field">
                    <span>District <span className="branch-required" aria-hidden="true">{'*'}</span></span>
                    <input
                      className="input"
                      value={draft.district}
                      maxLength={64}
                      required
                      aria-invalid={Boolean(errors.district)}
                      onChange={(event) => update({ district: event.target.value })}
                    />
                    {errors.district && <small className="branch-field-error">{errors.district}</small>}
                  </label>

                  <label className="branch-field">
                    <span>Ward</span>
                    <input
                      className="input"
                      value={draft.ward}
                      maxLength={64}
                      aria-invalid={Boolean(errors.ward)}
                      onChange={(event) => update({ ward: event.target.value })}
                    />
                    {errors.ward && <small className="branch-field-error">{errors.ward}</small>}
                  </label>

                  <label className="branch-field">
                    <span>Employees</span>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      max={999999999}
                      step={1}
                      value={draft.employees}
                      aria-invalid={Boolean(errors.employees)}
                      onChange={(event) => update({ employees: event.target.value })}
                    />
                    {errors.employees && <small className="branch-field-error">{errors.employees}</small>}
                  </label>

                  <label className="branch-check branch-grid-span">
                    <input
                      type="checkbox"
                      checked={draft.isDefault}
                      disabled={editing && branch?.isDefault === true}
                      onChange={(event) => update({ isDefault: event.target.checked })}
                    />
                    <span>
                      <strong>Set as default branch</strong>
                    </span>
                  </label>
                </div>
              </section>

            {step >= 1 && (
              <section className="shell-panel branch-section">
                <header className="shell-panel-header">
                  <h2><Clock3 size={14} aria-hidden="true" />Opening hours</h2>
                </header>
                <div className="branch-section-body">
                  <p className="branch-section-note">
                    Set the weekly opening hours for this branch. Closed days need no times.
                  </p>
                  <div className="branch-table-wrap">
                    <table className="branch-table">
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
                                className="input"
                                type="time"
                                value={row.open}
                                disabled={!row.isOpen}
                                aria-label={`${row.day} opening time`}
                                onChange={(event) => updateSchedule(row.day, { open: event.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="input"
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
                  {errors.schedule && <p className="branch-field-error" role="alert">{errors.schedule}</p>}
                </div>
              </section>
            )}

            {step >= 2 && (
              <section className="shell-panel branch-section">
                <header className="shell-panel-header">
                  <h2><MapPin size={14} aria-hidden="true" />Special dates</h2>
                </header>
                <div className="branch-section-body">
                  <p className="branch-section-note">
                    A special date overrides the weekly schedule for that date, for example a public
                    holiday or an office closure.
                  </p>

                  {draft.specialDates.length === 0 ? (
                    <p className="branch-empty-note">No special dates recorded.</p>
                  ) : (
                    <div className="branch-table-wrap">
                      <table className="branch-table branch-table--dates">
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
                                  className="input"
                                  value={row.name}
                                  maxLength={64}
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
                                  className="input"
                                  type="time"
                                  value={row.open}
                                  disabled={row.isClosed}
                                  aria-label={`Special date ${index + 1} opening time`}
                                  onChange={(event) => updateSpecialDate(index, { open: event.target.value })}
                                />
                              </td>
                              <td>
                                <input
                                  className="input"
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
                                  className="branch-icon-button"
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

                  {errors.specialDates && <p className="branch-field-error" role="alert">{errors.specialDates}</p>}

                  <button type="button" className="button-secondary" onClick={addSpecialDate}>
                    <Plus size={14} aria-hidden="true" />
                    Add special date
                  </button>
                </div>
              </section>
            )}

          </form>
          </Modal>
      )}
    </>
  );
}
