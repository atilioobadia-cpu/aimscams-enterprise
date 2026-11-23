import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import '../client-preview-dialog.css';

type FieldType = 'text' | 'number' | 'date' | 'select' | 'textarea' | 'search';

type Field = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  disabled?: boolean;
};

type Props = { type: string; onClose: () => void };

const clientTransactionFields: Record<string, Field[]> = {
  'Shares Deposit': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'paymentMethod', label: 'Payment method *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'referenceNo', label: 'Reference number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Shares Withdrawal': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'paymentMethod', label: 'Payment method *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'referenceNo', label: 'Reference number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Savings Deposit': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'paymentMethod', label: 'Payment method *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'referenceNo', label: 'Reference number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Savings Withdrawal': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'paymentMethod', label: 'Payment method *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'referenceNo', label: 'Reference number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Loan Repayment': [
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'transactionMode', label: 'Transaction mode *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'debitAccount', label: 'Debit account', type: 'select', options: ['Cash on Hand', 'Bank Account'] },
    { key: 'accountBalance', label: 'Account balance (TSh)', type: 'text', disabled: true },
    { key: 'repaymentStrategy', label: 'Repayment strategy *', type: 'select', required: true, options: ['Principal', 'Interest', 'Charges'] },
    { key: 'principal', label: 'Principal', type: 'number', disabled: true },
    { key: 'interest', label: 'Interest', type: 'number', disabled: true },
    { key: 'charges', label: 'Charges', type: 'number', disabled: true },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'receiptNo', label: 'Receipt #', type: 'text' },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
    { key: 'narration', label: 'Narration / Description', type: 'textarea' },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
  ],
  'Disburse Loan': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'paymentMethod', label: 'Payment method *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'referenceNo', label: 'Reference number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Apply Fee / Penalty': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'feeType', label: 'Fee type *', type: 'select', required: true, options: ['Application fee', 'Penalty', 'Late fee', 'Processing fee'] },
    { key: 'referenceNo', label: 'Reference number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Reverse Fee/Penalty': [
    { key: 'originalReference', label: 'Original reference *', type: 'text', required: true },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'reason', label: 'Reason', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Loan Application Fee': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'paymentMethod', label: 'Payment method *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'referenceNo', label: 'Reference number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Error Correction': [
    { key: 'originalReference', label: 'Original reference *', type: 'text', required: true },
    { key: 'amount', label: 'Corrected amount *', type: 'number', required: true },
    { key: 'reason', label: 'Reason *', type: 'text', required: true },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
};

const glFields: Record<string, Field[]> = {
  'Record Receipt': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'receivedInto', label: 'Received into (Bank/Cash) *', type: 'select', required: true, options: ['Cash on Hand', 'Bank Account'] },
    { key: 'creditAccount', label: 'Account (Credit) *', type: 'select', required: true, options: ['BANK NMB', 'Interest Income', 'Other Income'] },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'receivedFrom', label: 'Received from', type: 'text' },
  ],
  'Other Income': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'transactionMode', label: 'Transaction mode *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'receivedInto', label: 'Received into *', type: 'select', required: true, options: ['Cash on Hand', 'Bank Account'] },
    { key: 'debitAccount', label: 'Account (Debit) *', type: 'select', required: true, options: ['Interest Income', 'Other Income', 'Fee Income'] },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'receivedFrom', label: 'Received from', type: 'text' },
  ],
  'Record Payment': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'paymentFrom', label: 'Payment from (Bank/Cash) *', type: 'select', required: true, options: ['Cash on Hand', 'Bank Account'] },
    { key: 'debitAccount', label: 'Account (Debit) *', type: 'select', required: true, options: ['Expense Account', 'Fee Expense', 'Other Expense'] },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'paidTo', label: 'Paid to', type: 'text' },
  ],
  'Record Expense': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'expenseNumber', label: 'Expense number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'transactionMode', label: 'Transaction mode *', type: 'select', required: true, options: ['Cash', 'Bank transfer', 'Mobile money'] },
    { key: 'debitAccount', label: 'Debit account *', type: 'select', required: true, options: ['Fuel - Motorbikes', 'Office Supplies', 'Utilities', 'Rent'] },
    { key: 'creditAccount', label: 'Account (Credit) *', type: 'select', required: true, options: ['Cash on Hand', 'Bank Account'] },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'paidTo', label: 'Paid to', type: 'text' },
  ],
  'Pay Corporate Tax': [
    { key: 'ledgers', label: 'Ledgers *', type: 'select', required: true, options: ['Tax Payable', 'Corporate Tax', 'VAT Payable'] },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'taxAmount', label: 'Tax amount *', type: 'number', required: true },
  ],
  'Journal Entry': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'debitAccount', label: 'Debit account *', type: 'select', required: true, options: ['Cash on Hand', 'Bank Account', 'Expense Account'] },
    { key: 'debitAmount', label: 'Debit *', type: 'number', required: true },
    { key: 'creditAccount', label: 'Credit account *', type: 'select', required: true, options: ['Interest Income', 'Fee Income', 'Other Income'] },
    { key: 'creditAmount', label: 'Credit *', type: 'number', required: true },
    { key: 'reference', label: 'Reference number', type: 'text' },
  ],
  'Bank/Cash Transfer (Contra)': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'reference', label: 'Reference number', type: 'text' },
    { key: 'fromAccount', label: 'From account (Bank/Cash) *', type: 'select', required: true, options: ['Cash on Hand', 'Bank Account NMB'] },
    { key: 'toAccount', label: 'To account (Bank/Cash) *', type: 'select', required: true, options: ['Cash on Hand', 'Bank Account NMB'] },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
  ],
  'Reverse General ledger entry': [
    { key: 'description', label: 'Description/ID', type: 'text' },
    { key: 'startDate', label: 'Start date', type: 'date' },
    { key: 'endDate', label: 'End date', type: 'date' },
  ],
};

