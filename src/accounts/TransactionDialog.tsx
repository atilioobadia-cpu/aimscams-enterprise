import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Send, Save, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { SearchableSelect, type SearchableOption } from '../ui/SearchableSelect';
import { PopupSelect } from '../ui/PopupSelect';
import { DatePicker } from '../ui/DatePicker';
import { closeDialogWithMotion } from '../ui/dialogMotion';
import { notify } from '../ui/notify';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { apiGet, isApiError } from '../api/client';
import {
  createTransaction,
  getPostingOptions,
  getLoanRepaymentQuote,
  getTellerCashCloseQuote,
  createTellerCashClose,
  newIdempotencyKey,
  submitTransaction,
  type LoanRepaymentQuote,
  type PostingLineInput,
  type PostingOptions,
  type TellerCashCloseQuote,
} from '../api/transactions';
import { listCashBankAccounts, listCoaLedgers, type CashBankAccount, type CoaLedger } from '../settings/accounting-settings';
import { useAuth } from '../session/AuthProvider';
import { formatMinorUnits } from './TransactionActionDialog';
import '../client-preview-dialog.css';
import './transaction-workflow.css';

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
    { key: 'debitAccount', label: 'Debit account *', type: 'select', required: true, lookup: 'cashBank' },
    { key: 'accountBalance', label: 'Account balance (TZS)', type: 'text', disabled: true },
    { key: 'repaymentStrategy', label: 'Repayment strategy *', type: 'select', required: true, options: ['Pay All Current Outstanding Installments', 'Pay Partial Amount'] },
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

const LOAN_OPERATIONS = {
  'Disburse Loan': 'DISBURSEMENT',
  'Loan Repayment': 'REPAYMENT',
  'Loan Provision': 'PROVISION',
  'Loan Provision Release': 'PROVISION_RELEASE',
  'Loan Interest Accrual': 'ACCRUE_INTEREST',
  'Loan Interest Suspense': 'NON_ACCRUAL',
  'Loan Interest Restore': 'ACCRUAL_RESTORE',
  'Loan Write Off': 'WRITE_OFF',
  'Loan Recovery': 'RECOVERY',
} as const;

type LoanOperationType = keyof typeof LOAN_OPERATIONS;

function postingComponents(type: string): string[] {
  switch (type) {
    case 'Disburse Loan': return ['Principal', 'Cash', 'ManagementFee'];
    case 'Loan Repayment': return ['Cash', 'Principal', 'InterestReceivable', 'Interest', 'Charges', 'Penalties', 'Overpayment'];
    case 'Loan Provision': return ['ProvisionExpense', 'ProvisionLiability'];
    case 'Loan Provision Release': return ['ProvisionLiability', 'ProvisionIncome'];
    case 'Loan Interest Accrual': return ['InterestReceivable', 'Interest'];
    case 'Loan Interest Suspense': return ['Interest', 'InterestReceivable'];
    case 'Loan Interest Restore': return ['InterestReceivable', 'Interest'];
    case 'Loan Write Off': return ['ProvisionLiability', 'ProvisionExpense', 'WriteOffPrincipal'];
    case 'Loan Recovery': return ['Cash', 'RecoveryIncome'];
    case 'Savings Deposit': return ['Cash', 'Savings'];
    case 'Savings Withdrawal': return ['Savings', 'Cash'];
    default: return [];
  }
}

/** Amounts and dates are entered once in the posting section, not repeated in each transaction template. */
const POSTING_ONLY_FIELDS = new Set([
  'amount', 'taxAmount', 'debitAmount', 'creditAmount', 'totalAmount',
  'openingBalance', 'closingBalance', 'transactionDate',
]);

function templateFields(type: string): Field[] {
  if (type in LOAN_OPERATIONS && type !== 'Loan Repayment' && type !== 'Disburse Loan') return getFields(type);
  if (type === 'Loan Repayment') return getFields(type).filter((field) => ['transactionDate', 'transactionMode', 'repaymentStrategy', 'debitAccount', 'accountBalance', 'amount', 'reference', 'receiptNo', 'chequeNo', 'narration'].includes(field.key));
  if (type === 'Disburse Loan') return getFields(type).filter((field) => ['amount', 'paymentMethod', 'referenceNo'].includes(field.key));
  if (type === 'Journal Entry') {
    return getFields(type).filter((field) =>
      !POSTING_ONLY_FIELDS.has(field.key) && !['debitAccount', 'creditAccount'].includes(field.key));
  }
  return getFields(type).filter((field) => !POSTING_ONLY_FIELDS.has(field.key));
}

function categoryFor(type: string): string {
  if (glFields[type]) return 'General Ledger';
  if (tillFields[type]) return 'Till Administration';
  if (bulkFields[type]) return 'Bulk Transaction';
  return 'Client Transaction';
}

function parseMinorUnits(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  return Number.isSafeInteger(amount) ? amount : null;
}

function parseTshToMinorUnits(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  const minor = Number(`${whole}${fraction.padEnd(2, '0')}`);
  return Number.isSafeInteger(minor) ? minor : null;
}

function parseRoundedTshToMinorUnits(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  const wholeMinorUnits = BigInt(whole) * 100n;
  const fractionalMinorUnits = BigInt((`${fraction}00`).slice(0, 2));
  const roundedMinorUnits = wholeMinorUnits + fractionalMinorUnits + ((fraction[2] ?? '0') >= '5' ? 1n : 0n);
  return roundedMinorUnits <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(roundedMinorUnits) : null;
}

function calculateManagementFeeMinorUnits(principalMinorUnits: number, ratePercent: number): number | null {
  if (!Number.isSafeInteger(principalMinorUnits) || principalMinorUnits < 0 ||
      !Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100) return null;
  const [coefficient, exponentText] = ratePercent.toString().toLowerCase().split('e');
  const [whole, fraction = ''] = coefficient.split('.');
  let rateNumerator = BigInt(`${whole}${fraction}`);
  let rateDenominator = 10n ** BigInt(fraction.length);
  const exponent = exponentText ? Number(exponentText) : 0;
  if (exponent > 0) rateNumerator *= 10n ** BigInt(exponent);
  if (exponent < 0) rateDenominator *= 10n ** BigInt(-exponent);
  const denominator = rateDenominator * 100n;
  const feeMinorUnits = (BigInt(principalMinorUnits) * rateNumerator + denominator / 2n) / denominator;
  return feeMinorUnits <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(feeMinorUnits) : null;
}

function localDate(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

type PostingLineDraft = { key: string; ledgerId: string; component: string; debit: string; credit: string; errors: string[] };
type LoanChargeTerms = {
  chargeName: string;
  chargeFeeType: string;
  paymentMode: string;
  paymentUponLoanRepayment: string | null;
  value: number;
  incomeLedgerId: string | null;
  amountPaid: number;
  status: string;
};
type LoanManagementFeeTerms = {
  ratePercent: number | null;
  ledgerId: string | null;
  approvedPrincipalMinorUnits: number | null;
  disbursedPrincipalMinorUnits: number;
  enableMultipleDisbursements: boolean;
  charges: LoanChargeTerms[];
};

type LoanClientDetails = Record<string, unknown> & {
  branchName?: string;
  policyName?: string;
  detailLookupFailed?: boolean;
};

function getUpfrontLoanCharges(terms: LoanManagementFeeTerms | undefined, principalMinorUnits: number) {
  return (terms?.charges ?? [])
    .filter((charge) => charge.paymentMode.trim().toLocaleLowerCase() === 'payment upon processing and disbursement'
      && charge.amountPaid <= 0
      && charge.status.trim().toLocaleUpperCase() !== 'PAID')
    .map((charge) => ({
      charge,
      amountMinorUnits: charge.chargeFeeType.trim().toLocaleLowerCase() === 'percentage'
        ? Math.round(principalMinorUnits * charge.value / 100)
        : Math.round(charge.value * 100),
    }))
    .filter((item) => item.amountMinorUnits > 0);
}

function readLoanChargeTerms(value: unknown): LoanChargeTerms[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return [];
    const charge = item as Record<string, unknown>;
    const amount = typeof charge.value === 'number' ? charge.value : Number(charge.value);
    if (!Number.isFinite(amount)) return [];
    return [{
      chargeName: typeof charge.chargeName === 'string' ? charge.chargeName : 'Loan charge',
      chargeFeeType: typeof charge.chargeFeeType === 'string' ? charge.chargeFeeType : 'Fixed',
      paymentMode: typeof charge.paymentMode === 'string' ? charge.paymentMode : '',
      paymentUponLoanRepayment: typeof charge.paymentUponLoanRepayment === 'string' ? charge.paymentUponLoanRepayment : null,
      value: amount,
      incomeLedgerId: typeof charge.incomeLedgerId === 'string' ? charge.incomeLedgerId : null,
      amountPaid: typeof charge.amountPaid === 'number' ? charge.amountPaid : 0,
      status: typeof charge.status === 'string' ? charge.status : '',
    }];
  });
}

