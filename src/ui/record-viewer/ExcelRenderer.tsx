/* biome-ignore-all lint/suspicious/noArrayIndexKey: Spreadsheet cells use stable row and column positions. */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewerRendererProps } from './types';
import { useContentSearch } from './useContentSearch';
import { useReportSearchInfo } from './useReportSearchInfo';
import { formatDate } from '../format';

type ExcelRendererProps = ViewerRendererProps & {
  buffer: ArrayBuffer;
  fileName: string;
  onActiveSheetChange?: (sheet: { name: string; rows: string[][] } | null) => void;
};

type SheetView = { name: string; rows: string[][] };

const MAX_ROWS = 2000;

function parseDelimitedText(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return formatDate(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export function ExcelRenderer({ buffer, fileName, query, zoom, onSearchInfo, onActiveSheetChange }: ExcelRendererProps) {
  const [sheets, setSheets] = useState<SheetView[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeSheet = sheets[activeIndex] ?? null;
  const columnCount = useMemo(
    () => Math.max(0, ...sheets.map((sheet) => Math.max(0, ...sheet.rows.map((row) => row.length)))),
    [sheets],
  );
  const matchCount = useContentSearch(containerRef, query, `${activeIndex}-${activeSheet?.rows.length ?? 0}`);
  useReportSearchInfo(matchCount, onSearchInfo);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setSheets([]);
    setActiveIndex(0);

    (async () => {
      try {
        const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
        if (extension === 'csv' || extension === 'tsv') {
          const text = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer));
          const rows = parseDelimitedText(text, extension === 'tsv' ? '\t' : ',').map((row) => row.map((cell) => cell));
          setSheets([{ name: extension === 'tsv' ? 'Tab separated values' : 'Comma separated values', rows }]);
        } else {
          const { default: readXlsxFile } = await import('read-excel-file/browser');
          const parsed = await readXlsxFile(buffer.slice(0));
          if (cancelled) return;
          setSheets(parsed.map((sheet, index) => ({
            name: sheet.sheet || `Sheet ${index + 1}`,
            rows: sheet.data.map((row) => row.map(cellText)),
          })));
        }
        if (!cancelled) setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [buffer, fileName]);

  useEffect(() => {
    onActiveSheetChange?.(activeSheet ? { name: activeSheet.name, rows: activeSheet.rows } : null);
  }, [activeSheet, onActiveSheetChange]);

  if (status === 'loading') return <div className="record-viewer-state">Preparing spreadsheet preview…</div>;
  if (status === 'error') {
    return (
      <div className="record-viewer-state">
        <strong>This spreadsheet could not be previewed.</strong>
      </div>
    );
  }
  if (!activeSheet) return <div className="record-viewer-state">This spreadsheet has no sheets.</div>;

  const rows = activeSheet.rows;
  const visibleRows = rows.slice(0, MAX_ROWS);
  const header = visibleRows[0] ?? [];

  return (
    <div className="record-viewer-excel-shell">
      {sheets.length > 1 && (
        <div className="record-viewer-sheet-tabs" role="tablist" aria-label="Spreadsheet sheets">
          {sheets.map((sheet, index) => (
            <button
              key={`${sheet.name}-${index}`}
              type="button"
              role="tab"
              aria-selected={activeIndex === index}
              className={activeIndex === index ? 'is-active' : ''}
              onClick={() => setActiveIndex(index)}
            >
              {sheet.name}
            </button>
          ))}
        </div>
      )}
      <div ref={containerRef} className="record-viewer-excel" style={{ zoom }}>
        <table>
          {header.length > 0 && (
            <thead>
              <tr>
                {Array.from({ length: columnCount }, (_, columnIndex) => (
                  <th key={columnIndex} scope="col">{header[columnIndex] ?? ''}</th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {visibleRows.slice(1).map((row, rowIndex) => (
              <tr key={rowIndex}>
                {Array.from({ length: columnCount }, (_, columnIndex) => (
                  <td key={columnIndex}>{row[columnIndex] ?? ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="record-viewer-sheet-footer">
        <span>{activeSheet.name}</span>
        <span>{rows.length > MAX_ROWS ? `Showing ${MAX_ROWS.toLocaleString()} of ${rows.length.toLocaleString()} rows` : `${rows.length.toLocaleString()} rows`}</span>
        {query.trim() && (
          <span role="status">{matchCount === 0 ? 'No matches on this sheet.' : `${matchCount} ${matchCount === 1 ? 'match' : 'matches'} highlighted.`}</span>
        )}
      </div>
    </div>
  );
}
