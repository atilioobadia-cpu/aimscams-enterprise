import { ArrowLeft, ArrowRight, BriefcaseBusiness, Contact, Home, IdCard, Save, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiSend, isApiError } from './api/client';
import './client-preview-dialog.css';
import { useAuth } from './session/AuthProvider';
import { ActionButton } from './ui/ActionButton';
import { DatePicker } from './ui/DatePicker';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { PopupSelect } from './ui/PopupSelect';
import { closeDialogWithMotion } from './ui/dialogMotion';
import { RequiredText } from './ui/RequiredText';
import { useClientRegistrationOptions } from './useClientRegistrationOptions';

type Props = { onClose: () => void };

const sections = ['Membership details', 'Personal details', 'Contact details', 'Identity number', 'Residence', 'Employment'];
const sectionIcons = [UserRound, Contact, Contact, IdCard, Home, BriefcaseBusiness];
const genderOptions = ['Male', 'Female', 'Custom'].map((label) => ({ value: label, label }));
const maritalStatusOptions = ['Married', 'Single', 'Divorced', 'Other'].map((label) => ({ value: label, label }));
const nationalityOptions = ['Tanzanian', 'Kenyan', 'Ugandan', 'Other'].map((label) => ({ value: label, label }));
const phoneCountryCodes = [
  { value: '+255', label: '+255 Tanzania' },
  { value: '+254', label: '+254 Kenya' },
  { value: '+256', label: '+256 Uganda' },
  { value: '+250', label: '+250 Rwanda' },
  { value: '+257', label: '+257 Burundi' },
  { value: '+27', label: '+27 South Africa' },
  { value: '+44', label: '+44 United Kingdom' },
  { value: '+1', label: '+1 United States / Canada' },
  { value: '+91', label: '+91 India' },
  { value: '+971', label: '+971 United Arab Emirates' },
];

