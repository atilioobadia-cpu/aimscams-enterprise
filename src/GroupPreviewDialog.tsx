import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Save, ChevronRight, X } from 'lucide-react';
import { apiSend, isApiError } from './api/client';
import './client-preview-dialog.css';
import { ClientFormField } from './ClientPreviewDialog';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { ActionButton } from './ui/ActionButton';
import { DatePicker } from './ui/DatePicker';
import { closeDialogWithMotion } from './ui/dialogMotion';
import { useAuth } from './session/AuthProvider';
import { useClientRegistrationOptions } from './useClientRegistrationOptions';
import { notify } from './ui/notify';

type Props = { onClose: () => void; onCreated?: () => void };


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

export default function GroupPreviewDialog({ onClose, onCreated }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const [openSection, setOpenSection] = useState<number | null>(0);
  const [branch, setBranch] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [clientManagerUserId, setClientManagerUserId] = useState('');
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
  const clientManagerOptions = registrationOptions.clientManagers.map((option) => ({
    value: option.id,
    label: option.email ? `${option.name} (${option.email})` : option.name,
  }));
  const requiredFieldsComplete = Boolean(policyId && branch && groupName.trim());
  const canCreate = requiredFieldsComplete && !registrationOptions.loading && !registrationOptions.error && !saving;
  const sectionComplete = [Boolean(policyId && branch), Boolean(groupName.trim()), true];
  function sectionUnlocked(index: number) {
    return sectionComplete.slice(0, index).every(Boolean);
  }
  function toggleSection(index: number) {
    if (!sectionUnlocked(index)) return;
    setOpenSection((current) => current === index ? null : index);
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

    const selectedManagerName = registrationOptions.clientManagers.find((option) => option.id === clientManagerUserId)?.name ?? profile.relationshipManager;
    const payload = {
      clientType: 'GROUP',
      branchId: branch,
      membershipPolicyId: policyId,
      clientManagerUserId: clientManagerUserId || null,
      fullName: groupName.trim(),
      profileJson: JSON.stringify({ ...profile, relationshipManager: selectedManagerName, groupName: groupName.trim() }),
    };

    let completed = false;
    try {
      await apiSend<unknown>('POST', '/api/clients', payload);
      completed = true;
      notify.success({ title: 'Group created', message: `${groupName.trim()} was added successfully.` });
      onCreated?.();
      closePreview();
    } catch (failure: unknown) {
      const message = isApiError(failure) ? failure.message : 'Could not save the group. Try again.';
      setSaveError(message);
      notify.error({ title: 'Group could not be created', message });
    } finally {
      savingRef.current = false;
      if (!completed) setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog client-registration-wizard group-registration-wizard ui-wizard-modal${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="group-preview-title" aria-busy={saving}
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header ui-wizard-header">
        <h2 id="group-preview-title">Create New Group</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body ui-wizard-body">
        <section className="ui-wizard-accordion" aria-label="Group registration sections">
        <section className={`ui-wizard-accordion-item${sectionComplete[0] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 0 ? ' is-open' : ''}`} aria-expanded={openSection === 0} onClick={() => toggleSection(0)}>
            <span>Membership details</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 0 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Membership details</legend>
          <FormPopupSelect label="Policy *" value={policyId} disabled={registrationOptions.loading || policyOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading policies…' : policyOptions.length ? 'Select a policy' : 'No approved policies' }, ...policyOptions]} onChange={setPolicyId} />
          <FormPopupSelect label="Branch name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Select a branch' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
          <FormPopupSelect floatingMenu label="Relationship manager" value={clientManagerUserId} disabled={registrationOptions.loading || clientManagerOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading users…' : clientManagerOptions.length ? 'Select a relationship manager' : 'No active users available' }, ...clientManagerOptions]} onChange={(id) => {
            setClientManagerUserId(id);
            const match = registrationOptions.clientManagers.find((option) => option.id === id);
            setProfile((current) => ({ ...current, relationshipManager: match?.name ?? '' }));
          }} />
          <div className="ui-wizard-step-next">
            <button type="button" className="button-secondary ui-wizard-next-btn" disabled={!sectionComplete[0]} onClick={() => setOpenSection(1)}>Next <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </fieldset>}
        </section>
        <section className={`ui-wizard-accordion-item${sectionUnlocked(1) ? '' : ' is-locked'}${sectionComplete[1] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 1 ? ' is-open' : ''}`} disabled={!sectionUnlocked(1)} aria-expanded={openSection === 1} onClick={() => toggleSection(1)}>
            <span>Group details</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 1 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Group details</legend>
          <ClientFormField label="Group name *" value={groupName} onChange={setGroupName} />
          <ClientFormField label="Group type" value={profile.groupType} onChange={(groupType) => setProfile((current) => ({ ...current, groupType }))} />
          <div className="ui-wizard-step-next">
            <button type="button" className="button-secondary ui-wizard-next-btn" disabled={!sectionComplete[1]} onClick={() => setOpenSection(2)}>Next <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </fieldset>}
        </section>
        <section className={`ui-wizard-accordion-item${sectionUnlocked(2) ? '' : ' is-locked'}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 2 ? ' is-open' : ''}`} disabled={!sectionUnlocked(2)} aria-expanded={openSection === 2} onClick={() => toggleSection(2)}>
            <span>Meeting schedule</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 2 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Meeting schedule</legend>
          <label className="client-preview-field ui-wizard-field" htmlFor="group-meeting-date"><span className="client-preview-field-label">Meeting date</span><DatePicker id="group-meeting-date" ariaLabel="Meeting date" monthYearSelection value={profile.meetingDate} onChange={(value) => setProfile((current) => ({ ...current, meetingDate: value }))} /></label>
          <FormPopupSelect label="Frequency" value={profile.frequency} options={[{ value: '', label: 'Select frequency' }, { value: 'Weekly', label: 'Weekly' }, { value: 'Bi-weekly', label: 'Bi-weekly' }, { value: 'Monthly', label: 'Monthly' }]} onChange={(frequency) => setProfile((current) => ({ ...current, frequency }))} />
          <ClientFormField label="Weekday" value={profile.weekday} onChange={(value) => setProfile((current) => ({ ...current, weekday: value }))} />
        </fieldset>}
        </section>
        </section>
        {(registrationOptions.error || saveError) && <p className="form-error" role="alert">{saveError || registrationOptions.error}</p>}
      </div>
      <div className="client-preview-actions ui-wizard-footer">
        <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={closePreview}>Cancel</ActionButton>
        <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createGroup()}>Create</ActionButton>
      </div>
    </dialog>
  );
}