const tillFields: Record<string, Field[]> = {
  'Till Opening': [
    { key: 'tillNumber', label: 'Till number *', type: 'text', required: true },
    { key: 'openingBalance', label: 'Opening balance *', type: 'number', required: true },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Till Closing': [
    { key: 'tillNumber', label: 'Till number *', type: 'text', required: true },
    { key: 'closingBalance', label: 'Closing balance *', type: 'number', required: true },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Till Transfer': [
    { key: 'fromTill', label: 'From till *', type: 'text', required: true },
    { key: 'toTill', label: 'To till *', type: 'text', required: true },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Cash Deposit': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Cash Withdrawal': [
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
};

const bulkFields: Record<string, Field[]> = {
  'Bulk Savings Deposit': [
    { key: 'batchReference', label: 'Batch reference *', type: 'text', required: true },
    { key: 'totalAmount', label: 'Total amount *', type: 'number', required: true },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
  'Bulk Loan Repayment': [
    { key: 'batchReference', label: 'Batch reference *', type: 'text', required: true },
    { key: 'totalAmount', label: 'Total amount *', type: 'number', required: true },
    { key: 'transactionDate', label: 'Transaction date', type: 'date' },
  ],
};

function getFields(type: string): Field[] {
  if (clientTransactionFields[type]) return clientTransactionFields[type];
  if (glFields[type]) return glFields[type];
  if (tillFields[type]) return tillFields[type];
  if (bulkFields[type]) return bulkFields[type];
  return [{ key: 'amount', label: 'Amount *', type: 'number', required: true }];
}

function getSections(type: string): string[] {
  if (glFields[type]) return ['Transaction details'];
  if (tillFields[type]) return ['Till details'];
  if (bulkFields[type]) return ['Batch details'];
  return ['Account & client information', 'Transaction details'];
}

export default function TransactionDialog({ type, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [keyboardFocus, setKeyboardFocus] = useState(true);

  const sections = getSections(type);
  const fields = getFields(type);
  const hasAccountStep = sections.length > 1;

  const [formValues, setFormValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    if (hasAccountStep) {
      initial.searchAccount = '';
      initial.selectedAccount = '';
    }
    fields.forEach((f) => { initial[f.key] = ''; });
    return initial;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function closePreview() {
    dialogRef.current?.close();
    onClose();
  }

  function updateField(key: string, value: string) {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="transaction-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="transaction-title">{type}</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <p role="status" className="client-preview-progress">Section {step + 1} of {sections.length}: {sections[step]}</p>
        {hasAccountStep && (
          <fieldset className="client-preview-fields" hidden={step !== 0}>
            <legend>Account & client information</legend>
            <label>Search account *<input type="search" value={formValues.searchAccount || ''} onChange={(e) => updateField('searchAccount', e.target.value)} placeholder="Search for an account" /></label>
            <label>Selected account<input type="text" value={formValues.selectedAccount || ''} onChange={(e) => updateField('selectedAccount', e.target.value)} placeholder="Use the search field above to find and select an account" disabled /></label>
          </fieldset>
        )}
        <fieldset className="client-preview-fields" hidden={hasAccountStep && step !== 1}>
          <legend>{hasAccountStep ? 'Transaction details' : sections[0]}</legend>
          {fields.map((field) => (
            <label key={field.key} htmlFor={`transaction-field-${field.key}`}>
              {field.label}
              {field.type === 'textarea' ? (
                <textarea value={formValues[field.key] || ''} onChange={(e) => updateField(field.key, e.target.value)} disabled={field.disabled} />
              ) : field.type === 'select' ? (
                <select value={formValues[field.key] || ''} onChange={(e) => updateField(field.key, e.target.value)} disabled={field.disabled}>
                  <option value="">Select option</option>
                  {field.options?.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              ) : field.type === 'date' ? (
                <DatePicker id={`transaction-field-${field.key}`} value={formValues[field.key] || ''} onChange={(value) => updateField(field.key, value)} disabled={field.disabled} />
              ) : (
                <input type={field.type === 'number' ? 'number' : 'text'} value={formValues[field.key] || ''} onChange={(e) => updateField(field.key, e.target.value)} disabled={field.disabled} />
              )}
            </label>
          ))}
        </fieldset>
        <div className="client-preview-actions">
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
          <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={() => setStep(step + 1)}>Next</ActionButton>
          <ActionButton type="button" icon={<Plus />} className="button-primary" disabled>Create unavailable</ActionButton>
        </div>
      </div>
    </dialog>
  );
}