function normalizePhoneNumber(countryCode: string, enteredNumber: string): string | null {
  const callingCode = countryCode.replace(/\D/g, '');
  let nationalNumber = enteredNumber.replace(/\D/g, '');
  if (!callingCode || !nationalNumber) return null;
  if (nationalNumber.startsWith(callingCode)) nationalNumber = nationalNumber.slice(callingCode.length);
  nationalNumber = nationalNumber.replace(/^0+/, '');
  return nationalNumber ? `+${callingCode}${nationalNumber}` : null;
}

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
  const [stepError, setStepError] = useState('');
  const [branch, setBranch] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [fullName, setFullName] = useState('');
  const [groupId, setGroupId] = useState('');
  const [clientManagerUserId, setClientManagerUserId] = useState('');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+255');
  const [profile, setProfile] = useState<ClientProfile>(emptyClientProfile);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  function goToNextStep() {
    const missing = step === 0
      ? (!policyId ? 'Policy' : !joiningDate ? 'Date of joining' : !branch ? 'Branch name' : '')
      : step === 1 && !fullName.trim() ? 'Full name'
      : step === 2 && !profile.phone.trim() ? 'Mobile number'
      : step === 3 && (!profile.nationalIdNumber.trim() || !profile.taxNumber.trim()) ? 'National ID number and Tax number'
      : step === 4 && !(profile.houseNumber.trim() || profile.addressLine1.trim() || profile.areaWard.trim() || profile.districtCity.trim() || profile.regionState.trim() || profile.country.trim() || profile.pincodeZip.trim()) ? 'At least one residence field'
      : step === 5 && !(profile.companyName.trim() || profile.contractType.trim() || profile.monthlyIncome.trim()) ? 'At least one employment field'
      : '';
    if (missing) {
      setStepError(`${missing} is required before continuing.`);
      return;
    }
    setStepError('');
    setStep((current) => current + 1);
  }
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const { user } = useAuth();
  const registrationOptions = useClientRegistrationOptions();
  const policyOptions = registrationOptions.membershipPolicies
    .filter((policy) => policy.memberType === 'Individual')
    .map((policy) => ({ value: policy.id, label: policy.name }));
  const branchOptions = registrationOptions.branches.map((option) => ({ value: option.id, label: option.name }));
  const groupOptions = registrationOptions.groups.map((option) => ({ value: option.id, label: option.name }));
  const clientManagerOptions = registrationOptions.clientManagers.map((option) => ({
    value: option.id,
    label: option.email ? `${option.name} (${option.email})` : option.name,
  }));
  const requiredFieldsComplete = Boolean(
    policyId && joiningDate && branch && fullName.trim() && profile.phone.trim() &&
    profile.nationalIdNumber.trim() && profile.taxNumber.trim() &&
    (profile.houseNumber.trim() || profile.addressLine1.trim() || profile.areaWard.trim() || profile.districtCity.trim() || profile.regionState.trim() || profile.country.trim() || profile.pincodeZip.trim()) &&
    (profile.companyName.trim() || profile.contractType.trim() || profile.monthlyIncome.trim())
  );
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
    const normalizedPhone = normalizePhoneNumber(phoneCountryCode, profile.phone);
    const payload = {
      clientType: 'INDIVIDUAL',
      branchId: branch,
      membershipPolicyId: policyId,
      fullName: fullName.trim(),
      joinedAt: joiningDate,
      groupId: groupId || null,
      clientManagerUserId: clientManagerUserId || null,
      phone: normalizedPhone,
      email: profile.email || null,
      nationalId: profile.nationalIdNumber || null,
      profileJson: JSON.stringify({ ...profile, phone: normalizedPhone ?? '', phoneCountryCode, groupName: selectedGroupName }),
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
      <nav className="client-wizard-stepper" aria-label="Client registration steps">
        {sections.map((section, index) => (
          <button key={section} type="button" className={`client-wizard-step${index < step ? ' is-complete' : ''}${index === step ? ' is-current' : ''}`} aria-current={index === step ? 'step' : undefined} onClick={() => { if (index <= step) setStep(index); else if (index === step + 1) goToNextStep(); }}>
            <span className="client-wizard-step-marker" aria-hidden="true">{(() => { const Icon = sectionIcons[index]; return <Icon size={14} strokeWidth={2} />; })()}</span>
            <span>{section}</span>
          </button>
        ))}
      </nav>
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
          <FormPopupSelect floatingMenu label="Client manager (optional)" value={clientManagerUserId} disabled={registrationOptions.loading || clientManagerOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading users…' : clientManagerOptions.length ? 'Select a client manager' : 'No active users available' }, ...clientManagerOptions]} onChange={setClientManagerUserId} />
          <FormPopupSelect floatingMenu label="Group name" value={groupId} disabled={registrationOptions.loading || groupOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading groups…' : groupOptions.length ? 'No group' : 'No groups available' }, ...groupOptions]} onChange={setGroupId} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Personal details</legend>
          <ClientFormField label="Full name *" value={fullName} onChange={setFullName} />
          <FormPopupSelect floatingMenu label="Gender" value={profile.gender} options={[{ value: '', label: 'Select gender' }, ...genderOptions]} onChange={(gender) => setProfile((current) => ({ ...current, gender }))} />
          <label className="client-preview-field" htmlFor="client-date-of-birth"><span className="client-preview-field-label">Date of birth</span><DatePicker id="client-date-of-birth" ariaLabel="Date of birth" monthYearSelection value={profile.dateOfBirth} onChange={(value) => setProfile((current) => ({ ...current, dateOfBirth: value }))} /></label>
          <FormPopupSelect floatingMenu label="Nationality" value={profile.nationality} options={[{ value: '', label: 'Select nationality' }, ...nationalityOptions]} onChange={(nationality) => setProfile((current) => ({ ...current, nationality }))} />
          <FormPopupSelect floatingMenu label="Marital status" value={profile.maritalStatus} options={[{ value: '', label: 'Select marital status' }, ...maritalStatusOptions]} onChange={(maritalStatus) => setProfile((current) => ({ ...current, maritalStatus }))} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Contact details</legend>
          <div className="client-preview-field client-preview-phone-field">
            <span className="client-preview-field-label">Mobile number</span>
            <div className="client-preview-phone-controls">
              <PopupSelect ariaLabel="Country code" value={phoneCountryCode} options={phoneCountryCodes} onChange={setPhoneCountryCode} floatingMenu menuMaxHeight={220} className="client-preview-phone-code" />
              <input aria-label="Mobile number" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="773500811 or 0773500811" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} />
            </div>
          </div>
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
      {stepError && <div className="step-validation-backdrop" role="alertdialog" aria-modal="true" aria-label="Required field">
        <div className="step-validation-dialog">
          <span className="step-validation-icon" aria-hidden="true">!</span>
          <p>{stepError}</p>
          <button type="button" className="button-primary" onClick={() => setStepError('')}>Close</button>
        </div>
      </div>}
      <div className="client-preview-actions">
        <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
        <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={goToNextStep}>Next</ActionButton>
        <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createClient()}>Create</ActionButton>
      </div>
    </dialog>
  );
}
