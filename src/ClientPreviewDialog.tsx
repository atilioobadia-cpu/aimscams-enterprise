import { useEffect, useRef, useState } from 'react';
import './client-preview-dialog.css';

type Props = { onClose: () => void };

const sections = ['Membership details', 'Personal details', 'Contact details', 'Identity number', 'Residence', 'Employment'];

export default function ClientPreviewDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [keyboardFocus, setKeyboardFocus] = useState(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function closePreview() {
    dialogRef.current?.close();
    onClose();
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
          <p role="status" className="client-preview-progress">Section {step + 1} of {sections.length}: {sections[step]}</p>
        <fieldset className="client-preview-fields" hidden={step !== 0}>
          <legend>Membership details</legend>
          <label>Policy *<select disabled defaultValue=""><option value="">Options unavailable</option></select></label>
          <label>Date of joining *<input type="date" required /></label>
          <label>Reference number<input type="text" /></label>
          <label>Branch name *<select defaultValue="Main Branch" required>
            <option>Main Branch</option><option>Arusha Branch</option><option>Dar es Salaam Branch</option><option>Mwanza Branch</option>
          </select></label>
          <label>Client manager (optional)<select disabled defaultValue=""><option value="">Options unavailable</option></select></label>
          <label>Group name<select disabled defaultValue=""><option value="">Options unavailable</option></select></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Personal details</legend>
          <label>Full name<input autoComplete="off" /></label>
          <label>Gender<input autoComplete="off" /></label>
          <label>Date of birth<input type="date" /></label>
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
          <button type="button" className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
          <button type="button" className="button-primary" disabled={step === sections.length - 1} onClick={() => setStep(step + 1)}>Next</button>
          <button type="button" className="button-primary" disabled>Create</button>
        </div>
      </div>
    </dialog>
  );
}
