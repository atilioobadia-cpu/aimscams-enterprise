import { useState } from 'react';

export const PAGE_SIZE = 10;

type PaginationProps = {
  label: string;
  page: number;
  pageCount: number;
  total: number;
  onPage: (page: number) => void;
};

export function Pagination({ label, page, pageCount, total, onPage }: PaginationProps) {
  if (total === 0) return null;

  return (
    <nav className="grid-footer ui-pagination" aria-label={`${label} pages`}>
      <span role="status">
        {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
      </span>
      <div className="ui-pagination-controls">
        <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}>Previous</button>
        <span>Page {page} of {pageCount}</span>
        <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pageCount}>Next</button>
      </div>
    </nav>
  );
}

export function usePagedRows<T>(rows: readonly T[], label: string) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);

  return {
    page: currentPage,
    pageCount,
    visibleRows: rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    pagination: (
      <Pagination
        label={label}
        page={currentPage}
        pageCount={pageCount}
        total={rows.length}
        onPage={setPage}
      />
    ),
  };
}
