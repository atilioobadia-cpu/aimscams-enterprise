import { useEffect, useRef, useState } from 'react';
import './client-preview-dialog.css';

type Props = { onClose: () => void };

const sections = ['Membership details', 'Group details', 'Meeting schedule'];

export default function GroupPreviewDialog({ onClose }: Props) {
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
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="group-preview-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="group-preview-title">Add Group</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <p role="status" className="client-preview-progress">Section {step + 1} of {sections.length}: {sections[step]}</p>
        <fieldset className="client-preview-fields" hidden={step !== 0}>
          <legend>Membership details</legend>
          <label>Policy *<select disabled defaultValue=""><option value="">Options unavailable</option></select></label>
          <label>Branch name *<select defaultValue="Main Branch" required>
            <option>Main Branch</option><option>Arusha Branch</option><option>Dar es Salaam Branch</option><option>Mwanza Branch</option>
          </select></label>
          <label>Relationship manager<select disabled defaultValue=""><option value="">Options unavailable</option></select></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Group details</legend>
          <label>Group name<input autoComplete="off" /></label>
          <label>Group type<select disabled defaultValue=""><option value="">Options unavailable</option></select></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Meeting schedule</legend>
          <label>Meeting date<input type="date" /></label>
          <label>Frequency<select disabled defaultValue=""><option value="">Options unavailable</option></select></label>
          <label>Weekday<input autoComplete="off" /></label>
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
