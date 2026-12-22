import { useCallback, useEffect, useRef, useState } from 'react';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { formatDate } from '../ui/format';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './branches.css';

type InterestRateView = {
  id: string;
  name: string;
  description: string | null;
  frequencyType: string;
  frequency: number;
  startDate: string;
  endDate: string;
  interestRateType: string;
};

export default function InterestRatePage() {
  const [items, setItems] = useState<InterestRateView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const { page, pageSize, visibleRows, pagination } = usePagedRows(items, 'Interest rates', 'rates');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/interest-rates', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load interest rates.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setItems(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load interest rates.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return (
    <>
      <PageHeader title="Interest rates" trail={[{ label: 'Settings' }, { label: 'Products' }, { label: 'Interest rate' }]} />
      <section className="shell-panel" aria-label="Interest rates">
        {forbidden ? (
          <ForbiddenState message="Your role cannot view products." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading interest rates…" />
        ) : items.length === 0 ? (
          <EmptyState title="No interest rates." description="No interest rates are configured." />
        ) : (
          <div className="branch-table-wrap">
            <table className="branch-table">
              <caption className="visually-hidden">Interest rates</caption>
              <thead>
                <tr>
                  <th scope="col" className="ui-serial-number">S/N</th>
                  <th scope="col">Name</th>
                  <th scope="col">Frequency type</th>
                  <th scope="col">Frequency</th>
                  <th scope="col">Start date</th>
                  <th scope="col">End date</th>
                  <th scope="col">Type</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((r, index) => (
                  <tr key={r.id}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    <th scope="row">{r.name}</th>
                    <td>{r.frequencyType}</td>
                    <td>{r.frequency}</td>
                    <td>{formatDate(r.startDate)}</td>
                    <td>{formatDate(r.endDate)}</td>
                    <td>{r.interestRateType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination}
          </div>
        )}
      </section>
    </>
  );
}
