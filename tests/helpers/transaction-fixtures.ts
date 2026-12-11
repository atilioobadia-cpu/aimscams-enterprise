import type { Page, Request, Route } from '@playwright/test';

export type TransactionFixture = {
  id: string;
  institutionId: string;
  branchId: string | null;
  number: string;
  type: string;
  category: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'POSTED' | 'REJECTED' | 'REVERSED';
  amountMinorUnits: number;
  currency: string;
  feeMinorUnits: number;
  taxMinorUnits: number;
  reference: string;
  narration: string;
  valueDate: string;
  sourceReference: string;
  makerUserId: string;
  checkerUserId: string | null;
  postedAt: string | null;
  reversalOfId: string | null;
  reversedById: string | null;
  createdAt: string;
};

export type JournalLineFixture = {
  id: string;
  entryNumber: string;
  transactionNumber: string;
  transactionType: string;
  postingDate: string;
  ledgerCode: string;
  ledgerName: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
  memo: string;
};

export type ReconciliationFixture = {
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
  netMinorUnits: number;
  journalNetMinorUnits: number;
  varianceMinorUnits: number;
};

export type ImportRowFixture = {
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

export type ImportBatchFixture = {
  id: string;
  fileName: string;
  reference: string;
  status: 'PREVIEW' | 'COMPLETED' | 'PARTIALLY_COMPLETED' | 'FAILED';
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows: number;
  createdAt: string;
  completedAt: string | null;
  errors: string[];
  rows: ImportRowFixture[];
};

export type ApiCall = { method: string; path: string; query: string; body: unknown };

export type TransactionApiState = {
  calls: ApiCall[];
  transactions: TransactionFixture[];
  journalLines: JournalLineFixture[];
  reconciliation: ReconciliationFixture[];
  imports: ImportBatchFixture[];
};

type MockOptions = {
  transactions?: TransactionFixture[];
  journalLines?: JournalLineFixture[];
  reconciliation?: ReconciliationFixture[];
  imports?: ImportBatchFixture[];
  postingOptions?: unknown;
};

const postingOptions = {
  ledgers: [
    { id: 'ledger-cash', code: '1002', name: 'Cash on hand', groupType: 'Asset' },
    { id: 'ledger-savings', code: '2201', name: 'Member savings', groupType: 'Liability' },
    { id: 'ledger-income', code: '4100', name: 'Service income', groupType: 'Income' },
  ],
  cashBankAccounts: [{ id: 'cash-1', accountNumber: 'CASH-001', name: 'Main till', type: 'Cash', accountCode: '1002' }],
  taxRates: [],
  interBranchLedgerId: null,
};

export function transactionFixture(overrides: Partial<TransactionFixture> = {}): TransactionFixture {
  return {
    id: 'transaction-1',
    institutionId: 'institution-1',
    branchId: 'branch-1',
    number: 'TXN-0001',
    type: 'Savings Deposit',
    category: 'Client Transaction',
    status: 'POSTED',
    amountMinorUnits: 50000,
    currency: 'TZS',
    feeMinorUnits: 0,
    taxMinorUnits: 0,
    reference: 'REF-0001',
    narration: 'Synthetic deposit',
    valueDate: '2026-11-27',
    sourceReference: 'SRC-0001',
    makerUserId: 'maker-1',
    checkerUserId: 'checker-1',
    postedAt: '2026-11-27T10:00:00Z',
    reversalOfId: null,
    reversedById: null,
    createdAt: '2026-11-27T09:00:00Z',
    ...overrides,
  };
}

export function journalLineFixture(overrides: Partial<JournalLineFixture> = {}): JournalLineFixture {
  return {
    id: 'journal-1',
    entryNumber: 'JE-0001',
    transactionNumber: 'TXN-0001',
    transactionType: 'Savings Deposit',
    postingDate: '2026-11-27',
    ledgerCode: '1002',
    ledgerName: 'Cash on hand',
    debitMinorUnits: 50000,
    creditMinorUnits: 0,
    memo: 'Synthetic deposit',
    ...overrides,
  };
}

export function reconciliationFixture(overrides: Partial<ReconciliationFixture> = {}): ReconciliationFixture {
  return {
    ledgerId: 'ledger-cash',
    ledgerCode: '1002',
    ledgerName: 'Cash on hand',
    debitMinorUnits: 50000,
    creditMinorUnits: 0,
    netMinorUnits: 50000,
    journalNetMinorUnits: 50000,
    varianceMinorUnits: 0,
    ...overrides,
  };
}

export function importBatchFixture(overrides: Partial<ImportBatchFixture> = {}): ImportBatchFixture {
  return {
    id: 'batch-1',
    fileName: 'synthetic-transactions.csv',
    reference: 'IMP-0001',
    status: 'PREVIEW',
    totalRows: 2,
    validRows: 1,
    invalidRows: 1,
    importedRows: 0,
    createdAt: '2026-11-27T09:00:00Z',
    completedAt: null,
    errors: [],
    rows: [
      {
        id: 'row-1',
        rowNumber: 2,
        sourceReference: 'SRC-1001',
        type: 'Savings Deposit',
        category: 'Client Transaction',
        amountMinorUnits: 50000,
        currency: 'TZS',
        debitLedgerCode: '1002',
        creditLedgerCode: '2201',
        valueDate: '2026-11-27',
        reference: 'REF-1001',
        narration: 'Valid synthetic row',
        feeMinorUnits: 0,
        taxMinorUnits: 0,
        status: 'VALID',
        errors: [],
        transactionId: null,
      },
      {
        id: 'row-2',
        rowNumber: 3,
        sourceReference: 'SRC-1002',
        type: 'Savings Deposit',
        category: 'Client Transaction',
        amountMinorUnits: 25000,
        currency: 'TZS',
        debitLedgerCode: '9999',
        creditLedgerCode: '2201',
        valueDate: '2026-11-27',
        reference: 'REF-1002',
        narration: 'Invalid synthetic row',
        feeMinorUnits: 0,
        taxMinorUnits: 0,
        status: 'INVALID',
        errors: ['Debit ledger code was not found in the active chart of accounts.'],
        transactionId: null,
      },
    ],
    ...overrides,
  };
}

function json(route: Route, payload: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(payload) });
}

