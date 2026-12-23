import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import '../client-preview-dialog.css';

type Props = { onClose: () => void };

const sections = ['Account & client information', 'Transaction details'];

export default function SharesDepositDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const [stepError, setStepError] = useState('');

  // Step 1 fields
  const [searchAccount, setSearchAccount] = useState('');
  const [selectedAccount, setSelectedAccount] = useState('');

  // Step 2 fields
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [transactionDate, setTransactionDate] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function closePreview() {
    dialogRef.current?.close();
    onClose();
  }
  function advanceStep() {
    const missing = step === 0 ? (!searchAccount.trim() ? 'Search account' : '') : (!amount ? 'Amount' : !paymentMethod ? 'Payment method' : '');
    if (missing) { setStepError(`${missing} is required before continuing.`); return; }
    setStepError(''); setStep((current) => Math.min(current + 1, sections.length - 1));
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="shares-deposit-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="shares-deposit-title">Shares deposit</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <p role="status" className="client-preview-progress">Section {step + 1} of {sections.length}: {sections[step]}</p>
        <fieldset className="client-preview-fields" hidden={step !== 0}>
          <legend>Account & client information</legend>
          <label><span className="required-label-text">Search account <span className="required-marker" aria-hidden="true">*</span></span><input type="search" name="search-account" aria-label="Search account" value={searchAccount} onChange={(e) => setSearchAccount(e.target.value)} placeholder="Search for an account" /></label>
          <label>Selected account<input type="text" value={selectedAccount} onChange={(e) => setSelectedAccount(e.target.value)} placeholder="Use the search field above to find and select an account" disabled /></label>
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Transaction details</legend>
          <label><span className="required-label-text">Amount <span className="required-marker" aria-hidden="true">*</span></span><input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
          <label><span className="required-label-text">Payment method <span className="required-marker" aria-hidden="true">*</span></span><select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} required>
            <option value="">Select option</option>
            <option value="CASH">Cash</option>
            <option value="BANK">Bank transfer</option>
            <option value="MNO">Mobile money</option>
          </select></label>
          <label>Reference number<input type="text" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} /></label>
          <label htmlFor="shares-transaction-date">Transaction date<DatePicker id="shares-transaction-date" value={transactionDate} onChange={setTransactionDate} /></label>
        </fieldset>
        <div className="client-preview-actions">
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
          <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={advanceStep}>Next</ActionButton>
          <ActionButton type="button" icon={<Plus />} className="button-primary" disabled>Create unavailable</ActionButton>
        </div>
      </div>
      {stepError && <div className="step-validation-backdrop" role="alertdialog" aria-modal="true" aria-label="Required field"><div className="step-validation-dialog"><span className="step-validation-icon" aria-hidden="true">!</span><p>{stepError}</p><button type="button" className="button-primary" onClick={() => setStepError('')}>Close</button></div></div>}
    </dialog>
  );
}
