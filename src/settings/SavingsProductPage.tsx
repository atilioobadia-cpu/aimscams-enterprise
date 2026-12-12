import { useCallback, useEffect, useRef, useState } from 'react';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './branches.css';

type SavingsProductView = {
  id: string;
  name: string;
  type: string;
  description: string | null;
  minimumBalance: number;
  minimumTransactionAmount: number;
  maximumTransactionAmount: number;
  allowedAsGuarantor: boolean;
  allowedAsCollateral: boolean;
  primaryAccount: boolean;
  allowedMultipleAccounts: boolean;
  allowInterestPayout: boolean;
};

export default function SavingsProductPage() {
  const [products, setProducts] = useState<SavingsProductView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const { page, pageSize, visibleRows, pagination } = usePagedRows(products, 'Savings products', 'products');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/savings-products', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load savings products.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setProducts(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load savings products.');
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
      <PageHeader title="Savings products" trail={[{ label: 'Settings' }, { label: 'Products' }, { label: 'Savings product' }]} />
      <section className="shell-panel" aria-label="Savings products">
        {forbidden ? (
          <ForbiddenState message="Your role cannot view products." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading savings products…" />
        ) : products.length === 0 ? (
          <EmptyState title="No savings products." description="No savings products are configured." />
        ) : (
          <div className="branch-table-wrap">
            <table className="branch-table">
              <caption className="visually-hidden">Savings products</caption>
              <thead>
                <tr>
                  <th scope="col" className="ui-serial-number">S/N</th>
                  <th scope="col">Name</th>
                  <th scope="col">Type</th>
                  <th scope="col">Min balance</th>
                  <th scope="col">Min txn</th>
                  <th scope="col">Max txn</th>
                  <th scope="col">Primary</th>
                  <th scope="col">Interest payout</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((p, index) => (
                  <tr key={p.id}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    <th scope="row">{p.name}</th>
                    <td>{p.type}</td>
                    <td>{p.minimumBalance.toLocaleString()}</td>
                    <td>{p.minimumTransactionAmount.toLocaleString()}</td>
                    <td>{p.maximumTransactionAmount.toLocaleString()}</td>
                    <td>{p.primaryAccount ? 'Yes' : 'No'}</td>
                    <td>{p.allowInterestPayout ? 'Yes' : 'No'}</td>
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
