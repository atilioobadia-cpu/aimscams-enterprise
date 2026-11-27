import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
import { apiSend, isApiError } from './api/client';
import './client-preview-dialog.css';
import { ActionButton } from './ui/ActionButton';
import { DatePicker } from './ui/DatePicker';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { RequiredText } from './ui/RequiredText';
import { closeDialogWithMotion } from './ui/dialogMotion';
import { useAuth } from './session/AuthProvider';
import { useClientRegistrationOptions } from './useClientRegistrationOptions';

type Props = { onClose: () => void };

const sections = ['Membership details', 'Personal details', 'Contact details', 'Identity number', 'Residence', 'Employment'];

type ClientFormFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
  inputMode?: 'decimal';
  readOnly?: boolean;
};

type ClientProfile = {
  gender: string;
  dateOfBirth: string;
  nationality: string;
  maritalStatus: string;
  phone: string;
  email: string;
  physicalLocation: string;
  nationalIdNumber: string;
  taxNumber: string;
  houseNumber: string;
  addressLine1: string;
  addressLine2: string;
  areaWard: string;
  districtCity: string;
  regionState: string;
  country: string;
  pincodeZip: string;
  companyName: string;
  companyAddress: string;
  contractType: string;
  monthlyIncome: string;
};

const emptyClientProfile: ClientProfile = {
  gender: '',
  dateOfBirth: '',
  nationality: '',
  maritalStatus: '',
  phone: '',
  email: '',
  physicalLocation: '',
  nationalIdNumber: '',
  taxNumber: '',
  houseNumber: '',
  addressLine1: '',
  addressLine2: '',
  areaWard: '',
  districtCity: '',
  regionState: '',
  country: '',
  pincodeZip: '',
  companyName: '',
  companyAddress: '',
  contractType: '',
  monthlyIncome: '',
};

export function ClientFormField({ label, value, onChange, type = 'text', autoComplete = 'off', inputMode, readOnly }: ClientFormFieldProps) {
  return (
    <label className="client-preview-field">
      <span className="client-preview-field-label"><RequiredText text={label} /></span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} inputMode={inputMode} readOnly={readOnly} />
    </label>
  );
}

