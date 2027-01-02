import { apiGet, apiSend } from '../api/client';

export type CoaGroup = {
  id: string;
  institutionId: string;
  parentGroupId: string | null;
  name: string;
  code: string;
  groupType: string;
  sortOrder: number;
  isActive: boolean;
};

export type CoaLedger = {
  id: string;
  institutionId: string;
  groupId: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
};

export type FinancialYear = {
  id: string;
  institutionId: string;
  label: string;
  prefix: string | null;
  fyStart: string;
  fyEnd: string;
  isActive: boolean;
  accountLocked: boolean;
  lockedAt?: string | null;
  lockedByUserId?: string | null;
  isClosed: boolean;
  closedAt?: string | null;
  closedByUserId?: string | null;
  closingJournalEntryId?: string | null;
  retainedEarningsLedgerId?: string | null;
  netIncomeMinorUnits?: number | null;
};

export type FinancialYearCloseLine = {
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  accountClass: string;
  balanceMinorUnits: number;
  closingDebitMinorUnits: number;
  closingCreditMinorUnits: number;
};

export type EquityLedgerOption = {
  id: string;
  code: string;
  name: string;
};

export type FinancialYearClosePreview = {
  financialYearId: string;
  label: string;
  fyStart: string;
  fyEnd: string;
  isClosed: boolean;
  accountLocked: boolean;
  currency: string;
  totalIncomeMinorUnits: number;
  totalExpenseMinorUnits: number;
  netSurplusMinorUnits: number;
  postedJournalCount: number;
  lines: FinancialYearCloseLine[];
  equityLedgers: EquityLedgerOption[];
};

export type FinancialYearCloseResult = {
  financialYear: FinancialYear;
  closingJournalEntryId: string | null;
  closingJournalNumber: string | null;
  totalIncomeMinorUnits: number;
  totalExpenseMinorUnits: number;
  netSurplusMinorUnits: number;
  closedLineCount: number;
};

export type AccountingSettings = {
  institutionId: string;
  name: string;
  address: string | null;
  email: string | null;
  currencySymbol: string | null;
  currencyFormat: string | null;
  decimalPlaces: number;
  dateFormat: string | null;
  timezone: string | null;
  taxPercentage: number;
  taxAmount: number;
  countryId: number | null;
  interBranchLedgerId: string | null;
};

export type AccountingCategory = {
  id: string;
  institutionId: string;
  parentId: string | null;
  parentCategoryName: string | null;
  name: string;
  code: string | null;
  countryId: number;
  tenantId: string | null;
};

export type CashBankAccount = {
  id: string;
  institutionId: string;
  accountNumber: string;
  name: string;
  type: string;
  accountCode: string;
};

export type TaxComponent = {
  id: string;
  taxRateId: string;
  name: string;
  code: string;
  rate: number;
  ledgerCode: string;
};

export type TaxRate = {
  id: string;
  institutionId: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  components: TaxComponent[];
};

export function listCoaGroups(signal?: AbortSignal): Promise<CoaGroup[]> {
  return apiGet<CoaGroup[]>('/api/accounting/groups', signal);
}

export function listCoaLedgers(search: string, signal?: AbortSignal): Promise<CoaLedger[]> {
  const query = search.trim();
  return apiGet<CoaLedger[]>(`/api/accounting/ledgers${query ? `?search=${encodeURIComponent(query)}` : ''}`, signal);
}

export function listFinancialYears(signal?: AbortSignal): Promise<FinancialYear[]> {
  return apiGet<FinancialYear[]>('/api/accounting/financial-years', signal);
}

export function createFinancialYear(input: { label: string; prefix: string | null; fyStart: string; fyEnd: string; isActive: boolean }): Promise<FinancialYear> {
  return apiSend<FinancialYear>('POST', '/api/accounting/financial-years', input);
}

export function setFinancialYearLock(id: string, locked: boolean): Promise<FinancialYear> {
  return apiSend<FinancialYear>('POST', `/api/accounting/financial-years/${encodeURIComponent(id)}/lock`, { locked });
}

export function activateFinancialYear(id: string): Promise<FinancialYear> {
  return apiSend<FinancialYear>('POST', `/api/accounting/financial-years/${encodeURIComponent(id)}/activate`, {});
}

export function previewCloseFinancialYear(id: string, signal?: AbortSignal): Promise<FinancialYearClosePreview> {
  return apiGet<FinancialYearClosePreview>(`/api/accounting/financial-years/${encodeURIComponent(id)}/close-preview`, signal);
}

export function closeFinancialYear(id: string, retainedEarningsLedgerId: string): Promise<FinancialYearCloseResult> {
  return apiSend<FinancialYearCloseResult>('POST', `/api/accounting/financial-years/${encodeURIComponent(id)}/close`, { retainedEarningsLedgerId });
}

export function reopenFinancialYear(id: string, reason: string): Promise<FinancialYear> {
  return apiSend<FinancialYear>('POST', `/api/accounting/financial-years/${encodeURIComponent(id)}/reopen`, { reason });
}

export function listAccountingCategories(signal?: AbortSignal): Promise<AccountingCategory[]> {
  return apiGet<AccountingCategory[]>('/api/accounting/categories', signal);
}

export function getAccountingSettings(signal?: AbortSignal): Promise<AccountingSettings> {
  return apiGet<AccountingSettings>('/api/accounting/settings', signal);
}

export function updateInterBranchLedger(ledgerId: string | null): Promise<AccountingSettings> {
  return apiSend<AccountingSettings>('PUT', '/api/accounting/settings/inter-branch-ledger', { ledgerId });
}

export function updateGeneralSettings(input: Partial<AccountingSettings>): Promise<AccountingSettings> {
  return apiSend<AccountingSettings>('PUT', '/api/accounting/settings/general', input);
}

export type NumberSequenceSummary = {
  doctypeCode: string;
  key: string;
  label: string;
  prefix: string;
  sampleFormat: string;
  existingCount: number;
  nextNumber: string;
};

export function listCashBankAccounts(signal?: AbortSignal): Promise<CashBankAccount[]> {
  return apiGet<CashBankAccount[]>('/api/accounting/cash-bank-accounts', signal);
}

export function listNumberSequences(signal?: AbortSignal): Promise<NumberSequenceSummary[]> {
  return apiGet<NumberSequenceSummary[]>('/api/accounting/number-sequences', signal);
}

export function updateCashBankAccount(id: string, input: { name: string; type: string; accountCode: string; accountNumber?: string }): Promise<CashBankAccount> {
  return apiSend<CashBankAccount>('PUT', `/api/accounting/cash-bank-accounts/${encodeURIComponent(id)}`, input);
}

export function listTaxRates(signal?: AbortSignal): Promise<TaxRate[]> {
  return apiGet<TaxRate[]>('/api/accounting/tax-rates', signal);
}

export function createTaxRate(input: {
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  components: { name: string; code: string; rate: number; ledgerCode: string }[];
}): Promise<TaxRate> {
  return apiSend<TaxRate>('POST', '/api/accounting/tax-rates', input);
}