function splitCsvLine(line: string): string[] {
  const values: string[] = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quoted) {
      if (character === '"' && line[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      values.push(value);
      value = '';
    } else {
      value += character;
    }
  }
  values.push(value);
  return values;
}

function validateImportRow(
  row: ImportRowFixture,
  knownReferences: ReadonlySet<string>,
): string[] {
  const errors: string[] = [];
  if (!row.sourceReference.trim()) errors.push('Source reference is required.');
  if (row.sourceReference.trim() && knownReferences.has(row.sourceReference.trim())) {
    errors.push('Source reference already exists.');
  }
  if (!row.type.trim()) errors.push('Type is required.');
  if (!row.category.trim()) errors.push('Category is required.');
  if (!Number.isSafeInteger(row.amountMinorUnits) || row.amountMinorUnits <= 0) {
    errors.push('Amount must be a positive whole number of minor units.');
  }
  if (row.currency !== 'TZS') errors.push('Currency must be TZS.');
  if (!['1002', '2201', '4100'].includes(row.debitLedgerCode)) {
    errors.push('Debit ledger code was not found in the active chart of accounts.');
  }
  if (!['1002', '2201', '4100'].includes(row.creditLedgerCode)) {
    errors.push('Credit ledger code was not found in the active chart of accounts.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.valueDate)) errors.push('Value date must use YYYY-MM-DD.');
  if (!Number.isSafeInteger(row.feeMinorUnits) || row.feeMinorUnits < 0) {
    errors.push('Fee must be zero or a positive whole number of minor units.');
  }
  if (!Number.isSafeInteger(row.taxMinorUnits) || row.taxMinorUnits < 0) {
    errors.push('Tax must be zero or a positive whole number of minor units.');
  }
  if (row.feeMinorUnits > 0) {
    errors.push('A non-zero fee needs an approved fee ledger mapping before it can be imported.');
  }
  if (row.taxMinorUnits > 0) {
    errors.push('A non-zero tax needs an approved tax ledger mapping before it can be imported.');
  }
  return errors;
}

function batchFromUpload(csv: string, id: string, fileName: string, transactionReferences: readonly string[]): ImportBatchFixture {
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const headers = splitCsvLine(lines[0] ?? '');
  const valuesFor = (cells: readonly string[], field: string) => cells[headers.indexOf(field)]?.trim() ?? '';
  const seen = new Set(transactionReferences);
  const rows = lines.slice(1)
    .filter((line) => splitCsvLine(line).some((cell) => cell.trim().length > 0))
    .map((line, index): ImportRowFixture => {
      const cells = splitCsvLine(line);
      const parseMinorUnits = (field: string) => {
        const value = valuesFor(cells, field);
        if (!value) return 0;
        const parsed = Number(value);
        return Number.isSafeInteger(parsed) ? parsed : -1;
      };
      const categoryValue = valuesFor(cells, 'Category');
      const row: ImportRowFixture = {
        id: `row-${index + 1}`,
        rowNumber: index + 2,
        sourceReference: valuesFor(cells, 'SourceReference'),
        type: valuesFor(cells, 'Type'),
        category: categoryValue || 'Client Transaction',
        amountMinorUnits: Number(valuesFor(cells, 'AmountMinorUnits')),
        currency: valuesFor(cells, 'Currency'),
        debitLedgerCode: valuesFor(cells, 'DebitLedgerCode'),
        creditLedgerCode: valuesFor(cells, 'CreditLedgerCode'),
        valueDate: valuesFor(cells, 'ValueDate'),
        reference: valuesFor(cells, 'Reference'),
        narration: valuesFor(cells, 'Narration'),
        feeMinorUnits: parseMinorUnits('FeeMinorUnits'),
        taxMinorUnits: parseMinorUnits('TaxMinorUnits'),
        status: 'VALID',
        errors: [],
        transactionId: null,
      };
      const errors = validateImportRow(row, seen);
      if (row.sourceReference.trim()) seen.add(row.sourceReference.trim());
      row.errors = errors;
      row.status = errors.length > 0 ? 'INVALID' : 'VALID';
      return row;
    });
  const batch: ImportBatchFixture = {
    id,
    fileName,
    reference: `IMP-${id.toUpperCase()}`,
    status: 'PREVIEW',
    totalRows: rows.length,
    validRows: rows.filter((row) => row.status === 'VALID').length,
    invalidRows: rows.filter((row) => row.status === 'INVALID').length,
    importedRows: 0,
    createdAt: '2026-11-27T09:00:00Z',
    completedAt: null,
    errors: [],
    rows,
  };
  return batch;
}

function uploadedCsv(request: Request): { fileName: string; csv: string } | null {
  const contentType = request.headers()['content-type'] ?? '';
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2]?.trim();
  const raw = request.postData();
  if (!boundary || raw === null) return null;
  const fileNameMatch = /filename="([^"]+)"/i.exec(raw);
  const dataStart = raw.indexOf('\r\n\r\n', fileNameMatch?.index ?? 0);
  if (dataStart < 0) return null;
  const dataEnd = raw.indexOf(`\r\n--${boundary}`, dataStart);
  if (dataEnd < dataStart) return null;
  return {
    fileName: fileNameMatch?.[1] ?? 'synthetic-transactions.csv',
    csv: raw.slice(dataStart + 4, dataEnd),
  };
}

