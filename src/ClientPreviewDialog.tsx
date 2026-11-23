import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import './client-preview-dialog.css';
import { ActionButton } from './ui/ActionButton';
import { DatePicker } from './ui/DatePicker';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { closeDialogWithMotion } from './ui/dialogMotion';

type Props = { onClose: () => void };

const sections = ['Membership details', 'Personal details', 'Contact details', 'Identity number', 'Residence', 'Employment'];
const branches = ['Main Branch', 'Arusha Branch', 'Dar es Salaam Branch', 'Mwanza Branch'].map((value) => ({ value, label: value }));

export default function ClientPreviewDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [branch, setBranch] = useState('Main Branch');
  const [keyboardFocus, setKeyboardFocus] = useState(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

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
          <FormPopupSelect label="Policy *" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
          <label htmlFor="client-joining-date">Date of joining *<DatePicker id="client-joining-date" required /></label>
          <label>Reference number<input type="text" /></label>
          <FormPopupSelect label="Branch name *" value={branch} options={branches} onChange={setBranch} />
          <FormPopupSelect label="Client manager (optional)" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
          <FormPopupSelect label="Group name" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Personal details</legend>
          <label>Full name<input autoComplete="off" /></label>
          <label>Gender<input autoComplete="off" /></label>
          <label htmlFor="client-date-of-birth">Date of birth<DatePicker id="client-date-of-birth" /></label>
          <label>Nationality<input autoComplete="off" /></label>
          <label>Marital status<input autoComplete="off" /></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Contact details</legend>
          <label>Phone number<input type="tel" autoComplete="off" /></label>
          <label>Email address<input type="email" autoComplete="off" /></label>
          <label>Physical location<input autoComplete="off" /></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 3}>
          <legend>Identity number</legend>
          <label>National ID number<input autoComplete="off" /></label>
          <label>Tax number<input autoComplete="off" /></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 4}>
          <legend>Residence</legend>
          <label>House number<input autoComplete="off" /></label>
          <label>Address line 1<input autoComplete="off" /></label>
          <label>Address line 2<input autoComplete="off" /></label>
          <label>Area / ward<input autoComplete="off" /></label>
          <label>District / city<input autoComplete="off" /></label>
          <label>Region / state<input autoComplete="off" /></label>
          <label>Country<input autoComplete="off" /></label>
          <label>Pincode / zip<input autoComplete="off" /></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 5}>
          <legend>Employment</legend>
          <label>Company name<input autoComplete="off" /></label>
          <label>Company address<input autoComplete="off" /></label>
          <label>Contract type<input autoComplete="off" /></label>
          <label>Monthly income<input inputMode="decimal" autoComplete="off" /></label>
        </fieldset>
        <div className="client-preview-actions">
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
          <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={() => setStep(step + 1)}>Next</ActionButton>
          <ActionButton type="button" icon={<Plus />} className="button-primary" disabled>Create</ActionButton>
        </div>
      </div>
    </dialog>
  );
}
