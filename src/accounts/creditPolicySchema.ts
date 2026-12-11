export type JsonRecord = Record<string, unknown>;
export type PolicyFieldKind = 'text' | 'boolean';
export type PolicyLookup = 'user' | 'role' | 'charge' | 'ledger';

export type PolicyField = {
  key: string;
  label: string;
  paths: string[];
  kind?: PolicyFieldKind;
  lookup?: PolicyLookup;
};

export type PolicyColumn = { key: string; label: string; lookup?: PolicyLookup };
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

function field(label: string, key: string, section: string, kind: PolicyFieldKind = 'text', extra: string[] = []): PolicyField {
  return { label, key, paths: aliases(section, key, extra), kind };
}

const termsFields: PolicyField[] = [
  field('Minimum Loan Amount (TZS)', 'minimumLoanAmount', 'terms'),
  field('Maximum Loan Amount (TZS)', 'maximumLoanAmount', 'terms'),
  field('Tenure Period', 'tenurePeriod', 'terms'),
  field('Grace Period', 'gracePeriod', 'terms'),
  field('Interest On Grace Period', 'interestOnGracePeriod', 'terms', 'boolean'),
  field('Multiplier On Savings', 'multiplierOnSavings', 'terms'),
  field('Multiplier On Shares', 'multiplierOnShares', 'terms'),
];

const settingsFields: PolicyField[] = [
  field('Loan Type', 'loanType', 'settings'),
  field('Before Due Date Notification Days', 'beforeDueDateNotificationDays', 'settings'),
  field('Number of Grace Period Before Moving Into Arrear', 'gracePeriodBeforeArrear', 'settings', 'text', [
    'numberOfGracePeriodBeforeMovingIntoArrear',
    'settings.numberOfGracePeriodBeforeMovingIntoArrear',
  ]),
  field('Over Due Date Notification Days', 'overDueDateNotificationDays', 'settings'),
  field('Number Of Days Before Becoming NPA', 'daysBeforeBecomingNpa', 'settings', 'text', [
    'numberOfDaysBeforeBecomingNpa',
    'settings.numberOfDaysBeforeBecomingNpa',
  ]),
  field('After Default Notification Days', 'afterDefaultNotificationDays', 'settings'),
  field('Loan Provisioning', 'loanProvisioning', 'settings'),
  field('Enable Multiple Disbursements (Loan Tranche)', 'enableMultipleDisbursements', 'settings', 'boolean', [
    'enableMultipleDisbursementsLoanTranche',
  ]),
  field('Enable Multiple Loans', 'enableMultipleLoans', 'settings', 'boolean'),
  field('Enable Multiple Loan Applications', 'enableMultipleLoanApplications', 'settings', 'boolean'),
  field('Quick Loan', 'quickLoan', 'settings', 'boolean'),
  field('External Credits', 'externalCredits', 'settings', 'boolean'),
  field('Exclude holidays on arrears', 'excludeHolidaysOnArrears', 'settings', 'boolean'),
];

const interestFields: PolicyField[] = [
  field('Interest Rate', 'interestRate', 'interest'),
  field('Interest Rate Calculation Method', 'interestRateCalculationMethod', 'interest'),
  field('Fixed Yearly Interest', 'fixedYearlyInterest', 'interest', 'boolean'),
  field('Income', 'income', 'interest'),
  field('Configure Type', 'configureType', 'interest'),
  field('Accrual Interest Calculation Term', 'accrualInterestCalculationTerm', 'interest'),
  field('Accrue interest after maturity', 'accrueInterestAfterMaturity', 'interest', 'boolean'),
  field('% cap on principal Borrowed is required', 'capOnPrincipalBorrowedIsRequired', 'interest'),
];

const repaymentFields: PolicyField[] = [
  field('Repayment Strategy', 'repaymentStrategy', 'repayments', 'text', ['repayment.repaymentStrategy']),
  field('Advance Payment Strategy', 'advancePaymentStrategy', 'repayments', 'text', ['repayment.advancePaymentStrategy']),
  field('Advance Payments Adjustment', 'advancePaymentsAdjustment', 'repayments', 'text', ['repayment.advancePaymentsAdjustment']),
  field('Pre-closure Interest Calculation', 'preClosureInterestCalculation', 'repayments', 'text', ['repayment.preClosureInterestCalculation']),
  field('Recalculate Interest On Repayment', 'recalculateInterestOnRepayment', 'repayments', 'boolean', ['repayment.recalculateInterestOnRepayment']),
  field('Recalculate Interest On Accrual', 'recalculateInterestOnAccrual', 'repayments', 'boolean', ['repayment.recalculateInterestOnAccrual']),
  field('Balloon Payment', 'balloonPayment', 'repayments', 'boolean', ['repayment.balloonPayment']),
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
  { key: 'paymentMode', label: 'Payment Mode' },
  { key: 'paymentUponLoanRepayment', label: 'Payment Upon Loan Repayment' },
  { key: 'chargeName', label: 'Charge Name', lookup: 'charge' },
  { key: 'chargeFeeType', label: 'Charge Fee Type' },
  { key: 'chargeCriteria', label: 'Charge Criteria' },
  { key: 'chargeFrequency', label: 'Charge Frequency' },
  { key: 'component', label: 'Component' },
  { key: 'value', label: 'Value' },
];

const loanStagesColumns: PolicyColumn[] = [
  { key: 'loanStage', label: 'Loan Stages' },
  { key: 'defaultRole', label: 'Default Role', lookup: 'role' },
  { key: 'defaultAssignee', label: 'Default Assignee', lookup: 'user' },
  { key: 'description', label: 'Description' },
];

const accountingColumns: PolicyColumn[] = [
  { key: 'accountType', label: 'Account Type' },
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
  fields: [],
  emptyMessage: 'No income settings saved.',
};
const quickLoanSection: PolicySection = {
  value: 'quickLoan',
  label: 'Quick Loan',
  fields: [],
  emptyMessage: 'No quick loan settings saved.',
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
  interestSection,
  incomeSection,
  quickLoanSection,
  loanChargesSection,
  loanStagesSection,
  accountingSection,
  guarantorsSection,
  autoDebitSection,
  CREDIT_APPROVAL_SECTION,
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
