export type JsonRecord = Record<string, unknown>;
export type PolicyFieldKind = 'text' | 'number' | 'boolean';
export type PolicyLookup = 'user' | 'role' | 'charge' | 'ledger';

export type PolicyField = {
  key: string;
  label: string;
  paths: string[];
  kind?: PolicyFieldKind;
  lookup?: PolicyLookup;
  required?: boolean;
};

export type PolicyColumn = { key: string; label: string; lookup?: PolicyLookup; options?: string[]; kind?: PolicyFieldKind };
export type PolicyTable = { paths: string[]; columns: PolicyColumn[] };

export type PolicySection = {
  value: string;
  label: string;
  fields: PolicyField[];
  table?: PolicyTable;
  emptyMessage?: string;
};

function upperFirst(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function aliases(section: string, key: string, extra: string[] = []): string[] {
  return [
    `${section}.${key}`,
    key,
    `${section}.${upperFirst(key)}`,
    upperFirst(key),
    ...extra,
  ];
}

function field(label: string, key: string, section: string, kind: PolicyFieldKind = 'text', extra: string[] = [], required = false): PolicyField {
  return { label, key, paths: aliases(section, key, extra), kind, required };
}

export const CREDIT_BASIC_FIELDS: PolicyField[] = [
  field('Active', 'active', 'basicDetails', 'boolean'),
  field('Loan Type', 'loanType', 'basicDetails'),
];

const termsFields: PolicyField[] = [
  field('Minimum Loan Amount (TZS)', 'minimumLoanAmount', 'terms', 'number', [], true),
  field('Maximum Loan Amount (TZS)', 'maximumLoanAmount', 'terms', 'number', [], true),
  field('Tenure Period', 'tenurePeriod', 'terms', 'text', [], true),
  field('Allow Frequency Override', 'allowFrequencyOverride', 'terms', 'boolean'),
  field('Minimum Tenure', 'minimumTenure', 'terms', 'number', [], true),
  field('Maximum Tenure', 'maximumTenure', 'terms', 'number', [], true),
  field('Grace Period', 'gracePeriod', 'terms', 'number'),
  field('Interest On Grace Period', 'interestOnGracePeriod', 'terms', 'boolean'),
  field('Multiplier On Savings', 'multiplierOnSavingsEnabled', 'terms', 'boolean'),
  field('Multiplier On Savings Amount', 'multiplierOnSavings', 'terms', 'number'),
  field('Multiplier On Shares', 'multiplierOnSharesEnabled', 'terms', 'boolean'),
  field('Multiplier On Shares Amount', 'multiplierOnShares', 'terms', 'number'),
];

const settingsFields: PolicyField[] = [
  field('Before Due Date Notification Days', 'beforeDueDateNotificationDays', 'settings', 'number'),
  field('Number of Grace Period Before Moving Into Arrear', 'gracePeriodBeforeArrear', 'settings', 'number', [
    'numberOfGracePeriodBeforeMovingIntoArrear',
    'settings.numberOfGracePeriodBeforeMovingIntoArrear',
  ]),
  field('Over Due Date Notification Days', 'overDueDateNotificationDays', 'settings', 'number'),
  field('Number Of Days Before Becoming NPA', 'daysBeforeBecomingNpa', 'settings', 'number', [
    'numberOfDaysBeforeBecomingNpa',
    'settings.numberOfDaysBeforeBecomingNpa',
  ]),
  field('After Default Notification Days', 'afterDefaultNotificationDays', 'settings', 'number'),
  field('Provisioning Name', 'provisioningName', 'settings', 'text', ['loanProvisioning', 'settings.loanProvisioning']),
  field('Enable Multiple Disbursements (Loan Tranche)', 'enableMultipleDisbursements', 'settings', 'boolean', [
    'enableMultipleDisbursementsLoanTranche',
  ]),
  field('Exclude holidays on arrears', 'excludeHolidaysOnArrears', 'settings', 'boolean'),
  field('Enable Multiple Loans', 'enableMultipleLoans', 'settings', 'boolean'),
];

const interestFields: PolicyField[] = [
  field('Interest Rate (%)', 'interestRate', 'interest', 'number', [], true),
  field('Interest Rate Calculation Method', 'interestRateCalculationMethod', 'interest', 'text', [], true),
  field('Period Type', 'periodType', 'interest', 'text', ['interestRatePeriod'], true),
  field('Allow Interest Rate Override', 'allowInterestRateOverride', 'interest', 'boolean'),
  field('Allow Interest Method Override', 'allowInterestMethodOverride', 'interest', 'boolean'),
  field('Fixed Yearly Interest', 'fixedYearlyInterest', 'interest', 'boolean'),
  field('% Cap On Principal Borrowed', 'capOnPrincipalBorrowed', 'interest', 'number', ['capOnPrincipalBorrowedIsRequired']),
];

const repaymentFields: PolicyField[] = [
  field('Repayment Strategy', 'repaymentStrategy', 'repayments', 'text', ['repayment.repaymentStrategy']),
  field('Advance Payment Strategy', 'advancePaymentStrategy', 'repayments', 'text', ['repayment.advancePaymentStrategy']),
  field('Advance Payments Adjustment', 'advancePaymentsAdjustment', 'repayments', 'text', ['repayment.advancePaymentsAdjustment']),
  field('Automatic Overpayment Adjustment', 'automaticOverpaymentAdjustment', 'repayments', 'boolean'),
  field('Auto Debit', 'autoDebit', 'repayments', 'boolean'),
  field('Recalculate Interest On Accrual', 'recalculateInterestOnAccrual', 'repayments', 'boolean', ['repayment.recalculateInterestOnAccrual']),
  field('Recalculate Interest On Repayment', 'recalculateInterestOnRepayment', 'repayments', 'boolean', ['repayment.recalculateInterestOnRepayment']),
  field('Gradual Guarantor Fund Release On Repayment', 'gradualGuarantorFundReleaseOnRepayment', 'repayments', 'boolean'),
  field('Balloon Payment', 'balloonPayment', 'repayments', 'boolean', ['repayment.balloonPayment']),
  field('Pre-closure Interest Calculation', 'preClosureInterestCalculation', 'repayments', 'text', ['repayment.preClosureInterestCalculation']),
  field('Interest Compounding On', 'interestCompoundingOn', 'repayments', 'text', ['repayment.interestCompoundingOn']),
];

const guarantorFields: PolicyField[] = [
  field('Guarantors', 'guarantors', 'guarantorsAndCollateral'),
  field('Minimum Number Of Guarantors', 'minimumNumberOfGuarantors', 'guarantorsAndCollateral'),
  field('Self Guarantors Account Types', 'selfGuarantorsAccountTypes', 'guarantorsAndCollateral'),
  field('Member Guarantors Account Types', 'memberGuarantorsAccountTypes', 'guarantorsAndCollateral'),
  field('Collateral Type', 'collateralType', 'guarantorsAndCollateral'),
  field('Collateral Ratio', 'collateralRatio', 'guarantorsAndCollateral'),
];

const loanChargesColumns: PolicyColumn[] = [
  { key: 'paymentMode', label: 'Payment Mode', options: ['Disbursement', 'Repayment'] },
  { key: 'paymentUponLoanRepayment', label: 'Payment Upon Loan Repayment', options: ['At Disbursement', 'Delayed Repayment'] },
  { key: 'chargeName', label: 'Charge Name', lookup: 'charge' },
  { key: 'chargeFeeType', label: 'Charge Fee Type', options: ['Flat', 'Percentage'] },
  { key: 'chargeCriteria', label: 'Charge Criteria', options: ['Loan Amount', 'Current Due Principal and Interest'] },
  { key: 'chargeFrequency', label: 'Charge Frequency', options: ['One Time', 'Weekly'] },
  { key: 'component', label: 'Component', options: ['Loan Amount', 'Current Due Principal and Interest'] },
  { key: 'value', label: 'Value', kind: 'number' },
];

export const CREDIT_ACCOUNTING_MAPPING_NAMES = [
  'Loan Portfolio Account', 'Accrued Account', 'Income From Interest',
  'Expenses Losses Written Off', 'Overpayment Account', 'Loan Suspense Account',
];

export const CREDIT_STAGE_NAMES = [
  'Application', 'KYC & Documentation', 'Guarantor & Collateral',
  'Eligibility & Credit Verification', 'Fee & Payments', 'Sanctions & Approval', 'Disbursement',
];

const loanStagesColumns: PolicyColumn[] = [
  { key: 'loanStage', label: 'Loan Stages', options: CREDIT_STAGE_NAMES },
  { key: 'cppRequiredApproval', label: 'CPP Required Approval', kind: 'boolean' },
  { key: 'defaultRole', label: 'Default Role', lookup: 'role' },
  { key: 'defaultAssignee', label: 'Default Assignee', lookup: 'user' },
  { key: 'description', label: 'Description' },
];

const accountingColumns: PolicyColumn[] = [
  { key: 'accountType', label: 'Account Type', options: CREDIT_ACCOUNTING_MAPPING_NAMES },
  { key: 'accounts', label: 'Accounts', lookup: 'ledger' },
  { key: 'type', label: 'Type' },
];

const autoDebitColumns: PolicyColumn[] = [
  { key: 'label', label: 'Label' },
  { key: 'value', label: 'Value' },
];

const approvalColumns: PolicyColumn[] = [
  { key: 'assignedToUser', label: 'Assigned To User', lookup: 'user' },
  { key: 'policyApprovalStatus', label: 'Policy Approval Status' },
  { key: 'comment', label: 'Comment' },
  { key: 'actionDate', label: 'Action Date' },
  { key: 'actions', label: 'Actions' },
];

const termsSection: PolicySection = { value: 'terms', label: 'Terms', fields: termsFields };
const settingsSection: PolicySection = { value: 'settings', label: 'Settings', fields: settingsFields };
const interestSection: PolicySection = { value: 'interest', label: 'Interest', fields: interestFields };
const repaymentsSection: PolicySection = { value: 'repayments', label: 'Repayments', fields: repaymentFields };
const guarantorsSection: PolicySection = { value: 'guarantorsAndCollateral', label: 'Guarantors and Collateral', fields: guarantorFields };
const loanChargesSection: PolicySection = {
  value: 'loanCharges',
  label: 'Loan Charges',
  fields: [],
  table: { paths: ['loanCharges', 'charges', 'loanCharges.rows', 'charges.rows'], columns: loanChargesColumns },
  emptyMessage: 'No loan charges saved.',
};
const loanStagesSection: PolicySection = {
  value: 'loanStages',
  label: 'Loan Stages',
  fields: [],
  table: { paths: ['loanStages', 'stages', 'loanStages.rows', 'stages.rows'], columns: loanStagesColumns },
  emptyMessage: 'No loan stages saved.',
};
const accountingSection: PolicySection = {
  value: 'accountingSetting',
  label: 'Accounting Setting',
  fields: [],
  table: { paths: ['accountingSetting', 'accountingSettings', 'accounting', 'accountingSetting.rows', 'accountingSettings.rows'], columns: accountingColumns },
  emptyMessage: 'No account mappings saved.',
};
const autoDebitSection: PolicySection = {
  value: 'autoDebitRules',
  label: 'Auto Debit Rules',
  fields: [],
  table: { paths: ['autoDebitRules', 'autoDebit', 'automaticDebitRules', 'autoDebitRules.rows'], columns: autoDebitColumns },
  emptyMessage: 'No auto debit rules saved.',
};
export const CREDIT_APPROVAL_SECTION: PolicySection = {
  value: 'approvalList',
  label: 'Approval List',
  fields: [],
  table: {
    paths: ['approvalList', 'approvalList.rows', 'approvals', 'policyApprovals'],
    columns: approvalColumns,
  },
  emptyMessage: 'No approval assignments saved.',
};
const incomeSection: PolicySection = {
  value: 'income',
  label: 'Income',
  fields: [
    field('Configure Type', 'configureType', 'income', 'text', [], true),
    field('Accrual Interest Calculation Term', 'accrualInterestCalculationTerm', 'income', 'text', [], true),
    field('Accrue Interest After Maturity', 'accrueInterestAfterMaturity', 'income', 'boolean'),
  ],
};
const quickLoanSection: PolicySection = {
  value: 'quickLoan',
  label: 'Quick Loan',
  fields: [field('Quick Loan', 'quickLoan', 'quickLoan', 'boolean')],
};

export const CREDIT_VIEW_SECTIONS: PolicySection[] = [
  termsSection,
  settingsSection,
  interestSection,
  repaymentsSection,
  guarantorsSection,
  loanChargesSection,
  loanStagesSection,
  accountingSection,
  autoDebitSection,
];

export const CREDIT_EDIT_SECTIONS: PolicySection[] = [
  termsSection,
  settingsSection,
  { ...repaymentsSection, label: 'Repayment' },
  guarantorsSection,
  interestSection,
  incomeSection,
  quickLoanSection,
  loanChargesSection,
  loanStagesSection,
  accountingSection,
  autoDebitSection,
];

export function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function cloneContent(content: JsonRecord | null | undefined): JsonRecord {
  if (!isRecord(content)) return {};
  return JSON.parse(JSON.stringify(content)) as JsonRecord;
}

function lookupKey(record: JsonRecord, key: string): string | null {
  if (Object.hasOwn(record, key)) return key;
  const lower = key.toLowerCase();
  const match = Object.keys(record).find((candidate) => candidate.toLowerCase() === lower);
  return match ?? null;
}

function splitPath(path: string): string[] {
  return path.split('.').filter(Boolean);
}

export function findPath(root: JsonRecord, path: string): string | null {
  const parts = splitPath(path);
  if (!parts.length) return null;
  let value: unknown = root;
  const resolved: string[] = [];
  for (const part of parts) {
    if (!isRecord(value)) return null;
    const key = lookupKey(value, part);
    if (!key) return null;
    value = value[key];
    resolved.push(key);
  }
  return resolved.join('.');
}

export function getAtPath(root: JsonRecord, path: string): unknown {
  const resolved = findPath(root, path);
  if (!resolved) return undefined;
  return resolved.split('.').reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), root);
}

