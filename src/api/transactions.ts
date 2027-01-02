import { apiGet, apiGetBlob, apiGetCached, apiRequest, apiSend } from './client';

export type TransactionStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'POSTED' | 'REJECTED' | 'REVERSED';

export type TransactionView = {
  id: string;
  institutionId: string;
  branchId: string | null;
  number: string;
  type: string;
  category: string;
  status: TransactionStatus;
  amountMinorUnits: number;
  currency: string;
  feeMinorUnits: number;
  taxMinorUnits: number;
  reference: string;
  narration: string;
  valueDate: string;
  sourceReference: string;
  makerUserId: string;
  makerName?: string | null;
  checkerUserId: string | null;
  checkerName?: string | null;
  postedAt: string | null;
  reversalOfId: string | null;
  reversedById: string | null;
  createdAt: string;
};

export type PostingLineInput = {
  ledgerId: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
  component?: string;
};

export type LoanPostingInput = {
  loanAccountId: string;
  operation: 'DISBURSEMENT' | 'REPAYMENT' | 'PROVISION' | 'PROVISION_RELEASE' |
    'ACCRUE_INTEREST' | 'NON_ACCRUAL' | 'ACCRUAL_RESTORE' | 'WRITE_OFF' | 'RECOVERY';
  principalMinorUnits: number;
  interestMinorUnits: number;
  chargesMinorUnits: number;
  penaltiesMinorUnits: number;
  managementFeeMinorUnits: number;
  recoveryNoticeId?: string;
  disbursementDetailId?: string;
};

export type LoanRepaymentQuote = {
  loanAccountId: string;
  amountMinorUnits: number;
  principalMinorUnits: number;
  interestMinorUnits: number;
  chargesMinorUnits: number;
  penaltiesMinorUnits: number;
  valueDate: string;
  overpaymentMinorUnits: number;
};

export type TellerCashCloseQuote = {
  tellerUserId: string;
  tellerName: string;
  branchId: string;
  expectedCashMinorUnits: number;
  currency: string;
};

export type TellerCashCloseRequest = {
  countedCashMinorUnits: number;
  valueDate: string;
  reference: string;
  sourceReference: string;
  idempotencyKey: string;
};

export function getTellerCashCloseQuote(signal?: AbortSignal): Promise<TellerCashCloseQuote> {
  return apiGet<TellerCashCloseQuote>('/api/transactions/teller-cash-close/quote', signal);
}

export function createTellerCashClose(request: TellerCashCloseRequest): Promise<unknown> {
  return apiSend('POST', '/api/transactions/teller-cash-close', request);
}

export type CreateTransactionRequest = {
  type: string;
  category: string;
  amountMinorUnits: number;
  currency: string;
  feeMinorUnits: number;
  taxMinorUnits: number;
  reference: string;
  narration: string;
  valueDate: string;
  sourceReference: string;
  idempotencyKey: string;
  lines: PostingLineInput[];
  loanPosting?: LoanPostingInput;
  savingsAccountId?: string;
};

export type PostingOption = {
  id: string;
  code: string;
  name: string;
  groupType: string;
};

export type CashBankOption = {
  id: string;
  accountNumber: string;
  name: string;
  type: string;
  accountCode: string;
};

export type TaxOption = {
  id: string;
  code: string;
  name: string;
  percentage: number;
  components: { name: string; code: string; ledgerCode: string }[];
};

export type PostingOptions = {
  ledgers: PostingOption[];
  cashBankAccounts: CashBankOption[];
  taxRates: TaxOption[];
  interBranchLedgerId: string | null;
};

export type JournalLineView = {
  id: string;
  transactionId: string;
  entryNumber: string;
  transactionNumber: string;
  transactionType: string;
  postingDate: string;
  ledgerCode: string;
  ledgerName: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
  component: string | null;
  memo: string;
  transactionNarration: string;
  transactionCategory: string;
};

export type LedgerBalanceView = {
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
  netMinorUnits: number;
  journalNetMinorUnits: number;
  varianceMinorUnits: number;
};

export type ImportRowView = {
  id: string;
  rowNumber: number;
  sourceReference: string;
  type: string;
  category: string;
  amountMinorUnits: number;
  currency: string;
  debitLedgerCode: string;
  creditLedgerCode: string;
  valueDate: string;
  reference: string;
  narration: string;
  feeMinorUnits: number;
  taxMinorUnits: number;
  status: string;
  errors: string[];
  transactionId: string | null;
};

export type ImportBatchStatus = 'PREVIEW' | 'COMPLETED' | 'PARTIALLY_COMPLETED' | 'FAILED';

export type ImportBatchView = {
  id: string;
  fileName: string;
  reference: string;
  status: ImportBatchStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows: number;
  createdAt: string;
  completedAt: string | null;
  errors: string[];
  rows: ImportRowView[];
};