function LoanAccountSummary({
  account,
  client,
  memberName,
  terms,
  hasManagementFee,
}: {
  account: Record<string, unknown>;
  client: LoanClientDetails | null;
  memberName: string;
  terms: LoanManagementFeeTerms | undefined;
  hasManagementFee: boolean;
}) {
  const principalMinorUnits = terms?.approvedPrincipalMinorUnits ?? 0;
  const rate = terms?.ratePercent ?? 0;
  const managementFeeMinorUnits = rate > 0 ? Math.round(principalMinorUnits * rate / 100) : 0;
  const charges = getUpfrontLoanCharges(terms, principalMinorUnits);
  const configuredCharges = terms?.charges ?? [];
  const chargeTotalMinorUnits = charges.reduce((sum, item) => sum + item.amountMinorUnits, 0);
  const netMinorUnits = principalMinorUnits - managementFeeMinorUnits - chargeTotalMinorUnits;
  const formatAmount = (value: unknown) => {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : 'N/A';
  };
  const tenure = account.tenure;
  const tenureUnit = typeof account.tenureUnit === 'string' ? account.tenureUnit : '';
  const interestRate = account.interestRate;
  const clientName = typeof client?.fullName === 'string' ? client.fullName : memberName;
  const initials = typeof client?.initials === 'string' && client.initials.trim()
    ? client.initials
    : clientName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const display = (value: unknown, fallback = 'Not provided') =>
    typeof value === 'string' && value.trim() ? value : fallback;
  const memberType = display(client?.clientType, 'Not available').toLocaleLowerCase() === 'individual'
    ? 'Individual'
    : display(client?.clientType, 'Not available').toLocaleLowerCase() === 'group'
      ? 'Group'
      : display(client?.clientType, 'Not available');
  const memberNumber = display(client?.memberNo, client ? 'Not assigned' : 'Loading…');
  const branchFallback = !client ? 'Loading…' : client.branchId ? 'Unavailable' : 'Not assigned';
  const policyFallback = !client ? 'Loading…' : client.membershipPolicyId ? 'Unavailable' : 'Not assigned';

  return (
    <section className="loan-account-summary" aria-label="Selected loan account details">
      <div className="loan-account-summary__grid">
        <section className="loan-account-summary__panel">
          <h3>Client information</h3>
          <dl className="loan-account-summary__fields">
            <div><dt>Member name</dt><dd>{memberName || 'N/A'}</dd></div>
            <div><dt>Initials</dt><dd>{initials || 'Not provided'}</dd></div>
            <div><dt>Email</dt><dd>{display(client?.email, client ? client.detailLookupFailed ? 'Unavailable' : 'Not provided' : 'Loading…')}</dd></div>
            <div><dt>Phone</dt><dd>{display(client?.phone, client ? client.detailLookupFailed ? 'Unavailable' : 'Not provided' : 'Loading…')}</dd></div>
            <div><dt>Branch</dt><dd>{display(client?.branchName, client?.detailLookupFailed ? 'Unavailable' : branchFallback)}</dd></div>
          </dl>
        </section>

        <section className="loan-account-summary__panel">
          <h3>Account details</h3>
          <dl className="loan-account-summary__fields">
            <div><dt>Account number</dt><dd>{String(account.accountNumber ?? 'N/A')}</dd></div>
            <div><dt>Product</dt><dd>{String(account.productName ?? 'N/A')}</dd></div>
            <div><dt>Member ID</dt><dd>{memberNumber}</dd></div>
            <div><dt>Member type</dt><dd>{client ? memberType : 'Loading…'}</dd></div>
            <div><dt>Policy</dt><dd>{display(client?.policyName, client?.detailLookupFailed ? 'Unavailable' : policyFallback)}</dd></div>
          </dl>
        </section>

        <section className="loan-account-summary__panel">
          <h3>Loan information</h3>
          <dl className="loan-account-summary__fields">
            <div><dt>Loan officer</dt><dd>{String(account.loanOfficerName ?? 'N/A')}</dd></div>
            <div><dt>Status</dt><dd>{String(account.status ?? 'N/A')}</dd></div>
            <div><dt>Interest rate</dt><dd>{interestRate ? `${interestRate}%` : 'N/A'}</dd></div>
            <div><dt>Tenure</dt><dd>{tenure ? `${tenure} ${tenureUnit}` : 'N/A'}</dd></div>
            <div><dt>Principal amount</dt><dd>{formatAmount(account.loanAmount)}</dd></div>
            <div className="loan-account-summary__net"><dt>Amount to disburse</dt><dd>{principalMinorUnits > 0 ? formatAmount(netMinorUnits / 100) : 'N/A'}</dd></div>
          </dl>
        </section>

        <section className="loan-account-summary__panel loan-account-summary__charges">
          <h3>Loan charges</h3>
          <div className="loan-account-charge-grid">
            {configuredCharges.map((charge) => {
              const isUpfront = charge.paymentMode.trim().toLocaleLowerCase() === 'payment upon processing and disbursement';
              const amountMinorUnits = isUpfront
                ? charge.chargeFeeType.trim().toLocaleLowerCase() === 'percentage'
                  ? Math.round(principalMinorUnits * charge.value / 100)
                  : Math.round(charge.value * 100)
                : 0;
              return (
              <article className="loan-account-charge" key={`${charge.chargeName}-${charge.paymentMode}-${charge.chargeFeeType}-${charge.value}-${charge.paymentUponLoanRepayment}`}>
                <h4>{charge.chargeName}</h4>
                <dl className="loan-account-summary__fields">
                  <div>
                    <dt>{charge.chargeFeeType.trim().toLocaleLowerCase() === 'percentage' ? 'Rate' : 'Amount'}</dt>
                    <dd>{charge.chargeFeeType.trim().toLocaleLowerCase() === 'percentage'
                      ? `${charge.value}%`
                      : `TZS ${charge.value.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}</dd>
                  </div>
                  <div><dt>Payment timing</dt><dd>{charge.paymentMode || 'Not set'}</dd></div>
                  <div><dt>{isUpfront ? 'Deducted at disbursement' : 'Payment stage'}</dt><dd>{isUpfront ? formatAmount(amountMinorUnits / 100) : charge.paymentUponLoanRepayment || 'With loan repayment'}</dd></div>
                </dl>
              </article>
            ); })}
            {hasManagementFee && (
              <article className="loan-account-charge">
                <h4>Product management fee</h4>
                <dl className="loan-account-summary__fields">
                  <div><dt>Rate</dt><dd>{rate}%</dd></div>
                  <div><dt>Charge amount</dt><dd>{formatAmount(managementFeeMinorUnits / 100)}</dd></div>
                </dl>
              </article>
            )}
            {configuredCharges.length === 0 && !hasManagementFee && (
              <p className="loan-account-summary__empty" role="status">No loan charges are attached to this account.</p>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}

type DisbursementPlan = { id: string; expectedDisbursementDate: string; principalMinorUnits: number; status: string };

type Props = {
  type: string;
  onClose: () => void;
  onPosted?: () => void;
  initialAccountId?: string;
};

export default function TransactionDialog({ type, onClose, onPosted, initialAccountId }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const [accountOptions, setAccountOptions] = useState<SearchableOption[]>([]);
  const [loanFeeTermsByAccount, setLoanFeeTermsByAccount] = useState<Record<string, LoanManagementFeeTerms>>({});
  const accountDataRef = useRef<Record<string, unknown>>({});
  const [selectedClientData, setSelectedClientData] = useState<LoanClientDetails | null>(null);
  const [disbursementPlans, setDisbursementPlans] = useState<DisbursementPlan[]>([]);
  const [disbursementPlansLoading, setDisbursementPlansLoading] = useState(false);
  const [selectedDisbursementDetailId, setSelectedDisbursementDetailId] = useState('');
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [ledgerChoices, setLedgerChoices] = useState<SearchableOption[]>([]);
  const [ledgersLoading, setLedgersLoading] = useState(false);
  const [ledgersUnavailable, setLedgersUnavailable] = useState(false);
  const [cashBankChoices, setCashBankChoices] = useState<SearchableOption[]>([]);
  const [cashBankLoading, setCashBankLoading] = useState(false);
  const [cashBankUnavailable, setCashBankUnavailable] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [postingOptions, setPostingOptions] = useState<PostingOptions | null>(null);
  const [postingOptionsReloadToken, setPostingOptionsReloadToken] = useState(0);
  const [postingOptionsLoading, setPostingOptionsLoading] = useState(true);
  const [postingOptionsError, setPostingOptionsError] = useState<string | null>(null);
  const [postingOptionsForbidden, setPostingOptionsForbidden] = useState(false);
  const [repaymentQuote, setRepaymentQuote] = useState<LoanRepaymentQuote | null>(null);
  const [repaymentQuoteError, setRepaymentQuoteError] = useState<string | null>(null);
  const [tellerCashQuote, setTellerCashQuote] = useState<TellerCashCloseQuote | null>(null);
  const [tellerCashQuoteError, setTellerCashQuoteError] = useState<string | null>(null);
  const [tellerCashQuoteLoading, setTellerCashQuoteLoading] = useState(false);
  const [recoveryNotices, setRecoveryNotices] = useState<SearchableOption[]>([]);
  const [recoveryNoticesLoading, setRecoveryNoticesLoading] = useState(false);
  const [recoveryNoticesError, setRecoveryNoticesError] = useState<string | null>(null);
  const [postingLines, setPostingLines] = useState<PostingLineDraft[]>(() => [
    { key: 'line-1', ledgerId: '', component: '', debit: '', credit: '', errors: [] },
    { key: 'line-2', ledgerId: '', component: '', debit: '', credit: '', errors: [] },
  ]);
  const nextLineKey = useRef(3);
  const [sourceReference, setSourceReference] = useState(() => `UI-${Date.now()}`);
  const [valueDate, setValueDate] = useState(localDate);
  const [currency, setCurrency] = useState('TZS');
  const [idempotencyKey] = useState(() => newIdempotencyKey('teller'));
  const [saving, setSaving] = useState(false);
  const { can } = useAuth();
  const canCreate = can('transactions.create');

  const sections = getSections(type);
  const fields = templateFields(type);
  const loanOperation = Object.hasOwn(LOAN_OPERATIONS, type)
    ? LOAN_OPERATIONS[type as LoanOperationType]
    : null;
  const isLoanTransaction = loanOperation !== null;
  const isLoanRepayment = type === 'Loan Repayment';
  const isSavingsTransaction = type === 'Savings Deposit' || type === 'Savings Withdrawal';
  const isTellerCashClose = type === 'Till Closing';
  const canSubmit = isTellerCashClose ? can('transactions.teller') : canCreate;
  const usesPostingComponents = isLoanTransaction || isSavingsTransaction;
  const hasAccountStep = sections.length > 1;
  const postingStep = isTellerCashClose ? 0 : sections.length;
  const totalSteps = postingStep + 1;
  const needsLedgers = fields.some((field) => field.lookup === 'ledger');
  const needsCashBank = fields.some((field) => field.lookup === 'cashBank');
  const lookupSources = {
    ledger: { options: ledgerChoices, loading: ledgersLoading, unavailable: ledgersUnavailable },
    cashBank: { options: cashBankChoices, loading: cashBankLoading, unavailable: cashBankUnavailable },
  };
  const postingLedgerOptions: SearchableOption[] = (postingOptions?.ledgers ?? []).map((ledger) => ({
    value: ledger.id,
    label: ledger.code ? `${ledger.code} · ${ledger.name}` : ledger.name,
  }));

  useEffect(() => {
    void postingOptionsReloadToken;
    const controller = new AbortController();
    setPostingOptionsLoading(true);
    setPostingOptionsError(null);
    setPostingOptionsForbidden(false);
    getPostingOptions(controller.signal)
      .then((options) => { if (!controller.signal.aborted) setPostingOptions(options); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const forbidden = isApiError(cause) && cause.status === 403;
        setPostingOptionsForbidden(forbidden);
        setPostingOptionsError(forbidden
          ? 'Your role cannot view the approved posting accounts.'
          : cause instanceof Error ? cause.message : 'Posting accounts could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setPostingOptionsLoading(false); });
    return () => controller.abort();
  }, [postingOptionsReloadToken]);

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
    setLoanFeeTermsByAccount({});
    apiGet<unknown>(endpoint, controller.signal)
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Account choices could not be read.');
        const feeTerms: Record<string, LoanManagementFeeTerms> = {};
        const accountDataMap: Record<string, unknown> = {};
        const options = data.flatMap((value: unknown): SearchableOption[] => {
          if (typeof value !== 'object' || value === null || !('id' in value) || typeof value.id !== 'string') return [];
          const item = value;
          const accountId = value.id;
          if (endpoint === '/api/access/loan-accounts') {
            accountDataMap[accountId] = item;
            feeTerms[accountId] = {
              ratePercent: 'managementFeeRatePercent' in item && typeof item.managementFeeRatePercent === 'number'
                ? item.managementFeeRatePercent
                : null,
              ledgerId: 'managementFeeLedgerId' in item && typeof item.managementFeeLedgerId === 'string'
                ? item.managementFeeLedgerId
                : null,
              approvedPrincipalMinorUnits: 'loanAmount' in item &&
                  (typeof item.loanAmount === 'number' || typeof item.loanAmount === 'string')
                ? parseRoundedTshToMinorUnits(String(item.loanAmount))
                : null,
              disbursedPrincipalMinorUnits: 'disbursedPrincipalMinorUnits' in item && typeof item.disbursedPrincipalMinorUnits === 'number'
                ? item.disbursedPrincipalMinorUnits : 0,
              enableMultipleDisbursements: 'enableMultipleDisbursements' in item && item.enableMultipleDisbursements === true,
              charges: 'charges' in item ? readLoanChargeTerms(item.charges) : [],
            };
          }
          if (isLoanRepayment) {
            const status = 'status' in item && typeof item.status === 'string' ? item.status.toLocaleUpperCase() : '';
            if (status !== 'ACTIVE' && status !== 'DISBURSED' && status !== 'DELINQUENT') return [];
            const disbursed = 'disbursedPrincipalMinorUnits' in item && typeof item.disbursedPrincipalMinorUnits === 'number'
              ? item.disbursedPrincipalMinorUnits : 0;
            const repaid = 'repaidPrincipalMinorUnits' in item && typeof item.repaidPrincipalMinorUnits === 'number'
              ? item.repaidPrincipalMinorUnits : 0;
            if (disbursed > 0 && repaid >= disbursed) return [];
          }
          if (isLoanTransaction && type !== 'Loan Repayment') {
            const status = 'status' in item && typeof item.status === 'string' ? item.status.toLocaleUpperCase() : '';
            if (type === 'Disburse Loan' && status !== 'NEW' && status !== 'APPROVED' && !(feeTerms[accountId]?.enableMultipleDisbursements && ['ACTIVE', 'DELINQUENT'].includes(status))) return [];
            if (type === 'Loan Recovery' && status !== 'WRITTEN_OFF') return [];
            if (type !== 'Disburse Loan' && type !== 'Loan Recovery' && !['ACTIVE', 'DELINQUENT'].includes(status)) return [];
          }
          if (endpoint === '/api/clients') {
            if (!('fullName' in item) || typeof item.fullName !== 'string') return [];
            const reference = 'referenceNo' in item && typeof item.referenceNo === 'string' ? item.referenceNo : '';
            return [{ value: accountId, label: `${item.fullName}${reference ? ` · ${reference}` : ''}` }];
          }
          const owner = 'memberName' in item && typeof item.memberName === 'string' ? item.memberName : 'Member';
          const product = 'productName' in item && typeof item.productName === 'string' ? item.productName : '';
          const number = 'accountNumber' in item && typeof item.accountNumber === 'string' ? item.accountNumber : '';
          const suffix = product ? ` · ${product}` : '';
          return [{ value: accountId, label: `${owner}${number ? ` · ${number}` : ''}${suffix}` }];
        });
        setLoanFeeTermsByAccount(feeTerms);
        accountDataRef.current = accountDataMap;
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
  }, [hasAccountStep, isLoanRepayment, isLoanTransaction, type]);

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
      initial.selectedAccount = initialAccountId ?? '';
    }
    templateFields(type).forEach((f) => { initial[f.key] = ''; });
    if (type === 'Loan Recovery') initial.recoveryNoticeId = '';
    if (type === 'Disburse Loan') {
      initial.referenceNo = String(Date.now()).slice(-10);
    }
    if (type === 'Loan Repayment') {
      initial.repaymentStrategy = 'Pay All Current Outstanding Installments';
    }
    return initial;
  });

  useEffect(() => {
    void accountOptions;
    if (type !== 'Disburse Loan' || !formValues.selectedAccount) {
      setSelectedClientData(null);
      return;
    }
    const account = accountDataRef.current[formValues.selectedAccount] as Record<string, unknown> | undefined;
    const clientId = typeof account?.clientId === 'string' ? account.clientId : '';
    if (!clientId) {
      setSelectedClientData({ detailLookupFailed: true });
      return;
    }
    const controller = new AbortController();
    setSelectedClientData(null);
    apiGet<Record<string, unknown>>(`/api/clients/${encodeURIComponent(clientId)}`, controller.signal)
      .then(async (client) => {
        const branchId = typeof client.branchId === 'string' ? client.branchId : '';
        const policyId = typeof client.membershipPolicyId === 'string' ? client.membershipPolicyId : '';
        const [branchResult, policyResult] = await Promise.allSettled([
          branchId
            ? apiGet<Record<string, unknown>>(`/api/settings/branches/${encodeURIComponent(branchId)}`, controller.signal)
            : Promise.resolve(null),
          policyId
            ? apiGet<unknown>('/api/settings/membership-policies', controller.signal)
            : Promise.resolve(null),
        ]);
        if (controller.signal.aborted) return;
        const branch = branchResult.status === 'fulfilled' ? branchResult.value : null;
        const policies = policyResult.status === 'fulfilled' && Array.isArray(policyResult.value)
          ? policyResult.value as Record<string, unknown>[]
          : [];
        const policy = policies.find((item) => item.id === policyId);
        setSelectedClientData({
          ...client,
          branchName: typeof branch?.name === 'string' ? branch.name : undefined,
          policyName: typeof policy?.name === 'string' ? policy.name : undefined,
          detailLookupFailed: false,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSelectedClientData({ detailLookupFailed: true });
      });
    return () => controller.abort();
  }, [accountOptions, formValues.selectedAccount, type]);

  useEffect(() => {
    if (type !== 'Disburse Loan' || !formValues.selectedAccount) return;
    const feeTerms = loanFeeTermsByAccount[formValues.selectedAccount];
    if (feeTerms?.approvedPrincipalMinorUnits) {
      const principal = feeTerms.approvedPrincipalMinorUnits;
      const rate = feeTerms.ratePercent ?? 0;
      const fee = rate > 0 ? Math.round(principal * rate / 100) : 0;
      const chargeTotal = getUpfrontLoanCharges(feeTerms, principal)
        .reduce((sum, item) => sum + item.amountMinorUnits, 0);
      const net = principal - fee - chargeTotal;
      setFormValues((prev) => ({ ...prev, amount: (net / 100).toFixed(2) }));
    }
  }, [formValues.selectedAccount, loanFeeTermsByAccount, type]);

  // Repayment strategy: "Pay All Current Outstanding Installments" auto-fills the amount.
  useEffect(() => {
    if (type !== 'Loan Repayment' || !formValues.selectedAccount) return;
    if (formValues.repaymentStrategy !== 'Pay All Current Outstanding Installments') return;
    const controller = new AbortController();
    apiGet<unknown>(`/api/access/loan-accounts/${encodeURIComponent(formValues.selectedAccount)}/schedule`, controller.signal)
      .then((data) => {
        if (!Array.isArray(data)) return;
        const totalRemaining = data.reduce((sum: number, row: Record<string, unknown>) => {
          const principalDue = Number(row?.principalDueMinorUnits ?? 0);
          const interestDue = Number(row?.interestDueMinorUnits ?? 0);
          const chargesDue = Number(row?.chargesDueMinorUnits ?? 0);
          const penaltiesDue = Number(row?.penaltiesDueMinorUnits ?? 0);
          const principalPaid = Number(row?.principalPaidMinorUnits ?? 0);
          const interestPaid = Number(row?.interestPaidMinorUnits ?? 0);
          const chargesPaid = Number(row?.chargesPaidMinorUnits ?? 0);
          const penaltiesPaid = Number(row?.penaltiesPaidMinorUnits ?? 0);
          const due = principalDue + interestDue + chargesDue + penaltiesDue;
          const paid = principalPaid + interestPaid + chargesPaid + penaltiesPaid;
          const remaining = due - paid;
          return sum + Math.max(0, remaining);
        }, 0);
        if (totalRemaining > 0) setFormValues((prev) => ({ ...prev, amount: (totalRemaining / 100).toFixed(2) }));
      })
      .catch(() => { /* ignore */ });
    return () => controller.abort();
  }, [type, formValues.selectedAccount, formValues.repaymentStrategy]);

  // Auto-fill posting lines for repayment so the journal is ready without manual entry.
  useEffect(() => {
    if (type !== 'Loan Repayment' || !repaymentQuote) return;
    const principal = repaymentQuote.principalMinorUnits ?? 0;
    const interest = repaymentQuote.interestMinorUnits ?? 0;
    const charges = repaymentQuote.chargesMinorUnits ?? 0;
    const penalties = repaymentQuote.penaltiesMinorUnits ?? 0;
    const amount = Number(formValues.amount) * 100 || (principal + interest + charges + penalties);
    const accountData = accountDataRef.current[formValues.selectedAccount] as Record<string, unknown> | undefined;
    const productName = (accountData && typeof accountData?.productName === 'string') ? accountData.productName : '';
    const principalLedger = postingOptions?.ledgers.find((l) => l.name.toUpperCase() === productName.toUpperCase())
      ?? postingOptions?.ledgers.find((l) => /^120\d$/.test(l.code ?? ''));
    const cashLedger = postingOptions?.ledgers.find((l) => l.code === '1002')
      ?? postingOptions?.ledgers.find((l) => (l.code ?? '').startsWith('100'));
    const interestLedger = postingOptions?.ledgers.find((l) => l.code === '4002')
      ?? postingOptions?.ledgers.find((l) => (l.code ?? '').startsWith('40'));
    const lines: PostingLineDraft[] = [
      { key: 'line-1', ledgerId: cashLedger?.id ?? '', component: 'Cash', debit: String(Math.round(amount)), credit: '', errors: [] },
      { key: 'line-2', ledgerId: principalLedger?.id ?? '', component: 'Principal', debit: '', credit: String(principal), errors: [] },
    ];
    if (interest > 0) {
      lines.push({ key: 'line-3', ledgerId: interestLedger?.id ?? '', component: 'Interest', debit: '', credit: String(interest), errors: [] });
    }
    if (charges > 0) {
      lines.push({ key: 'line-' + (lines.length + 1), ledgerId: '', component: 'Charges', debit: '', credit: String(charges), errors: [] });
    }
    if (penalties > 0) {
      lines.push({ key: 'line-' + (lines.length + 1), ledgerId: '', component: 'Penalties', debit: '', credit: String(penalties), errors: [] });
    }
    setPostingLines(lines);
    nextLineKey.current = lines.length + 1;
  }, [type, repaymentQuote, formValues.amount, formValues.selectedAccount, postingOptions]);

  // Auto-fill posting lines for disbursement so the journal is ready without manual entry.
  useEffect(() => {
    if (type !== 'Disburse Loan' || !formValues.selectedAccount) return;
    if (postingOptionsLoading || !postingOptions) return;
    const feeTerms = loanFeeTermsByAccount[formValues.selectedAccount];
    if (!feeTerms?.approvedPrincipalMinorUnits) return;
    const principal = feeTerms.approvedPrincipalMinorUnits;
    const rate = feeTerms.ratePercent ?? 0;
    const fee = rate > 0 ? Math.round(principal * rate / 100) : 0;
    const upfrontCharges = getUpfrontLoanCharges(feeTerms, principal);
    const chargeTotal = upfrontCharges.reduce((sum, item) => sum + item.amountMinorUnits, 0);
    const net = principal - fee - chargeTotal;
    const accountData = accountDataRef.current[formValues.selectedAccount] as { productName?: unknown } | undefined;
    const productName = (accountData && typeof accountData.productName === 'string')
      ? accountData.productName : '';
    const principalLedger = postingOptions.ledgers.find((l) => l.name.toUpperCase() === productName.toUpperCase())
      ?? postingOptions.ledgers.find((l) => /^120\d$/.test(l.code ?? ''));
    const cashLedger = postingOptions.ledgers.find((l) => l.code === '1002')
      ?? postingOptions.ledgers.find((l) => (l.code ?? '').startsWith('100'));
    const feeLedgerId = feeTerms.ledgerId;
    const lines: PostingLineDraft[] = [
      { key: 'line-1', ledgerId: principalLedger?.id ?? '', component: 'Principal', debit: String(principal), credit: '', errors: [] },
      { key: 'line-2', ledgerId: cashLedger?.id ?? '', component: 'Cash', debit: '', credit: String(net), errors: [] },
    ];
    if (fee > 0 && feeLedgerId) {
      lines.push({ key: 'line-3', ledgerId: feeLedgerId, component: 'Management Fee', debit: '', credit: String(fee), errors: [] });
    }
    const chargesByLedger = new Map<string, number>();
    for (const item of upfrontCharges) {
      if (!item.charge.incomeLedgerId) continue;
      chargesByLedger.set(item.charge.incomeLedgerId,
        (chargesByLedger.get(item.charge.incomeLedgerId) ?? 0) + item.amountMinorUnits);
    }
    for (const [ledgerId, amount] of chargesByLedger) {
      lines.push({ key: 'line-' + (lines.length + 1), ledgerId, component: 'Charges', debit: '', credit: String(amount), errors: [] });
    }
    setPostingLines(lines);
    nextLineKey.current = lines.length + 1;
  }, [type, formValues.selectedAccount, loanFeeTermsByAccount, postingOptions, postingOptionsLoading]);

  // Auto-fill posting lines for disbursement so the journal is ready without manual entry.
  useEffect(() => {
    if (type !== 'Disburse Loan' || !formValues.selectedAccount) return;
    if (postingOptionsLoading || !postingOptions) return;
    const feeTerms = loanFeeTermsByAccount[formValues.selectedAccount];
    if (!feeTerms?.approvedPrincipalMinorUnits) return;
    const principal = feeTerms.approvedPrincipalMinorUnits;
    const rate = feeTerms.ratePercent ?? 0;
    const fee = rate > 0 ? Math.round(principal * rate / 100) : 0;
    const upfrontCharges = getUpfrontLoanCharges(feeTerms, principal);
    const chargeTotal = upfrontCharges.reduce((sum, item) => sum + item.amountMinorUnits, 0);
    const net = principal - fee - chargeTotal;
    const accountData = accountDataRef.current[formValues.selectedAccount] as { productName?: unknown } | undefined;
    const productName = (accountData && typeof accountData.productName === 'string')
      ? accountData.productName : '';
    const principalLedger = postingOptions.ledgers.find((l) => l.name.toUpperCase() === productName.toUpperCase())
      ?? postingOptions.ledgers.find((l) => /^120\d$/.test(l.code ?? ''));
    const cashLedger = postingOptions.ledgers.find((l) => l.code === '1002')
      ?? postingOptions.ledgers.find((l) => (l.code ?? '').startsWith('100'));
    const feeLedgerId = feeTerms.ledgerId;
    const lines: PostingLineDraft[] = [
      { key: 'line-1', ledgerId: principalLedger?.id ?? '', component: 'Principal', debit: String(principal), credit: '', errors: [] },
      { key: 'line-2', ledgerId: cashLedger?.id ?? '', component: 'Cash', debit: '', credit: String(net), errors: [] },
    ];
    if (fee > 0 && feeLedgerId) {
      lines.push({ key: 'line-3', ledgerId: feeLedgerId, component: 'Management Fee', debit: '', credit: String(fee), errors: [] });
    }
    const chargesByLedger = new Map<string, number>();
    for (const item of upfrontCharges) {
      if (!item.charge.incomeLedgerId) continue;
      chargesByLedger.set(item.charge.incomeLedgerId,
        (chargesByLedger.get(item.charge.incomeLedgerId) ?? 0) + item.amountMinorUnits);
    }
    for (const [ledgerId, amount] of chargesByLedger) {
      lines.push({ key: 'line-' + (lines.length + 1), ledgerId, component: 'Charges', debit: '', credit: String(amount), errors: [] });
    }
    setPostingLines(lines);
    nextLineKey.current = lines.length + 1;
  }, [type, formValues.selectedAccount, loanFeeTermsByAccount, postingOptions, postingOptionsLoading]);

  useEffect(() => {
    const loanId = formValues.selectedAccount;
    if (type !== 'Loan Recovery' || !loanId) {
      setRecoveryNotices([]);
      setRecoveryNoticesError(null);
      return;
    }
    const controller = new AbortController();
    setRecoveryNoticesLoading(true);
    setRecoveryNoticesError(null);
    apiGet<unknown>(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/recovery-notices`, controller.signal)
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Recovery notices could not be read.');
        const today = localDate();
        const options = data.flatMap((value: unknown): SearchableOption[] => {
          if (typeof value !== 'object' || value === null || !('id' in value) || typeof value.id !== 'string' ||
              !('earliestRecoveryOn' in value) || typeof value.earliestRecoveryOn !== 'string' ||
              !('issuedOn' in value) || typeof value.issuedOn !== 'string' ||
              !('deliveryMethod' in value) || typeof value.deliveryMethod !== 'string' ||
              !('evidenceReference' in value) || typeof value.evidenceReference !== 'string') return [];
          if (value.earliestRecoveryOn > today) return [];
          return [{ value: value.id, label: `${value.deliveryMethod} · ${value.issuedOn} · ${value.evidenceReference} (eligible ${value.earliestRecoveryOn})` }];
        });
        setRecoveryNotices(options);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setRecoveryNoticesError(cause instanceof Error ? cause.message : 'Recovery notices could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setRecoveryNoticesLoading(false); });
    return () => controller.abort();
  }, [formValues.selectedAccount, type]);
  useEffect(() => {
    setSelectedDisbursementDetailId('');
    if (type !== 'Disburse Loan' || !formValues.selectedAccount) {
      setDisbursementPlans([]);
      return;
    }
    const controller = new AbortController();
    setDisbursementPlansLoading(true);
    apiGet<unknown>('/api/access/loan-accounts/' + encodeURIComponent(formValues.selectedAccount) + '/disbursements', controller.signal)
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Planned tranches could not be loaded.');
        setDisbursementPlans(data.flatMap((item: unknown): DisbursementPlan[] => {
          if (typeof item !== 'object' || item === null || !('id' in item) || typeof item.id !== 'string' ||
              !('expectedDisbursementDate' in item) || typeof item.expectedDisbursementDate !== 'string' ||
              !('principalMinorUnits' in item) || typeof item.principalMinorUnits !== 'number' ||
              !('status' in item) || item.status !== 'Pending') return [];
          return [{ id: item.id, expectedDisbursementDate: item.expectedDisbursementDate,
            principalMinorUnits: item.principalMinorUnits, status: item.status }];
        }));
      })
      .catch(() => { if (!controller.signal.aborted) setDisbursementPlans([]); })
      .finally(() => { if (!controller.signal.aborted) setDisbursementPlansLoading(false); });
    return () => controller.abort();
  }, [formValues.selectedAccount, type]);

  const selectedLoanFeeTerms = formValues.selectedAccount
    ? loanFeeTermsByAccount[formValues.selectedAccount]
    : undefined;
  const selectedFeeLedger = selectedLoanFeeTerms?.ledgerId
    ? postingOptions?.ledgers.find((ledger) => ledger.id === selectedLoanFeeTerms.ledgerId)
    : undefined;
  const upfrontLoanCharges = getUpfrontLoanCharges(
    selectedLoanFeeTerms,
    selectedLoanFeeTerms?.approvedPrincipalMinorUnits ?? 0,
  );
  const hasUnmappedUpfrontCharge = upfrontLoanCharges.some(({ charge }) => !charge.incomeLedgerId);
  const managementFeeConfigurationError = selectedLoanFeeTerms === undefined
    ? 'Loan fee terms are still loading.'
    : selectedLoanFeeTerms.ratePercent === null && selectedLoanFeeTerms.ledgerId === null
      ? null
      : selectedLoanFeeTerms.ratePercent === null
        || selectedLoanFeeTerms.ratePercent < 0
        || selectedLoanFeeTerms.ratePercent > 100
        || !selectedLoanFeeTerms.ledgerId
        ? 'The saved management fee rate and approved income ledger must both be configured.'
        : postingOptionsLoading
      ? 'Wait while the management fee ledger is checked.'
      : postingOptionsForbidden || postingOptionsError
        ? 'The management fee ledger could not be verified. Reload posting ledgers before continuing.'
        : selectedFeeLedger?.groupType !== 'Income' && selectedFeeLedger?.groupType !== 'Incomes'
          ? 'The saved management fee ledger is not an active income ledger.'
          : null;
  const disbursementFeeConfigurationError = managementFeeConfigurationError
    ?? (hasUnmappedUpfrontCharge ? 'Every upfront loan charge needs an approved income ledger.' : null);
  const hasConfiguredManagementFee = disbursementFeeConfigurationError === null;
  const hasManagementFee = selectedLoanFeeTerms?.ratePercent !== null && selectedLoanFeeTerms?.ratePercent !== undefined;
  const managementFeeLedgerLabel = selectedFeeLedger
    ? selectedFeeLedger.code ? `${selectedFeeLedger.code} · ${selectedFeeLedger.name}` : selectedFeeLedger.name
    : null;
  const expectedManagementFeeMinorUnits = selectedLoanFeeTerms?.ratePercent !== null
    && selectedLoanFeeTerms?.ratePercent !== undefined
    && selectedLoanFeeTerms.approvedPrincipalMinorUnits !== null
    ? calculateManagementFeeMinorUnits(
      selectedLoanFeeTerms.approvedPrincipalMinorUnits,
      selectedLoanFeeTerms.ratePercent,
    )
    : null;
  const managementFeeAmountDescription = expectedManagementFeeMinorUnits === null
    ? 'calculated from approved principal'
    : `${formatMinorUnits(expectedManagementFeeMinorUnits)} `;

  useEffect(() => {
    if (!isLoanRepayment || !formValues.selectedAccount) {
      setRepaymentQuote(null);
      setRepaymentQuoteError(null);
      return;
    }
    const amount = parseTshToMinorUnits(formValues.amount || '');
    if (!amount || !valueDate) {
      setRepaymentQuote(null);
      setRepaymentQuoteError(null);
      return;
    }
    const controller = new AbortController();
    setRepaymentQuote(null);
    setRepaymentQuoteError(null);
    getLoanRepaymentQuote({ loanAccountId: formValues.selectedAccount, amountMinorUnits: amount, valueDate }, controller.signal)
      .then((quote) => { if (!controller.signal.aborted) setRepaymentQuote(quote); })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setRepaymentQuoteError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Repayment allocation could not be calculated.');
      });
    return () => controller.abort();
  }, [formValues.amount, formValues.selectedAccount, isLoanRepayment, valueDate]);

  useEffect(() => {
    if (!isTellerCashClose) return;
    const controller = new AbortController();
    setTellerCashQuoteLoading(true);
    setTellerCashQuoteError(null);
    getTellerCashCloseQuote(controller.signal)
      .then((quote) => { if (!controller.signal.aborted) setTellerCashQuote(quote); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setTellerCashQuoteError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Teller cash balance could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setTellerCashQuoteLoading(false); });
    return () => controller.abort();
  }, [isTellerCashClose]);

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
    if (type === 'Disburse Loan' && step === 0 && !hasConfiguredManagementFee) {
      setFormError(disbursementFeeConfigurationError ?? 'The disbursement fee configuration is unavailable.');
      return;
    }
    const missingField = fields.find((field) => {
      if ((field.key === 'debitAccount' || field.key === 'accountBalance') && formValues.transactionMode === 'Cash') return false;
      return field.required && !formValues[field.key]?.trim();
    });
    if ((!hasAccountStep || step > 0) && missingField) {
      setFormError(`Complete ${missingField.label.replace(/\s*\*$/, '')} before continuing.`);
      return;
    }
    setFormError(null);
    setStep((current) => Math.min(current + 1, totalSteps - 1));
  }

  function updatePostingLine(key: string, patch: Partial<PostingLineDraft>) {
    setPostingLines((current) => current.map((line) => line.key === key
      ? { ...line, ...patch, errors: [] }
      : line));
    setFormError(null);
  }

  function addPostingLine() {
    const key = `line-${nextLineKey.current++}`;
    setPostingLines((current) => [...current, { key, ledgerId: '', component: '', debit: '', credit: '', errors: [] }]);
  }

  function removePostingLine(key: string) {
    setPostingLines((current) => current.filter((line) => line.key !== key));
  }

  const postingTotals = postingLines.reduce((totals, line) => ({
    debit: totals.debit + (parseMinorUnits(line.debit) ?? 0),
    credit: totals.credit + (parseMinorUnits(line.credit) ?? 0),
  }), { debit: 0, credit: 0 });
  const isBalanced = postingTotals.debit > 0 && postingTotals.debit === postingTotals.credit;
  const postingReady = canCreate && !postingOptionsLoading && !postingOptionsForbidden
    && postingOptionsError === null && postingLedgerOptions.length > 0 && isBalanced
    && (!isLoanRepayment || repaymentQuote !== null)
    && (type !== 'Disburse Loan' || !((selectedLoanFeeTerms?.disbursedPrincipalMinorUnits ?? 0) > 0) || Boolean(selectedDisbursementDetailId))
    && (type !== 'Loan Recovery' || Boolean(formValues.recoveryNoticeId));

  function validatePosting(): string | null {
    if (!sourceReference.trim()) return 'Enter a source reference.';
    if (!valueDate) return 'Enter a value date.';
    if (isLoanTransaction && !parseTshToMinorUnits(formValues.amount || '')) return 'Enter a valid amount in TZS (up to two decimal places).';
    if (type === 'Disburse Loan' && !hasConfiguredManagementFee) {
      return disbursementFeeConfigurationError ?? 'The disbursement fee configuration is unavailable.';
    }
    if (isLoanRepayment && !repaymentQuote) return repaymentQuoteError || 'Wait for the repayment allocation to load.';
    if (type === 'Loan Recovery' && !formValues.recoveryNoticeId) return 'Select a recovery notice whose notice period has elapsed.';
    if (postingLines.length < 2) return 'A journal needs at least two posting lines.';
    const seen = new Map<string, string>();
    const components = new Set<string>();
    for (const line of postingLines) {
      if (!line.ledgerId) return 'Select a ledger for every posting line.';
      const priorComponent = seen.get(line.ledgerId);
      const managementFeeAndChargeShareLedger =
        (priorComponent === 'Management Fee' && line.component === 'Charges')
        || (priorComponent === 'Charges' && line.component === 'Management Fee');
      if (priorComponent !== undefined && !managementFeeAndChargeShareLedger) {
        return 'A ledger cannot appear more than once in a journal, except when it carries both a management fee and product charges.';
      }
      seen.set(line.ledgerId, priorComponent !== undefined ? 'Management Fee and Charges' : line.component);
      if (usesPostingComponents) {
        if (!line.component) return 'Choose a posting component for every line.';
        if (components.has(line.component) && line.component !== 'Charges') return 'Use one posting line per loan component.';
        components.add(line.component);
      }
      const debit = parseMinorUnits(line.debit) ?? 0;
      const credit = parseMinorUnits(line.credit) ?? 0;
      if ((line.debit.trim() && debit === 0) || (line.credit.trim() && credit === 0)) {
        return 'Posting amounts must be positive whole .';
      }
      if (debit > 0 && credit > 0) return 'A posting line cannot be both a debit and a credit.';
      if (debit === 0 && credit === 0) return 'Every posting line must carry an amount.';
    }
    if (postingTotals.debit === 0 || postingTotals.credit === 0) return 'A journal needs both a debit and a credit.';
    if (postingTotals.debit !== postingTotals.credit) return 'Debit and credit totals must balance.';
    if (isLoanTransaction && type !== 'Loan Write Off') {
      const transactionAmountMinorUnits = parseTshToMinorUnits(formValues.amount || '');
      if (postingTotals.debit !== (transactionAmountMinorUnits ?? 0)) {
        return 'Loan journal totals must match the transaction amount.';
      }
    }
    return null;
  }

  async function commit(submit: boolean) {
    if (!canSubmit) {
      setFormError(isTellerCashClose ? 'Your role cannot close a teller cash drawer.' : 'Your role cannot create transactions.');
      return;
    }
    if (isTellerCashClose) {
      const countedCashMinorUnits = parseTshToMinorUnits(formValues.closingBalance || '');
      if (countedCashMinorUnits === null || countedCashMinorUnits < 0) {
        setFormError('Enter a valid physical cash count in TZS.');
        return;
      }
      if (!valueDate || !sourceReference.trim()) {
        setFormError('Enter a value date and source reference.');
        return;
      }
      setSaving(true);
      setFormError(null);
      try {
        await createTellerCashClose({
          countedCashMinorUnits,
          valueDate,
          reference: formValues.tillNumber?.trim() || tellerCashQuote?.tellerName || '',
          sourceReference: sourceReference.trim(),
          idempotencyKey,
        });
        notify.success({ title: 'Cash close submitted', message: 'Teller cash close was submitted for approval.' });
        onPosted?.();
        closePreview();
      } catch (cause: unknown) {
        const msg = isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'The teller cash close could not be submitted.';
        setFormError(msg);
        notify.error({ title: 'Cash close failed', message: msg });
      } finally {
        setSaving(false);
      }
      return;
    }
    if (hasAccountStep && !formValues.selectedAccount) {
      setFormError('Select an account before posting.');
      return;
    }
    const missingField = fields.find((field) => {
      if ((field.key === 'debitAccount' || field.key === 'accountBalance') && formValues.transactionMode === 'Cash') return false;
      return field.required && !formValues[field.key]?.trim();
    });
    if (missingField) {
      setFormError(`Complete ${missingField.label.replace(/\s*\*$/, '')} before posting.`);
      return;
    }
    const postingError = validatePosting();
    if (postingError) {
      setFormError(postingError);
      return;
    }

    const lines: PostingLineInput[] = postingLines.map((line) => ({
      ledgerId: line.ledgerId,
      debitMinorUnits: parseMinorUnits(line.debit) ?? 0,
      creditMinorUnits: parseMinorUnits(line.credit) ?? 0,
      ...(usesPostingComponents ? { component: line.component } : {}),
    }));
    const amountMinorUnits = (isLoanTransaction && type !== 'Loan Write Off') ? parseTshToMinorUnits(formValues.amount || '') : postingTotals.debit;
    if (amountMinorUnits === null) {
      setFormError('Enter a valid transaction amount.');
      return;
    }
    const componentTotal = (component: string, debit: boolean) => postingLines
      .filter((line) => line.component === component)
      .reduce((total, line) => total + (parseMinorUnits(debit ? line.debit : line.credit) ?? 0), 0);
    const componentDebitOrCredit = (component: string, debit: boolean) => componentTotal(component, debit);
    const loanPrincipalMinorUnits = type === 'Disburse Loan'
      ? componentDebitOrCredit('Principal', true)
      : type === 'Loan Repayment'
        ? componentDebitOrCredit('Principal', false)
        : type === 'Loan Write Off'
          ? componentDebitOrCredit('WriteOffPrincipal', false)
        : type === 'Loan Recovery'
          ? componentDebitOrCredit('RecoveryIncome', false)
          : type === 'Loan Provision'
            ? componentDebitOrCredit('ProvisionLiability', false)
            : type === 'Loan Provision Release'
              ? componentDebitOrCredit('ProvisionLiability', true)
              : 0;
    const loanInterestMinorUnits = type === 'Loan Interest Suspense'
      ? componentDebitOrCredit('Interest', true)
      : componentDebitOrCredit('Interest', false) + componentDebitOrCredit('InterestReceivable', false);
    const loanPosting = isLoanTransaction ? {
      loanAccountId: formValues.selectedAccount,
      operation: loanOperation ?? 'DISBURSEMENT',
      principalMinorUnits: loanPrincipalMinorUnits,
      interestMinorUnits: loanInterestMinorUnits,
      chargesMinorUnits: componentTotal('Charges', false),
      penaltiesMinorUnits: componentTotal('Penalties', false),
      managementFeeMinorUnits: componentTotal('ManagementFee', false),
      ...(formValues.recoveryNoticeId ? { recoveryNoticeId: formValues.recoveryNoticeId } : {}),
      ...(selectedDisbursementDetailId ? { disbursementDetailId: selectedDisbursementDetailId } : {}),
    } : undefined;
    setSaving(true);
    setFormError(null);
    try {
      const created = await createTransaction({
        type,
        category: categoryFor(type),
        amountMinorUnits,
        currency,
        feeMinorUnits: 0,
        taxMinorUnits: 0,
        reference: formValues.reference || formValues.originalReference || formValues.referenceNo || formValues.selectedAccount || '',
        narration: formValues.description || formValues.narration || formValues.reason || '',
        valueDate,
        sourceReference: sourceReference.trim(),
        idempotencyKey,
        lines,
        loanPosting,
        ...(isSavingsTransaction ? { savingsAccountId: formValues.selectedAccount } : {}),
      });
      if (submit) await submitTransaction(created.id);
      notify.success({
        title: submit ? 'Transaction submitted' : 'Transaction saved',
        message: submit ? `${type} was submitted for approval.` : `${type} was saved as a draft.`,
      });
      onPosted?.();
      closePreview();
    } catch (cause: unknown) {
      const msg = isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'The transaction could not be saved.';
      setFormError(msg);
      notify.error({ title: 'Transaction failed', message: msg });
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog transaction-form-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="transaction-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="transaction-title">{type}</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        {hasAccountStep && (
          <fieldset className={`client-preview-fields${type === 'Disburse Loan' ? ' loan-disbursement-account-fields' : ''}`} hidden={step !== 0}>
            <legend>Account & client information</legend>
            <div className="client-preview-field loan-disbursement-account-picker"><span>Search account *</span>
              <SearchableSelect
                aria-label="Search account"
                value={formValues.selectedAccount || ''}
                options={accountOptions}
                onChange={(value) => {
                  updateField('selectedAccount', value);
                  if (type === 'Disburse Loan' && value) {
                    const feeTerms = loanFeeTermsByAccount[value];
                    if (feeTerms?.approvedPrincipalMinorUnits) {
                      const principal = feeTerms.approvedPrincipalMinorUnits;
                      const rate = feeTerms.ratePercent ?? 0;
                      const fee = rate > 0 ? Math.round(principal * rate / 100) : 0;
                      const chargeTotal = getUpfrontLoanCharges(feeTerms, principal)
                        .reduce((sum, item) => sum + item.amountMinorUnits, 0);
                      const net = principal - fee - chargeTotal;
                      updateField('amount', (net / 100).toFixed(2));
                    }
                    setSelectedClientData(null);
                  }
                }}
                placeholder={accountsLoading ? 'Loading accounts…' : 'Search by member or account'}
                disabled={accountsLoading}
                filterOnly={!accountsLoading && (accountsError !== null || accountOptions.length === 0)}
                emptyMessage={accountsError ? 'Unavailable' : type === 'Disburse Loan' ? 'No approved, undisbursed loans available' : isLoanRepayment ? 'No open loans available' : 'No options'}
              />
            </div>
            {type === 'Disburse Loan' && formValues.selectedAccount && (() => {
              const terms = loanFeeTermsByAccount[formValues.selectedAccount];
              const option = accountOptions.find((item) => item.value === formValues.selectedAccount);
              if (!option) return null;
              const account = accountDataRef.current[formValues.selectedAccount] as Record<string, unknown> | undefined;
              const memberName = String(account?.memberName ?? option.label.split(' · ')[0]);
              return (
                <LoanAccountSummary
                  account={account ?? {}}
                  client={selectedClientData}
                  memberName={memberName}
                  terms={terms}
                  hasManagementFee={hasManagementFee}
                />
              );
            })()}
            {accountsLoading && <p className="client-preview-note" role="status">Loading accounts…</p>}
            {accountsError && <p className="client-preview-note" role="alert">{accountsError}</p>}
            {!accountsLoading && !accountsError && accountOptions.length === 0 && <p className="client-preview-note" role="status">{type === 'Disburse Loan' ? 'There are no approved, undisbursed loan accounts. Create the loan account from an approved loan application first.' : isLoanRepayment ? 'No open loans are available for repayment.' : 'No accounts are available for this transaction.'}</p>}
            {type === 'Disburse Loan' && formValues.selectedAccount && !hasConfiguredManagementFee && (
              <p className="client-preview-note">{disbursementFeeConfigurationError} Disbursement is blocked until an authorized user resolves it.</p>
            )}
            {type === 'Disburse Loan' && formValues.selectedAccount && hasConfiguredManagementFee && !hasManagementFee && upfrontLoanCharges.length === 0 && (
              <p className="client-preview-note" role="status">
                {selectedLoanFeeTerms?.charges.length
                  ? 'The saved loan charges are due at repayment; no fee will be deducted from this disbursement.'
                  : 'No upfront charge is attached to this loan account. The disbursement preview currently sends the full gross principal to cash.'}
              </p>
            )}
          </fieldset>
        )}
        <fieldset className="client-preview-fields" hidden={step !== (hasAccountStep ? 1 : 0)}>
          <legend>{hasAccountStep ? 'Transaction details' : sections[0]}</legend>
          {type === 'Loan Recovery' && (
            <label htmlFor="loan-recovery-notice">Recovery notice *
              <SearchableSelect
                id="loan-recovery-notice"
                aria-label="Recovery notice"
                value={formValues.recoveryNoticeId || ''}
                options={recoveryNotices}
                onChange={(value) => updateField('recoveryNoticeId', value)}
                placeholder={recoveryNoticesLoading ? 'Loading notices…' : 'Select an eligible notice'}
                disabled={recoveryNoticesLoading || recoveryNotices.length === 0}
                filterOnly={!recoveryNoticesLoading && (recoveryNoticesError !== null || recoveryNotices.length === 0)}
                emptyMessage={recoveryNoticesError ? 'Unavailable' : 'No eligible notices'}
              />
              {recoveryNoticesError && <span className="client-preview-note" role="alert">{recoveryNoticesError}</span>}
              {!recoveryNoticesLoading && !recoveryNoticesError && recoveryNotices.length === 0 && <span className="client-preview-note">No recorded notice has completed its 14-day period.</span>}
            </label>
          )}
          {type === 'Disburse Loan' && (selectedLoanFeeTerms?.disbursedPrincipalMinorUnits ?? 0) > 0 && (
            <div>
              <span className="client-preview-field-label">Planned tranche *</span>
              <PopupSelect ariaLabel="Planned tranche" value={selectedDisbursementDetailId}
                options={[{ value: '', label: disbursementPlansLoading ? 'Loading planned tranches' : 'Select planned tranche' },
                  ...disbursementPlans.map(plan => ({ value: plan.id,
                    label: plan.expectedDisbursementDate + ' - ' + formatMinorUnits(plan.principalMinorUnits) }))]}
                onChange={(value) => {
                  setSelectedDisbursementDetailId(value);
                  const plan = disbursementPlans.find(item => item.id === value);
                  if (plan) updateField('amount', (plan.principalMinorUnits / 100).toFixed(2));
                }}
                disabled={disbursementPlansLoading || disbursementPlans.length === 0} floatingMenu />
            </div>
          )}
          {isTellerCashClose ? (
            <>
              {tellerCashQuoteLoading && <p role="status">Loading teller book balance…</p>}
              {tellerCashQuoteError && <p className="form-error" role="alert">{tellerCashQuoteError}</p>}
              {tellerCashQuote && <dl className="teller-close-summary">
                <div><dt>Teller</dt><dd>{tellerCashQuote.tellerName}</dd></div>
                <div><dt>Expected cash</dt><dd>{formatMinorUnits(tellerCashQuote.expectedCashMinorUnits)}</dd></div>
              </dl>}
              <label htmlFor="transaction-field-closingBalance">
                <span className="client-preview-field-label">Physical cash count (TZS) *</span>
                <input id="transaction-field-closingBalance" type="number" min="0" step="0.01" value={formValues.closingBalance || ''} onChange={(event) => updateField('closingBalance', event.target.value)} disabled={saving || tellerCashQuoteLoading || !tellerCashQuote} required />
              </label>
            </>
          ) : fields.map((field) => {
            if ((field.key === 'debitAccount' || field.key === 'accountBalance') && formValues.transactionMode === 'Cash') return null;
            return (
            <label key={field.key} htmlFor={`transaction-field-${field.key}`}>
              <span className="client-preview-field-label">{field.label}</span>
              {field.type === 'textarea' ? (
                <textarea value={formValues[field.key] || ''} onChange={(e) => updateField(field.key, e.target.value)} disabled={field.disabled || field.key === 'referenceNo'} required={field.required} />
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
                <input type={field.type === 'number' ? 'number' : field.type === 'search' ? 'search' : 'text'} value={formValues[field.key] || ''} onChange={(e) => updateField(field.key, e.target.value)} disabled={field.disabled || field.key === 'referenceNo'} required={field.required} />
              )}
            </label>
          );
          })}
          {isLoanRepayment && repaymentQuote && (
            <p className="client-preview-note" role="status">
              Allocation: principal {formatMinorUnits(repaymentQuote.principalMinorUnits)}, interest {formatMinorUnits(repaymentQuote.interestMinorUnits)}, charges {formatMinorUnits(repaymentQuote.chargesMinorUnits)}, penalties {formatMinorUnits(repaymentQuote.penaltiesMinorUnits)}{repaymentQuote.overpaymentMinorUnits > 0 && <>; overpayment liability {formatMinorUnits(repaymentQuote.overpaymentMinorUnits)}</>}.
            </p>
          )}
          {isLoanRepayment && repaymentQuoteError && <p className="client-preview-note" role="alert">{repaymentQuoteError}</p>}
          {type === 'Disburse Loan' && hasConfiguredManagementFee && hasManagementFee && (
            <p className="client-preview-note" role="status">
              Management fee: {selectedLoanFeeTerms?.ratePercent}% of approved principal
              ({managementFeeAmountDescription}), credited to {managementFeeLedgerLabel}.
              Net cash must equal gross principal less the fee. The server checks the exact amount and ledger.
            </p>
          )}
        </fieldset>
        {(type === 'Disburse Loan' || type === 'Loan Repayment') && (
          <p className="client-preview-note" role="status" style={{ gridColumn: '1 / -1' }}>
            Posting: auto-filled and balanced ({postingLines.length} lines). No manual journal entry required.
          </p>
        )}
        <fieldset className="client-preview-fields transaction-posting-section" hidden={step !== postingStep || type === 'Disburse Loan' || type === 'Loan Repayment' || isTellerCashClose}>
          <legend>Posting</legend>
          {type === 'Disburse Loan' && hasConfiguredManagementFee && hasManagementFee && (
            <p className="client-preview-note" role="status">
              Management fee: {selectedLoanFeeTerms?.ratePercent}% of approved principal
              ({managementFeeAmountDescription}) to {managementFeeLedgerLabel}.
            </p>
          )}
          {!canCreate ? (
            <ForbiddenState message="Your role cannot create transactions." />
          ) : postingOptionsLoading ? (
            <LoadingState label="Loading posting accounts…" />
          ) : postingOptionsForbidden ? (
            <ForbiddenState message="Your role cannot view the approved posting accounts." />
          ) : postingOptionsError ? (
            <ErrorState message={postingOptionsError} onRetry={() => setPostingOptionsReloadToken((token) => token + 1)} />
          ) : postingLedgerOptions.length === 0 ? (
            <EmptyState title="No posting ledgers are available." />
          ) : (
            <>
              <div className="transaction-posting-controls">
                <label htmlFor="transaction-source-reference">Source reference *
                  <input id="transaction-source-reference" type="text" value={sourceReference} onChange={(event) => { setSourceReference(event.target.value); setFormError(null); }} disabled={saving} />
                </label>
                <label htmlFor="transaction-value-date">Value date *
                  <DatePicker id="transaction-value-date" value={valueDate} onChange={(date) => { setValueDate(date); setFormError(null); }} disabled={saving} />
                </label>
                <PopupSelect ariaLabel="Currency" label="Currency" value={currency} options={[{ value: 'TZS', label: 'TZS' }]} onChange={setCurrency} disabled={saving} floatingMenu />
              </div>
              <div className="transaction-posting-lines">
                {postingLines.map((line, index) => (
                  <div className="transaction-posting-line" key={line.key}>
                    {usesPostingComponents && (
                      <div className="transaction-posting-label">
                        <span>Component *</span>
                        <PopupSelect
                          ariaLabel={`Component for posting line ${index + 1}`}
                          value={line.component}
                          options={[
                            { value: '', label: 'Select component' },
                             ...postingComponents(type).map((component) => ({ value: component, label: component.replace(/([a-z])([A-Z])/g, '$1 $2') })),
                          ]}
                          onChange={(component) => updatePostingLine(line.key, { component })}
                          disabled={saving}
                          floatingMenu
                        />
                      </div>
                    )}
                    <div className="transaction-posting-label">
                      <span>Ledger *</span>
                      <PopupSelect
                        ariaLabel={`Ledger for posting line ${index + 1}`}
                        value={line.ledgerId}
                        options={[{ value: '', label: 'Select ledger' }, ...postingLedgerOptions]}
                        onChange={(ledgerId) => updatePostingLine(line.key, { ledgerId })}
                        disabled={saving}
                        floatingMenu
                      />
                    </div>
                    <label>
                      Debit (minor units)
                      <input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={`Debit minor units for posting line ${index + 1}`} value={line.debit} onChange={(event) => updatePostingLine(line.key, { debit: event.target.value.replace(/\D/g, '') })} disabled={saving} />
                    </label>
                    <label>
                      Credit (minor units)
                      <input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={`Credit minor units for posting line ${index + 1}`} value={line.credit} onChange={(event) => updatePostingLine(line.key, { credit: event.target.value.replace(/\D/g, '') })} disabled={saving} />
                    </label>
                    <button type="button" className="transaction-posting-remove" aria-label={`Remove posting line ${index + 1}`} title="Remove line" disabled={saving || postingLines.length <= 2} onClick={() => removePostingLine(line.key)}><X size={15} aria-hidden="true" /></button>
                  </div>
                ))}
                <ActionButton type="button" icon={<Plus />} className="button-secondary" disabled={saving} onClick={addPostingLine}>Add line</ActionButton>
              </div>
              <div className="transaction-posting-totals" role="status">
                <span>Debit <strong>{formatMinorUnits(postingTotals.debit)}</strong></span>
                <span>Credit <strong>{formatMinorUnits(postingTotals.credit)}</strong></span>
                <strong className={isBalanced ? 'is-balanced' : 'is-unbalanced'}>{isBalanced ? 'Balanced' : 'Not balanced'}</strong>
              </div>
            </>
          )}
        </fieldset>
        <div className="client-preview-actions">
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={closePreview}>Cancel</ActionButton>
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0 || saving} onClick={() => setStep(step - 1)}>Back</ActionButton>
          {step < postingStep && (
            <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={hasAccountStep && step === 0 && (accountsLoading || Boolean(accountsError) || accountOptions.length === 0 || !formValues.selectedAccount)} onClick={advanceStep}>Next</ActionButton>
          )}
          {step === postingStep && (
            <>
              {!isTellerCashClose && <ActionButton type="button" icon={<Save />} className="button-secondary" disabled={!postingReady} onClick={() => { void commit(false); }}>{saving ? 'Saving…' : 'Save Draft'}</ActionButton>}
              <ActionButton type="button" icon={<Send />} className="button-primary" disabled={isTellerCashClose ? !canSubmit || tellerCashQuoteLoading || !tellerCashQuote || Boolean(tellerCashQuoteError) || !formValues.closingBalance : !postingReady} onClick={() => { void commit(true); }}>{saving ? 'Submitting…' : 'Submit for Approval'}</ActionButton>
            </>
          )}
        </div>
        {formError && <p className="form-error" role="alert">{formError}</p>}
      </div>
    </dialog>
  );
}