export default function ClientPreviewDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const [step, setStep] = useState(0);
  const [branch, setBranch] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [fullName, setFullName] = useState('');
  const [groupId, setGroupId] = useState('');
  const [profile, setProfile] = useState<ClientProfile>(emptyClientProfile);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const { user } = useAuth();
  const registrationOptions = useClientRegistrationOptions();
  const policyOptions = registrationOptions.membershipPolicies
    .filter((policy) => policy.memberType === 'Individual')
    .map((policy) => ({ value: policy.id, label: policy.name }));
  const branchOptions = registrationOptions.branches.map((option) => ({ value: option.id, label: option.name }));
  const groupOptions = registrationOptions.groups.map((option) => ({ value: option.id, label: option.name }));
  const requiredFieldsComplete = Boolean(policyId && joiningDate && branch && fullName.trim());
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

  function profileField(key: keyof ClientProfile) {
    return {
      value: profile[key],
      onChange: (value: string) => setProfile((current) => ({ ...current, [key]: value })),
    };
  }

  function closePreview() {
    closeDialogWithMotion(dialogRef.current, onClose);
  }

  async function createClient() {
    if (savingRef.current || !canCreate) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');

    const selectedGroupName = registrationOptions.groups.find((option) => option.id === groupId)?.name ?? '';
    const payload = {
      clientType: 'INDIVIDUAL',
      branchId: branch,
      membershipPolicyId: policyId,
      fullName: fullName.trim(),
      joinedAt: joiningDate,
      groupId: groupId || null,
      phone: profile.phone || null,
      email: profile.email || null,
      nationalId: profile.nationalIdNumber || null,
      profileJson: JSON.stringify({ ...profile, groupName: selectedGroupName }),
    };

    let completed = false;
    try {
      await apiSend<unknown>('POST', '/api/clients', payload);
      completed = true;
      closePreview();
    } catch (failure: unknown) {
      setSaveError(isApiError(failure) ? failure.message : 'Could not save the client. Try again.');
    } finally {
      savingRef.current = false;
      if (!completed) setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog client-registration-wizard${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="client-preview-title" aria-busy={saving}
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="client-preview-title">Add Client</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <fieldset className="client-preview-fields" hidden={step !== 0}>
          <legend>Membership details</legend>
          <FormPopupSelect floatingMenu label="Policy *" value={policyId} disabled={registrationOptions.loading || policyOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading policies…' : policyOptions.length ? 'Select a policy' : 'No approved policies' }, ...policyOptions]} onChange={setPolicyId} />
          <label className="client-preview-field">
            <span className="client-preview-field-label">Member ID</span>
            <input aria-label="Member ID" value={registrationOptions.nextMemberNo} readOnly />
          </label>
          <label className="client-preview-field" htmlFor="client-joining-date"><span className="client-preview-field-label">Date of joining <span className="required-marker" aria-hidden="true">*</span></span><DatePicker id="client-joining-date" ariaLabel="Date of joining *" monthYearSelection required value={joiningDate} onChange={setJoiningDate} /></label>
          <label className="client-preview-field">
            <span className="client-preview-field-label">Reference number</span>
            <input aria-label="Reference number" value={registrationOptions.nextReferenceNo} readOnly />
          </label>
          <FormPopupSelect floatingMenu label="Branch name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Select a branch' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
          <FormPopupSelect floatingMenu label="Client manager (optional)" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
          <FormPopupSelect floatingMenu label="Group name" value={groupId} disabled={registrationOptions.loading || groupOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading groups…' : groupOptions.length ? 'No group' : 'No groups available' }, ...groupOptions]} onChange={setGroupId} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Personal details</legend>
          <ClientFormField label="Full name *" value={fullName} onChange={setFullName} />
          <ClientFormField label="Gender" {...profileField('gender')} />
          <label className="client-preview-field" htmlFor="client-date-of-birth"><span className="client-preview-field-label">Date of birth</span><DatePicker id="client-date-of-birth" ariaLabel="Date of birth" monthYearSelection value={profile.dateOfBirth} onChange={(value) => setProfile((current) => ({ ...current, dateOfBirth: value }))} /></label>
          <ClientFormField label="Nationality" {...profileField('nationality')} />
          <ClientFormField label="Marital status" {...profileField('maritalStatus')} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Contact details</legend>
          <ClientFormField label="Phone number" value={profile.phone} onChange={(value) => setProfile((current) => ({ ...current, phone: value }))} type="tel" />
          <ClientFormField label="Email address" value={profile.email} onChange={(value) => setProfile((current) => ({ ...current, email: value }))} type="email" />
          <ClientFormField label="Physical location" {...profileField('physicalLocation')} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 3}>
          <legend>Identity number</legend>
          <ClientFormField label="National ID number" {...profileField('nationalIdNumber')} />
          <ClientFormField label="Tax number" {...profileField('taxNumber')} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 4}>
          <legend>Residence</legend>
          <ClientFormField label="House number" {...profileField('houseNumber')} />
          <ClientFormField label="Address line 1" {...profileField('addressLine1')} />
          <ClientFormField label="Address line 2" {...profileField('addressLine2')} />
          <ClientFormField label="Area / ward" {...profileField('areaWard')} />
          <ClientFormField label="District / city" {...profileField('districtCity')} />
          <ClientFormField label="Region / state" {...profileField('regionState')} />
          <ClientFormField label="Country" {...profileField('country')} />
          <ClientFormField label="Pincode / zip" {...profileField('pincodeZip')} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 5}>
          <legend>Employment</legend>
          <ClientFormField label="Company name" {...profileField('companyName')} />
          <ClientFormField label="Company address" {...profileField('companyAddress')} />
          <ClientFormField label="Contract type" {...profileField('contractType')} />
          <ClientFormField label="Monthly income" {...profileField('monthlyIncome')} inputMode="decimal" />
        </fieldset>
        {(registrationOptions.error || saveError) && <p className="form-error" role="alert">{saveError || registrationOptions.error}</p>}
      </div>
      <div className="client-preview-actions">
        <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
        <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={() => setStep(step + 1)}>Next</ActionButton>
        <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createClient()}>Create</ActionButton>
      </div>
    </dialog>
  );
}
