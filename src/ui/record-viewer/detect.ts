import type { ViewerDocumentKind, ViewerFileItem } from './types';

const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'tif', 'tiff']);
const textExtensions = new Set(['txt', 'log', 'md', 'markdown', 'json', 'xml', 'html', 'htm', 'yaml', 'yml', 'ini', 'csv', 'tsv']);

export function fileExtension(fileName: string): string {
  const clean = fileName.split(/[?#]/)[0] ?? '';
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : '';
}

export function detectFileKind(fileName: string, mimeType?: string | null): ViewerDocumentKind {
  const mime = (mimeType ?? '').toLowerCase();
  const extension = fileExtension(fileName);

  if (mime === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (mime.startsWith('image/') || imageExtensions.has(extension)) return 'image';
  if (extension === 'doc') return 'unsupported';
  if (extension === 'docx' || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'word';
  if (mime === 'application/msword') return 'unsupported';
  if (extension === 'xls') return 'unsupported';
  if (
    ['xlsx', 'csv', 'tsv'].includes(extension) ||
    mime === 'text/csv' ||
    mime === 'text/tab-separated-values'
  ) {
    return 'excel';
  }
  if (mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') return 'excel';
  if (mime === 'application/vnd.ms-excel') return 'unsupported';
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime.endsWith('+json') ||
    mime === 'application/xml' ||
    mime.endsWith('+xml') ||
    textExtensions.has(extension)
  ) {
    return 'text';
  }
  if (extension) return 'unsupported';
  return 'unsupported';
}

export function resolveFileKind(item: ViewerFileItem): ViewerDocumentKind {
  return item.kindHint ?? detectFileKind(item.fileName, item.mimeType);
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function kindLabel(kind: ViewerDocumentKind | 'record' | 'report'): string {
  switch (kind) {
    case 'pdf':
      return 'PDF document';
    case 'image':
      return 'Image';
    case 'word':
      return 'Word document';
    case 'excel':
      return 'Spreadsheet';
    case 'text':
      return 'Text document';
    case 'record':
      return 'Details';
    case 'report':
      return 'Report';
    default:
      return 'File';
  }
}