function record(state: TransactionApiState, route: Route): { method: string; path: string; url: URL } {
  const url = new URL(route.request().url());
  const contentType = route.request().headers()['content-type'] ?? '';
  let body: unknown = null;
  try {
    body = contentType.includes('multipart/form-data')
      ? route.request().postData()?.slice(0, 20_000) ?? null
      : route.request().postDataJSON();
  } catch {
    const raw = route.request().postData();
    body = raw === null ? null : raw.slice(0, 500);
  }
  state.calls.push({ method: route.request().method(), path: url.pathname, query: url.search, body });
  return { method: route.request().method(), path: url.pathname, url };
}

function recount(batch: ImportBatchFixture) {
  batch.validRows = batch.rows.filter((row) => row.status === 'VALID' || row.status === 'IMPORTED').length;
  batch.invalidRows = batch.rows.filter((row) => row.status === 'INVALID' || row.status === 'FAILED').length;
  batch.totalRows = batch.rows.length;
}

function findBatch(state: TransactionApiState, id: string) {
  return state.imports.find((batch) => batch.id === id);
}

/** Mocks only the transaction/accounting/import APIs; backend tests prove persistence separately. */
export async function mockTransactionApi(page: Page, options: MockOptions = {}): Promise<TransactionApiState> {
  const state: TransactionApiState = {
    calls: [],
    transactions: options.transactions ?? [transactionFixture()],
    journalLines: options.journalLines ?? [journalLineFixture()],
    reconciliation: options.reconciliation ?? [reconciliationFixture()],
    imports: options.imports ?? [importBatchFixture()],
  };

  await page.route((url) => url.pathname.startsWith('/api/transactions'), async (route) => {
    const { method, path } = record(state, route);
    if (path === '/api/transactions/posting-options') return json(route, options.postingOptions ?? postingOptions);
    if (path === '/api/transactions/requests' && method === 'GET') {
      return json(route, state.transactions.filter((item) => item.status === 'PENDING_APPROVAL'));
    }
    if (path === '/api/transactions' && method === 'GET') return json(route, state.transactions);
    if (path === '/api/transactions' && method === 'POST') {
      const input = (state.calls.at(-1)?.body ?? {}) as Partial<TransactionFixture>;
      const created = transactionFixture({
        id: `transaction-${state.transactions.length + 1}`,
        number: `TXN-${String(state.transactions.length + 1).padStart(4, '0')}`,
        type: typeof input.type === 'string' ? input.type : 'Savings Deposit',
        category: typeof input.category === 'string' ? input.category : 'Client Transaction',
        status: 'DRAFT',
        amountMinorUnits: typeof input.amountMinorUnits === 'number' ? input.amountMinorUnits : 0,
        currency: typeof input.currency === 'string' ? input.currency : 'TZS',
        reference: typeof input.reference === 'string' ? input.reference : '',
        narration: typeof input.narration === 'string' ? input.narration : '',
        valueDate: typeof input.valueDate === 'string' ? input.valueDate : '2026-11-27',
        sourceReference: typeof input.sourceReference === 'string' ? input.sourceReference : '',
        createdAt: '2026-11-27T09:00:00Z',
      });
      state.transactions.push(created);
      return json(route, created, 201);
    }

    const action = path.match(/^\/api\/transactions\/([^/]+)\/(submit|approve|reject|reverse)$/);
    if (action && method === 'POST') {
      const item = state.transactions.find((candidate) => candidate.id === action[1]);
      if (!item) return json(route, { message: 'Transaction not found.' }, 404);
      const body = (state.calls.at(-1)?.body ?? {}) as { reason?: unknown; idempotencyKey?: unknown };
      if (action[2] === 'submit') item.status = 'PENDING_APPROVAL';
      if (action[2] === 'approve') {
        if (item.reversalOfId) {
          const original = state.transactions.find((candidate) => candidate.id === item.reversalOfId);
          if (original) {
            original.status = 'REVERSED';
            original.reversedById = item.id;
          }
        }
        item.status = 'POSTED';
        item.checkerUserId = 'synthetic-user';
        item.postedAt = '2026-11-27T10:00:00Z';
      }
      if (action[2] === 'reject') item.status = 'REJECTED';
      if (action[2] === 'reverse') {
        const reason = typeof body.reason === 'string' ? body.reason : '';
        const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey : 'reversal-mock';
        const reversal = transactionFixture({
          id: `transaction-${state.transactions.length + 1}`,
          number: `TXN-${String(state.transactions.length + 1).padStart(4, '0')}`,
          type: 'Reversal',
          category: item.category,
          status: 'PENDING_APPROVAL',
          amountMinorUnits: item.amountMinorUnits,
          currency: item.currency,
          reference: `Reversal of ${item.number}`,
          narration: reason,
          valueDate: '2026-11-27',
          sourceReference: `reversal:${item.id}:${idempotencyKey}`,
          makerUserId: 'synthetic-user',
          checkerUserId: null,
          postedAt: null,
          reversalOfId: item.id,
          reversedById: null,
          createdAt: '2026-11-27T09:30:00Z',
        });
        state.transactions.push(reversal);
        return json(route, reversal);
      }
      return json(route, item);
    }
    return json(route, [], 404);
  });

  await page.route((url) => url.pathname === '/api/accounting/journal-lines', async (route) => {
    record(state, route);
    const transactionId = new URL(route.request().url()).searchParams.get('transactionId');
    const lines = transactionId
      ? state.journalLines.filter((line) => line.transactionNumber === state.transactions.find((item) => item.id === transactionId)?.number)
      : state.journalLines;
    return json(route, lines);
  });

  await page.route((url) => url.pathname === '/api/accounting/reconciliation', async (route) => {
    record(state, route);
    return json(route, state.reconciliation);
  });

  await page.route((url) => url.pathname.startsWith('/api/imports/transactions'), async (route) => {
    const { method, path } = record(state, route);
    if (path === '/api/imports/transactions/template') {
      return route.fulfill({
        status: 200,
        contentType: 'text/csv',
        body: 'SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\r\nSRC-0001,Savings Deposit,Client Transaction,50000,TZS,1002,2201,2026-11-27,REF-0001,Sample,0,0\r\n',
      });
    }
    if (path === '/api/imports/transactions' && method === 'GET') return json(route, state.imports);
    if (path === '/api/imports/transactions' && method === 'POST') {
      const uploaded = uploadedCsv(route.request());
      const batch = uploaded
        ? batchFromUpload(
          uploaded.csv,
          `batch-${state.imports.length + 1}`,
          uploaded.fileName,
          state.transactions.map((item) => item.sourceReference),
        )
        : importBatchFixture({ id: `batch-${state.imports.length + 1}` });
      state.imports.push(batch);
      return json(route, batch, 201);
    }
    const batchMatch = path.match(/^\/api\/imports\/transactions\/([^/]+)$/);
    if (batchMatch && method === 'GET') {
      const batch = findBatch(state, batchMatch[1]);
      return batch ? json(route, batch) : json(route, { message: 'Batch not found.' }, 404);
    }
    const rowMatch = path.match(/^\/api\/imports\/transactions\/([^/]+)\/rows\/([^/]+)$/);
    if (rowMatch && method === 'PATCH') {
      const batch = findBatch(state, rowMatch[1]);
      const row = batch?.rows.find((candidate) => candidate.id === rowMatch[2]);
      if (!batch || !row) return json(route, { message: 'Row not found.' }, 404);
      const input = (state.calls.at(-1)?.body ?? {}) as Record<string, unknown>;
      row.sourceReference = String(input.sourceReference ?? row.sourceReference);
      row.type = String(input.type ?? row.type);
      row.category = String(input.category ?? row.category);
      row.amountMinorUnits = Number(input.amountMinorUnits ?? row.amountMinorUnits);
      row.currency = String(input.currency ?? row.currency);
      row.debitLedgerCode = String(input.debitLedgerCode ?? row.debitLedgerCode);
      row.creditLedgerCode = String(input.creditLedgerCode ?? row.creditLedgerCode);
      row.valueDate = String(input.valueDate ?? row.valueDate);
      row.reference = String(input.reference ?? row.reference);
      row.narration = String(input.narration ?? row.narration);
      row.feeMinorUnits = Number(input.feeMinorUnits ?? row.feeMinorUnits);
      row.taxMinorUnits = Number(input.taxMinorUnits ?? row.taxMinorUnits);
      const knownReferences = new Set([
        ...batch.rows.filter((item) => item.id !== row.id).map((item) => item.sourceReference),
        ...state.transactions.map((item) => item.sourceReference),
      ]);
      row.errors = validateImportRow(row, knownReferences);
      row.status = row.errors.length > 0 ? 'INVALID' : 'VALID';
      recount(batch);
      return json(route, batch);
    }
    const executeMatch = path.match(/^\/api\/imports\/transactions\/([^/]+)\/execute$/);
    if (executeMatch && method === 'POST') {
      const batch = findBatch(state, executeMatch[1]);
      if (!batch) return json(route, { message: 'Batch not found.' }, 404);
      if (batch.invalidRows > 0) return json(route, { message: 'Correct invalid rows before execution.' }, 400);
      const references = new Set<string>();
      const hasDuplicate = batch.rows.some((row) => {
        const sourceReference = row.sourceReference.trim();
        if (!sourceReference) return false;
        if (references.has(sourceReference)) return true;
        references.add(sourceReference);
        return false;
      });
      if (hasDuplicate) {
        return json(route, { message: 'Duplicate source references must be corrected before execution.' }, 409);
      }
      batch.status = 'COMPLETED';
      batch.importedRows = batch.validRows;
      batch.completedAt = '2026-11-27T10:00:00Z';
      batch.rows = batch.rows.map((row) => row.status === 'VALID'
        ? { ...row, status: 'IMPORTED', transactionId: `transaction-${state.transactions.length + 1}` }
        : row);
      return json(route, batch);
    }
    return json(route, [], 404);
  });

  return state;
}
