import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileDown,
  Info,
  Maximize,
  Minimize,
  PanelLeft,
  Printer,
  RotateCcw,
  RotateCw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ViewerFitMode } from './types';

type ViewerToolbarProps = {
  query: string;
  onQueryChange: (value: string) => void;
  searchTotal: number;
  searchPage: number;
  searchPageCount: number;
  onSearchPrev: () => void;
  onSearchNext: () => void;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  fitMode: ViewerFitMode;
  onFitModeChange: (mode: ViewerFitMode) => void;
  rotation: number;
  onRotate: (delta: number) => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  showPagination: boolean;
  showZoom: boolean;
  showFit: boolean;
  showRotate: boolean;
  showSearch: boolean;
  canPrint: boolean;
  canExport: boolean;
  canDownload: boolean;
  downloadLabel: string;
  onPrint: () => void;
  onExport: () => void;
  onDownload: () => void;
  onToggleNav: () => void;
  navOpen: boolean;
  hasNav: boolean;
  onToggleInfo: () => void;
  infoOpen: boolean;
  canInfo: boolean;
  disabled: boolean;
};

const FIT_LABEL: Record<ViewerFitMode, string> = {
  width: 'Fit width',
  page: 'Single page',
  actual: 'Actual size',
};

export function ViewerToolbar(props: ViewerToolbarProps) {
  const {
    query, onQueryChange, searchTotal, searchPage, searchPageCount, onSearchPrev, onSearchNext,
    page, pageCount, onPageChange, zoom, onZoomChange, fitMode, onFitModeChange,
    rotation, onRotate, fullscreen, onToggleFullscreen, showPagination, showZoom, showFit, showRotate, showSearch,
    canPrint, canExport, canDownload, downloadLabel, onPrint, onExport, onDownload,
    onToggleNav, navOpen, hasNav, onToggleInfo, infoOpen, canInfo, disabled,
  } = props;

  const zoomPercent = Math.round(zoom * 100);
  const clampedZoom = (next: number) => Math.min(4, Math.max(0.25, Math.round(next * 100) / 100));

  return (
    <div className="record-viewer-toolbar" role="toolbar" aria-label="Document controls">
      <div className="record-viewer-toolbar-group record-viewer-toolbar-primary">
        <button type="button" className="record-viewer-tool record-viewer-tool-labeled" onClick={onPrint} disabled={disabled || !canPrint} aria-label="Print" title="Print">
          <Printer size={16} /> <span>Print</span>
        </button>
        <button type="button" className="record-viewer-tool record-viewer-tool-labeled" onClick={onDownload} disabled={!canDownload} aria-label={downloadLabel === 'Download original' ? 'Save original document' : 'Save copy'} title={downloadLabel}>
          <Download size={16} /> <span>{downloadLabel === 'Download original' ? 'Save' : 'Save copy'}</span>
        </button>
        {showPagination && (
          <span className="record-viewer-pager">
            <button type="button" onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1} aria-label="Previous page" title="Previous page"><ChevronLeft size={16} /></button>
            <span className="record-viewer-page-label">
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={pageCount}
                value={page}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isFinite(next)) onPageChange(Math.min(pageCount, Math.max(1, Math.trunc(next))));
                }}
                aria-label="Page number"
                disabled={disabled}
              />
              <span>of {pageCount}</span>
            </span>
            <button type="button" onClick={() => onPageChange(page + 1)} disabled={disabled || page >= pageCount} aria-label="Next page" title="Next page"><ChevronRight size={16} /></button>
          </span>
        )}

        {showZoom && (
          <span className="record-viewer-zoom">
            <button type="button" onClick={() => onZoomChange(clampedZoom(zoom - 0.1))} disabled={disabled || zoom <= 0.25} aria-label="Zoom out" title="Zoom out"><ZoomOut size={16} /></button>
            <button type="button" className="record-viewer-zoom-value" onClick={() => onZoomChange(1)} title="Reset zoom" aria-label={`Reset zoom, currently ${zoomPercent} percent`}>{zoomPercent}%</button>
            <button type="button" onClick={() => onZoomChange(clampedZoom(zoom + 0.1))} disabled={disabled || zoom >= 4} aria-label="Zoom in" title="Zoom in"><ZoomIn size={16} /></button>
            {showFit && (
              <select
                value={fitMode}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === 'width' || value === 'page' || value === 'actual') onFitModeChange(value);
                }}
                aria-label="Page layout"
                disabled={disabled}
              >
                <option value="width">Fit width</option>
                <option value="page">Single page</option>
                <option value="actual">Actual size</option>
              </select>
            )}
            <span className="record-viewer-visually-hidden">{FIT_LABEL[fitMode]}</span>
          </span>
        )}

      </div>

      <div className="record-viewer-toolbar-group record-viewer-toolbar-secondary">
        {hasNav && (
          <button
            type="button"
            className={`record-viewer-tool${navOpen ? ' is-active' : ''}`}
            onClick={onToggleNav}
            aria-pressed={navOpen}
            title={navOpen ? 'Hide document list' : 'Show document list'}
            aria-label={navOpen ? 'Hide document list' : 'Show document list'}
          >
            <PanelLeft size={16} />
          </button>
        )}
        {showSearch && (
          <div className="record-viewer-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search this document"
              aria-label="Search this document"
              disabled={disabled}
            />
            {query && (
              <button type="button" className="record-viewer-search-clear" onClick={() => onQueryChange('')} aria-label="Clear search" title="Clear search">
                <X size={14} />
              </button>
            )}
            {query && (
              <span className="record-viewer-search-count" role="status">
                {searchTotal === 0 ? 'No matches' : `${Math.max(searchPage, 1)} of ${searchPageCount}`}
              </span>
            )}
            {searchTotal > 1 && (
              <span className="record-viewer-search-nav">
                <button type="button" onClick={onSearchPrev} aria-label="Previous match" title="Previous match"><ChevronUp size={14} /></button>
                <button type="button" onClick={onSearchNext} aria-label="Next match" title="Next match"><ChevronDown size={14} /></button>
              </span>
            )}
          </div>
        )}
        {showRotate && (
          <span className="record-viewer-rotate">
            <button type="button" onClick={() => onRotate(-90)} disabled={disabled} aria-label="Rotate left" title="Rotate left"><RotateCcw size={16} /></button>
            <button type="button" onClick={() => onRotate(90)} disabled={disabled} aria-label="Rotate right" title="Rotate right"><RotateCw size={16} /></button>
            {rotation % 360 !== 0 && <span className="record-viewer-rotation-value">{((rotation % 360) + 360) % 360}°</span>}
          </span>
        )}
        <button type="button" className={`record-viewer-tool${infoOpen ? ' is-active' : ''}`} onClick={onToggleInfo} disabled={!canInfo} aria-pressed={infoOpen} aria-label="Document details" title="Document details"><Info size={16} /></button>
        <button type="button" className="record-viewer-tool record-viewer-tool-labeled record-viewer-export" onClick={onExport} disabled={disabled || !canExport} aria-label="Export" title="Export">
          <FileDown size={16} /> <span>Export</span>
        </button>
        <button type="button" className="record-viewer-tool" onClick={onToggleFullscreen} aria-pressed={fullscreen} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} title={fullscreen ? 'Exit full screen' : 'Full screen'}>
          {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
        </button>
      </div>
    </div>
  );
}
