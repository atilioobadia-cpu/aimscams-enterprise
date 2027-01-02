export function sanitizeSpreadsheetCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (text.length === 0) return '';
  if (text.startsWith('\t') || text.startsWith('\r')) return `'${text}`;
  let idx = 0;
  while (idx < text.length) {
    const code = text.charCodeAt(idx);
    if (code <= 0x20 || code === 0xa0) {
      idx += 1;
      continue;
    }
    const ch = text[idx];
    if (ch === '=' || ch === '+' || ch === '-' || ch === '@') {
      return `'${text}`;
    }
    break;
  }
  return text;
}

export function csvCell(value: unknown): string {
  const safe = sanitizeSpreadsheetCell(value);
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function escapeHtml(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadCsv(fileName: string, headers: readonly string[], rows: ReadonlyArray<ReadonlyArray<unknown>>) {
  const content = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, fileName);
}

/**
 * Generates an Excel-compatible SpreadsheetML/HTML `.xls` workbook with proper
 * HTML escaping and zero external dependencies.
 */
export function downloadExcel(fileName: string, headers: readonly string[], rows: ReadonlyArray<ReadonlyArray<unknown>>) {
  const normalizedName = fileName.toLowerCase().endsWith('.xls') ? fileName : `${fileName}.xls`;
  const thead = `<tr>${headers.map((header) => `<th style="background:#006da3;color:#ffffff;font-weight:bold;padding:6px 8px;border:1px solid #cbd5e1;">${escapeHtml(sanitizeSpreadsheetCell(header))}</th>`).join('')}</tr>`;
  const tbody = rows.map((row) => `<tr>${row.map((cell) => `<td style="padding:5px 8px;border:1px solid #e2e8f0;">${escapeHtml(sanitizeSpreadsheetCell(cell))}</td>`).join('')}</tr>`).join('');
  const html = [
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">',
    '<head><meta charset="utf-8" /></head>',
    `<body><table><thead>${thead}</thead><tbody>${tbody}</tbody></table></body>`,
    '</html>',
  ].join('');
  const blob = new Blob([`\uFEFF${html}`], { type: 'application/vnd.ms-excel;charset=utf-8' });
  triggerDownload(blob, normalizedName);
}
