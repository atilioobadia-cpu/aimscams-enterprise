import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Download,
  FileSpreadsheet,
  Inbox,
  Info,
  MoreVertical,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  TableColumnsSplit,
  Upload,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { isApiError } from '../api/client';
import {
  downloadTransactionTemplate,
  executeTransactionImport,
  getImportBatch,
  listImportBatches,
  updateImportRow,
  uploadTransactionImport,
  type ImportBatchView,
  type ImportRowUpdate,
  type ImportRowView,
} from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DialogShell } from '../ui/DialogShell';
import { downloadCsv } from '../ui/download';
import { usePagedRows } from '../ui/Pagination';
import { PopupSelect } from '../ui/PopupSelect';
import { ErrorState } from '../ui/States';
import { notify } from '../ui/notify';
import '../accounts/loan-applications.css';
import './import-workspace.css';

type Props = { title: string; singular: string; description: string; columns: readonly string[] };

type SchemaField = { readonly field: string; readonly label: string; readonly required: boolean };

const TRANSACTION_FIELDS: readonly SchemaField[] = [
  { field: 'SourceReference', label: 'SourceReference', required: true },
  { field: 'Type', label: 'Type', required: true },
  { field: 'AmountMinorUnits', label: 'AmountMinorUnits', required: true },
  { field: 'Currency', label: 'Currency', required: true },
  { field: 'DebitLedgerCode', label: 'DebitLedgerCode', required: true },
  { field: 'CreditLedgerCode', label: 'CreditLedgerCode', required: true },
  { field: 'ValueDate', label: 'ValueDate', required: true },
  { field: 'Category', label: 'Category', required: false },
  { field: 'Reference', label: 'Reference', required: false },
  { field: 'Narration', label: 'Narration', required: false },
  { field: 'FeeMinorUnits', label: 'FeeMinorUnits', required: false },
  { field: 'TaxMinorUnits', label: 'TaxMinorUnits', required: false },
] as const;

const MEMBER_FIELDS: readonly SchemaField[] = [
  { field: 'FullName', label: 'FullName', required: true },
  { field: 'Phone', label: 'Phone', required: true },
  { field: 'Email', label: 'Email', required: false },
  { field: 'Gender', label: 'Gender', required: false },
  { field: 'DateOfBirth', label: 'DateOfBirth', required: false },
  { field: 'NationalId', label: 'NationalId', required: false },
  { field: 'Address', label: 'Address', required: false },
  { field: 'MemberType', label: 'MemberType', required: false },
] as const;

const ACCOUNT_FIELDS: readonly SchemaField[] = [
  { field: 'MemberNumber', label: 'MemberNumber', required: true },
  { field: 'AccountType', label: 'AccountType', required: true },
  { field: 'ProductCode', label: 'ProductCode', required: true },
  { field: 'OpeningBalance', label: 'OpeningBalance', required: false },
  { field: 'Currency', label: 'Currency', required: false },
  { field: 'OpenedDate', label: 'OpenedDate', required: false },
] as const;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_LOCAL_PREVIEW_ROWS = 50;

type FieldMapping = Record<string, string>;
type ParsedCsv = { fileName: string; headers: string[]; rows: string[][] };
type LocalPreviewRow = {
  rowNumber: number;
  values: Record<string, string>;
  errors: string[];
};

const ROW_FIELDS = [
  { key: 'sourceReference', label: 'Source reference' },
  { key: 'type', label: 'Type' },
  { key: 'category', label: 'Category' },
  { key: 'amountMinorUnits', label: 'Amount (TZS)' },
  { key: 'currency', label: 'Currency' },
  { key: 'debitLedgerCode', label: 'Debit ledger code' },
  { key: 'creditLedgerCode', label: 'Credit ledger code' },
  { key: 'valueDate', label: 'Value date' },
  { key: 'reference', label: 'Reference' },
  { key: 'narration', label: 'Narration' },
  { key: 'feeMinorUnits', label: 'Fee (TZS)' },
  { key: 'taxMinorUnits', label: 'Tax (TZS)' },
] as const;

type RowDraft = Record<(typeof ROW_FIELDS)[number]['key'], string>;

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PREVIEW', label: 'Preview' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'PARTIALLY_COMPLETED', label: 'Partially completed' },
  { value: 'FAILED', label: 'Failed' },
] as const;

const WIZARD_STEPS = [
  { number: 1, label: 'Upload File' },
  { number: 2, label: 'Field Mapping' },
  { number: 3, label: 'Validation And Preview' },
  { number: 4, label: 'Result' },
] as const;

function getSchemaFields(singular: string): readonly SchemaField[] {
  if (singular === 'Member') return MEMBER_FIELDS;
  if (singular === 'Account') return ACCOUNT_FIELDS;
  return TRANSACTION_FIELDS;
}

function emptyMapping(fields: readonly SchemaField[]): FieldMapping {
  return fields.reduce((mapping, field) => {
    mapping[field.field] = '';
    return mapping;
  }, {} as FieldMapping);
}

