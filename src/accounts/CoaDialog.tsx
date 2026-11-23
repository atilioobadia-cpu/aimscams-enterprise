import { useEffect, useRef, useState } from 'react';
import '../client-preview-dialog.css';

type Props = { mode: 'group' | 'ledger'; onClose: () => void };

export default function CoaDialog({ mode, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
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
    <dialog ref={dialogRef} className={`client-preview-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="coa-dialog-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="coa-dialog-title">{mode === 'group' ? 'Add group' : 'Add ledger'}</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        {mode === 'group' ? (
          <fieldset className="client-preview-fields">
            <legend>Group details</legend>
            <label>Name *<input type="text" required /></label>
            <label>Code<input type="text" /></label>
            <label>Group type *<select required>
              <option value="">Select type</option>
              <option value="Asset">Asset</option>
              <option value="Liability">Liability</option>
              <option value="Equity">Equity</option>
              <option value="Income">Income</option>
              <option value="Expense">Expense</option>
            </select></label>
            <label>Parent group<input type="text" /></label>
            <label>Sort order<input type="number" defaultValue="0" /></label>
          </fieldset>
        ) : (
          <fieldset className="client-preview-fields">
            <legend>Ledger details</legend>
            <label>Name *<input type="text" required /></label>
            <label>Code *<input type="text" required /></label>
            <label>Group *<select required>
              <option value="">Select group</option>
              <option value="Assets">Assets</option>
              <option value="Liabilities and Owners Equity">Liabilities and Owners Equity</option>
              <option value="Capital Account">Capital Account</option>
              <option value="Incomes">Incomes</option>
              <option value="Expenses">Expenses</option>
            </select></label>
            <label>Description<input type="text" /></label>
          </fieldset>
        )}
        <div className="client-preview-actions">
          <button type="button" className="button-primary" disabled>Create unavailable</button>
        </div>
      </div>
    </dialog>
  );
}