export function newIdempotencyKey(prefix: string): string {
  const random = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

export function transactionQuery(options: {
  search?: string;
  status?: string;
  type?: string;
  take?: number;
} = {}): string {
  const params = new URLSearchParams();
  if (options.search?.trim()) params.set('search', options.search.trim());
  if (options.status?.trim()) params.set('status', options.status.trim());
  if (options.type?.trim()) params.set('type', options.type.trim());
  if (options.take && options.take > 0) params.set('take', String(options.take));
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function getPostingOptions(signal?: AbortSignal): Promise<PostingOptions> {
  return apiGetCached<PostingOptions>('/api/transactions/posting-options', 60_000, signal);
}

export function getLoanRepaymentQuote(options: {
  loanAccountId: string;
  amountMinorUnits: number;
  valueDate: string;
}, signal?: AbortSignal): Promise<LoanRepaymentQuote> {
  const params = new URLSearchParams({
    loanAccountId: options.loanAccountId,
    amountMinorUnits: String(options.amountMinorUnits),
    valueDate: options.valueDate,
  });
  return apiGet<LoanRepaymentQuote>(`/api/transactions/loan-repayment-quote?${params.toString()}`, signal);
}

export function createTransaction(input: CreateTransactionRequest): Promise<TransactionView> {
  return apiSend<TransactionView>('POST', '/api/transactions', input);
}

export function submitTransaction(id: string): Promise<TransactionView> {
  return apiSend<TransactionView>('POST', `/api/transactions/${id}/submit`);
}

export function approveTransaction(id: string, reason: string): Promise<TransactionView> {
  return apiSend<TransactionView>('POST', `/api/transactions/${id}/approve`, { reason });
}

export function rejectTransaction(id: string, reason: string): Promise<TransactionView> {
  return apiSend<TransactionView>('POST', `/api/transactions/${id}/reject`, { reason });
}

export function reverseTransaction(id: string, reason: string, idempotencyKey: string): Promise<TransactionView> {
  return apiSend<TransactionView>('POST', `/api/transactions/${id}/reverse`, { reason, idempotencyKey });
}

export function listTransactions(options: Parameters<typeof transactionQuery>[0] = {}): Promise<TransactionView[]> {
  return apiGet<TransactionView[]>(`/api/transactions${transactionQuery(options)}`);
}

export function listPendingApprovalTransactions(): Promise<TransactionView[]> {
  return apiGet<TransactionView[]>('/api/transactions/requests');
}

export function getJournalLines(options: {
  ledgerId?: string;
  transactionId?: string;
  from?: string;
  to?: string;
  take?: number;
} = {}): Promise<JournalLineView[]> {
  const params = new URLSearchParams();
  if (options.ledgerId) params.set('ledgerId', options.ledgerId);
  if (options.transactionId) params.set('transactionId', options.transactionId);
  if (options.from) params.set('from', options.from);
  if (options.to) params.set('to', options.to);
  params.set('take', String(options.take ?? 500));
  return apiGet<JournalLineView[]>(`/api/accounting/journal-lines?${params.toString()}`);
}

export type LedgerStatementEntryLineView = {
  ledgerCode: string;
  ledgerName: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
};

export type LedgerStatementEntryView = {
  entryNumber: string;
  transactionId: string;
  transactionNumber: string;
  transactionType: string;
  postingDate: string;
  ledgerLabel: string;
  lines: LedgerStatementEntryLineView[];
  debitMinorUnits: number;
  creditMinorUnits: number;
  netMinorUnits: number;
  balanceMinorUnits: number;
  transactionNarration: string;
  transactionCategory: string;
  channel: string;
};

export type LedgerStatementView = {
  openingBalanceMinorUnits: number;
  closingBalanceMinorUnits: number;
  entryTypes: string[];
  entries: LedgerStatementEntryView[];
};

export function getLedgerStatement(options: {
  ledgerId?: string;
  transactionId?: string;
  groupCode?: string;
  from?: string;
  to?: string;
  postingDate?: string;
  entryType?: string;
  asOf?: string;
  take?: number;
} = {}): Promise<LedgerStatementView> {
  const params = new URLSearchParams();
  if (options.ledgerId) params.set('ledgerId', options.ledgerId);
  if (options.transactionId) params.set('transactionId', options.transactionId);
  if (options.groupCode) params.set('groupCode', options.groupCode);
  if (options.from) params.set('from', options.from);
  if (options.to) params.set('to', options.to);
  if (options.postingDate) params.set('postingDate', options.postingDate);
  if (options.entryType) params.set('entryType', options.entryType);
  if (options.asOf) params.set('asOf', options.asOf);
  params.set('take', String(options.take ?? 5000));
  return apiGet<LedgerStatementView>(`/api/accounting/ledger-statement?${params.toString()}`);
}

export function getReconciliation(): Promise<LedgerBalanceView[]> {
  return apiGet<LedgerBalanceView[]>('/api/accounting/reconciliation');
}

export function listImportBatches(options: { status?: string; take?: number } = {}): Promise<ImportBatchView[]> {
  const params = new URLSearchParams();
  if (options.status) params.set('status', options.status);
  params.set('take', String(options.take ?? 100));
  return apiGet<ImportBatchView[]>(`/api/imports/transactions?${params.toString()}`);
}

export function getImportBatch(id: string): Promise<ImportBatchView> {
  return apiGet<ImportBatchView>(`/api/imports/transactions/${id}`);
}

export function uploadTransactionImport(file: File): Promise<ImportBatchView> {
  const body = new FormData();
  body.append('file', file);
  return apiRequest<ImportBatchView>('/api/imports/transactions', { method: 'POST', body });
}

export type ImportRowUpdate = {
  sourceReference: string;
  type: string;
  category: string;
  amountMinorUnits: number;
  currency: string;
  debitLedgerCode: string;
  creditLedgerCode: string;
  valueDate: string;
  reference: string;
  narration: string;
  feeMinorUnits: number;
  taxMinorUnits: number;
};

export function updateImportRow(batchId: string, rowId: string, input: ImportRowUpdate): Promise<ImportBatchView> {
  return apiSend<ImportBatchView>('PATCH', `/api/imports/transactions/${batchId}/rows/${rowId}`, input);
}

export function executeTransactionImport(id: string): Promise<ImportBatchView> {
  return apiSend<ImportBatchView>('POST', `/api/imports/transactions/${id}/execute`);
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadTransactionTemplate(): Promise<void> {
  const blob = await apiGetBlob('/api/imports/transactions/template');
  saveBlob(blob, 'transaction-import-template.csv');
}
