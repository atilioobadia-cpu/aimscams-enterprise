import { useCallback, useEffect, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { apiGet, isApiError } from '../api/client';
import { formatDate } from '../ui/format';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './ReconciliationReportPage.css';

type MemberChurnSummary = {
  totalMembers: number;
  activeMembers: number;
  exitedMembers: number;
  newMembersInPeriod: number;
  periodFrom: string | null;
  periodTo: string | null;
};

function share(part: number, whole: number): string {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return '?';
  return ((part / whole) * 100).toFixed(1) + '% of members';
}

export default function MemberChurnReportPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [summary, setSummary] = useState<MemberChurnSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const query = appliedFrom && appliedTo
      ? '?from=' + encodeURIComponent(appliedFrom) + '&to=' + encodeURIComponent(appliedTo)
      : '';
    setLoading(true);
    setError(null);
    setForbidden(false);
    apiGet<MemberChurnSummary>('/api/reports/member-churn' + query, controller.signal)
      .then((payload) => {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          throw new Error('The member churn response was not a summary object.');
        }
        setSummary(payload);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setSummary(null);
        setForbidden(isApiError(requestError) && requestError.status === 403);
        setError(requestError instanceof Error ? requestError.message : 'Member churn could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [appliedFrom, appliedTo, retryToken]);

  const submit = useCallback(() => {
    if (from && to && from > to) {
      setError('The start date must be on or before the end date.');
      setSummary(null);
      return;
    }
    setError(null);
    setAppliedFrom(from);
    setAppliedTo(to);
    setRetryToken((value) => value + 1);
  }, [from, to]);

  const clear = useCallback(() => {
    setFrom('');
    setTo('');
    setAppliedFrom('');
    setAppliedTo('');
    setError(null);
    setRetryToken((value) => value + 1);
  }, []);

  const periodApplied = Boolean(summary?.periodFrom && summary?.periodTo);

  return (
    <div className="reconciliation-page">
      <div className="shell-heading">
        <div><h1>Member churn report</h1></div>
      </div>
      <section className="shell-panel reconciliation-section" aria-label="Member churn report">
        <header className="shell-panel-header"><h2>Reporting period</h2></header>
        <div className="reconciliation-section-content">
          <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
            <label className="accounts-filter-date" htmlFor="member-churn-from"><span>Start date</span><DatePicker id="member-churn-from" value={from} onChange={setFrom} /></label>
            <label className="accounts-filter-date" htmlFor="member-churn-to"><span>End date</span><DatePicker id="member-churn-to" value={to} onChange={setTo} /></label>
            <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<Play />} className="button-primary" onClick={submit} disabled={loading}>Submit</ActionButton>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clear} disabled={loading}>Clear filters</ActionButton>
            </div>
          </div>
          <p className="report-period-note">
            A new member count is only counted for a period when both dates are supplied. Without a period the count falls back to all members.
          </p>
        </div>
      </section>
      <section className="shell-panel reconciliation-section" aria-label="Member churn results">
        <header className="shell-panel-header"><h2>Membership movement</h2></header>
        <div className="reconciliation-section-content">
          {loading ? <LoadingState label="Loading member churn?" />
            : forbidden ? <ForbiddenState message="Reading member churn requires the reports view permission." />
              : error ? <ErrorState message={error} onRetry={() => setRetryToken((value) => value + 1)} />
                : !summary ? <ErrorState message="No member churn summary was returned." onRetry={() => setRetryToken((value) => value + 1)} />
                  : (
                    <>
                      <dl className="loan-reconciliation-summary">
                        <div><dt>Total members</dt><dd>{Number(summary.totalMembers ?? 0).toLocaleString()}</dd></div>
                        <div><dt>Active members</dt><dd>{Number(summary.activeMembers ?? 0).toLocaleString()}</dd></div>
                        <div><dt>Exited members</dt><dd>{Number(summary.exitedMembers ?? 0).toLocaleString()}</dd></div>
                        <div><dt>New members in period</dt><dd>{Number(summary.newMembersInPeriod ?? 0).toLocaleString()}</dd></div>
                        <div><dt>Active share</dt><dd>{share(Number(summary.activeMembers ?? 0), Number(summary.totalMembers ?? 0))}</dd></div>
                        <div><dt>Exit share</dt><dd>{share(Number(summary.exitedMembers ?? 0), Number(summary.totalMembers ?? 0))}</dd></div>
                        <div><dt>Period</dt><dd>{periodApplied ? formatDate(summary.periodFrom as string) + ' to ' + formatDate(summary.periodTo as string) : 'No period applied'}</dd></div>
                        <div><dt>Period status</dt><dd>{periodApplied ? 'Counted from member joining dates' : 'New member count equals total members'}</dd></div>
                      </dl>
                      <p className="report-period-note">A member is exited when the status is EXITED or an exit date is recorded.</p>
                    </>
                  )}
        </div>
      </section>
    </div>
  );
}
