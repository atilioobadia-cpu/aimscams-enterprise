import type { ViewerItem } from './types';
import { detectFileKind } from './detect';

function csvCell(value: string): string {
  const safeValue = /^[\s]*[=+\-@]/u.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safeValue) ? `"${safeValue.replace(/"/g, '""')}"` : safeValue;
}

export function toCsv(columns: string[], rows: string[][]): string {
  return [columns.map(csvCell).join(','), ...rows.map((row) => row.map(csvCell).join(','))].join('\r\n');
}

export function itemFileName(item: ViewerItem): string {
  if (item.type === 'file') return item.fileName;
  const base = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'export';
  return item.type === 'report' ? `${base}.csv` : `${base}.txt`;
}

export function itemExportDisabled(item: ViewerItem): boolean {
  if (item.type === 'report') return false;
  if (item.type === 'record') return false;
  return detectFileKind(item.fileName, item.mimeType) !== 'excel';
}

/** Builds the tabular export used by the toolbar for reports and records. */
export function itemToCsv(item: ViewerItem): string | null {
  if (item.type === 'report') return toCsv(item.columns, item.rows);
  if (item.type === 'record') {
    const lines: string[] = [];
    for (const section of item.sections) {
      lines.push(csvCell(section.heading));
      for (const field of section.fields ?? []) lines.push([csvCell(field.label), csvCell(field.value)].join(','));
      if (section.table) lines.push(toCsv(section.table.columns, section.table.rows));
      if (section.text) lines.push(csvCell(section.text));
      lines.push('');
    }
    return lines.join('\r\n');
  }
  return null;
}

export function recordToText(item: Extract<ViewerItem, { type: 'record' }>): string {
  const lines: string[] = [item.title, ''];
  for (const field of item.meta ?? []) lines.push(`${field.label}: ${field.value}`);
  if (item.meta?.length) lines.push('');
  for (const section of item.sections) {
    lines.push(section.heading, '-'.repeat(section.heading.length));
    for (const field of section.fields ?? []) lines.push(`${field.label}: ${field.value}`);
    if (section.table) {
      lines.push(section.table.columns.join(' | '));
      for (const row of section.table.rows) lines.push(row.join(' | '));
    }
    if (section.text) lines.push(section.text);
    lines.push('');
  }
  return lines.join('\n');
}
