import { ArrowLeft, ArrowRight, ChevronDown, Save } from 'lucide-react';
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
  const sectionHeaderRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const previousStepRef = useRef(0);
  const [step, setStep] = useState(0);
  const [furthestStep, setFurthestStep] = useState(0);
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
  const requiredFieldsComplete = Boolean(policyId && joiningDate && branch && fullName.trim());
  const canCreate = requiredFieldsComplete && !registrationOptions.loading && !registrationOptions.error && !saving;
  const membershipComplete = Boolean(policyId && joiningDate && branch) && !registrationOptions.loading && !registrationOptions.error;
  const personalComplete = Boolean(fullName.trim());

  function canOpenSection(index: number) {
    return index <= furthestStep && (index === 0 || membershipComplete) && (index < 2 || personalComplete);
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

  useEffect(() => {
    if (!membershipComplete && step > 0) setStep(0);
    else if (!personalComplete && step > 1) setStep(1);
  }, [membershipComplete, personalComplete, step]);

  useEffect(() => {
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;
    sectionHeaderRefs.current[step]?.focus();
  }, [step]);

  function profileField(key: keyof ClientProfile) {
    return {
      value: profile[key],
      onChange: (value: string) => setProfile((current) => ({ ...current, [key]: value })),
    };
  }

  function closePreview() {
    closeDialogWithMotion(dialogRef.current, onClose);
  }

  function sectionHeader(index: number) {
    return (
      <button
        ref={(element) => { sectionHeaderRefs.current[index] = element; }}
        id={`client-section-heading-${index}`}
        type="button"
        className="client-wizard-section-header"
        aria-expanded={step === index}
        aria-controls={`client-section-panel-${index}`}
        disabled={!canOpenSection(index) || saving}
        onClick={() => setStep(index)}
      >
        <span>{sections[index]}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
    );
  }

  function sectionNext(index: number) {
    const complete = index === 0 ? membershipComplete : index === 1 ? personalComplete : true;
    if (index === sections.length - 1) return null;
    return (
      <div className="client-wizard-section-actions" hidden={step !== index}>
        <ActionButton
          type="button"
          icon={<ArrowRight />}
          iconPosition="end"
          className="button-primary"
          disabled={!complete || saving}
          onClick={() => {
            if (!complete) return;
            setFurthestStep((current) => Math.max(current, index + 1));
            setStep(index + 1);
          }}
        >
          Next
        </ActionButton>
      </div>
    );
  }

  function sectionFields(index: number) {
    switch (index) {
      case 0:
        return (
          <fieldset id="client-section-panel-0" className="client-preview-fields" hidden={step !== 0}>
            <legend>Membership details</legend>
            <FormPopupSelect floatingMenu label="Policy *" value={policyId} disabled={registrationOptions.loading || policyOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading policies…' : policyOptions.length ? 'Search…' : 'No approved policies' }, ...policyOptions]} onChange={setPolicyId} />
            <label className="client-preview-field" htmlFor="client-joining-date"><span className="client-preview-field-label">Date of joining <span className="required-marker" aria-hidden="true">*</span></span><DatePicker id="client-joining-date" ariaLabel="Date of joining *" monthYearSelection required value={joiningDate} onChange={setJoiningDate} /></label>
            <label className="client-preview-field"><span className="client-preview-field-label">Reference number</span><input aria-label="Reference number" value={registrationOptions.nextReferenceNo} readOnly /></label>
            <FormPopupSelect floatingMenu label="Branch name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Search…' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
            <FormPopupSelect floatingMenu label="Client manager (optional)" value={clientManagerUserId} disabled={registrationOptions.loading || clientManagerOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading users…' : clientManagerOptions.length ? 'Search…' : 'No active users available' }, ...clientManagerOptions]} onChange={setClientManagerUserId} />
            <FormPopupSelect floatingMenu label="Group name" value={groupId} disabled={registrationOptions.loading || groupOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading groups…' : groupOptions.length ? 'Search…' : 'No groups available' }, ...groupOptions]} onChange={setGroupId} />
            <p className="client-preview-generated-id">
              <span>Generated member ID</span>
              <output aria-label="Member ID">{registrationOptions.nextMemberNo}</output>
            </p>
          </fieldset>
        );
      case 1:
        return (
          <fieldset id="client-section-panel-1" className="client-preview-fields" hidden={step !== 1}>
            <legend>Personal details</legend>
            <ClientFormField label="Full name *" value={fullName} onChange={setFullName} />
            <FormPopupSelect floatingMenu label="Gender" value={profile.gender} options={[{ value: '', label: 'Search…' }, ...genderOptions]} onChange={(gender) => setProfile((current) => ({ ...current, gender }))} />
            <label className="client-preview-field" htmlFor="client-date-of-birth"><span className="client-preview-field-label">Date of birth</span><DatePicker id="client-date-of-birth" ariaLabel="Date of birth" monthYearSelection value={profile.dateOfBirth} onChange={(value) => setProfile((current) => ({ ...current, dateOfBirth: value }))} /></label>
            <FormPopupSelect floatingMenu label="Nationality" value={profile.nationality} options={[{ value: '', label: 'Search…' }, ...nationalityOptions]} onChange={(nationality) => setProfile((current) => ({ ...current, nationality }))} />
            <FormPopupSelect floatingMenu label="Marital status" value={profile.maritalStatus} options={[{ value: '', label: 'Search…' }, ...maritalStatusOptions]} onChange={(maritalStatus) => setProfile((current) => ({ ...current, maritalStatus }))} />
          </fieldset>
        );
      case 2:
        return (
          <fieldset id="client-section-panel-2" className="client-preview-fields" hidden={step !== 2}>
            <legend>Contact details</legend>
            <div className="client-preview-field client-preview-phone-field">
              <span className="client-preview-field-label">Mobile number</span>
              <div className="client-preview-phone-controls">
                <PopupSelect ariaLabel="Country code" value={phoneCountryCode} options={phoneCountryCodes} onChange={setPhoneCountryCode} floatingMenu menuMaxHeight={220} className="client-preview-phone-code" />
                <input aria-label="Mobile number" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="773500811 or 0773508111" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} />
              </div>
            </div>
            <ClientFormField label="Email address" value={profile.email} onChange={(value) => setProfile((current) => ({ ...current, email: value }))} type="email" />
            <ClientFormField label="Physical location" {...profileField('physicalLocation')} />
          </fieldset>
        );
      case 3:
        return (
          <fieldset id="client-section-panel-3" className="client-preview-fields" hidden={step !== 3}>
            <legend>Identity number</legend>
            <ClientFormField label="National ID number" {...profileField('nationalIdNumber')} />
            <ClientFormField label="Tax number" {...profileField('taxNumber')} />
          </fieldset>
        );
      case 4:
        return (
          <fieldset id="client-section-panel-4" className="client-preview-fields" hidden={step !== 4}>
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
        );
      case 5:
        return (
          <fieldset id="client-section-panel-5" className="client-preview-fields" hidden={step !== 5}>
            <legend>Employment</legend>
            <ClientFormField label="Company name" {...profileField('companyName')} />
            <ClientFormField label="Company address" {...profileField('companyAddress')} />
            <ClientFormField label="Contract type" {...profileField('contractType')} />
            <ClientFormField label="Monthly income" {...profileField('monthlyIncome')} inputMode="decimal" />
          </fieldset>
        );
      default:
        return null;
    }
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
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog client-registration-wizard client-individual-registration-wizard${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="client-preview-title" aria-busy={saving}
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="client-preview-title">Add Client</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body client-registration-sections">
        {sections.map((section, index) => (
          <section
            className={`client-wizard-section${step === index ? ' is-current' : ''}${!canOpenSection(index) ? ' is-locked' : ''}`}
            aria-labelledby={`client-section-heading-${index}`}
            key={section}
          >
            {sectionHeader(index)}
            {sectionFields(index)}
            {sectionNext(index)}
          </section>
        ))}
        {(registrationOptions.error || saveError) && <p className="form-error" role="alert">{saveError || registrationOptions.error}</p>}
      </div>
      <div className="client-preview-actions">
        <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
        {step === sections.length - 1 && <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createClient()}>Create</ActionButton>}
      </div>
    </dialog>
  );
}
