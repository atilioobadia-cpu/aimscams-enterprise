import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Save, UserPlus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiSend, isApiError } from './api/client';
import './client-preview-dialog.css';
import { useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';
import { ActionButton } from './ui/ActionButton';
import { DatePicker } from './ui/DatePicker';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { PopupSelect } from './ui/PopupSelect';
import { RequiredText } from './ui/RequiredText';
import { notify } from './ui/notify';
import { useClientRegistrationOptions } from './useClientRegistrationOptions';

type Props = { onClose?: () => void; onCreated?: () => void };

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
    <label className="pw-field">
      <span className="client-preview-field-label"><RequiredText text={label} /></span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} inputMode={inputMode} readOnly={readOnly} />
    </label>
  );
}

export default function ClientPreviewDialog({ onClose, onCreated }: Props = {}) {
  const { navigate } = useRouter();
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

  function handleClose() {
    if (onClose) onClose();
    else navigate('/clients');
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
      handleClose();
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
    <section className="pw-page" aria-labelledby="client-preview-title" aria-busy={saving}>
      <header className="pw-header-card">
        <h1 id="client-preview-title" className="pw-header-title">
          <UserPlus size={22} className="pw-header-icon" aria-hidden="true" />
          <span>Create New Client</span>
        </h1>
        <button type="button" className="pw-back-btn" disabled={saving} onClick={handleClose}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </header>
      <div className="pw-card">
        <section className="pw-accordion" aria-label="Client registration sections">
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
                <label className="pw-field" htmlFor="client-joining-date">
                  <span className="client-preview-field-label">Date Of Joining <span className="required-marker" aria-hidden="true">*</span></span>
                  <DatePicker id="client-joining-date" ariaLabel="Date of joining *" monthYearSelection required value={joiningDate} onChange={setJoiningDate} />
                </label>
                <label className="pw-field">
                  <span className="client-preview-field-label">Member ID</span>
                  <input aria-label="Member ID" value={registrationOptions.nextMemberNo} readOnly />
                </label>
                <label className="pw-field">
                  <span className="client-preview-field-label">Reference Number</span>
                  <input aria-label="Reference number" value={registrationOptions.nextReferenceNo} readOnly />
                </label>
                <FormPopupSelect floatingMenu label="Branch Name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Select a branch' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
                <FormPopupSelect floatingMenu label="Client Manager (Optional)" value={clientManagerUserId} disabled={registrationOptions.loading || clientManagerOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading users…' : clientManagerOptions.length ? 'Select a client manager' : 'No active users available' }, ...clientManagerOptions]} onChange={setClientManagerUserId} />
                <FormPopupSelect floatingMenu label="Group Name" value={groupId} disabled={registrationOptions.loading || groupOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading groups…' : groupOptions.length ? 'No group' : 'No groups available' }, ...groupOptions]} onChange={setGroupId} />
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
                <span>Personal Details</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 1 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Personal Details</legend>
                <ClientFormField label="Full Name *" value={fullName} onChange={setFullName} />
                <FormPopupSelect floatingMenu label="Gender" value={profile.gender} options={[{ value: '', label: 'Select gender' }, ...genderOptions]} onChange={(gender) => setProfile((current) => ({ ...current, gender }))} />
                <label className="pw-field" htmlFor="client-date-of-birth">
                  <span className="client-preview-field-label">Date Of Birth</span>
                  <DatePicker id="client-date-of-birth" ariaLabel="Date of birth" monthYearSelection value={profile.dateOfBirth} onChange={(value) => setProfile((current) => ({ ...current, dateOfBirth: value }))} />
                </label>
                <FormPopupSelect floatingMenu label="Nationality" value={profile.nationality} options={[{ value: '', label: 'Select nationality' }, ...nationalityOptions]} onChange={(nationality) => setProfile((current) => ({ ...current, nationality }))} />
                <FormPopupSelect floatingMenu label="Marital Status" value={profile.maritalStatus} options={[{ value: '', label: 'Select marital status' }, ...maritalStatusOptions]} onChange={(maritalStatus) => setProfile((current) => ({ ...current, maritalStatus }))} />
                <div className="pw-step-actions">
                  <button type="button" className="pw-next-btn" disabled={!sectionComplete[1]} onClick={() => setOpenSection(2)}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                </div>
              </fieldset>
            )}
          </section>

          <section className={`pw-section${sectionUnlocked(2) ? '' : ' is-locked'}${openSection === 2 ? ' is-open' : ''}${sectionComplete[2] ? ' is-complete' : ''}`}>
            <button type="button" className={`pw-section-trigger${openSection === 2 ? ' is-open' : ''}`} disabled={!sectionUnlocked(2)} aria-expanded={openSection === 2} onClick={() => toggleSection(2)}>
              <span className="pw-section-title-wrap">
                {sectionComplete[2] && openSection !== 2 && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                <span>Contact Details</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 2 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Contact Details</legend>
                <div className="pw-field pw-field-full">
                  <span className="client-preview-field-label">Mobile Number <span className="required-marker" aria-hidden="true">*</span></span>
                  <div className="pw-phone-controls">
                    <PopupSelect ariaLabel="Country code" value={phoneCountryCode} options={phoneCountryCodes} onChange={setPhoneCountryCode} floatingMenu menuMaxHeight={220} />
                    <input aria-label="Mobile number" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="773500811 or 0773500811" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} />
                  </div>
                </div>
                <ClientFormField label="Email Address" value={profile.email} onChange={(value) => setProfile((current) => ({ ...current, email: value }))} type="email" />
                <ClientFormField label="Physical Location" {...profileField('physicalLocation')} />
                <div className="pw-step-actions">
                  <button type="button" className="pw-next-btn" disabled={!sectionComplete[2]} onClick={() => setOpenSection(3)}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                </div>
              </fieldset>
            )}
          </section>

          <section className={`pw-section${sectionUnlocked(3) ? '' : ' is-locked'}${openSection === 3 ? ' is-open' : ''}${sectionComplete[3] ? ' is-complete' : ''}`}>
            <button type="button" className={`pw-section-trigger${openSection === 3 ? ' is-open' : ''}`} disabled={!sectionUnlocked(3)} aria-expanded={openSection === 3} onClick={() => toggleSection(3)}>
              <span className="pw-section-title-wrap">
                {sectionComplete[3] && openSection !== 3 && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                <span>Identity Number</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 3 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Identity Number</legend>
                <ClientFormField label="National ID Number *" {...profileField('nationalIdNumber')} />
                <ClientFormField label="Tax Number *" {...profileField('taxNumber')} />
                <div className="pw-step-actions">
                  <button type="button" className="pw-next-btn" disabled={!sectionComplete[3]} onClick={() => setOpenSection(4)}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                </div>
              </fieldset>
            )}
          </section>

          <section className={`pw-section${sectionUnlocked(4) ? '' : ' is-locked'}${openSection === 4 ? ' is-open' : ''}${sectionComplete[4] ? ' is-complete' : ''}`}>
            <button type="button" className={`pw-section-trigger${openSection === 4 ? ' is-open' : ''}`} disabled={!sectionUnlocked(4)} aria-expanded={openSection === 4} onClick={() => toggleSection(4)}>
              <span className="pw-section-title-wrap">
                {sectionComplete[4] && openSection !== 4 && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                <span>Residence</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 4 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Residence</legend>
                <ClientFormField label="House Number" {...profileField('houseNumber')} />
                <ClientFormField label="Address Line 1" {...profileField('addressLine1')} />
                <ClientFormField label="Address Line 2" {...profileField('addressLine2')} />
                <ClientFormField label="Area / Ward" {...profileField('areaWard')} />
                <ClientFormField label="District / City" {...profileField('districtCity')} />
                <ClientFormField label="Region / State" {...profileField('regionState')} />
                <ClientFormField label="Country" {...profileField('country')} />
                <ClientFormField label="Pincode / Zip" {...profileField('pincodeZip')} />
                <div className="pw-step-actions">
                  <button type="button" className="pw-next-btn" disabled={!sectionComplete[4]} onClick={() => setOpenSection(5)}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                </div>
              </fieldset>
            )}
          </section>

          <section className={`pw-section${sectionUnlocked(5) ? '' : ' is-locked'}${openSection === 5 ? ' is-open' : ''}${sectionComplete[5] ? ' is-complete' : ''}`}>
            <button type="button" className={`pw-section-trigger${openSection === 5 ? ' is-open' : ''}`} disabled={!sectionUnlocked(5)} aria-expanded={openSection === 5} onClick={() => toggleSection(5)}>
              <span className="pw-section-title-wrap">
                {sectionComplete[5] && openSection !== 5 && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                <span>Employment</span>
              </span>
              <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
            </button>
            {openSection === 5 && (
              <fieldset className="pw-section-body pw-grid-2">
                <legend>Employment</legend>
                <ClientFormField label="Company Name" {...profileField('companyName')} />
                <ClientFormField label="Company Address" {...profileField('companyAddress')} />
                <ClientFormField label="Contract Type" {...profileField('contractType')} />
                <ClientFormField label="Monthly Income" {...profileField('monthlyIncome')} inputMode="decimal" />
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
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={!canCreate} onClick={() => void createClient()}>Create</ActionButton>
        </footer>
      </div>
    </section>
  );
}
