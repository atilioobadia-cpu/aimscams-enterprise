import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { SearchableSelect, type SearchableOption } from '../ui/SearchableSelect';
import { PopupSelect } from '../ui/PopupSelect';
import { DatePicker } from '../ui/DatePicker';
import { closeDialogWithMotion } from '../ui/dialogMotion';
import { apiGet, isApiError } from '../api/client';
import { listCashBankAccounts, listCoaLedgers, type CashBankAccount, type CoaLedger } from '../settings/accounting-settings';
import '../client-preview-dialog.css';

type FieldType = 'text' | 'number' | 'date' | 'select' | 'textarea' | 'search';
type LookupSource = 'ledger' | 'cashBank';

type Field = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  lookup?: LookupSource;
  placeholder?: string;
  disabled?: boolean;
};

// Lookup values are origin record ids; labels use the code or number and name from the same origin record.
function toLedgerOptions(ledgers: CoaLedger[]): SearchableOption[] {
  return ledgers.map((ledger) => ({
    value: ledger.id,
    label: ledger.code ? `${ledger.code} · ${ledger.name}` : ledger.name,
  }));
}

function toCashBankOptions(accounts: CashBankAccount[]): SearchableOption[] {
  return accounts.map((account) => ({
    value: account.id,
    label: account.accountNumber ? `${account.name} · ${account.accountNumber}` : account.name,
  }));
}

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
    { key: 'receivedInto', label: 'Received into (Bank/Cash) *', type: 'select', required: true, lookup: 'cashBank' },
    { key: 'creditAccount', label: 'Account (Credit) *', type: 'select', required: true, lookup: 'ledger' },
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
    { key: 'receivedInto', label: 'Received into *', type: 'select', required: true, lookup: 'cashBank' },
    { key: 'debitAccount', label: 'Account (Debit) *', type: 'select', required: true, lookup: 'ledger' },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'receivedFrom', label: 'Received from', type: 'text' },
  ],
  'Record Payment': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'paymentFrom', label: 'Payment from (Bank/Cash) *', type: 'select', required: true, lookup: 'cashBank' },
    { key: 'debitAccount', label: 'Account (Debit) *', type: 'select', required: true, lookup: 'ledger' },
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
    { key: 'debitAccount', label: 'Debit account *', type: 'select', required: true, lookup: 'ledger' },
    { key: 'creditAccount', label: 'Account (Credit) *', type: 'select', required: true, lookup: 'cashBank' },
    { key: 'amount', label: 'Amount *', type: 'number', required: true },
    { key: 'chequeNo', label: 'Cheque #', type: 'text' },
    { key: 'reference', label: 'Reference', type: 'text' },
    { key: 'paidTo', label: 'Paid to', type: 'text' },
  ],
  'Pay Corporate Tax': [
    { key: 'ledgers', label: 'Ledgers *', type: 'select', required: true, lookup: 'ledger' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'taxAmount', label: 'Tax amount *', type: 'number', required: true },
  ],
  'Journal Entry': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'debitAccount', label: 'Debit account *', type: 'select', required: true, lookup: 'ledger' },
    { key: 'debitAmount', label: 'Debit *', type: 'number', required: true },
    { key: 'creditAccount', label: 'Credit account *', type: 'select', required: true, lookup: 'ledger' },
    { key: 'creditAmount', label: 'Credit *', type: 'number', required: true },
    { key: 'reference', label: 'Reference number', type: 'text' },
  ],
  'Bank/Cash Transfer (Contra)': [
    { key: 'description', label: 'Description/Comment *', type: 'textarea', required: true },
    { key: 'receiptNumber', label: 'Receipt number', type: 'text' },
    { key: 'transactionDate', label: 'Transaction date *', type: 'date', required: true },
    { key: 'reference', label: 'Reference number', type: 'text' },
    { key: 'fromAccount', label: 'From account (Bank/Cash) *', type: 'select', required: true, lookup: 'cashBank' },
    { key: 'toAccount', label: 'To account (Bank/Cash) *', type: 'select', required: true, lookup: 'cashBank' },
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
  const [accountOptions, setAccountOptions] = useState<SearchableOption[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [ledgerChoices, setLedgerChoices] = useState<SearchableOption[]>([]);
  const [ledgersLoading, setLedgersLoading] = useState(false);
  const [ledgersUnavailable, setLedgersUnavailable] = useState(false);
  const [cashBankChoices, setCashBankChoices] = useState<SearchableOption[]>([]);
  const [cashBankLoading, setCashBankLoading] = useState(false);
  const [cashBankUnavailable, setCashBankUnavailable] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const sections = getSections(type);
  const fields = getFields(type);
  const hasAccountStep = sections.length > 1;
  const needsLedgers = fields.some((field) => field.lookup === 'ledger');
  const needsCashBank = fields.some((field) => field.lookup === 'cashBank');
  const lookupSources = {
    ledger: { options: ledgerChoices, loading: ledgersLoading, unavailable: ledgersUnavailable },
    cashBank: { options: cashBankChoices, loading: cashBankLoading, unavailable: cashBankUnavailable },
  };

  useEffect(() => {
    if (!hasAccountStep) return;
    const controller = new AbortController();
    const endpoint = type.toLocaleLowerCase().includes('savings')
      ? '/api/access/savings-accounts'
      : type.toLocaleLowerCase().includes('loan') && !type.toLocaleLowerCase().includes('application fee')
        ? '/api/access/loan-accounts'
        : type === 'Loan Application Fee'
          ? '/api/access/loan-applications'
          : '/api/clients';
    setAccountsLoading(true);
    setAccountsError(null);
    apiGet<unknown>(endpoint, controller.signal)
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Account choices could not be read.');
        const options = data.flatMap((item): SearchableOption[] => {
          if (typeof item?.id !== 'string') return [];
          if (endpoint === '/api/clients') {
            if (typeof item.fullName !== 'string') return [];
            return [{ value: item.id, label: `${item.fullName}${item.referenceNo ? ` · ${item.referenceNo}` : ''}` }];
          }
          const owner = typeof item.memberName === 'string' ? item.memberName : 'Member';
          const product = typeof item.productName === 'string' ? item.productName : '';
          const number = typeof item.accountNumber === 'string' ? item.accountNumber : '';
          const suffix = product ? ` · ${product}` : '';
          return [{ value: item.id, label: `${owner}${number ? ` · ${number}` : ''}${suffix}` }];
        });
        setAccountOptions(options);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setAccountsError(isApiError(cause) && cause.status === 403
          ? 'Your role cannot view the accounts needed for this transaction.'
          : cause instanceof Error ? cause.message : 'Could not load accounts.');
      })
      .finally(() => { if (!controller.signal.aborted) setAccountsLoading(false); });
    return () => controller.abort();
  }, [hasAccountStep, type]);

  useEffect(() => {
    if (!needsLedgers && !needsCashBank) return;
    const controller = new AbortController();

    if (needsLedgers) {
      setLedgerChoices([]);
      setLedgersLoading(true);
      setLedgersUnavailable(false);
      listCoaLedgers('', controller.signal)
        .then((ledgers) => { if (!controller.signal.aborted) setLedgerChoices(toLedgerOptions(ledgers)); })
        .catch(() => { if (!controller.signal.aborted) setLedgersUnavailable(true); })
        .finally(() => { if (!controller.signal.aborted) setLedgersLoading(false); });
    }

    if (needsCashBank) {
      setCashBankChoices([]);
      setCashBankLoading(true);
      setCashBankUnavailable(false);
      listCashBankAccounts(controller.signal)
        .then((accounts) => { if (!controller.signal.aborted) setCashBankChoices(toCashBankOptions(accounts)); })
        .catch(() => { if (!controller.signal.aborted) setCashBankUnavailable(true); })
        .finally(() => { if (!controller.signal.aborted) setCashBankLoading(false); });
    }

    return () => controller.abort();
  }, [needsLedgers, needsCashBank]);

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
    closeDialogWithMotion(dialogRef.current, onClose);
  }

  function updateField(key: string, value: string) {
    setFormValues((prev) => ({ ...prev, [key]: value }));
    if (key === 'selectedAccount') setFormError(null);
  }

  function advanceStep() {
    if (hasAccountStep && step === 0 && !formValues.selectedAccount) {
      setFormError('Select an account before continuing.');
      return;
    }
    const missingField = fields.find((field) => field.required && !formValues[field.key]?.trim());
    if ((!hasAccountStep || step > 0) && missingField) {
      setFormError(`Complete ${missingField.label.replace(/\s*\*$/, '')} before continuing.`);
      return;
    }
    setFormError(null);
    setStep((current) => Math.min(current + 1, sections.length - 1));
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="transaction-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="transaction-title">{type}</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        {hasAccountStep && (
          <fieldset className="client-preview-fields" hidden={step !== 0}>
            <legend>Account & client information</legend>
            <div className="client-preview-field"><span>Search account *</span>
              <SearchableSelect
                aria-label="Search account"
                value={formValues.selectedAccount || ''}
                options={accountOptions}
                onChange={(value) => updateField('selectedAccount', value)}
                placeholder={accountsLoading ? 'Loading accounts…' : 'Search by member or account'}
                disabled={accountsLoading}
                filterOnly={!accountsLoading && (accountsError !== null || accountOptions.length === 0)}
                emptyMessage={accountsError ? 'Unavailable' : 'No options'}
              />
            </div>
            {accountsLoading && <p className="client-preview-note" role="status">Loading accounts…</p>}
            {accountsError && <p className="client-preview-note" role="alert">{accountsError}</p>}
            {!accountsLoading && !accountsError && accountOptions.length === 0 && <p className="client-preview-note" role="status">No accounts are available for this transaction.</p>}
          </fieldset>
        )}
        <fieldset className="client-preview-fields" hidden={hasAccountStep && step !== 1}>
          <legend>{hasAccountStep ? 'Transaction details' : sections[0]}</legend>
          {fields.map((field) => (
            <label key={field.key} htmlFor={`transaction-field-${field.key}`}>
              {field.label}
              {field.type === 'textarea' ? (
                <textarea value={formValues[field.key] || ''} onChange={(e) => updateField(field.key, e.target.value)} disabled={field.disabled} required={field.required} />
              ) : field.lookup ? (
                <SearchableSelect
                  id={`transaction-field-${field.key}`}
                  name={field.key}
                  aria-label={field.label.replace(/\s*\*$/, '')}
                  value={formValues[field.key] || ''}
                  options={lookupSources[field.lookup].options}
                  onChange={(value) => updateField(field.key, value)}
                  placeholder={lookupSources[field.lookup].loading ? 'Loading options…' : 'Select or type to search'}
                  disabled={field.disabled}
                  filterOnly={lookupSources[field.lookup].loading || lookupSources[field.lookup].unavailable || lookupSources[field.lookup].options.length === 0}
                  emptyMessage={lookupSources[field.lookup].unavailable || lookupSources[field.lookup].loading ? 'Unavailable' : 'No options'}
                />
              ) : field.type === 'select' ? (
                <PopupSelect
                  ariaLabel={field.label}
                  value={formValues[field.key] || ''}
                  options={[{ value: '', label: 'Select option' }, ...(field.options ?? []).map((option) => ({ value: option, label: option }))]}
                  onChange={(value) => updateField(field.key, value)}
                  disabled={field.disabled}
                  floatingMenu
                />
              ) : field.type === 'date' ? (
                <DatePicker id={`transaction-field-${field.key}`} value={formValues[field.key] || ''} onChange={(value) => updateField(field.key, value)} disabled={field.disabled} />
              ) : (
                <input type={field.type === 'number' ? 'number' : field.type === 'search' ? 'search' : 'text'} value={formValues[field.key] || ''} onChange={(e) => updateField(field.key, e.target.value)} disabled={field.disabled} required={field.required} />
              )}
            </label>
          ))}
        </fieldset>
        <div className="client-preview-actions">
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closePreview}>Cancel</ActionButton>
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
          <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={advanceStep}>Next</ActionButton>
          <ActionButton type="button" icon={<Plus />} className="button-primary" disabled title="Transaction posting is unavailable until the transaction service is connected.">Post transaction</ActionButton>
        </div>
        {formError && <p className="form-error" role="alert">{formError}</p>}
      </div>
    </dialog>
  );
}
