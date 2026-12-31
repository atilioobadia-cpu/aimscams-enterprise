import {
  File,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  TableProperties,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../../session/AuthProvider';
import { ModalHeader } from '../ModalHeader';
import { closeDialogWithMotion } from '../dialogMotion';
import { logViewerAudit } from './audit';
import { detectFileKind, formatFileSize, kindLabel, resolveFileKind } from './detect';
import { ExcelRenderer } from './ExcelRenderer';
import { itemExportDisabled, itemFileName, itemToCsv, recordToText, toCsv } from './export';
import { ImageRenderer } from './ImageRenderer';
import { PdfRenderer } from './PdfRenderer';
import { RecordRenderer, ReportRenderer } from './RecordRenderer';
import { TextRenderer, decodeViewerText } from './TextRenderer';
import { formatDateTime } from '../format';
import { notify } from '../notify';
import type { ViewerItem, ViewerSearchInfo } from './types';
import { documentDownloadUrl, downloadBlob, sameOriginDocumentUrl, useViewerSource } from './useViewerSource';
import { ViewerToolbar } from './ViewerToolbar';
import { WordRenderer } from './WordRenderer';
import './record-viewer.css';

export type RecordViewerProps = {
  items: ViewerItem[];
  initialItemId?: string | null;
  title?: string;
  footerActions?: ReactNode;
  onClose: () => void;
  onItemChange?: (item: ViewerItem | null) => void;
};

const EMPTY_SEARCH: ViewerSearchInfo = { total: 0, pages: [] };

function iconFor(item: ViewerItem) {
  if (item.type === 'report') return <TableProperties size={16} />;
  if (item.type === 'record') return <FileText size={16} />;
  const kind = resolveFileKind(item);
  if (kind === 'pdf' || kind === 'word' || kind === 'text') return <FileText size={16} />;
  if (kind === 'image') return <ImageIcon size={16} />;
  if (kind === 'excel') return <FileSpreadsheet size={16} />;
  return <File size={16} />;
}

function kindFor(item: ViewerItem): 'pdf' | 'image' | 'word' | 'excel' | 'text' | 'unsupported' | 'record' | 'report' {
  if (item.type !== 'file') return item.type;
  return resolveFileKind(item);
}

export function RecordViewer({ items, initialItemId, title, footerActions, onClose, onItemChange }: RecordViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { can } = useAuth();

  const permitted = useMemo(
    () => items.filter((item) => item.permissions?.view !== false && (!item.requires || can(item.requires))),
    [items, can],
  );

  const [activeId, setActiveId] = useState<string | null>(() => {
    const preferred = initialItemId ? permitted.find((item) => item.id === initialItemId) : undefined;
    return preferred?.id ?? permitted[0]?.id ?? null;
  });
  const [query, setQuery] = useState('');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [fitMode, setFitMode] = useState<'width' | 'page' | 'actual'>('actual');
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [pdfPrintRequest, setPdfPrintRequest] = useState({ itemId: '', count: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [navOpen, setNavOpen] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const [searchInfo, setSearchInfo] = useState<ViewerSearchInfo>(EMPTY_SEARCH);
  const [searchIndex, setSearchIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [activeSheet, setActiveSheet] = useState<{ name: string; rows: string[][] } | null>(null);

  const activeItem = permitted.find((item) => item.id === activeId) ?? permitted[0] ?? null;
  const activeKind = activeItem ? kindFor(activeItem) : 'unsupported';
  const activeFile = activeItem?.type === 'file' ? activeItem : null;
  const fileUrl = activeFile && activeKind !== 'unsupported' ? activeFile.url : '';
  const source = useViewerSource(fileUrl, activeFile?.sha256);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Dialog already open in a concurrent render.
      }
    }
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    if (!permitted.some((item) => item.id === activeId)) {
      setActiveId(permitted[0]?.id ?? null);
    }
  }, [permitted, activeId]);

  // Reset view state whenever the visible record changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the id is the reset trigger.
  useEffect(() => {
    setQuery('');
    setZoom(1);
    setRotation(0);
    setFitMode('actual');
    setPage(1);
    setPageCount(1);
    setSearchInfo(EMPTY_SEARCH);
    setSearchIndex(0);
    setActiveSheet(null);
    setMessage('');
  }, [activeItem?.id]);

  useEffect(() => {
    onItemChange?.(activeItem);
  }, [activeItem, onItemChange]);

  const handleSearchInfo = useCallback((info: ViewerSearchInfo) => {
    setSearchInfo(info);
    setSearchIndex(0);
    if (activeKind === 'pdf' && info.pages[0]) {
      setPage((currentPage) => currentPage === info.pages[0].page ? currentPage : info.pages[0].page);
    }
  }, [activeKind]);

  const updateSearchQuery = useCallback((value: string) => {
    setQuery(value);
    setSearchInfo(EMPTY_SEARCH);
    setSearchIndex(0);
  }, []);

  const handlePageCount = useCallback((count: number) => {
    setPageCount(Math.max(1, count));
  }, []);

  const handlePdfPrintError = useCallback((text: string) => {
    setMessage(text);
  }, []);

  const handlePdfPrintReady = useCallback(() => {
    if (activeItem) void logViewerAudit('printed', activeItem);
  }, [activeItem]);

  function close() {
    closeDialogWithMotion(dialogRef.current, onClose);
  }

  function selectItem(id: string) {
    setPdfPrintRequest({ itemId: '', count: 0 });
    setActiveId(id);
    setNavOpen(true);
  }

  const canPrint = Boolean(activeItem) && activeKind !== 'unsupported' && activeItem?.permissions?.print !== false;
  const canExport = activeItem !== null && !itemExportDisabled(activeItem) && activeItem.permissions?.export !== false;
  const canDownload = Boolean(activeItem) &&
    activeItem?.permissions?.download !== false &&
    (!activeItem?.downloadRequires || can(activeItem.downloadRequires)) &&
    (activeItem?.type !== 'file' || sameOriginDocumentUrl(activeItem.url) !== null);
  const sourceReady = activeItem?.type !== 'file' || source.status === 'ready';

  function searchNavigate(direction: 1 | -1) {
    const pages = searchInfo.pages;
    if (pages.length === 0) return;
    const next = (searchIndex + direction + pages.length) % pages.length;
    setSearchIndex(next);
    if (activeKind === 'pdf') setPage(pages[next].page);
  }

  async function handleDownload() {
    if (!activeItem || !canDownload) return;
    try {
      if (activeItem.type === 'file') {
        let blob = source.blob;
        let fetchedOriginal = false;
        if (!blob) {
          const downloadUrl = documentDownloadUrl(activeItem.url);
          if (!downloadUrl) throw new Error('download');
          const response = await fetch(downloadUrl, { credentials: 'include' });
          if (!response.ok) throw new Error('download');
          blob = await response.blob();
          fetchedOriginal = true;
        }
        downloadBlob(blob, activeItem.fileName);
        if (!fetchedOriginal) void logViewerAudit('downloaded', activeItem);
      } else if (activeItem.type === 'report') {
        downloadBlob(new Blob([toCsv(activeItem.columns, activeItem.rows)], { type: 'text/csv' }), itemFileName(activeItem));
        void logViewerAudit('downloaded', activeItem);
      } else {
        downloadBlob(new Blob([recordToText(activeItem)], { type: 'text/plain' }), itemFileName(activeItem));
        void logViewerAudit('downloaded', activeItem);
      }
      setMessage('The download has started.');
      notify.success({ title: 'Download started', message: itemFileName(activeItem) });
    } catch {
      const message = 'The document could not be downloaded. Try again.';
      setMessage(message);
      notify.error({ title: 'Download failed', message });
    }
  }

  function handleExport() {
    if (!activeItem || !canExport) return;
    if (activeItem.type === 'report') {
      downloadBlob(new Blob([toCsv(activeItem.columns, activeItem.rows)], { type: 'text/csv' }), itemFileName(activeItem));
    } else if (activeItem.type === 'record') {
      const csv = itemToCsv(activeItem);
      downloadBlob(new Blob([csv ?? recordToText(activeItem)], { type: 'text/csv' }), itemFileName(activeItem));
    } else if (activeItem.type === 'file' && activeSheet) {
      const columns = activeSheet.rows[0] ?? [];
      const rows = activeSheet.rows.slice(1);
      const base = activeItem.fileName.replace(/\.[^.]+$/, '') || 'spreadsheet';
      downloadBlob(new Blob([toCsv(columns, rows)], { type: 'text/csv' }), `${base}-${activeSheet.name}.csv`);
    } else if (activeItem.type === 'file' && activeKind === 'text' && source.buffer) {
      const text = decodeViewerText(source.buffer, activeItem.fileName);
      const base = activeItem.fileName.replace(/\.[^.]+$/, '') || 'document';
      downloadBlob(new Blob([text], { type: 'text/plain' }), `${base}.txt`);
    } else {
      return;
    }
    setMessage('The export has started.');
    notify.success({ title: 'Export started', message: itemFileName(activeItem) });
    void logViewerAudit('exported', activeItem);
  }

  function handlePrint() {
    if (!activeItem || !canPrint) return;
    if (activeKind === 'pdf') {
      setPdfPrintRequest((current) => ({
        itemId: activeItem.id,
        count: current.itemId === activeItem.id ? current.count + 1 : 1,
      }));
      return;
    }
    window.print();
    notify.info({ title: 'Print dialog opened', message: itemFileName(activeItem) });
    void logViewerAudit('printed', activeItem);
  }

  const hasNav = permitted.length > 1 && activeItem?.permissions?.navigate !== false;
  const canInfo = activeItem?.permissions?.info !== false;
  const showPagination = activeKind === 'pdf';
  const showZoom = ['pdf', 'image', 'word', 'excel', 'text'].includes(activeKind);
  const showFit = activeKind === 'pdf' || activeKind === 'image';
  const showRotate = activeKind === 'pdf' || activeKind === 'image';
  const showSearch = activeKind !== 'image' && activeKind !== 'unsupported';

  function renderContent() {
    if (!activeItem) {
      return (
        <div className="record-viewer-state record-viewer-state-card">
          <ShieldCheck size={26} />
          <strong>No documents are available for your role.</strong>
        </div>
      );
    }

    if (activeItem.type === 'file' && source.status === 'loading') {
      return <div className="record-viewer-state">Opening {kindLabel(activeKind)}…</div>;
    }

    if (activeItem.type === 'file' && source.status === 'error') {
      return (
        <div className="record-viewer-state record-viewer-state-card" role="alert">
          <strong>{source.error ?? 'The document could not be loaded.'}</strong>
          <div className="record-viewer-state-actions">
            <button type="button" onClick={source.retry}>Try again</button>
            {canDownload && <button type="button" onClick={() => void handleDownload()}>Download original</button>}
          </div>
        </div>
      );
    }

    if (activeItem.type === 'record') {
      return <RecordRenderer item={activeItem} query={query} zoom={zoom} rotation={rotation} fitMode={fitMode} onSearchInfo={handleSearchInfo} />;
    }
    if (activeItem.type === 'report') {
      return <ReportRenderer item={activeItem} query={query} zoom={zoom} rotation={rotation} fitMode={fitMode} onSearchInfo={handleSearchInfo} />;
    }

    if (activeKind === 'unsupported') {
      return (
        <div className="record-viewer-state record-viewer-state-card">
          <File size={26} />
          <strong>This file type cannot be previewed.</strong>
          {canDownload && (
            <div className="record-viewer-state-actions">
              <button type="button" onClick={() => void handleDownload()}>Download original</button>
            </div>
          )}
        </div>
      );
    }

    if (!source.buffer || !source.objectUrl) {
      return <div className="record-viewer-state">Preparing preview…</div>;
    }

    if (activeKind === 'pdf') {
      return (
        <PdfRenderer
          key={activeItem.id}
          buffer={source.buffer}
          page={page}
          printRequest={pdfPrintRequest.itemId === activeItem.id ? pdfPrintRequest.count : 0}
          zoom={zoom}
          rotation={rotation}
          fitMode={fitMode}
          query={query}
          onPageCount={handlePageCount}
          onPageChange={setPage}
          onPrintError={handlePdfPrintError}
          onPrintReady={handlePdfPrintReady}
          onSearchInfo={handleSearchInfo}
        />
      );
    }
    if (activeKind === 'image') {
      return (
        <ImageRenderer
          key={source.objectUrl}
          objectUrl={source.objectUrl}
          fileName={activeItem.fileName}
          zoom={zoom}
          rotation={rotation}
          fitMode={fitMode}
          query={query}
        />
      );
    }
    if (activeKind === 'word') {
      return <WordRenderer buffer={source.buffer} fileName={activeItem.fileName} zoom={zoom} rotation={rotation} fitMode={fitMode} query={query} onSearchInfo={handleSearchInfo} />;
    }
    if (activeKind === 'excel') {
      return (
        <ExcelRenderer
          buffer={source.buffer}
          fileName={activeItem.fileName}
          zoom={zoom}
          rotation={rotation}
          fitMode={fitMode}
          query={query}
          onSearchInfo={handleSearchInfo}
          onActiveSheetChange={setActiveSheet}
        />
      );
    }
    return (
      <TextRenderer
        buffer={source.buffer}
        fileName={activeItem.fileName}
        mimeType={activeItem.mimeType}
        zoom={zoom}
        rotation={rotation}
        fitMode={fitMode}
        query={query}
        onSearchInfo={handleSearchInfo}
      />
    );
  }

  const integrityText: Record<string, string> = {
    verified: 'The checksum matches the stored value.',
    mismatch: 'The checksum does not match the stored value.',
    calculated: 'A SHA-256 fingerprint was calculated in this browser.',
    unknown: 'Integrity checking is unavailable in this browser.',
  };

  return (
    <dialog
      ref={dialogRef}
      className={`client-preview-dialog record-viewer-dialog${fullscreen ? ' is-fullscreen' : ''}`}
      aria-label={title ?? activeItem?.title ?? 'Document viewer'}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <ModalHeader
        title={title ?? activeItem?.title ?? 'Document viewer'}
        onClose={close}
      />
      <ViewerToolbar
        query={query}
        onQueryChange={updateSearchQuery}
        searchTotal={searchInfo.total}
        searchPage={searchIndex + 1}
        searchPageCount={searchInfo.pages.length}
        onSearchPrev={() => searchNavigate(-1)}
        onSearchNext={() => searchNavigate(1)}
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        zoom={zoom}
        onZoomChange={setZoom}
        fitMode={fitMode}
        onFitModeChange={setFitMode}
        rotation={rotation}
        onRotate={(delta) => setRotation((value) => (value + delta) % 360)}
        fullscreen={fullscreen}
        onToggleFullscreen={() => setFullscreen((value) => !value)}
        showPagination={showPagination}
        showZoom={showZoom}
        showFit={showFit}
        showRotate={showRotate}
        showSearch={showSearch}
        canPrint={canPrint}
        canExport={canExport}
        canDownload={canDownload}
        downloadLabel={activeItem?.type === 'file' ? 'Download original' : 'Download copy'}
        onPrint={handlePrint}
        onExport={handleExport}
        onDownload={() => void handleDownload()}
        onToggleNav={() => setNavOpen((value) => !value)}
        navOpen={navOpen}
        hasNav={hasNav}
        onToggleInfo={() => setInfoOpen((value) => !value)}
        infoOpen={infoOpen}
        canInfo={canInfo}
        disabled={!activeItem || activeKind === 'unsupported' || !sourceReady}
      />

      <div className="record-viewer-body">
        {hasNav && navOpen && (
          <aside className="record-viewer-nav" aria-label="Documents">
            <div className="record-viewer-nav-head">
              <span>Documents</span>
              <span className="record-viewer-nav-count">{permitted.length}</span>
            </div>
            <ul>
              {permitted.map((item) => {
                const kind = kindFor(item);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={item.id === activeItem?.id ? 'is-active' : ''}
                      onClick={() => selectItem(item.id)}
                      aria-current={item.id === activeItem?.id ? 'true' : undefined}
                    >
                      <span className="record-viewer-nav-icon" aria-hidden="true">{iconFor(item)}</span>
                      <span className="record-viewer-nav-text">
                        <span className="record-viewer-nav-title">{item.title}</span>
                        <span className="record-viewer-nav-meta">
                          {kindLabel(kind)}
                          {item.version ? ` · v${item.version}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}

        <div className="record-viewer-stage" data-kind={activeKind}>
          {renderContent()}
        </div>

        {infoOpen && canInfo && (
          <aside className="record-viewer-info" aria-label="Document details">
            <h3>Document details</h3>
            {!activeItem ? (
              <p>No document selected.</p>
            ) : (
              <dl>
                <div><dt>Title</dt><dd>{activeItem.title}</dd></div>
                <div><dt>Type</dt><dd>{kindLabel(activeKind)}</dd></div>
                {activeItem.type === 'file' && (
                  <>
                    <div><dt>File name</dt><dd>{activeItem.fileName}</dd></div>
                    <div><dt>MIME type</dt><dd>{activeItem.mimeType || detectFileKind(activeItem.fileName) || 'Unknown'}</dd></div>
                    <div><dt>Size</dt><dd>{formatFileSize(source.sizeBytes || activeItem.sizeBytes) || 'Unknown'}</dd></div>
                  </>
                )}
                <div><dt>Version</dt><dd>{activeItem.version ? `Version ${activeItem.version}` : 'Version history unavailable'}</dd></div>
                {activeItem.uploadedAt && (
                  <div><dt>Uploaded</dt><dd>{formatDateTime(activeItem.uploadedAt)}</dd></div>
                )}
                {activeItem.type === 'file' && (
                  <div className="is-wide">
                    <dt>Checksum</dt>
                    <dd className="record-viewer-hash">
                      {source.sha256 ?? 'Unavailable'}
                      <span className={`record-viewer-integrity is-${source.integrity}`}>
                        <ShieldCheck size={14} /> {integrityText[source.integrity]}
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </aside>
        )}
      </div>

      <div className="client-preview-actions record-viewer-actions">
        <span className="record-viewer-message" role="status" aria-live="polite">{message}</span>
        {footerActions}
        <button type="button" className="record-viewer-close-action" onClick={close}>Close</button>
      </div>
    </dialog>
  );
}
