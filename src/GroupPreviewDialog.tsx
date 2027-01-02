import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Save, UsersRound, X } from 'lucide-react';
import { apiSend, isApiError } from './api/client';
import './client-preview-dialog.css';
import { ClientFormField } from './ClientPreviewDialog';
import { useRouter } from './routing/router';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { ActionButton } from './ui/ActionButton';
import { DatePicker } from './ui/DatePicker';
import { useAuth } from './session/AuthProvider';
import { useClientRegistrationOptions } from './useClientRegistrationOptions';
import { notify } from './ui/notify';

type Props = { onClose?: () => void; onCreated?: () => void };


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

export default function GroupPreviewDialog({ onClose, onCreated }: Props = {}) {
  const { navigate } = useRouter();
  const savingRef = useRef(false);
  const [openSection, setOpenSection] = useState<number | null>(0);
  const [branch, setBranch] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [clientManagerUserId, setClientManagerUserId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [profile, setProfile] = useState<GroupProfile>(emptyGroupProfile);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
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
    if (registrationOptions.loading) return;
    setBranch((current) => {
      if (registrationOptions.branches.some((option) => option.id === current)) return current;
      const assignedBranch = user?.branchNames.length === 1
        ? registrationOptions.branches.find((option) => option.name === user.branchNames[0])
        : undefined;
      return (assignedBranch ?? registrationOptions.branches.find((option) => option.isDefault) ?? registrationOptions.branches[0])?.id ?? '';
    });
  }, [registrationOptions.loading, registrationOptions.branches, user?.branchNames]);

  function handleClose() {
    if (onClose) onClose();
    else navigate('/clients');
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
      handleClose();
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
    <section className="pw-page" aria-labelledby="group-preview-title" aria-busy={saving}>
      <header className="pw-header-card">
        <h1 id="group-preview-title" className="pw-header-title">
          <UsersRound size={22} className="pw-header-icon" aria-hidden="true" />
          <span>Create New Group</span>
        </h1>
        <button type="button" className="pw-back-btn" disabled={saving} onClick={handleClose}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </header>
      <div className="pw-card">
        <section className="pw-accordion" aria-label="Group registration sections">
          <section className={`pw-section${openSection === 0 ? ' is-open' : ''}${sectionComplete[0] ? ' is-complete' : ''}`}>
            <button type="button" className={`pw-section-trigger${openSection === 0 ? ' is-open' : ''}`} aria-expanded={openSection === 0} onClick={() => toggleSection(0)}>
              <span className="pw-section-title-wrap">
                {sectionComplete[0] && openSection !== 0 && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                <span>Membership Details</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 0 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Membership Details</legend>
                <FormPopupSelect floatingMenu label="Policy *" value={policyId} disabled={registrationOptions.loading || policyOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading policies…' : policyOptions.length ? 'Select a policy' : 'No approved policies' }, ...policyOptions]} onChange={setPolicyId} />
                <FormPopupSelect floatingMenu label="Branch Name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Select a branch' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
                <FormPopupSelect floatingMenu label="Relationship Manager" value={clientManagerUserId} disabled={registrationOptions.loading || clientManagerOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading users…' : clientManagerOptions.length ? 'Select a relationship manager' : 'No active users available' }, ...clientManagerOptions]} onChange={(id) => {
                  setClientManagerUserId(id);
                  const match = registrationOptions.clientManagers.find((option) => option.id === id);
                  setProfile((current) => ({ ...current, relationshipManager: match?.name ?? '' }));
                }} />
                <div className="pw-step-actions">
                  <button type="button" className="pw-next-btn" disabled={!sectionComplete[0]} onClick={() => setOpenSection(1)}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                </div>
              </fieldset>
            )}
          </section>

          <section className={`pw-section${sectionUnlocked(1) ? '' : ' is-locked'}${openSection === 1 ? ' is-open' : ''}${sectionComplete[1] ? ' is-complete' : ''}`}>
            <button type="button" className={`pw-section-trigger${openSection === 1 ? ' is-open' : ''}`} disabled={!sectionUnlocked(1)} aria-expanded={openSection === 1} onClick={() => toggleSection(1)}>
              <span className="pw-section-title-wrap">
                {sectionComplete[1] && openSection !== 1 && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                <span>Group Details</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 1 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Group Details</legend>
                <ClientFormField label="Group Name *" value={groupName} onChange={setGroupName} />
                <ClientFormField label="Group Type" value={profile.groupType} onChange={(groupType) => setProfile((current) => ({ ...current, groupType }))} />
                <div className="pw-step-actions">
                  <button type="button" className="pw-next-btn" disabled={!sectionComplete[1]} onClick={() => setOpenSection(2)}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                </div>
              </fieldset>
            )}
          </section>

          <section className={`pw-section${sectionUnlocked(2) ? '' : ' is-locked'}${openSection === 2 ? ' is-open' : ''}`}>
            <button type="button" className={`pw-section-trigger${openSection === 2 ? ' is-open' : ''}`} disabled={!sectionUnlocked(2)} aria-expanded={openSection === 2} onClick={() => toggleSection(2)}>
              <span className="pw-section-title-wrap">
                <span>Meeting Schedule</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 2 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Meeting Schedule</legend>
                <label className="pw-field" htmlFor="group-meeting-date">
                  <span className="client-preview-field-label">Meeting Date</span>
                  <DatePicker id="group-meeting-date" ariaLabel="Meeting date" monthYearSelection value={profile.meetingDate} onChange={(value) => setProfile((current) => ({ ...current, meetingDate: value }))} />
                </label>
                <FormPopupSelect floatingMenu label="Frequency" value={profile.frequency} options={[{ value: '', label: 'Select frequency' }, { value: 'Weekly', label: 'Weekly' }, { value: 'Bi-weekly', label: 'Bi-weekly' }, { value: 'Monthly', label: 'Monthly' }]} onChange={(frequency) => setProfile((current) => ({ ...current, frequency }))} />
                <ClientFormField label="Weekday" value={profile.weekday} onChange={(value) => setProfile((current) => ({ ...current, weekday: value }))} />
              </fieldset>
            )}
          </section>
        </section>
        {(registrationOptions.error || saveError) && (
          <div className="pw-alert" role="alert">
            <span>{saveError || registrationOptions.error}</span>
          </div>
        )}
        <footer className="pw-footer">
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={handleClose}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createGroup()}>Create</ActionButton>
        </footer>
      </div>
    </section>
  );
}
