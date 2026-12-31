import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  Download,
  MoreVertical,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  TableColumnsSplit,
  Upload,
  X,
} from 'lucide-react';
import { isApiError } from '../api/client';
import {
  downloadTransactionTemplate,
  getImportBatch,
  listImportBatches,
  updateImportRow,
  uploadTransactionImport,
  executeTransactionImport,
  type ImportBatchView,
  type ImportRowUpdate,
  type ImportRowView,
} from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DialogShell } from '../ui/DialogShell';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { ErrorState } from '../ui/States';
import '../accounts/loan-applications.css';
import './import-workspace.css';

type Props = { title: string; singular: string; description: string; columns: readonly string[] };

const CANONICAL_FIELDS = [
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

type CanonicalField = (typeof CANONICAL_FIELDS)[number]['field'];
type FieldMapping = Record<CanonicalField, string>;
type ParsedCsv = { fileName: string; headers: string[]; rows: string[][] };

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

function emptyMapping(): FieldMapping {
  return CANONICAL_FIELDS.reduce((mapping, field) => {
    mapping[field.field] = '';
    return mapping;
  }, {} as FieldMapping);
}

function detectMapping(headers: readonly string[]): FieldMapping {
  return CANONICAL_FIELDS.reduce((mapping, field) => {
    const index = headers.findIndex((header) => header.trim().toLowerCase() === field.field.toLowerCase());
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
  const lines = [CANONICAL_FIELDS.map((field) => quoteCsv(field.field)).join(',')];
  for (const row of rows) {
    const values = CANONICAL_FIELDS.map((field) => {
      const selected = mapping[field.field];
      if (!selected) return field.field === 'FeeMinorUnits' || field.field === 'TaxMinorUnits' ? '0' : '';
      return row[Number(selected)] ?? '';
    });
    lines.push(values.map(quoteCsv).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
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

function statusClass(status: string): string {
  if (isInvalidStatus(status)) return ' is-invalid';
  if (isPositiveStatus(status)) return ' is-valid';
  return '';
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
      return <span className={`import-status${statusClass(batch.status)}`}>{batch.status.replaceAll('_', ' ')}</span>;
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

export function ImportWorkspace({ title, singular, columns }: Props) {
  const { can } = useAuth();
  const isTransaction = singular === 'Transaction';
  const canView = can('imports.view');
  const canCreate = can('imports.create');
  const canExecutePermission = can('imports.execute');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(columns));
  const [batches, setBatches] = useState<ImportBatchView[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [actionError, setActionError] = useState('');
  const [templateLoading, setTemplateLoading] = useState(false);

  const [showUpload, setShowUpload] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showMapping, setShowMapping] = useState(false);
  const [parsedCsv, setParsedCsv] = useState<ParsedCsv | null>(null);
  const [fieldMapping, setFieldMapping] = useState<FieldMapping>(emptyMapping);
  const [mappingError, setMappingError] = useState('');
  const [uploading, setUploading] = useState(false);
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
    if (!term) return batches;
    return batches.filter((batch) => [batch.reference, batch.fileName, batch.id, batch.status]
      .some((value) => value.toLowerCase().includes(term)));
  }, [batches, isTransaction, search]);

  const { page, pageSize, visibleRows, pagination } = usePagedRows(
    filteredBatches,
    `${singular} imports`,
    'batches',
  );
  const visibleCount = columns.filter((column) => visibleColumns.has(column)).length;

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

  function toggleColumn(column: string) {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  async function downloadTemplate() {
    setActionError('');
    setTemplateLoading(true);
    try {
      await downloadTransactionTemplate();
    } catch (error) {
      setActionError(describeError(error, 'The transaction template could not be downloaded.'));
    } finally {
      setTemplateLoading(false);
    }
  }

  async function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      setUploadError('Choose a CSV file.');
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
        setUploadError('The CSV has no transaction rows.');
        return;
      }
      setUploadError('');
      setParsedCsv({ fileName: file.name, headers, rows: dataRows });
      setFieldMapping(detectMapping(headers));
      setMappingError('');
      setShowUpload(false);
      setShowMapping(true);
    } catch {
      setUploadError('The CSV file could not be read.');
    }
  }

  function closeMapping() {
    setShowMapping(false);
    setParsedCsv(null);
    setFieldMapping(emptyMapping());
    setMappingError('');
  }

  async function uploadMappedCsv() {
    if (!parsedCsv || uploading) return;
    const missing = CANONICAL_FIELDS.filter((field) => field.required && !fieldMapping[field.field]);
    if (missing.length > 0) {
      setMappingError(`Map all required columns first: ${missing.map((field) => field.label).join(', ')}.`);
      return;
    }
    setUploading(true);
    setMappingError('');
    try {
      const canonical = buildCanonicalCsv(parsedCsv.rows, fieldMapping);
      const file = new File([canonical], parsedCsv.fileName, { type: 'text/csv' });
      const batch = await uploadTransactionImport(file);
      setDetailBatch(batch);
      setRowDrafts(reconcileDrafts(batch, {}));
      setRowMessages({});
      setExecutionResult('');
      setExecutionError('');
      setDetailError('');
      setDetailOpen(true);
      setShowMapping(false);
      setParsedCsv(null);
      setFieldMapping(emptyMapping());
      await loadBatches();
    } catch (error) {
      setMappingError(describeError(error, 'The CSV could not be uploaded.'));
    } finally {
      setUploading(false);
    }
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
    setDetailBatch(null);
    setDetailBatchId(null);
    setRowDrafts({});
    setRowMessages({});
    setDetailError('');
    setSavingRows(new Set<string>());
  }

  function updateDraft(rowId: string, key: (typeof ROW_FIELDS)[number]['key'], value: string) {
    setRowDrafts((current) => {
      const draft = current[rowId] ?? makeRowDraft({ id: rowId, rowNumber: 0, sourceReference: '', type: '', category: '', amountMinorUnits: 0, currency: '', debitLedgerCode: '', creditLedgerCode: '', valueDate: '', reference: '', narration: '', feeMinorUnits: 0, taxMinorUnits: 0, status: '', errors: [], transactionId: null });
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
    } catch (error) {
      setRowMessages((current) => ({
        ...current,
        [row.id]: describeError(error, 'The row could not be saved.'),
      }));
    } finally {
      setSavingRows((current) => {
        const next = new Set(current);
        next.delete(row.id);
        return next;
      });
    }
  }

  async function executeImport() {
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
    } catch (error) {
      setExecutionError(describeError(error, 'The import could not be submitted.'));
    } finally {
      setExecuting(false);
    }
  }

  let listState: ReactNode = null;
  if (!isTransaction) {
    listState = 'No import batches to display.';
  } else if (!canView) {
    listState = 'You do not have permission to view imports.';
  } else if (listLoading) {
    listState = 'Loading import batches…';
  } else if (listError) {
    listState = <ErrorState message={listError} onRetry={() => void loadBatches()} />;
  } else if (filteredBatches.length === 0) {
    listState = 'No import batches found.';
  }

  return <>
    <div className="shell-heading"><div><h1>{title} import</h1></div></div>
    <section className="shell-panel" aria-label={`${title} import`}>
      {isTransaction && (
        <div className="shell-panel-header">
          <div className="panel-actions">
            <ActionButton type="button" icon={<Upload />} className="button-primary" disabled={!canCreate} title={!canCreate ? 'Requires import create permission' : undefined} onClick={() => { setUploadError(''); setShowUpload(true); }}>Upload transaction</ActionButton>
            <ActionButton type="button" icon={<Download />} className="button-secondary" disabled={templateLoading || !canView} title={!canView ? 'Requires import view permission' : undefined} onClick={() => void downloadTemplate()}>Transaction template</ActionButton>
            <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" disabled={listLoading || !canView} onClick={() => void loadBatches()}>Refresh</ActionButton>
          </div>
        </div>
      )}
      {actionError && <p className="import-inline-error" role="alert">{actionError}</p>}
      <div className="clients-filters accounts-list-filters import-list-filters accounts-compact-filters">
        <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name={`search-${singular.toLowerCase().replace(/\s+/g, '-')}-imports`} aria-label={`Search ${singular.toLowerCase()} imports`} value={search} placeholder={`Search ${singular.toLowerCase()} imports`} onChange={(event) => setSearch(event.target.value)} /></span></label>
        <PopupSelect ariaLabel="Import status filter" label="Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} floatingMenu />
        <div className="accounts-filter-actions">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setStatus(''); }}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumns((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumns} aria-controls="import-columns"><TableColumnsSplit size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <ColumnVisibilityMenu open={showColumns} id="import-columns">{columns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}</ColumnVisibilityMenu>
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table import-batch-table">
          <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{columns.map((column) => visibleColumns.has(column) && <th scope="col" key={column}>{column}</th>)}</tr></thead>
          <tbody>
            {listState ? (
              <tr><td colSpan={visibleCount + 1} className="import-empty-state">{listState}</td></tr>
            ) : visibleRows.map((batch, index) => (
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
                        onClick={(event) => { event.stopPropagation(); void openBatch(batch.id); }}
                      ><MoreVertical size={16} aria-hidden="true" /></button>
                    ) : renderBatchCell(batch, column)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {pagination}
      </div>
    </section>

    <DialogShell className="import-upload-modal" title="Upload transaction CSV" open={showUpload} onClose={() => setShowUpload(false)} footer={<ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowUpload(false)}>Cancel</ActionButton>}>
      <form className="import-upload-form" onSubmit={(event) => event.preventDefault()}>
        <div className="import-file-field">
          <label htmlFor="transaction-import-file">CSV file</label>
          <div className="import-file-control">
            <input
              ref={fileInputRef}
              id="transaction-import-file"
              type="file"
              accept=".csv,text/csv"
              className="import-file-input"
              aria-label="Choose transaction CSV file"
              onChange={(event) => void onFileSelected(event)}
            />
            <ActionButton type="button" icon={<Upload />} className="button-secondary" onClick={() => fileInputRef.current?.click()}>Choose CSV file</ActionButton>
          </div>
        </div>
        {uploadError && <p className="import-inline-error" role="alert">{uploadError}</p>}
      </form>
    </DialogShell>

    <DialogShell className="import-mapping-modal" title="Map CSV columns" open={showMapping} onClose={closeMapping} footer={<>
      <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeMapping}>Cancel</ActionButton>
      <ActionButton type="button" icon={<Upload />} className="button-primary" disabled={uploading || CANONICAL_FIELDS.some((field) => field.required && !fieldMapping[field.field])} onClick={() => void uploadMappedCsv()}>{uploading ? 'Uploading…' : 'Upload CSV'}</ActionButton>
    </>}>
      {parsedCsv && <>
        <p className="import-mapping-file" title={parsedCsv.fileName}>{parsedCsv.fileName}</p>
        <div className="import-mapping-grid">
          {CANONICAL_FIELDS.map((field) => (
            <PopupSelect
              key={field.field}
              ariaLabel={`Source column for ${field.label}`}
              label={`${field.label}${field.required ? ' *' : ''}`}
              value={fieldMapping[field.field]}
              options={[
                { value: '', label: 'Not mapped' },
                ...parsedCsv.headers.map((header, index) => ({ value: String(index), label: `${index + 1}: ${header || '(blank header)'}` })),
              ]}
              onChange={(value) => {
                setFieldMapping((current) => ({ ...current, [field.field]: value }));
                setMappingError('');
              }}
            />
          ))}
        </div>
        {mappingError && <p className="import-inline-error" role="alert">{mappingError}</p>}
      </>}
    </DialogShell>

    <DialogShell className="import-detail-modal" title={`Import batch${detailBatch ? ` ${detailBatch.reference}` : ''}`} open={detailOpen} onClose={closeDetail} footer={<>
      <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeDetail}>Close</ActionButton>
      <div className="import-detail-footer-right">
        <span className="import-execution-status" role="status">Remaining invalid rows: {invalidCount}</span>
        {duplicateReferences.size > 0 && <span className="import-execution-status">Duplicate source references must be corrected.</span>}
        {!canExecutePermission && <span className="import-execution-status">Requires import execute permission.</span>}
        <ActionButton type="button" icon={<Play />} className="button-primary" disabled={!canExecute} title={!canExecutePermission ? 'Requires import execute permission' : undefined} onClick={() => void executeImport()}>{executing ? 'Submitting…' : 'Execute import'}</ActionButton>
      </div>
    </>}>
      {detailLoading && <p className="import-state-message" role="status">Loading import batch…</p>}
      {detailError && <ErrorState message={detailError} onRetry={detailBatchId ? () => void openBatch(detailBatchId) : undefined} />}
      {executionResult && <p className="import-result import-result-success" role="status">{executionResult}</p>}
      {executionError && <p className="import-result import-result-error" role="alert">{executionError}</p>}
      {detailBatch && <>
        <div className="import-detail-summary">
          <div><span>Reference</span><strong>{detailBatch.reference}</strong></div>
          <div><span>File</span><strong title={detailBatch.fileName}>{detailBatch.fileName}</strong></div>
          <div><span>Status</span><strong className={`import-status${statusClass(detailBatch.status)}`}>{detailBatch.status.replaceAll('_', ' ')}</strong></div>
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
                  <span className={`import-status${statusClass(row.status)}`}>{row.status.replaceAll('_', ' ')}</span>
                  {duplicate && <span className="import-status is-duplicate">Duplicate source reference</span>}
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
                  {rowMessages[row.id] && <span className={rowMessages[row.id].includes('revalidated') ? 'import-row-message' : 'import-row-message is-error'} role={rowMessages[row.id].includes('revalidated') ? 'status' : 'alert'}>{rowMessages[row.id]}</span>}
                  {editable && (
                    <ActionButton
                      type="button"
                      icon={<Save />}
                      className="button-secondary"
                      disabled={saving || !isDraftDirty(row, draft) || detailBatch.status !== 'PREVIEW'}
                      onClick={() => void saveRow(row)}
                    >{saving ? 'Saving…' : 'Save row'}</ActionButton>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      </>}
    </DialogShell>
  </>;
}
