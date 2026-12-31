import { ArrowRight, Save, ChevronRight, X } from 'lucide-react';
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
import { notify } from './ui/notify';
import { useClientRegistrationOptions } from './useClientRegistrationOptions';

type Props = { onClose: () => void; onCreated?: () => void };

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
    <label className="client-preview-field ui-wizard-field">
      <span className="client-preview-field-label"><RequiredText text={label} /></span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} inputMode={inputMode} readOnly={readOnly} />
    </label>
  );
}

export default function ClientPreviewDialog({ onClose, onCreated }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const [openSection, setOpenSection] = useState<number | null>(0);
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
  const requiredFieldsComplete = Boolean(
    policyId && joiningDate && branch && fullName.trim() && profile.phone.trim() &&
    profile.nationalIdNumber.trim() && profile.taxNumber.trim() &&
    (profile.houseNumber.trim() || profile.addressLine1.trim() || profile.areaWard.trim() || profile.districtCity.trim() || profile.regionState.trim() || profile.country.trim() || profile.pincodeZip.trim()) &&
    (profile.companyName.trim() || profile.contractType.trim() || profile.monthlyIncome.trim())
  );
  const sectionComplete = [
    Boolean(policyId && joiningDate && branch),
    Boolean(fullName.trim()),
    Boolean(profile.phone.trim()),
    Boolean(profile.nationalIdNumber.trim() && profile.taxNumber.trim()),
    Boolean(profile.houseNumber.trim() || profile.addressLine1.trim() || profile.areaWard.trim() || profile.districtCity.trim() || profile.regionState.trim() || profile.country.trim() || profile.pincodeZip.trim()),
    Boolean(profile.companyName.trim() || profile.contractType.trim() || profile.monthlyIncome.trim()),
  ];
  function sectionUnlocked(index: number) {
    return sectionComplete.slice(0, index).every(Boolean);
  }
  function toggleSection(index: number) {
    if (!sectionUnlocked(index)) return;
    setOpenSection((current) => current === index ? null : index);
  }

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
      notify.success({ title: 'Client created', message: `${fullName.trim()} was added successfully.` });
      onCreated?.();
      closePreview();
    } catch (failure: unknown) {
      const message = isApiError(failure) ? failure.message : 'Could not save the client. Try again.';
      setSaveError(message);
      notify.error({ title: 'Client could not be created', message });
    } finally {
      savingRef.current = false;
      if (!completed) setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog client-registration-wizard ui-wizard-modal${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="client-preview-title" aria-busy={saving}
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header ui-wizard-header">
        <h2 id="client-preview-title">Create New Client</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body ui-wizard-body">
        <section className="ui-wizard-accordion" aria-label="Client registration sections">
        <section className={`ui-wizard-accordion-item${sectionComplete[0] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 0 ? ' is-open' : ''}`} aria-expanded={openSection === 0} onClick={() => toggleSection(0)}>
            <span>Membership details</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 0 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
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
          <div className="ui-wizard-step-next">
            <button type="button" className="button-secondary ui-wizard-next-btn" disabled={!sectionComplete[0]} onClick={() => setOpenSection(1)}>Next <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </fieldset>}
        </section>
        <section className={`ui-wizard-accordion-item${sectionUnlocked(1) ? '' : ' is-locked'}${sectionComplete[1] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 1 ? ' is-open' : ''}`} disabled={!sectionUnlocked(1)} aria-expanded={openSection === 1} onClick={() => toggleSection(1)}>
            <span>Personal details</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 1 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Personal details</legend>
          <ClientFormField label="Full name *" value={fullName} onChange={setFullName} />
          <FormPopupSelect floatingMenu label="Gender" value={profile.gender} options={[{ value: '', label: 'Select gender' }, ...genderOptions]} onChange={(gender) => setProfile((current) => ({ ...current, gender }))} />
          <label className="client-preview-field" htmlFor="client-date-of-birth"><span className="client-preview-field-label">Date of birth</span><DatePicker id="client-date-of-birth" ariaLabel="Date of birth" monthYearSelection value={profile.dateOfBirth} onChange={(value) => setProfile((current) => ({ ...current, dateOfBirth: value }))} /></label>
          <FormPopupSelect floatingMenu label="Nationality" value={profile.nationality} options={[{ value: '', label: 'Select nationality' }, ...nationalityOptions]} onChange={(nationality) => setProfile((current) => ({ ...current, nationality }))} />
          <FormPopupSelect floatingMenu label="Marital status" value={profile.maritalStatus} options={[{ value: '', label: 'Select marital status' }, ...maritalStatusOptions]} onChange={(maritalStatus) => setProfile((current) => ({ ...current, maritalStatus }))} />
          <div className="ui-wizard-step-next">
            <button type="button" className="button-secondary ui-wizard-next-btn" disabled={!sectionComplete[1]} onClick={() => setOpenSection(2)}>Next <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </fieldset>}
        </section>
        <section className={`ui-wizard-accordion-item${sectionUnlocked(2) ? '' : ' is-locked'}${sectionComplete[2] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 2 ? ' is-open' : ''}`} disabled={!sectionUnlocked(2)} aria-expanded={openSection === 2} onClick={() => toggleSection(2)}>
            <span>Contact details</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 2 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Contact details</legend>
          <div className="client-preview-field client-preview-phone-field ui-wizard-field ui-wizard-phone-field">
            <span className="client-preview-field-label">Mobile number</span>
            <div className="client-preview-phone-controls">
              <PopupSelect ariaLabel="Country code" value={phoneCountryCode} options={phoneCountryCodes} onChange={setPhoneCountryCode} floatingMenu menuMaxHeight={220} className="client-preview-phone-code" />
              <input aria-label="Mobile number" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="773500811 or 0773500811" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} />
            </div>
          </div>
          <ClientFormField label="Email address" value={profile.email} onChange={(value) => setProfile((current) => ({ ...current, email: value }))} type="email" />
          <ClientFormField label="Physical location" {...profileField('physicalLocation')} />
          <div className="ui-wizard-step-next">
            <button type="button" className="button-secondary ui-wizard-next-btn" disabled={!sectionComplete[2]} onClick={() => setOpenSection(3)}>Next <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </fieldset>}
        </section>
        <section className={`ui-wizard-accordion-item${sectionUnlocked(3) ? '' : ' is-locked'}${sectionComplete[3] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 3 ? ' is-open' : ''}`} disabled={!sectionUnlocked(3)} aria-expanded={openSection === 3} onClick={() => toggleSection(3)}>
            <span>Identity number</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 3 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Identity number</legend>
          <ClientFormField label="National ID number" {...profileField('nationalIdNumber')} />
          <ClientFormField label="Tax number" {...profileField('taxNumber')} />
          <div className="ui-wizard-step-next">
            <button type="button" className="button-secondary ui-wizard-next-btn" disabled={!sectionComplete[3]} onClick={() => setOpenSection(4)}>Next <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </fieldset>}
        </section>
        <section className={`ui-wizard-accordion-item${sectionUnlocked(4) ? '' : ' is-locked'}${sectionComplete[4] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 4 ? ' is-open' : ''}`} disabled={!sectionUnlocked(4)} aria-expanded={openSection === 4} onClick={() => toggleSection(4)}>
            <span>Residence</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 4 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Residence</legend>
          <ClientFormField label="House number" {...profileField('houseNumber')} />
          <ClientFormField label="Address line 1" {...profileField('addressLine1')} />
          <ClientFormField label="Address line 2" {...profileField('addressLine2')} />
          <ClientFormField label="Area / ward" {...profileField('areaWard')} />
          <ClientFormField label="District / city" {...profileField('districtCity')} />
          <ClientFormField label="Region / state" {...profileField('regionState')} />
          <ClientFormField label="Country" {...profileField('country')} />
          <ClientFormField label="Pincode / zip" {...profileField('pincodeZip')} />
          <div className="ui-wizard-step-next">
            <button type="button" className="button-secondary ui-wizard-next-btn" disabled={!sectionComplete[4]} onClick={() => setOpenSection(5)}>Next <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </fieldset>}
        </section>
        <section className={`ui-wizard-accordion-item${sectionUnlocked(5) ? '' : ' is-locked'}${sectionComplete[5] ? ' is-complete' : ''}`}>
          <button type="button" className={`ui-wizard-accordion-trigger${openSection === 5 ? ' is-open' : ''}`} disabled={!sectionUnlocked(5)} aria-expanded={openSection === 5} onClick={() => toggleSection(5)}>
            <span>Employment</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        {openSection === 5 && <fieldset className="client-preview-fields ui-wizard-fields ui-wizard-accordion-panel">
          <legend>Employment</legend>
          <ClientFormField label="Company name" {...profileField('companyName')} />
          <ClientFormField label="Company address" {...profileField('companyAddress')} />
          <ClientFormField label="Contract type" {...profileField('contractType')} />
          <ClientFormField label="Monthly income" {...profileField('monthlyIncome')} inputMode="decimal" />
        </fieldset>}
        </section>
        </section>
        {(registrationOptions.error || saveError) && <p className="form-error" role="alert">{saveError || registrationOptions.error}</p>}
      </div>
      <div className="client-preview-actions ui-wizard-footer">
        <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={closePreview}>Cancel</ActionButton>
        <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createClient()}>Create</ActionButton>
      </div>
    </dialog>
  );
}
