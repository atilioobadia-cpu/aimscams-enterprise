import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  Download,
  Inbox,
  List,
  Save,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DialogShell } from '../ui/DialogShell';
import { downloadCsv, downloadExcel } from '../ui/download';
import { downloadPdf } from '../ui/downloadPdf';
import { notify } from '../ui/notify';
import { useAuth } from '../session/AuthProvider';
import { DEFAULT_SNAPSHOT_TTL_MS, MSP_SNAPSHOT_PREFIX, scopedStoragePrefix } from '../session/localCache';
import './loan-applications.css';
import './reports.css';

const currentYear = new Date().getFullYear();

export const MSP_YEAR_OPTIONS: readonly string[] = Array.from(
  { length: 5 },
  (_, index) => String(currentYear - 3 + index),
);

type SavedMspSnapshot = {
  id: string;
  code: string;
  title: string;
  periodLabel: string;
  savedAt: string;
  expiresAt?: number;
  headers: string[];
  rows: string[][];
};

type MspReportShellProps = {
  title: string;
  code: string;
  periodLabel: string;
  filters: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
};

const MAX_SAVED_SNAPSHOTS = 25;

function storageKey(scope: string, code: string): string {
  return `${MSP_SNAPSHOT_PREFIX}${scope}_${code}`;
}

function fileSlug(code: string, suffix = ''): string {
  const base = code.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return suffix ? `${base}-${suffix}` : base;
}

function loadSnapshots(scope: string | null, code: string): SavedMspSnapshot[] {
  if (!scope) return [];
  try {
    // Clean up legacy unscoped snapshot key if present.
    window.localStorage.removeItem(`${MSP_SNAPSHOT_PREFIX}${code}`);
    const raw = window.localStorage.getItem(storageKey(scope, code));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed.filter((item): item is SavedMspSnapshot =>
      typeof item === 'object' && item !== null &&
      typeof item.id === 'string' &&
      (typeof item.expiresAt !== 'number' || item.expiresAt > now));
    if (valid.length !== parsed.length) {
      persistSnapshots(scope, code, valid);
    }
    return valid;
  } catch {
    return [];
  }
}

