import { useCallback, useEffect, useRef, useState } from 'react';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../settings/branches.css';

type LoanView = {
  id: string;
  accountNumber: string;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  status: string;
  tenure: number;
  tenureUnit: string;
  loanAmount: number;
  balance: number;
  createdDate: string;
  overdueDays: number;
  provisioningStatus: string | null;
};

export default function LoansPage() {
  const [loans, setLoans] = useState<LoanView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [tab, setTab] = useState<'active' | 'new' | 'closed'>('active');
  const controllerRef = useRef<AbortController | null>(null);
  const filteredLoans = loans.filter((l) => {
    if (tab === 'active') return l.status !== 'Closed' && l.status !== 'New';
    if (tab === 'new') return l.status === 'New';
    return l.status === 'Closed';
  });
  const { visibleRows, pagination, setPage } = usePagedRows(filteredLoans, 'Loans', 'loans');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/access/loan-accounts', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load loans.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setLoans(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loans.');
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
      <PageHeader title="Loans" trail={[{ label: 'Accounts' }, { label: 'Loans' }]} />
      <section className="shell-panel" aria-label="Loans">
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
          {(['active', 'new', 'closed'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => { setTab(t); setPage(1); }}>
              {t === 'active' ? 'Active' : t === 'new' ? 'New' : 'Closed'}
            </button>
          ))}
        </div>
        {forbidden ? (
          <ForbiddenState message="Your role cannot view loans." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading loans…" />
        ) : filteredLoans.length === 0 ? (
          <EmptyState title="No loans." description="No loans match this filter." />
        ) : (
          <div className="branch-table-wrap">
            <table className="branch-table">
              <caption className="visually-hidden">Loans</caption>
              <thead>
                <tr>
                  <th scope="col">Account number</th>
                  <th scope="col">Member name</th>
                  <th scope="col">Product</th>
                  <th scope="col">Loan officer</th>
                  <th scope="col">Status</th>
                  <th scope="col">Tenure</th>
                  <th scope="col">Loan amount</th>
                  <th scope="col">Balance</th>
                  <th scope="col">Created date</th>
                  <th scope="col">Overdue days</th>
                  <th scope="col">Provisioning</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((l) => (
                  <tr key={l.id}>
                    <th scope="row">{l.accountNumber}</th>
                    <td>{l.memberName}</td>
                    <td>{l.productName}</td>
                    <td>{l.loanOfficerName}</td>
                    <td>{l.status}</td>
                    <td>{l.tenure} {l.tenureUnit}</td>
                    <td>{l.loanAmount?.toLocaleString()}</td>
                    <td>{l.balance?.toLocaleString()}</td>
                    <td>{new Date(l.createdDate).toLocaleDateString()}</td>
                    <td>{l.overdueDays}</td>
                    <td>{l.provisioningStatus || 'N/A'}</td>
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
