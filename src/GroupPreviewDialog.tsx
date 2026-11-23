import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import './client-preview-dialog.css';
import { FormPopupSelect } from './ui/FormPopupSelect';
import { ActionButton } from './ui/ActionButton';
import { closeDialogWithMotion } from './ui/dialogMotion';

type Props = { onClose: () => void };

const sections = ['Membership details', 'Group details', 'Meeting schedule'];
const branches = ['Main Branch', 'Arusha Branch', 'Dar es Salaam Branch', 'Mwanza Branch'].map((value) => ({ value, label: value }));

export default function GroupPreviewDialog({ onClose }: Props) {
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
          <FormPopupSelect label="Policy *" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
          <FormPopupSelect label="Branch name *" value={branch} options={branches} onChange={setBranch} />
          <FormPopupSelect label="Relationship manager" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Group details</legend>
          <label>Group name<input autoComplete="off" /></label>
          <FormPopupSelect label="Group type" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 2}>
          <legend>Meeting schedule</legend>
          <label>Meeting date<input type="date" /></label>
          <FormPopupSelect label="Frequency" value="" disabled options={[{ value: '', label: 'Options unavailable' }]} onChange={() => {}} />
          <label>Weekday<input autoComplete="off" /></label>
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
