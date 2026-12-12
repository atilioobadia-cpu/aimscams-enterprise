import { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { PopupSelect } from './PopupSelect';

export const PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100, 500] as const;

type PaginationProps = {
  label: string;
  page: number;
  pageCount: number;
  total: number;
  onPage: (page: number) => void;
  pageSize?: number;
  onPageSize?: (size: number) => void;
  unit?: string;
  showBoundaryControls?: boolean;
};

export function Pagination({
  label,
  page,
  pageCount,
  total,
  onPage,
  pageSize = PAGE_SIZE,
  onPageSize,
  unit,
  showBoundaryControls = true,
}: PaginationProps) {
  return (
    <nav className="grid-footer ui-pagination" aria-label={`${label} pages`}>
      <div className="ui-page-size">
        <span role="status">
          {total === 0 ? '0–0 of 0' : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}{unit ? ` ${unit}` : ''}
        </span>
        {onPageSize && (
          <>
            <span className="ui-page-size-label">Rows per page for {label}</span>
            <PopupSelect
              ariaLabel={`Rows per page for ${label}`}
              value={String(pageSize)}
              className="ui-page-size-select"
              placement="top"
              floatingMenu
              options={PAGE_SIZE_OPTIONS.map((size) => ({ value: String(size), label: `${size} per page` }))}
              onChange={(size) => onPageSize(Number(size))}
            />
          </>
        )}
      </div>
      <div className="ui-pagination-controls">
        {showBoundaryControls && (
          <button type="button" aria-label="First page" title="First page" onClick={() => onPage(1)} disabled={page <= 1}>
            <ChevronsLeft size={16} aria-hidden="true" />
          </button>
        )}
        <button type="button" aria-label="Previous page" onClick={() => onPage(page - 1)} disabled={page <= 1}>
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Previous</span>
        </button>
        <span>Page {page} of {pageCount}</span>
        <button type="button" aria-label="Next page" onClick={() => onPage(page + 1)} disabled={page >= pageCount}>
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        {showBoundaryControls && (
          <button type="button" aria-label="Last page" title="Last page" onClick={() => onPage(pageCount)} disabled={page >= pageCount}>
            <ChevronsRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </nav>
  );
}

export function usePagedRows<T>(rows: readonly T[], label: string, unit?: string, options: { showBoundaryControls?: boolean } = {}) {
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);

  function changePageSize(size: number) {
    setPageSize(size);
    setPage(1);
  }

  return {
    page: currentPage,
    pageCount,
    pageSize,
    setPage,
    visibleRows: rows.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    pagination: (
      <Pagination
        label={label}
        page={currentPage}
        pageCount={pageCount}
        total={rows.length}
        pageSize={pageSize}
        onPage={setPage}
        onPageSize={changePageSize}
        unit={unit}
        showBoundaryControls={options.showBoundaryControls}
      />
    ),
  };
}
