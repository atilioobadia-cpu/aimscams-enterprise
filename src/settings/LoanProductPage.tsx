import { useCallback, useEffect, useRef, useState } from 'react';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './branches.css';

type LoanProductView = {
  id: string;
  name: string;
  status: string;
  loanType: string;
  interestRate: number;
  interestRateType: string;
  minimumLoanAmount: number;
  maximumLoanAmount: number;
  tenureMin: number;
  tenureMax: number;
  tenureUnit: string;
};

export default function LoanProductPage() {
  const [products, setProducts] = useState<LoanProductView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const { page, pageSize, visibleRows, pagination } = usePagedRows(products, 'Loan products', 'products');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/loan-products', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load loan products.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setProducts(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan products.');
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
      <PageHeader title="Loan products" trail={[{ label: 'Settings' }, { label: 'Products' }, { label: 'Loan product' }]} />
      <section className="shell-panel" aria-label="Loan products">
        {forbidden ? (
          <ForbiddenState message="Your role cannot view products." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading loan products…" />
        ) : products.length === 0 ? (
          <EmptyState title="No loan products." description="No loan products are configured." />
        ) : (
          <div className="branch-table-wrap">
            <table className="branch-table">
              <caption className="visually-hidden">Loan products</caption>
              <thead>
                <tr>
                  <th scope="col" className="ui-serial-number">S/N</th>
                  <th scope="col">Name</th>
                  <th scope="col">Loan type</th>
                  <th scope="col">Interest rate</th>
                  <th scope="col">Loan amount</th>
                  <th scope="col">Tenure</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((p, index) => (
                  <tr key={p.id}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    <th scope="row">{p.name}</th>
                    <td>{p.loanType || 'N/A'}</td>
                    <td>{p.interestRate}% per {p.interestRateType}</td>
                    <td>{p.minimumLoanAmount.toLocaleString()} to {p.maximumLoanAmount.toLocaleString()}</td>
                    <td>{p.tenureMin} - {p.tenureMax} {p.tenureUnit}</td>
                    <td>{p.status}</td>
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