function normalizeHeaderKey(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function detectMapping(headers: readonly string[], fields: readonly SchemaField[]): FieldMapping {
  return fields.reduce((mapping, field) => {
    const target = normalizeHeaderKey(field.field);
    const index = headers.findIndex((header) => normalizeHeaderKey(header) === target);
    mapping[field.field] = index >= 0 ? String(index) : '';
    return mapping;
  }, {} as FieldMapping);
}

function parseCsv(text: string): string[][] {
  const content = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const records: string[][] = [];
  let record: string[] = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    if (quoted) {
      if (character === '"' && content[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      record.push(value);
      value = '';
    } else if (character === '\r' || character === '\n') {
      if (character === '\r' && content[index + 1] === '\n') index += 1;
      record.push(value);
      records.push(record);
      record = [];
      value = '';
    } else {
      value += character;
    }
  }
  if (value.length > 0 || record.length > 0) {
    record.push(value);
    records.push(record);
  }
  return records;
}

function quoteCsv(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function buildCanonicalCsv(rows: readonly string[][], mapping: FieldMapping): string {
  const lines = [TRANSACTION_FIELDS.map((field) => quoteCsv(field.field)).join(',')];
  for (const row of rows) {
    const values = TRANSACTION_FIELDS.map((field) => {
      const selected = mapping[field.field];
      if (!selected) return field.field === 'FeeMinorUnits' || field.field === 'TaxMinorUnits' ? '0' : '';
      return row[Number(selected)] ?? '';
    });
    lines.push(values.map(quoteCsv).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

function validateLocalRows(
  rows: readonly string[][],
  fields: readonly SchemaField[],
  mapping: FieldMapping,
  singular: string,
): LocalPreviewRow[] {
  const phoneCounts = new Map<string, number>();
  const nationalIdCounts = new Map<string, number>();
  const accountComboCounts = new Map<string, number>();

  const mappedRows = rows.map((row, index) => {
    const values: Record<string, string> = {};
    for (const field of fields) {
      const selected = mapping[field.field];
      values[field.field] = selected ? (row[Number(selected)] ?? '').trim() : '';
    }
    if (singular === 'Member') {
      const phone = values.Phone?.toLowerCase() ?? '';
      const nationalId = values.NationalId?.toLowerCase() ?? '';
      if (phone) phoneCounts.set(phone, (phoneCounts.get(phone) ?? 0) + 1);
      if (nationalId) nationalIdCounts.set(nationalId, (nationalIdCounts.get(nationalId) ?? 0) + 1);
    }
    if (singular === 'Account') {
      const memberNumber = values.MemberNumber?.toLowerCase() ?? '';
      const productCode = values.ProductCode?.toLowerCase() ?? '';
      if (memberNumber && productCode) {
        const key = `${memberNumber}::${productCode}`;
        accountComboCounts.set(key, (accountComboCounts.get(key) ?? 0) + 1);
      }
    }
    return { rowNumber: index + 1, values };
  });

  return mappedRows.map(({ rowNumber, values }) => {
    const errors: string[] = [];
    for (const field of fields) {
      if (field.required && !values[field.field]) {
        errors.push(`${field.label} is required.`);
      }
    }
    if (singular === 'Member') {
      const phone = values.Phone?.toLowerCase() ?? '';
      const nationalId = values.NationalId?.toLowerCase() ?? '';
      if (phone && (phoneCounts.get(phone) ?? 0) > 1) {
        errors.push('Duplicate Phone in file.');
      }
      if (nationalId && (nationalIdCounts.get(nationalId) ?? 0) > 1) {
        errors.push('Duplicate NationalId in file.');
      }
    }
    if (singular === 'Account') {
      const opening = values.OpeningBalance ?? '';
      if (opening && Number.isNaN(Number(opening.replace(/,/g, '')))) {
        errors.push('OpeningBalance must be numeric.');
      }
      const memberNumber = values.MemberNumber?.toLowerCase() ?? '';
      const productCode = values.ProductCode?.toLowerCase() ?? '';
      if (memberNumber && productCode) {
        const key = `${memberNumber}::${productCode}`;
        if ((accountComboCounts.get(key) ?? 0) > 1) {
          errors.push('Duplicate MemberNumber and ProductCode in file.');
        }
      }
    }
    return { rowNumber, values, errors };
  });
}

function describeError(error: unknown, fallback: string): string {
  return isApiError(error) && error.message.trim() ? error.message : fallback;
}

function makeRowDraft(row: ImportRowView): RowDraft {
  return {
    sourceReference: row.sourceReference,
    type: row.type,
    category: row.category,
    amountMinorUnits: String(row.amountMinorUnits),
    currency: row.currency,
    debitLedgerCode: row.debitLedgerCode,
    creditLedgerCode: row.creditLedgerCode,
    valueDate: row.valueDate,
    reference: row.reference,
    narration: row.narration,
    feeMinorUnits: String(row.feeMinorUnits),
    taxMinorUnits: String(row.taxMinorUnits),
  };
}

function toRowUpdate(draft: RowDraft): ImportRowUpdate {
  const amount = Number(draft.amountMinorUnits);
  const fee = Number(draft.feeMinorUnits);
  const tax = Number(draft.taxMinorUnits);
  return {
    sourceReference: draft.sourceReference,
    type: draft.type,
    category: draft.category,
    amountMinorUnits: Number.isFinite(amount) ? amount : 0,
    currency: draft.currency,
    debitLedgerCode: draft.debitLedgerCode,
    creditLedgerCode: draft.creditLedgerCode,
    valueDate: draft.valueDate,
    reference: draft.reference,
    narration: draft.narration,
    feeMinorUnits: Number.isFinite(fee) ? fee : 0,
    taxMinorUnits: Number.isFinite(tax) ? tax : 0,
  };
}

function isDraftDirty(row: ImportRowView, draft: RowDraft): boolean {
  return ROW_FIELDS.some((field) => draft[field.key] !== String(row[field.key] ?? ''));
}

function reconcileDrafts(
  batch: ImportBatchView,
  current: Readonly<Record<string, RowDraft>>,
  cleared: ReadonlySet<string> = new Set<string>(),
): Record<string, RowDraft> {
  const drafts: Record<string, RowDraft> = {};
  if (batch.status !== 'PREVIEW') return drafts;
  for (const row of batch.rows) {
    if (!cleared.has(row.id)) drafts[row.id] = current[row.id] ?? makeRowDraft(row);
  }
  return drafts;
}

function isInvalidStatus(status: string): boolean {
  return /INVALID|FAILED|ERROR|REJECTED/i.test(status);
}

function isPositiveStatus(status: string): boolean {
  return /VALID|IMPORTED|POSTED|COMPLETED/i.test(status) && !isInvalidStatus(status);
}

function statusPillClass(status: string): string {
  const upper = status.toUpperCase();
  if (isInvalidStatus(upper)) return 'loan-status-pill is-rejected';
  if (upper.includes('PARTIALLY')) return 'loan-status-pill is-pending';
  if (upper === 'PREVIEW') return 'loan-status-pill is-preview';
  if (isPositiveStatus(upper)) return 'loan-status-pill is-active';
  return 'loan-status-pill is-neutral';
}

function renderStatusPill(status: string): ReactNode {
  const label = status.replaceAll('_', ' ');
  return <span className={statusPillClass(status)}>{label}</span>;
}

function renderBatchCell(batch: ImportBatchView, column: string): ReactNode {
  switch (column) {
    case 'Batch ID':
      return <span className="import-batch-id" title={batch.id}>{batch.id}</span>;
    case 'File name':
      return <span className="import-file-name" title={batch.fileName}>{batch.fileName}</span>;
    case 'Batch reference':
      return batch.reference;
    case 'Date':
      return batch.createdAt;
    case 'Status':
      return renderStatusPill(batch.status);
    case 'Total records':
      return batch.totalRows;
    case 'Imported records':
      return batch.importedRows;
    case 'Uploaded by':
      return <span title="Not provided">—</span>;
    default:
      return <span title="Not provided">—</span>;
  }
}

export function ImportWorkspace({ title, singular, description, columns }: Props) {
  const { can } = useAuth();
  const isTransaction = singular === 'Transaction';
  const schemaFields = useMemo(() => getSchemaFields(singular), [singular]);
  const canView = can('imports.view');
  const canCreate = can('imports.create');
  const canExecutePermission = can('imports.execute');

  const listIcon = useMemo(() => {
    if (singular === 'Member') return <User size={20} strokeWidth={1.9} aria-hidden="true" />;
    if (singular === 'Account') return <Wallet size={20} strokeWidth={1.9} aria-hidden="true" />;
    return <FileSpreadsheet size={20} strokeWidth={1.9} aria-hidden="true" />;
  }, [singular]);

  const wizardIcon = useMemo(() => {
    if (singular === 'Member') return <Users size={20} strokeWidth={1.9} aria-hidden="true" />;
    if (singular === 'Account') return <Wallet size={20} strokeWidth={1.9} aria-hidden="true" />;
    return <FileSpreadsheet size={20} strokeWidth={1.9} aria-hidden="true" />;
  }, [singular]);

  const [viewMode, setViewMode] = useState<'list' | 'wizard'>('list');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [dragActive, setDragActive] = useState(false);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [showExtraFilters, setShowExtraFilters] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(columns));
  const [batches, setBatches] = useState<ImportBatchView[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [actionError, setActionError] = useState('');
  const [templateLoading, setTemplateLoading] = useState(false);

  const [uploadError, setUploadError] = useState('');
  const [parsedCsv, setParsedCsv] = useState<ParsedCsv | null>(null);
  const [fieldMapping, setFieldMapping] = useState<FieldMapping>(() => emptyMapping(schemaFields));
  const [mappingError, setMappingError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [localValidationRows, setLocalValidationRows] = useState<LocalPreviewRow[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailBatch, setDetailBatch] = useState<ImportBatchView | null>(null);
  const [detailBatchId, setDetailBatchId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [rowDrafts, setRowDrafts] = useState<Record<string, RowDraft>>({});
  const [rowMessages, setRowMessages] = useState<Record<string, string>>({});
  const [savingRows, setSavingRows] = useState<Set<string>>(() => new Set<string>());
  const [executing, setExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState('');
  const [executionError, setExecutionError] = useState('');

  const resetWizardState = useCallback((nextFields: readonly SchemaField[]) => {
    setWizardStep(1);
    setDragActive(false);
    setUploadError('');
    setParsedCsv(null);
    setFieldMapping(emptyMapping(nextFields));
    setMappingError('');
    setUploading(false);
    setLocalValidationRows(null);
    setDetailBatch(null);
    setDetailBatchId(null);
    setDetailError('');
    setRowDrafts({});
    setRowMessages({});
    setSavingRows(new Set<string>());
    setExecutionResult('');
    setExecutionError('');
  }, []);

  useEffect(() => {
    setVisibleColumns(new Set(columns));
  }, [columns]);

  useEffect(() => {
    setViewMode('list');
    setSearch('');
    setStatus('');
    setFromDate('');
    setToDate('');
    setShowExtraFilters(false);
    setActionError('');
    setDetailOpen(false);
    resetWizardState(schemaFields);
  }, [resetWizardState, schemaFields]);

  const loadBatches = useCallback(async () => {
    if (!isTransaction || !canView) {
      setBatches([]);
      return;
    }
    setListLoading(true);
    setListError('');
    try {
      setBatches(await listImportBatches({ status }));
    } catch (error) {
      setBatches([]);
      setListError(describeError(error, 'Import batches could not be loaded.'));
    } finally {
      setListLoading(false);
    }
  }, [canView, isTransaction, status]);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  const filteredBatches = useMemo(() => {
    if (!isTransaction) return [];
    const term = search.trim().toLowerCase();
    return batches.filter((batch) => {
      if (term) {
        const matched = [batch.reference, batch.fileName, batch.id, batch.status]
          .some((value) => value.toLowerCase().includes(term));
        if (!matched) return false;
      }
      const createdDate = batch.createdAt.slice(0, 10);
      if (fromDate && createdDate < fromDate) return false;
      if (toDate && createdDate > toDate) return false;
      return true;
    });
  }, [batches, fromDate, isTransaction, search, toDate]);

  const { page, pageSize, visibleRows, pagination } = usePagedRows(
    filteredBatches,
    `${singular} imports`,
    'batches',
  );

  const duplicateReferences = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of detailBatch?.rows ?? []) {
      const reference = row.sourceReference.trim();
      if (reference) counts.set(reference, (counts.get(reference) ?? 0) + 1);
    }
    return new Set([...counts].filter(([, count]) => count > 1).map(([reference]) => reference));
  }, [detailBatch]);

  const invalidCount = useMemo(() => {
    if (!detailBatch) return 0;
    const failedRows = detailBatch.rows.filter((row) => isInvalidStatus(row.status)).length;
    return Math.max(detailBatch.invalidRows, failedRows);
  }, [detailBatch]);

  const validCount = useMemo(() => {
    if (!detailBatch) return 0;
    const positiveRows = detailBatch.rows.filter((row) => isPositiveStatus(row.status)).length;
    return Math.max(detailBatch.validRows, positiveRows);
  }, [detailBatch]);

  const canExecute = Boolean(
    detailBatch
    && detailBatch.status === 'PREVIEW'
    && canExecutePermission
    && validCount > 0
    && invalidCount === 0
    && duplicateReferences.size === 0
    && savingRows.size === 0
    && !detailLoading
    && !executing,
  );

  const hasMissingRequiredFields = useMemo(
    () => schemaFields.some((field) => field.required && !fieldMapping[field.field]),
    [fieldMapping, schemaFields],
  );

  const localSummary = useMemo(() => {
    if (!localValidationRows) return { total: 0, valid: 0, invalid: 0 };
    const invalid = localValidationRows.filter((row) => row.errors.length > 0).length;
    return {
      total: localValidationRows.length,
      valid: localValidationRows.length - invalid,
      invalid,
    };
  }, [localValidationRows]);

  function openWizard() {
    setActionError('');
    setDetailOpen(false);
    resetWizardState(schemaFields);
    setViewMode('wizard');
  }

  function exitWizard() {
    setDetailOpen(false);
    resetWizardState(schemaFields);
    setViewMode('list');
  }

  function toggleColumn(column: string) {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) next.delete(column);
      else next.add(column);
      return next;
    });
  }

  async function handleDownloadTemplate() {
    setActionError('');
    if (singular === 'Member') {
      downloadCsv(
        'member-import-template.csv',
        MEMBER_FIELDS.map((field) => field.field),
        [['Amina Hassan', '+255712000111', 'amina@example.com', 'Female', '1992-05-14', '19920514-12345-00001-12', 'Dar es Salaam', 'INDIVIDUAL']],
      );
      notify.success({ title: 'Template downloaded', message: 'Saved member-import-template.csv.' });
      return;
    }
    if (singular === 'Account') {
      downloadCsv(
        'account-import-template.csv',
        ACCOUNT_FIELDS.map((field) => field.field),
        [['9532000001', 'SAVINGS', 'SAV-REG', '50000', 'TZS', '2026-01-15']],
      );
      notify.success({ title: 'Template downloaded', message: 'Saved account-import-template.csv.' });
      return;
    }
    setTemplateLoading(true);
    try {
      await downloadTransactionTemplate();
      notify.success({ title: 'Template downloaded', message: 'Saved transaction-import-template.csv.' });
    } catch (error) {
      const msg = describeError(error, 'The transaction template could not be downloaded.');
      setActionError(msg);
      notify.error({ title: 'Template download failed', message: msg });
    } finally {
      setTemplateLoading(false);
    }
  }

  async function processFile(file: File) {
    if (!/\.csv$/i.test(file.name)) {
      setUploadError('Choose a CSV (.csv) file.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadError('The file exceeds the maximum allowed size of 10MB.');
      return;
    }
    try {
      const text = await file.text();
      const records = parseCsv(text);
      const headers = (records[0] ?? []).map((header) => header.trim());
      const dataRows = records.slice(1).filter((row) => row.some((cell) => cell.trim().length > 0));
      if (!headers.length) {
        setUploadError('The CSV must include a header row.');
        return;
      }
      if (!dataRows.length) {
        setUploadError(`The CSV has no ${singular.toLowerCase()} rows.`);
        return;
      }
      setUploadError('');
      setParsedCsv({ fileName: file.name, headers, rows: dataRows });
      setFieldMapping(detectMapping(headers, schemaFields));
      setMappingError('');
      setLocalValidationRows(null);
    } catch {
      setUploadError('The CSV file could not be read.');
    }
  }

  async function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (!dragActive) setDragActive(true);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragActive(false);
  }

  async function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    await processFile(file);
  }

  async function handleValidateAndProceed() {
    if (!parsedCsv || uploading) return;
    const missing = schemaFields.filter((field) => field.required && !fieldMapping[field.field]);
    if (missing.length > 0) {
      setMappingError(`Map all required columns first: ${missing.map((field) => field.label).join(', ')}.`);
      return;
    }

    if (!isTransaction) {
      setMappingError('');
      const validated = validateLocalRows(parsedCsv.rows, schemaFields, fieldMapping, singular);
      setLocalValidationRows(validated);
      setWizardStep(3);
      return;
    }

    setUploading(true);
    setMappingError('');
    try {
      const canonical = buildCanonicalCsv(parsedCsv.rows, fieldMapping);
      const file = new File([canonical], parsedCsv.fileName, { type: 'text/csv' });
      const batch = await uploadTransactionImport(file);
      setDetailBatch(batch);
      setDetailBatchId(batch.id);
      setRowDrafts(reconcileDrafts(batch, {}));
      setRowMessages({});
      setExecutionResult('');
      setExecutionError('');
      setDetailError('');
      setWizardStep(3);
      notify.success({ title: 'CSV validated', message: `Batch ${batch.reference} loaded with ${batch.totalRows} rows.` });
      await loadBatches();
    } catch (error) {
      const msg = describeError(error, 'The CSV could not be uploaded.');
      setMappingError(msg);
      notify.error({ title: 'Upload failed', message: msg });
    } finally {
      setUploading(false);
    }
  }

  function downloadValidatedLocalCsv() {
    if (!localValidationRows) return;
    const validRows = localValidationRows.filter((row) => row.errors.length === 0);
    const headers = schemaFields.map((field) => field.field);
    const rows = validRows.map((row) => headers.map((header) => row.values[header] ?? ''));
    const stem = singular.toLowerCase();
    downloadCsv(`${stem}-validated-import.csv`, headers, rows);
    notify.success({ title: 'Validated CSV downloaded', message: `Saved ${stem}-validated-import.csv (${validRows.length} rows).` });
  }

  async function openBatch(id: string) {
    setDetailOpen(true);
    setDetailBatchId(id);
    setDetailLoading(true);
    setDetailError('');
    setDetailBatch(null);
    setRowDrafts({});
    setRowMessages({});
    setExecutionResult('');
    setExecutionError('');
    try {
      const batch = await getImportBatch(id);
      setDetailBatch(batch);
      setRowDrafts(reconcileDrafts(batch, {}));
    } catch (error) {
      setDetailError(isApiError(error) && error.code === 'forbidden'
        ? 'You do not have permission to view this import batch.'
        : describeError(error, 'The import batch could not be loaded.'));
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setDetailOpen(false);
    if (viewMode === 'list') {
      setDetailBatch(null);
      setDetailBatchId(null);
      setRowDrafts({});
      setRowMessages({});
      setDetailError('');
      setSavingRows(new Set<string>());
    }
  }

  function updateDraft(rowId: string, key: (typeof ROW_FIELDS)[number]['key'], value: string) {
    setRowDrafts((current) => {
      const draft = current[rowId] ?? makeRowDraft({
        id: rowId,
        rowNumber: 0,
        sourceReference: '',
        type: '',
        category: '',
        amountMinorUnits: 0,
        currency: '',
        debitLedgerCode: '',
        creditLedgerCode: '',
        valueDate: '',
        reference: '',
        narration: '',
        feeMinorUnits: 0,
        taxMinorUnits: 0,
        status: '',
        errors: [],
        transactionId: null,
      });
      return { ...current, [rowId]: { ...draft, [key]: value } };
    });
    setRowMessages((current) => {
      if (!current[rowId]) return current;
      const next = { ...current };
      delete next[rowId];
      return next;
    });
  }

  async function saveRow(row: ImportRowView) {
    if (detailBatch?.status !== 'PREVIEW') return;
    const batchId = detailBatch.id;
    const draft = rowDrafts[row.id] ?? makeRowDraft(row);
    setSavingRows((current) => new Set(current).add(row.id));
    setRowMessages((current) => {
      const next = { ...current };
      delete next[row.id];
      return next;
    });
    try {
      const updated = await updateImportRow(batchId, row.id, toRowUpdate(draft));
      setDetailBatch(updated);
      setRowDrafts((current) => reconcileDrafts(updated, current, new Set([row.id])));
      setRowMessages((current) => ({ ...current, [row.id]: 'Saved and revalidated by the server.' }));
      notify.success({ title: 'Row saved', message: `Row ${row.rowNumber} was saved and revalidated.` });
    } catch (error) {
      const msg = describeError(error, 'The row could not be saved.');
      setRowMessages((current) => ({
        ...current,
        [row.id]: msg,
      }));
      notify.error({ title: 'Row save failed', message: msg });
    } finally {
      setSavingRows((current) => {
        const next = new Set(current);
        next.delete(row.id);
        return next;
      });
    }
  }

  async function executeImport(fromWizard = false) {
    if (!detailBatch || !canExecute) return;
    const batchId = detailBatch.id;
    setExecuting(true);
    setExecutionError('');
    setExecutionResult('');
    try {
      const updated = await executeTransactionImport(batchId);
      setDetailBatch(updated);
      setRowDrafts(reconcileDrafts(updated, {}));
      try {
        const fresh = await getImportBatch(batchId);
        setDetailBatch(fresh);
        setRowDrafts(reconcileDrafts(fresh, {}));
      } catch (error) {
        setDetailError(describeError(error, 'The import batch could not be reloaded.'));
      }
      await loadBatches();
      setExecutionResult('Submitted for approval. No transactions were posted.');
      notify.success({ title: 'Import submitted', message: `Batch ${updated.reference} submitted for approval.` });
      if (fromWizard) {
        setWizardStep(4);
      }
    } catch (error) {
      const msg = describeError(error, 'The import could not be submitted.');
      setExecutionError(msg);
      notify.error({ title: 'Import submission failed', message: msg });
    } finally {
      setExecuting(false);
    }
  }

  function renderBatchValidationBody(): ReactNode {
    return (
      <>
        {detailLoading && <p className="import-state-message" role="status">Loading import batch…</p>}
        {detailError && <ErrorState message={detailError} onRetry={detailBatchId ? () => void openBatch(detailBatchId) : undefined} />}
        {executionResult && <p className="import-result import-result-success" role="status">{executionResult}</p>}
        {executionError && <p className="import-result import-result-error" role="alert">{executionError}</p>}
        {detailBatch && (
          <>
            <div className="import-detail-summary">
              <div><span>Reference</span><strong>{detailBatch.reference}</strong></div>
              <div><span>File</span><strong title={detailBatch.fileName}>{detailBatch.fileName}</strong></div>
              <div><span>Status</span>{renderStatusPill(detailBatch.status)}</div>
              <div><span>Total rows</span><strong>{detailBatch.totalRows}</strong></div>
              <div><span>Valid rows</span><strong>{detailBatch.validRows}</strong></div>
              <div><span>Invalid rows</span><strong>{detailBatch.invalidRows}</strong></div>
              <div><span>Imported rows</span><strong>{detailBatch.importedRows}</strong></div>
              <div><span>Created</span><strong>{detailBatch.createdAt}</strong></div>
            </div>
            {detailBatch.errors.length > 0 && (
              <ul className="import-batch-errors" aria-label="Batch errors">
                {detailBatch.errors.map((error) => <li key={error}><AlertCircle size={15} aria-hidden="true" />{error}</li>)}
              </ul>
            )}
            <div className="import-row-list">
              {detailBatch.rows.map((row) => {
                const draft = rowDrafts[row.id] ?? makeRowDraft(row);
                const editable = detailBatch.status === 'PREVIEW';
                const duplicate = duplicateReferences.has(row.sourceReference.trim());
                const saving = savingRows.has(row.id);
                return (
                  <article className="import-row-card" key={row.id}>
                    <header className="import-row-card-heading">
                      <strong>Row {row.rowNumber}</strong>
                      {renderStatusPill(row.status)}
                      {duplicate && <span className="loan-status-pill is-rejected">Duplicate source reference</span>}
                    </header>
                    <div className="import-row-editor">
                      {ROW_FIELDS.map((field) => (
                        <label key={field.key} className="import-row-field">
                          <span>{field.label}</span>
                          <input
                            className="import-edit-input"
                            type={['amountMinorUnits', 'feeMinorUnits', 'taxMinorUnits'].includes(field.key) ? 'number' : 'text'}
                            min={field.key === 'amountMinorUnits' ? '1' : ['feeMinorUnits', 'taxMinorUnits'].includes(field.key) ? '0' : undefined}
                            step={['amountMinorUnits', 'feeMinorUnits', 'taxMinorUnits'].includes(field.key) ? '1' : undefined}
                            value={draft[field.key]}
                            disabled={!editable || saving}
                            aria-label={`${field.label} for row ${row.rowNumber}`}
                            onChange={(event) => updateDraft(row.id, field.key, event.target.value)}
                          />
                        </label>
                      ))}
                    </div>
                    {row.errors.length > 0 && (
                      <ul className="import-row-errors" aria-label={`Errors for row ${row.rowNumber}`}>
                        {row.errors.map((error) => <li key={error}>{error}</li>)}
                      </ul>
                    )}
                    <footer className="import-row-card-footer">
                      {rowMessages[row.id] && (
                        <span
                          className={rowMessages[row.id].includes('revalidated') ? 'import-row-message' : 'import-row-message is-error'}
                          role={rowMessages[row.id].includes('revalidated') ? 'status' : 'alert'}
                        >
                          {rowMessages[row.id]}
                        </span>
                      )}
                      {editable && (
                        <ActionButton
                          type="button"
                          icon={<Save size={14} />}
                          className="button-secondary"
                          disabled={saving || !isDraftDirty(row, draft) || detailBatch.status !== 'PREVIEW'}
                          onClick={() => void saveRow(row)}
                        >
                          {saving ? 'Saving…' : 'Save row'}
                        </ActionButton>
                      )}
                    </footer>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </>
    );
  }

  let listEmptyContent: ReactNode = null;
  if (!isTransaction) {
    listEmptyContent = (
      <div className="client-empty-state import-empty-box">
        <Inbox size={36} strokeWidth={1.5} aria-hidden="true" />
        <p className="import-empty-title">No data available</p>
        <p className="import-empty-subtitle">Upload a CSV file or download the template above to validate records locally.</p>
      </div>
    );
  } else if (!canView) {
    listEmptyContent = (
      <div className="client-empty-state import-empty-box">
        <Inbox size={36} strokeWidth={1.5} aria-hidden="true" />
        <p className="import-empty-title">You do not have permission to view imports.</p>
      </div>
    );
  } else if (listLoading) {
    listEmptyContent = (
      <div className="client-empty-state import-empty-box">
        <p className="import-empty-title">Loading import batches…</p>
      </div>
    );
  } else if (listError) {
    listEmptyContent = <ErrorState message={listError} onRetry={() => void loadBatches()} />;
  } else if (filteredBatches.length === 0) {
    listEmptyContent = (
      <div className="client-empty-state import-empty-box">
        <Inbox size={36} strokeWidth={1.5} aria-hidden="true" />
        <p className="import-empty-title">No data available</p>
        <p className="import-empty-subtitle">Upload a CSV file or download the template above to get started.</p>
      </div>
    );
  }

  const batchDetailModal = (
    <DialogShell
      className="import-detail-modal"
      title={`Import batch${detailBatch ? ` ${detailBatch.reference}` : ''}`}
      open={detailOpen}
      onClose={closeDetail}
      footer={(
        <>
          <ActionButton type="button" icon={<X size={14} />} className="button-secondary" onClick={closeDetail}>Close</ActionButton>
          <div className="import-detail-footer-right">
            <span className="import-execution-status" role="status">Remaining invalid rows: {invalidCount}</span>
            {duplicateReferences.size > 0 && <span className="import-execution-status">Duplicate source references must be corrected.</span>}
            {!canExecutePermission && <span className="import-execution-status">Requires import execute permission.</span>}
            <ActionButton
              type="button"
              icon={<Play size={14} />}
              className="button-primary"
              disabled={!canExecute}
              title={!canExecutePermission ? 'Requires import execute permission' : undefined}
              onClick={() => void executeImport(false)}
            >
              {executing ? 'Submitting…' : 'Execute import'}
            </ActionButton>
          </div>
        </>
      )}
    >
      {renderBatchValidationBody()}
    </DialogShell>
  );

  if (viewMode === 'wizard') {
    const previewSlice = localValidationRows?.slice(0, MAX_LOCAL_PREVIEW_ROWS) ?? [];
    const hiddenPreviewCount = Math.max(0, (localValidationRows?.length ?? 0) - previewSlice.length);

    return (
      <>
        <section className="shell-panel import-wizard-card" aria-label={`${title} import wizard`}>
          <header className="import-wizard-header">
            <div className="import-wizard-title-group">
              <span className="loans-title-icon">{wizardIcon}</span>
              <div>
                <h1>{title}s</h1>
                <p className="import-wizard-subtitle">{description}</p>
              </div>
            </div>
            <ActionButton
              type="button"
              icon={<ArrowLeft size={15} />}
              className="import-back-btn"
              onClick={exitWizard}
            >
              Back to {title} Import
            </ActionButton>
          </header>

          <ol className="import-stepper" aria-label="Import progress">
            {WIZARD_STEPS.map((step) => {
              const isActive = wizardStep === step.number;
              const isDone = wizardStep > step.number;
              const stepClass = `import-step${isActive ? ' is-active' : ''}${isDone ? ' is-done' : ''}`;
              return (
                <li key={step.number} className={stepClass} aria-current={isActive ? 'step' : undefined}>
                  <span className="import-step-circle">
                    {isDone ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : step.number}
                  </span>
                  <span className="import-step-label">{step.label}</span>
                </li>
              );
            })}
          </ol>

          <div className="import-wizard-body">
            {wizardStep === 1 && (
              <>
                <section
                  className={`import-dropzone-panel${dragActive ? ' is-dragging' : ''}`}
                  aria-label="Upload CSV file"
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={(event) => void handleDrop(event)}
                >
                  <CloudUpload size={44} strokeWidth={1.6} className="import-cloud-icon" aria-hidden="true" />
                  <h2>Upload Your File</h2>
                  <p className="import-dropzone-subtitle">Select a CSV file to import</p>
                  <input
                    ref={fileInputRef}
                    id="import-wizard-file"
                    type="file"
                    accept=".csv,text/csv"
                    className="import-file-input"
                    aria-label={`Choose ${singular.toLowerCase()} CSV file`}
                    onChange={(event) => void onFileSelected(event)}
                  />
                  <ActionButton
                    type="button"
                    icon={<Upload size={16} />}
                    className="button-primary import-choose-file-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Choose File
                  </ActionButton>
                  {parsedCsv && (
                    <div className="import-selected-file-pill" role="status">
                      <FileSpreadsheet size={16} aria-hidden="true" />
                      <span className="import-selected-file-name" title={parsedCsv.fileName}>{parsedCsv.fileName}</span>
                      <span className="import-selected-file-count">{parsedCsv.rows.length} rows ready</span>
                      <button
                        type="button"
                        className="import-selected-file-remove"
                        aria-label="Remove selected file"
                        onClick={() => {
                          setParsedCsv(null);
                          setFieldMapping(emptyMapping(schemaFields));
                          setUploadError('');
                          setLocalValidationRows(null);
                        }}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <p className="import-format-hint">Supported format: CSV (.csv). Maximum file size: 10MB.</p>
                  <button
                    type="button"
                    className="import-template-link"
                    onClick={() => void handleDownloadTemplate()}
                  >
                    Download {singular.toLowerCase()} template
                  </button>
                  {uploadError && <p className="import-inline-error" role="alert">{uploadError}</p>}
                </section>
                <footer className="import-wizard-footer is-end">
                  <button
                    type="button"
                    className="import-wizard-next-btn"
                    disabled={!parsedCsv}
                    onClick={() => setWizardStep(2)}
                  >
                    Next <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </footer>
              </>
            )}

            {wizardStep === 2 && parsedCsv && (
              <>
                <div className="import-mapping-summary">
                  <FileSpreadsheet size={16} aria-hidden="true" />
                  <strong title={parsedCsv.fileName}>{parsedCsv.fileName}</strong>
                  <span>{parsedCsv.headers.length} columns detected</span>
                  <span>{parsedCsv.rows.length} data rows</span>
                </div>
                <div className="import-mapping-grid">
                  {schemaFields.map((field) => (
                    <PopupSelect
                      key={field.field}
                      ariaLabel={`Source column for ${field.label}`}
                      label={`${field.label}${field.required ? ' *' : ''}`}
                      value={fieldMapping[field.field] ?? ''}
                      options={[
                        { value: '', label: 'Not mapped' },
                        ...parsedCsv.headers.map((header, index) => ({
                          value: String(index),
                          label: `${index + 1}: ${header || '(blank header)'}`,
                        })),
                      ]}
                      onChange={(value) => {
                        setFieldMapping((current) => ({ ...current, [field.field]: value }));
                        setMappingError('');
                      }}
                    />
                  ))}
                </div>
                {mappingError && <p className="import-inline-error" role="alert">{mappingError}</p>}
                <footer className="import-wizard-footer">
                  <button
                    type="button"
                    className="import-wizard-secondary-btn"
                    disabled={uploading}
                    onClick={() => setWizardStep(1)}
                  >
                    <ChevronLeft size={15} aria-hidden="true" /> Back
                  </button>
                  <button
                    type="button"
                    className="import-wizard-next-btn"
                    disabled={uploading || hasMissingRequiredFields}
                    onClick={() => void handleValidateAndProceed()}
                  >
                    {uploading ? 'Validating…' : 'Next'}
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </footer>
              </>
            )}

            {wizardStep === 3 && isTransaction && (
              <>
                {renderBatchValidationBody()}
                <footer className="import-wizard-footer">
                  <button
                    type="button"
                    className="import-wizard-secondary-btn"
                    disabled={executing}
                    onClick={exitWizard}
                  >
                    Back to list
                  </button>
                  <div className="import-detail-footer-right">
                    <span className="import-execution-status" role="status">Remaining invalid rows: {invalidCount}</span>
                    {duplicateReferences.size > 0 && (
                      <span className="import-execution-status">Duplicate source references must be corrected.</span>
                    )}
                    {!canExecutePermission && (
                      <span className="import-execution-status">Requires import execute permission.</span>
                    )}
                    <button
                      type="button"
                      className="import-wizard-next-btn"
                      disabled={!canExecute}
                      title={!canExecutePermission ? 'Requires import execute permission' : undefined}
                      onClick={() => void executeImport(true)}
                    >
                      <Play size={14} aria-hidden="true" />
                      {executing ? 'Submitting…' : 'Execute Import'}
                    </button>
                  </div>
                </footer>
              </>
            )}

            {wizardStep === 3 && !isTransaction && localValidationRows && (
              <>
                <div className="import-detail-summary">
                  <div><span>File</span><strong title={parsedCsv?.fileName}>{parsedCsv?.fileName ?? '—'}</strong></div>
                  <div><span>Total rows</span><strong>{localSummary.total}</strong></div>
                  <div><span>Valid rows</span><strong>{localSummary.valid}</strong></div>
                  <div><span>Invalid rows</span><strong>{localSummary.invalid}</strong></div>
                </div>
                <div className="import-info-banner" role="note">
                  <Info size={16} aria-hidden="true" />
                  <span>
                    {title} bulk server execution is not yet enabled on the backend API. Only Transaction batch execution
                    is live. You can review the client-side validation preview below and download the validated CSV.
                  </span>
                </div>
                <div className="loan-applications-table-wrap import-local-table-wrap">
                  <table className="loan-applications-table import-batch-table">
                    <thead>
                      <tr>
                        <th scope="col" className="ui-serial-number">Row</th>
                        <th scope="col">Status</th>
                        {schemaFields.slice(0, 4).map((field) => (
                          <th scope="col" key={field.field}>{field.label}</th>
                        ))}
                        <th scope="col">Validation notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewSlice.map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="ui-serial-number">{row.rowNumber}</td>
                          <td>
                            <span className={row.errors.length === 0 ? 'loan-status-pill is-active' : 'loan-status-pill is-rejected'}>
                              {row.errors.length === 0 ? 'Valid' : 'Invalid'}
                            </span>
                          </td>
                          {schemaFields.slice(0, 4).map((field) => (
                            <td key={field.field}>{row.values[field.field] || '—'}</td>
                          ))}
                          <td>{row.errors.length > 0 ? row.errors.join(' ') : 'Ready'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {hiddenPreviewCount > 0 && (
                    <p className="import-preview-note">
                      Showing first {MAX_LOCAL_PREVIEW_ROWS} of {localValidationRows.length} rows.
                    </p>
                  )}
                </div>
                <footer className="import-wizard-footer">
                  <button
                    type="button"
                    className="import-wizard-secondary-btn"
                    onClick={() => setWizardStep(2)}
                  >
                    <ChevronLeft size={15} aria-hidden="true" /> Back to mapping
                  </button>
                  <div className="import-detail-footer-right">
                    <button
                      type="button"
                      className="import-wizard-secondary-btn"
                      disabled={localSummary.valid === 0}
                      onClick={downloadValidatedLocalCsv}
                    >
                      <Download size={14} aria-hidden="true" /> Download Validated CSV
                    </button>
                    <button
                      type="button"
                      className="import-wizard-next-btn"
                      onClick={exitWizard}
                    >
                      Done
                    </button>
                  </div>
                </footer>
              </>
            )}

            {wizardStep === 4 && (
              <div className="import-result-card">
                <CheckCircle2 size={46} strokeWidth={1.6} className="import-result-icon" aria-hidden="true" />
                <h2>Import Submitted</h2>
                <p className="import-result-copy">
                  Submitted for approval. Transactions are queued in the maker-checker approval workflow.
                </p>
                {detailBatch && (
                  <div className="import-result-metrics">
                    <div><span>Reference</span><strong>{detailBatch.reference}</strong></div>
                    <div><span>Status</span>{renderStatusPill(detailBatch.status)}</div>
                    <div><span>Total</span><strong>{detailBatch.totalRows}</strong></div>
                    <div><span>Valid</span><strong>{detailBatch.validRows}</strong></div>
                    <div><span>Imported</span><strong>{detailBatch.importedRows}</strong></div>
                  </div>
                )}
                <div className="import-result-actions">
                  {detailBatch && (
                    <button
                      type="button"
                      className="import-wizard-secondary-btn"
                      onClick={() => setDetailOpen(true)}
                    >
                      View Batch Details
                    </button>
                  )}
                  <button
                    type="button"
                    className="import-wizard-secondary-btn"
                    onClick={() => resetWizardState(schemaFields)}
                  >
                    Start Another Import
                  </button>
                  <button
                    type="button"
                    className="import-wizard-next-btn"
                    onClick={exitWizard}
                  >
                    Back to {title} Import
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
        {batchDetailModal}
      </>
    );
  }

  return (
    <>
      <div className="shell-heading loans-page-heading import-page-heading">
        <div className="import-heading-title">
          <span className="loans-title-icon">{listIcon}</span>
          <div>
            <h1>{title} Import</h1>
          </div>
        </div>
        <div className="accounts-heading-actions">
          <ActionButton
            type="button"
            icon={<Upload size={15} />}
            className="accounts-outline-action"
            disabled={isTransaction && !canCreate}
            title={isTransaction && !canCreate ? 'Requires import create permission' : undefined}
            onClick={openWizard}
          >
            Upload {singular}
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Download size={15} />}
            className="accounts-outline-action"
            disabled={isTransaction && (templateLoading || !canView)}
            title={isTransaction && !canView ? 'Requires import view permission' : undefined}
            onClick={() => void handleDownloadTemplate()}
          >
            {singular} Template
          </ActionButton>
          {isTransaction && (
            <ActionButton
              type="button"
              icon={<RefreshCw size={15} />}
              className="accounts-outline-action"
              disabled={listLoading || !canView}
              onClick={() => void loadBatches()}
            >
              Refresh
            </ActionButton>
          )}
        </div>
      </div>

      <section className="shell-panel import-panel" aria-label={`${title} Import`}>
        {actionError && <p className="import-inline-error" role="alert">{actionError}</p>}
        <div className="import-toolbar">
          <label className="import-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              name={`search-${singular.toLowerCase().replace(/\s+/g, '-')}-imports`}
              aria-label={`Search ${singular.toLowerCase()} imports`}
              value={search}
              placeholder={`Search ${singular.toLowerCase()} imports`}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="import-status-select">
            <PopupSelect
              ariaLabel="Import status filter"
              label="Status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={setStatus}
              floatingMenu
            />
          </div>
          <button
            type="button"
            className="savings-add-filters-btn"
            aria-expanded={showExtraFilters}
            onClick={() => setShowExtraFilters((open) => !open)}
          >
            <Plus size={14} aria-hidden="true" />
            <span>Add Filters</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          <div className="import-toolbar-right">
            <button
              type="button"
              className="import-clear-btn"
              onClick={() => {
                setSearch('');
                setStatus('');
                setFromDate('');
                setToDate('');
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Clear filters</span>
            </button>
            <button
              type="button"
              className="accounts-columns-toggle"
              onClick={() => setShowColumns((open) => !open)}
              aria-label="Show or hide columns"
              title="Columns"
              aria-expanded={showColumns}
              aria-controls="import-columns"
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {showExtraFilters && (
          <div className="import-extra-filters">
            <label className="import-date-filter">
              <span>From Date</span>
              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </label>
            <label className="import-date-filter">
              <span>To Date</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
              />
            </label>
          </div>
        )}

        <ColumnVisibilityMenu open={showColumns} id="import-columns">
          {columns.map((column) => (
            <label key={column} className="clients-column-option">
              <input
                type="checkbox"
                checked={visibleColumns.has(column)}
                onChange={() => toggleColumn(column)}
              />
              {column}
            </label>
          ))}
        </ColumnVisibilityMenu>

        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table import-batch-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {columns.map((column) => visibleColumns.has(column) && <th scope="col" key={column}>{column}</th>)}
              </tr>
            </thead>
            {!listEmptyContent && (
              <tbody>
                {visibleRows.map((batch, index) => (
                  <tr
                    key={batch.id}
                    tabIndex={0}
                    aria-label={`Open import batch ${batch.reference}`}
                    onClick={() => void openBatch(batch.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        void openBatch(batch.id);
                      }
                    }}
                  >
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    {columns.map((column) => visibleColumns.has(column) && (
                      <td key={column}>
                        {column === 'Actions' ? (
                          <button
                            type="button"
                            className="import-row-action"
                            aria-label={`Open import batch ${batch.reference}`}
                            title="Open batch"
                            onClick={(event) => {
                              event.stopPropagation();
                              void openBatch(batch.id);
                            }}
                          >
                            <MoreVertical size={16} aria-hidden="true" />
                          </button>
                        ) : (
                          renderBatchCell(batch, column)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>
        {listEmptyContent && (
          <div className="import-empty-wrap">
            {listEmptyContent}
          </div>
        )}
        {pagination}
      </section>

      {batchDetailModal}
    </>
  );
}
