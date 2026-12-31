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

function visiblePageNumbers(current: number, totalPages: number): number[] {
  const maxButtons = 5;
  if (totalPages <= maxButtons) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  let start = Math.max(1, current - 2);
  const end = Math.min(totalPages, start + maxButtons - 1);
  if (end - start + 1 < maxButtons) {
    start = Math.max(1, end - maxButtons + 1);
  }
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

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
  const startEntry = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endEntry = Math.min(page * pageSize, total);
  const pages = visiblePageNumbers(page, pageCount);

  return (
    <nav className="grid-footer ui-pagination" aria-label={`${label} pages`}>
      <div className="ui-page-size">
        <span role="status">
          {total === 0
            ? `Showing 0 of 0 ${unit ?? 'entries'}`
            : `Showing ${startEntry} to ${endEntry} of ${total} ${unit ?? 'entries'}`}
        </span>
      </div>
      <div className="ui-pagination-controls">
        {showBoundaryControls && (
          <button type="button" className="ui-page-nav" aria-label="First page" title="First page" onClick={() => onPage(1)} disabled={page <= 1}>
            <ChevronsLeft size={16} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="ui-page-nav" aria-label="Previous page" title="Previous page" onClick={() => onPage(page - 1)} disabled={page <= 1}>
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        {pages.map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            className={`ui-page-number${pageNumber === page ? ' is-active' : ''}`}
            aria-label={`Page ${pageNumber} of ${pageCount}`}
            aria-current={pageNumber === page ? 'page' : undefined}
            onClick={() => onPage(pageNumber)}
          >
            {pageNumber}
          </button>
        ))}
        <button type="button" className="ui-page-nav" aria-label="Next page" title="Next page" onClick={() => onPage(page + 1)} disabled={page >= pageCount}>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        {showBoundaryControls && (
          <button type="button" className="ui-page-nav" aria-label="Last page" title="Last page" onClick={() => onPage(pageCount)} disabled={page >= pageCount}>
            <ChevronsRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {onPageSize && (
        <div className="ui-page-size-picker">
          <PopupSelect
            ariaLabel={`Rows per page for ${label}`}
            value={String(pageSize)}
            className="ui-page-size-select"
            placement="top"
            floatingMenu
            options={PAGE_SIZE_OPTIONS.map((size) => ({ value: String(size), label: `${size}` }))}
            onChange={(size) => onPageSize(Number(size))}
          />
        </div>
      )}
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
