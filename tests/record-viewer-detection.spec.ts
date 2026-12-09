import { expect, test } from '@playwright/test';
import { detectFileKind, fileExtension } from '../src/ui/record-viewer/detect';
import { compareIntegrity } from '../src/ui/record-viewer/hash';
import { toCsv } from '../src/ui/record-viewer/export';
import { documentDownloadUrl, sameOriginDocumentUrl } from '../src/ui/record-viewer/useViewerSource';
import { createLoanViewerItems } from '../src/accounts/loanDocumentViewerItems';

test('viewer identifies supported upload types by extension and MIME type', () => {
  expect(detectFileKind('statement.PDF')).toBe('pdf');
  expect(detectFileKind('photo', 'image/jpeg')).toBe('image');
  expect(detectFileKind('application.docx')).toBe('word');
  expect(detectFileKind('ledger.xlsx')).toBe('excel');
  expect(detectFileKind('ledger.csv', 'application/vnd.ms-excel')).toBe('excel');
  expect(detectFileKind('ledger', 'text/csv')).toBe('excel');
  expect(detectFileKind('notes.txt')).toBe('text');
  expect(detectFileKind('legacy.doc')).toBe('unsupported');
});

test('viewer parses extensions without query strings', () => {
  expect(fileExtension('statement.pdf?download=1')).toBe('pdf');
});

test('viewer integrity status distinguishes calculated and mismatched fingerprints', () => {
  expect(compareIntegrity('a1b2')).toBe('calculated');
  expect(compareIntegrity('a1b2', 'A1B2')).toBe('verified');
  expect(compareIntegrity('a1b2', 'c3d4')).toBe('mismatch');
});

test('viewer CSV export escapes commas, quotes and line breaks', () => {
  expect(toCsv(['Member', 'Comment'], [['Amina', 'Said, "approved"\nby committee']]))
    .toBe('Member,Comment\r\nAmina,"Said, ""approved""\nby committee"');
});

test('viewer CSV export neutralizes spreadsheet formulas', () => {
  expect(toCsv(['Value'], [['=HYPERLINK("https://example.test")']]))
    .toBe('Value\r\n"\'=HYPERLINK(""https://example.test"")"');
});

test('viewer only requests same-origin document URLs', () => {
  expect(sameOriginDocumentUrl('/api/document/1', 'https://cams.example.test'))
    .toBe('https://cams.example.test/api/document/1');
  expect(sameOriginDocumentUrl('https://other.example.test/document', 'https://cams.example.test')).toBeNull();
  expect(documentDownloadUrl('/api/document/1', 'https://cams.example.test'))
    .toBe('https://cams.example.test/api/document/1?intent=download');
});

test('loan document uploads of the same type receive chronological client-side versions', () => {
  const [newer, older] = createLoanViewerItems('application-1', [
    { id: 'newer', documentType: 'Bank statement', fileName: 'statement-new.pdf', uploadedAt: '2026-12-09T10:00:00Z' },
    { id: 'older', documentType: 'Bank statement', fileName: 'statement-old.pdf', uploadedAt: '2026-12-08T10:00:00Z' },
  ], []);

  expect(newer).toMatchObject({ id: 'newer', version: 2 });
  expect(older).toMatchObject({ id: 'older', version: 1 });
});
