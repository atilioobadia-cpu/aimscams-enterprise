import { useState } from 'react';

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
}: PaginationProps) {
  return (
    <nav className="grid-footer ui-pagination" aria-label={`${label} pages`}>
      <div className="ui-page-size">
        <span role="status">
          {total === 0 ? '0–0 of 0' : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}{unit ? ` ${unit}` : ''}
        </span>
        {onPageSize && (
          <label>
            <span className="visually-hidden">Rows per page for {label}</span>
            <select
              value={pageSize}
              aria-label={`Rows per page for ${label}`}
              onChange={(event) => onPageSize(Number(event.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>{size} per page</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="ui-pagination-controls">
        <button type="button" aria-label="Previous page" onClick={() => onPage(page - 1)} disabled={page <= 1}>Previous</button>
        <span>Page {page} of {pageCount}</span>
        <button type="button" aria-label="Next page" onClick={() => onPage(page + 1)} disabled={page >= pageCount}>Next</button>
      </div>
    </nav>
  );
}

export function usePagedRows<T>(rows: readonly T[], label: string, unit?: string) {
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
      />
    ),
  };
}
