import { useEffect } from 'react';
import type { ViewerSearchInfo } from './types';

/** Reports a single-page match count to the toolbar for non-paginated previews. */
export function useReportSearchInfo(count: number, onSearchInfo?: (info: ViewerSearchInfo) => void) {
  useEffect(() => {
    onSearchInfo?.(count > 0 ? { total: count, pages: [{ page: 1, matches: count }] } : { total: 0, pages: [] });
  }, [count, onSearchInfo]);
}
