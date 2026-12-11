import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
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
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const { user } = useAuth();
  const registrationOptions = useClientRegistrationOptions();
  const policyOptions = registrationOptions.membershipPolicies
    .filter((policy) => policy.memberType === 'Group')
    .map((policy) => ({ value: policy.id, label: policy.name }));
  const branchOptions = registrationOptions.branches.map((option) => ({ value: option.id, label: option.name }));
  const requiredFieldsComplete = Boolean(policyId && branch && groupName.trim());
  const canCreate = requiredFieldsComplete && !registrationOptions.loading && !registrationOptions.error && !saving;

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
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog client-registration-wizard${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="group-preview-title" aria-busy={saving}
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="group-preview-title">Add Group</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <fieldset className="client-preview-fields" hidden={step !== 0}>
          <legend>Membership details</legend>
          <FormPopupSelect floatingMenu label="Policy *" value={policyId} disabled={registrationOptions.loading || policyOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading policies…' : policyOptions.length ? 'Select a policy' : 'No approved policies' }, ...policyOptions]} onChange={setPolicyId} />
          <FormPopupSelect floatingMenu label="Branch name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Select a branch' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
          <FormPopupSelect floatingMenu label="Relationship manager" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Group details</legend>
          <ClientFormField label="Group name *" value={groupName} onChange={setGroupName} />
          <FormPopupSelect floatingMenu label="Group type" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Meeting schedule</legend>
          <label className="client-preview-field" htmlFor="group-meeting-date"><span className="client-preview-field-label">Meeting date</span><DatePicker id="group-meeting-date" ariaLabel="Meeting date" monthYearSelection value={profile.meetingDate} onChange={(value) => setProfile((current) => ({ ...current, meetingDate: value }))} /></label>
          <FormPopupSelect floatingMenu label="Frequency" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
          <ClientFormField label="Weekday" value={profile.weekday} onChange={(value) => setProfile((current) => ({ ...current, weekday: value }))} />
        </fieldset>
        {(registrationOptions.error || saveError) && <p className="form-error" role="alert">{saveError || registrationOptions.error}</p>}
      </div>
      <div className="client-preview-actions">
        <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
        <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={() => setStep(step + 1)}>Next</ActionButton>
        <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createGroup()}>Create</ActionButton>
      </div>
    </dialog>
  );
}