export function setAtPath(root: JsonRecord, path: string, value: unknown): void {
  const parts = splitPath(path);
  if (!parts.length) return;
  let target: JsonRecord = root;
  for (let index = 0; index < parts.length - 1; index += 1) {
    const key = lookupKey(target, parts[index]) ?? parts[index];
    const next = target[key];
    if (!isRecord(next)) target[key] = {};
    target = target[key] as JsonRecord;
  }
  const last = parts[parts.length - 1];
  const finalKey = lookupKey(target, last) ?? last;
  target[finalKey] = value;
}

export function findField(root: JsonRecord, field: PolicyField): { path: string; value: unknown } | null {
  for (const path of field.paths) {
    const resolved = findPath(root, path);
    if (resolved) return { path: resolved, value: getAtPath(root, resolved) };
  }
  return null;
}

export function readField(root: JsonRecord, field: PolicyField): unknown {
  return findField(root, field)?.value;
}

export function writeField(root: JsonRecord, field: PolicyField, value: unknown): void {
  const existing = findField(root, field);
  setAtPath(root, existing?.path ?? field.paths[0], value);
}

function findArrayPath(root: JsonRecord, table: PolicyTable): string | null {
  for (const candidate of table.paths) {
    const value = getAtPath(root, candidate);
    if (Array.isArray(value)) return findPath(root, candidate);
    if (isRecord(value) && Array.isArray(value.rows)) {
      const base = findPath(root, candidate);
      return base ? `${base}.rows` : null;
    }
  }
  return null;
}

export function readTable(root: JsonRecord, table: PolicyTable): JsonRecord[] {
  const base = findArrayPath(root, table);
  if (!base) return [];
  const value = getAtPath(root, base);
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord);
}

export function writeTable(root: JsonRecord, table: PolicyTable, rows: JsonRecord[]): void {
  const existing = findArrayPath(root, table);
  setAtPath(root, existing ?? table.paths[0], rows);
}

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (isRecord(value)) return Object.keys(value).length > 0;
  return true;
}

export function sectionHasContent(root: JsonRecord, section: PolicySection): boolean {
  if (section.table && readTable(root, section.table).length > 0) return true;
  return section.fields.some((field) => hasValue(readField(root, field)));
}

export function formatPolicyValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'N/A';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return 'N/A';
  }
}