function persistSnapshots(scope: string | null, code: string, snapshots: SavedMspSnapshot[]): void {
  if (!scope) return;
  try {
    window.localStorage.removeItem(`${MSP_SNAPSHOT_PREFIX}${code}`);
    window.localStorage.setItem(storageKey(scope, code), JSON.stringify(snapshots.slice(0, MAX_SAVED_SNAPSHOTS)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function readCellText(cell: Element): string {
  const input = cell.querySelector('input');
  if (input) return input.value.trim();
  const select = cell.querySelector('select');
  if (select) return select.selectedOptions[0]?.textContent?.trim() ?? select.value.trim();
  return (cell.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function extractTableMatrix(container: HTMLElement | null): { headers: string[]; rows: string[][] } {
  const table = container?.querySelector('table');
  if (!table) return { headers: [], rows: [] };

  const allRows = Array.from(table.querySelectorAll('tr'))
    .map((tr) => Array.from(tr.querySelectorAll('th, td')).map(readCellText))
    .filter((cells) => cells.some((text) => text.length > 0));

  if (allRows.length === 0) return { headers: [], rows: [] };

  const maxCols = allRows.reduce((max, row) => Math.max(max, row.length), 0);
  const pad = (row: string[]) => (row.length < maxCols ? [...row, ...Array<string>(maxCols - row.length).fill('')] : row);

  const headerIndex = allRows.findIndex((row) => row.length > 1 && row.every((cell) => cell.length > 0));
  if (headerIndex >= 0) {
    const metaRows = allRows.slice(0, headerIndex).map(pad);
    const headers = pad(allRows[headerIndex]);
    const bodyRows = allRows.slice(headerIndex + 1).map(pad);
    return { headers, rows: [...metaRows, ...bodyRows] };
  }

  return {
    headers: pad(allRows[0]),
    rows: allRows.slice(1).map(pad),
  };
}

export function MspReportShell({
  title,
  code,
  periodLabel,
  filters,
  children,
  footer,
}: MspReportShellProps) {
  const { user } = useAuth();
  const storageScope = scopedStoragePrefix(user?.institutionId, user?.id);
  const sheetRef = useRef<HTMLElement>(null);
  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<SavedMspSnapshot[]>(() => loadSnapshots(storageScope, code));

  useEffect(() => {
    setSnapshots(loadSnapshots(storageScope, code));
  }, [storageScope, code]);

  useEffect(() => {
    if (!showDownloadMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!downloadMenuRef.current?.contains(event.target as Node)) setShowDownloadMenu(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowDownloadMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showDownloadMenu]);

  const exportMatrix = useCallback(
    (format: 'pdf' | 'excel' | 'csv', headers: string[], rows: string[][], suffix = '') => {
      try {
        if (headers.length === 0 && rows.length === 0) {
          notify.error({ title: 'Nothing to export', message: 'The schedule has no rendered rows yet.' });
          return;
        }
        const name = fileSlug(code, suffix);
        if (format === 'pdf') downloadPdf(name, headers, rows);
        else if (format === 'excel') downloadExcel(`${name}.xls`, headers, rows);
        else downloadCsv(`${name}.csv`, headers, rows);
        notify.success({ title: 'Report downloaded', message: `${title} was exported as ${format.toUpperCase()}.` });
      } catch (cause) {
        notify.error({
          title: 'Report download failed',
          message: cause instanceof Error ? cause.message : 'The report could not be exported.',
        });
      }
    },
    [code, title],
  );

  const handleDownloadCurrent = (format: 'pdf' | 'excel' | 'csv') => {
    const { headers, rows } = extractTableMatrix(sheetRef.current);
    exportMatrix(format, headers, rows);
    setShowDownloadMenu(false);
  };

  const handleSaveSnapshot = () => {
    const { headers, rows } = extractTableMatrix(sheetRef.current);
    if (headers.length === 0 && rows.length === 0) {
      notify.error({ title: 'Cannot save snapshot', message: 'Wait for the schedule to load before saving.' });
      return;
    }
    const snapshot: SavedMspSnapshot = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      code,
      title,
      periodLabel: periodLabel || 'Current period',
      savedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      expiresAt: Date.now() + DEFAULT_SNAPSHOT_TTL_MS,
      headers,
      rows,
    };
    const next = [snapshot, ...snapshots].slice(0, MAX_SAVED_SNAPSHOTS);
    setSnapshots(next);
    persistSnapshots(storageScope, code, next);
    notify.success({ title: 'Report snapshot saved', message: `${code} snapshot stored locally in this browser.` });
  };

  const handleDeleteSnapshot = (id: string) => {
    const next = snapshots.filter((item) => item.id !== id);
    setSnapshots(next);
    persistSnapshots(storageScope, code, next);
  };

  return (
    <div className="report-page msp-report-page">
      <div className="shell-heading loans-page-heading report-page-header msp-page-header">
        <div className="report-page-heading msp-title-group">
          <h1>
            <Shield className="loans-title-icon" size={22} aria-hidden="true" />
            <span>{title}</span>
          </h1>
          <span className="msp-code-pill">{code}</span>
        </div>
        <div className="panel-actions report-panel-actions">
          <div className="report-download-menu" ref={downloadMenuRef}>
            <ActionButton
              type="button"
              icon={<Download size={15} />}
              className="button-secondary report-download-action"
              onClick={() => setShowDownloadMenu((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={showDownloadMenu}
            >
              <span>Download</span>
              <ChevronDown size={14} className="report-download-chevron" aria-hidden="true" />
            </ActionButton>
            {showDownloadMenu && (
              <div className="report-download-popover" role="menu" aria-label="Download options">
                <button type="button" role="menuitem" className="report-download-option" onClick={() => handleDownloadCurrent('pdf')}>PDF</button>
                <button type="button" role="menuitem" className="report-download-option" onClick={() => handleDownloadCurrent('excel')}>Excel</button>
                <button type="button" role="menuitem" className="report-download-option" onClick={() => handleDownloadCurrent('csv')}>CSV</button>
              </div>
            )}
          </div>
          <ActionButton
            type="button"
            icon={<Save size={15} />}
            className="button-secondary report-download-action"
            onClick={handleSaveSnapshot}
          >
            Save
          </ActionButton>
          <ActionButton
            type="button"
            icon={<List size={15} />}
            className="button-secondary report-download-action"
            onClick={() => setSavedOpen(true)}
          >
            <span>Saved Reports</span>
            {snapshots.length > 0 && <span className="msp-saved-count">{snapshots.length}</span>}
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel report-page-panel msp-filter-card" aria-label={`${title} filters`}>
        <div className="report-filters msp-filter-bar">{filters}</div>
      </section>

      <section ref={sheetRef} className="shell-panel report-page-panel msp-sheet-card" aria-label={`${title} schedule`}>
        {children}
      </section>

      {footer}

      <DialogShell
        className="msp-saved-dialog"
        title={`Saved Reports — ${code}`}
        open={savedOpen}
        onClose={() => setSavedOpen(false)}
        footer={
          <ActionButton type="button" icon={<X size={14} />} className="button-secondary" onClick={() => setSavedOpen(false)}>
            Close
          </ActionButton>
        }
      >
        <p className="msp-saved-note">Snapshots are stored locally in this browser for quick reference and re-export.</p>
        {snapshots.length === 0 ? (
          <div className="client-empty-state msp-saved-empty" role="status">
            <Inbox size={32} strokeWidth={1.5} aria-hidden="true" />
            <strong>No saved snapshots yet</strong>
            <span>Click Save in the report header to store a snapshot of the current schedule.</span>
          </div>
        ) : (
          <ul className="msp-saved-list">
            {snapshots.map((item) => (
              <li key={item.id} className="msp-saved-item">
                <div className="msp-saved-item-info">
                  <strong>{item.periodLabel}</strong>
                  <span>{item.savedAt} · {item.rows.length} rows</span>
                </div>
                <div className="msp-saved-item-actions">
                  <button type="button" className="button-secondary msp-mini-btn" onClick={() => exportMatrix('pdf', item.headers, item.rows, item.id)}>PDF</button>
                  <button type="button" className="button-secondary msp-mini-btn" onClick={() => exportMatrix('excel', item.headers, item.rows, item.id)}>Excel</button>
                  <button type="button" className="button-secondary msp-mini-btn" onClick={() => exportMatrix('csv', item.headers, item.rows, item.id)}>CSV</button>
                  <button type="button" className="msp-delete-snapshot" aria-label={`Delete snapshot from ${item.savedAt}`} onClick={() => handleDeleteSnapshot(item.id)}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogShell>
    </div>
  );
}
