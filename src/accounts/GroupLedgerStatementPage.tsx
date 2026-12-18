import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { getLedgerStatement, type LedgerStatementView } from '../api/transactions';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useLocation } from '../routing/router';
import '../accounts/loan-applications.css';

export default function GroupLedgerStatementPage() {
  const location = useLocation();
  const groupCode = new URLSearchParams(location.search).get('groupCode') ?? '';
  const [statement, setStatement] = useState<LedgerStatementView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setForbidden(false);
    getLedgerStatement({ groupCode: groupCode || undefined, take: 5000 })
      .then((payload) => { if (!controller.signal.aborted) setStatement(payload); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden((cause as { status?: number })?.status === 403);
        setError(cause instanceof Error ? cause.message : 'The group ledger statement could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [groupCode]);

  const entries = useMemo(() => statement?.entries ?? [], [statement]);

  return (
    <>
      <div className="shell-heading">
        <div><h1>Group Ledger Statement</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}} disabled>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Group Ledger Statement">
        {loading ? <LoadingState label="Loading group ledger statement" />
          : forbidden ? <ForbiddenState />
            : error ? <ErrorState message={error} onRetry={() => setStatement((s) => s)} />
              : !statement ? null
                : <div className="loan-applications-table-wrap">
                  <table className="loan-applications-table">
                    <thead><tr>
                      <th scope="col">Date</th>
                      <th scope="col">Number</th>
                      <th scope="col">Ledger</th>
                      <th scope="col">Type</th>
                      <th scope="col" className="report-number-column">Debit (TZS)</th>
                      <th scope="col" className="report-number-column">Credit (TZS)</th>
                      <th scope="col" className="report-number-column">Balance (TZS)</th>
                    </tr></thead>
                    <tbody>
                      {entries.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No entries for this period.</td></tr>
                        : entries.map((entry) => <tr key={`${entry.transactionId}:${entry.entryNumber}`}>
                          <td>{entry.postingDate}</td>
                          <td>{entry.entryNumber}</td>
                          <td>{entry.ledgerLabel}</td>
                          <td>{entry.transactionType}</td>
                          <td className="report-number-column">{entry.debitMinorUnits}</td>
                          <td className="report-number-column">{entry.creditMinorUnits}</td>
                          <td className="report-number-column">{entry.balanceMinorUnits}</td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
      </section>
    </>
  );
}