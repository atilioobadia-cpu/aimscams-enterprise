import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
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

type ClientFormFieldProps = { label: string; type?: string; autoComplete?: string; inputMode?: 'decimal' };

export function ClientFormField({ label, type = 'text', autoComplete = 'off', inputMode }: ClientFormFieldProps) {
  return (
    <label className="client-preview-field">
      <span className="client-preview-field-label"><RequiredText text={label} /></span>
      <input type={type} autoComplete={autoComplete} inputMode={inputMode} />
    </label>
  );
}

export default function ClientPreviewDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [branch, setBranch] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const { user } = useAuth();
  const registrationOptions = useClientRegistrationOptions();
  const policyOptions = registrationOptions.membershipPolicies
    .filter((policy) => policy.memberType === 'Individual')
    .map((policy) => ({ value: policy.id, label: policy.name }));
  const branchOptions = registrationOptions.branches.map((option) => ({ value: option.id, label: option.name }));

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

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="client-preview-title"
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
            <input value="Pending" disabled aria-label="Member ID" />
          </label>
          <label className="client-preview-field" htmlFor="client-joining-date"><span className="client-preview-field-label">Date of joining <span className="required-marker" aria-hidden="true">*</span></span><DatePicker id="client-joining-date" ariaLabel="Date of joining *" monthYearSelection required /></label>
          <ClientFormField label="Reference number" />
          <FormPopupSelect floatingMenu label="Branch name *" value={branch} disabled={registrationOptions.loading || branchOptions.length === 0} options={[{ value: '', label: registrationOptions.loading ? 'Loading branches…' : branchOptions.length ? 'Select a branch' : 'No branches available' }, ...branchOptions]} onChange={setBranch} />
          <FormPopupSelect floatingMenu label="Client manager (optional)" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
          <FormPopupSelect floatingMenu label="Group name" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Personal details</legend>
          <ClientFormField label="Full name" />
          <ClientFormField label="Gender" />
          <label className="client-preview-field" htmlFor="client-date-of-birth"><span className="client-preview-field-label">Date of birth</span><DatePicker id="client-date-of-birth" ariaLabel="Date of birth" monthYearSelection /></label>
          <ClientFormField label="Nationality" />
          <ClientFormField label="Marital status" />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Contact details</legend>
          <ClientFormField label="Phone number" type="tel" />
          <ClientFormField label="Email address" type="email" />
          <ClientFormField label="Physical location" />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 3}>
          <legend>Identity number</legend>
          <ClientFormField label="National ID number" />
          <ClientFormField label="Tax number" />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 4}>
          <legend>Residence</legend>
          <ClientFormField label="House number" />
          <ClientFormField label="Address line 1" />
          <ClientFormField label="Address line 2" />
          <ClientFormField label="Area / ward" />
          <ClientFormField label="District / city" />
          <ClientFormField label="Region / state" />
          <ClientFormField label="Country" />
          <ClientFormField label="Pincode / zip" />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 5}>
          <legend>Employment</legend>
          <ClientFormField label="Company name" />
          <ClientFormField label="Company address" />
          <ClientFormField label="Contract type" />
          <ClientFormField label="Monthly income" inputMode="decimal" />
        </fieldset>
        {registrationOptions.error && <p className="form-error" role="alert">{registrationOptions.error}</p>}
      </div>
      <div className="client-preview-actions">
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
          <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={() => setStep(step + 1)}>Next</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled>Create</ActionButton>
      </div>
    </dialog>
  );
}
