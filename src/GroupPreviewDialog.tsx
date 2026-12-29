import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Save, Users, ClipboardList, CalendarDays, CheckCircle2 } from 'lucide-react';
import { apiSend, isApiError } from './api/client';
import './client-preview-dialog.css';
import { ClientFormField } from './ClientPreviewDialog';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { ActionButton } from './ui/ActionButton';
import { DatePicker } from './ui/DatePicker';
import { closeDialogWithMotion } from './ui/dialogMotion';
import { useAuth } from './session/AuthProvider';
import { useClientRegistrationOptions } from './useClientRegistrationOptions';

type Props = { onClose: () => void };

const sections = ['Membership details', 'Group details', 'Meeting schedule'];
const sectionIcons = [ClipboardList, Users, CalendarDays];

type GroupProfile = {
  relationshipManager: string;
  groupType: string;
  meetingDate: string;
  frequency: string;
  weekday: string;
};

const emptyGroupProfile: GroupProfile = {
  relationshipManager: '',
  groupType: '',
  meetingDate: '',
  frequency: '',
  weekday: '',
};

export default function GroupPreviewDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const [step, setStep] = useState(0);
  const [branch, setBranch] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [profile, setProfile] = useState<GroupProfile>(emptyGroupProfile);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [stepError, setStepError] = useState('');
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const { user } = useAuth();
  const registrationOptions = useClientRegistrationOptions();
  const policyOptions = registrationOptions.membershipPolicies
    .filter((policy) => policy.memberType === 'Group')
    .map((policy) => ({ value: policy.id, label: policy.name }));
  const branchOptions = registrationOptions.branches.map((option) => ({ value: option.id, label: option.name }));
  const requiredFieldsComplete = Boolean(policyId && branch && groupName.trim());
  const canCreate = requiredFieldsComplete && !registrationOptions.loading && !registrationOptions.error && !saving;
  function advanceStep() {
    const missing = step === 0 ? (!policyId ? 'Select a policy.' : !branch ? 'Select a branch.' : '') : step === 1 && !groupName.trim() ? 'Fill in the group name.' : '';
    if (missing) { setStepError(missing); return; }
    setStepError(''); setStep((current) => Math.min(current + 1, sections.length - 1));
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (registrationOptions.loading) return;
    setBranch((current) => {
      if (registrationOptions.branches.some((option) => option.id === current)) return current;
      const assignedBranch = user?.branchNames.length === 1
        ? registrationOptions.branches.find((option) => option.name === user.branchNames[0])
        : undefined;
      return (assignedBranch ?? registrationOptions.branches.find((option) => option.isDefault) ?? registrationOptions.branches[0])?.id ?? '';
    });
  }, [registrationOptions.loading, registrationOptions.branches, user?.branchNames]);

  function closePreview() {
    closeDialogWithMotion(dialogRef.current, onClose);
  }

  async function createGroup() {
    if (savingRef.current || !canCreate) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');

    const payload = {
      clientType: 'GROUP',
      branchId: branch,
      membershipPolicyId: policyId,
      fullName: groupName.trim(),
      profileJson: JSON.stringify({ ...profile, groupName: groupName.trim() }),
    };

    let completed = false;
    try {
      await apiSend<unknown>('POST', '/api/clients', payload);
      completed = true;
      closePreview();
    } catch (failure: unknown) {
      setSaveError(isApiError(failure) ? failure.message : 'Could not save the group. Try again.');
    } finally {
      savingRef.current = false;
      if (!completed) setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog client-registration-wizard group-registration-wizard${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="group-preview-title" aria-busy={saving}
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="group-preview-title">Add Group</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <div className="client-wizard-stepper" aria-label="Group creation steps">
          {sections.map((section, index) => {
            const Icon = sectionIcons[index];
            return <button key={section} type="button" className={`client-wizard-step${index === step ? ' active' : index < step ? ' complete' : ''}`} onClick={() => index <= step && setStep(index)} aria-current={index === step ? 'step' : undefined}>
              <span className="client-wizard-step-marker">{index < step ? <CheckCircle2 size={14} aria-hidden="true" /> : <Icon size={14} aria-hidden="true" />}</span>
              <span>{section}</span>
            </button>;
          })}
        </div>
        <fieldset className="client-preview-fields" hidden={step !== 0}>
          <legend>Membership details</legend>
          <FormPopupSelect label="Policy *" value={policyId} disabled={registrationOptions.loading || policyOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading policies…' : policyOptions.length ? 'Select a policy' : 'No approved policies' }, ...policyOptions]} onChange={setPolicyId} />
          <FormPopupSelect label="Branch name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Select a branch' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
          <ClientFormField label="Relationship manager" value={profile.relationshipManager} onChange={(relationshipManager) => setProfile((current) => ({ ...current, relationshipManager }))} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Group details</legend>
          <ClientFormField label="Group name *" value={groupName} onChange={setGroupName} />
          <ClientFormField label="Group type" value={profile.groupType} onChange={(groupType) => setProfile((current) => ({ ...current, groupType }))} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Meeting schedule</legend>
          <label className="client-preview-field" htmlFor="group-meeting-date"><span className="client-preview-field-label">Meeting date</span><DatePicker id="group-meeting-date" ariaLabel="Meeting date" monthYearSelection value={profile.meetingDate} onChange={(value) => setProfile((current) => ({ ...current, meetingDate: value }))} /></label>
          <FormPopupSelect label="Frequency" value={profile.frequency} options={[{ value: '', label: 'Select frequency' }, { value: 'Weekly', label: 'Weekly' }, { value: 'Bi-weekly', label: 'Bi-weekly' }, { value: 'Monthly', label: 'Monthly' }]} onChange={(frequency) => setProfile((current) => ({ ...current, frequency }))} />
          <ClientFormField label="Weekday" value={profile.weekday} onChange={(value) => setProfile((current) => ({ ...current, weekday: value }))} />
        </fieldset>
        {(registrationOptions.error || saveError) && <p className="form-error" role="alert">{saveError || registrationOptions.error}</p>}
      </div>
      {stepError && <div className="step-validation-backdrop" role="presentation"><div className="step-validation-dialog" role="alertdialog" aria-modal="true" aria-label="Required field"><span className="step-validation-icon" aria-hidden="true">!</span><strong>Required field</strong><p>{stepError}</p><button type="button" className="button-primary" onClick={() => setStepError('')}>Close</button></div></div>}
      <div className="client-preview-actions">
        <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
        <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={advanceStep}>Next</ActionButton>
        <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createGroup()}>Create</ActionButton>
      </div>
    </dialog>
  );
}
