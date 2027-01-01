import { useCallback, useEffect, useState } from 'react';
import { Download, Play, RotateCcw, UserRoundMinus } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv, downloadExcel } from '../ui/download';
import { downloadPdf } from '../ui/downloadPdf';
import { apiGet, isApiError } from '../api/client';
import { formatDate } from '../ui/format';
import { notify } from '../ui/notify';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './ReconciliationReportPage.css';
import './reports.css';

type MemberChurnSummary = {
  totalMembers: number;
  activeMembers: number;
  exitedMembers: number;
  newMembersInPeriod: number;
  periodFrom: string | null;
  periodTo: string | null;
};

function share(part: number, whole: number): string {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return '—';
  return `${((part / whole) * 100).toFixed(1)}% of members`;
}

export default function MemberChurnReportPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [appliedPeriod, setAppliedPeriod] = useState({ from: '', to: '', revision: 0 });
  const [summary, setSummary] = useState<MemberChurnSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const query = appliedPeriod.from && appliedPeriod.to
      ? `?from=${encodeURIComponent(appliedPeriod.from)}&to=${encodeURIComponent(appliedPeriod.to)}`
      : '';
    setLoading(true);
    setError(null);
    setForbidden(false);
    apiGet<MemberChurnSummary>(`/api/reports/member-churn${query}`, controller.signal)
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
  }, [appliedPeriod]);

  const submit = useCallback(() => {
    if (from && to && from > to) {
      setError('The start date must be on or before the end date.');
      setSummary(null);
      return;
    }
    setError(null);
    setAppliedPeriod((period) => ({ from, to, revision: period.revision + 1 }));
  }, [from, to]);

  const clear = useCallback(() => {
    setFrom('');
    setTo('');
    setAppliedPeriod((period) => ({ from: '', to: '', revision: period.revision + 1 }));
    setError(null);
  }, []);

  const periodApplied = Boolean(summary?.periodFrom && summary?.periodTo);
  const periodLabel = periodApplied && summary?.periodFrom && summary?.periodTo
    ? `${formatDate(summary.periodFrom)} to ${formatDate(summary.periodTo)}`
    : 'All time';

  function exportSummary(format: 'pdf' | 'excel' | 'csv') {
    if (!summary) return;
    const headers = ['Metric', 'Value'];
    const rows = [
      ['Total members', String(summary.totalMembers ?? 0)],
      ['Active members', String(summary.activeMembers ?? 0)],
      ['Exited members', String(summary.exitedMembers ?? 0)],
      ['New members in period', String(summary.newMembersInPeriod ?? 0)],
      ['Active share', share(Number(summary.activeMembers ?? 0), Number(summary.totalMembers ?? 0))],
      ['Exit share', share(Number(summary.exitedMembers ?? 0), Number(summary.totalMembers ?? 0))],
      ['Period', periodLabel],
    ];
    try {
      if (format === 'pdf') downloadPdf('member-churn-report', headers, rows);
      else if (format === 'excel') downloadExcel('member-churn-report.xls', headers, rows);
      else downloadCsv('member-churn-report.csv', headers, rows);
      notify.success({ title: 'Report downloaded', message: `Member Churn Report was exported as ${format.toUpperCase()}.` });
    } catch (cause) {
      notify.error({ title: 'Report download failed', message: cause instanceof Error ? cause.message : 'The report could not be exported.' });
    }
  }

  return (
    <div className="report-page">
      <div className="shell-heading loans-page-heading report-page-header">
        <div className="report-page-heading">
          <h1>
            <UserRoundMinus className="loans-title-icon" size={22} aria-hidden="true" />
            Member Churn Report
          </h1>
        </div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download size={14} />} className="button-secondary report-download-action" disabled={!summary || loading} onClick={() => exportSummary('pdf')}>Download PDF</ActionButton>
          <ActionButton type="button" icon={<Download size={14} />} className="button-secondary report-download-action" disabled={!summary || loading} onClick={() => exportSummary('excel')}>Download Excel</ActionButton>
          <ActionButton type="button" icon={<Download size={14} />} className="button-secondary report-download-action" disabled={!summary || loading} onClick={() => exportSummary('csv')}>Download CSV</ActionButton>
        </div>
      </div>

      <section className="shell-panel report-page-panel" aria-label="Member churn report filters">
        <div className="report-filters report-crb-toolbar">
          <label className="accounts-filter-date report-filter-field-block" htmlFor="member-churn-from">
            <span>Start date</span>
            <DatePicker id="member-churn-from" value={from} onChange={setFrom} />
          </label>
          <label className="accounts-filter-date report-filter-field-block" htmlFor="member-churn-to">
            <span>End date</span>
            <DatePicker id="member-churn-to" value={to} onChange={setTo} />
          </label>
          <div className="report-crb-actions">
            <ActionButton type="button" icon={<Play size={14} />} className="button-primary" onClick={submit} disabled={loading}>Submit</ActionButton>
            <ActionButton type="button" icon={<RotateCcw size={14} />} className="button-secondary" onClick={clear} disabled={loading}>Clear filters</ActionButton>
          </div>
        </div>
      </section>

      <section className="shell-panel report-page-panel" aria-label="Member churn results">
        <header className="report-card-subheader">
          <h2>Membership Movement</h2>
        </header>
        <div className="report-churn-content">
          {loading ? <LoadingState label="Loading member churn" />
            : forbidden ? <ForbiddenState message="Reading member churn requires the reports view permission." />
              : error ? <ErrorState message={error} onRetry={() => setAppliedPeriod((period) => ({ ...period, revision: period.revision + 1 }))} />
                : !summary ? <ErrorState message="No member churn summary was returned." onRetry={() => setAppliedPeriod((period) => ({ ...period, revision: period.revision + 1 }))} />
                  : (
                    <dl className="report-churn-kpi-grid">
                      <div className="report-churn-kpi-card"><dt>Total members</dt><dd className="is-accent">{Number(summary.totalMembers ?? 0).toLocaleString()}</dd></div>
                      <div className="report-churn-kpi-card"><dt>Active members</dt><dd className="is-positive">{Number(summary.activeMembers ?? 0).toLocaleString()}</dd></div>
                      <div className="report-churn-kpi-card"><dt>Exited members</dt><dd className="is-muted">{Number(summary.exitedMembers ?? 0).toLocaleString()}</dd></div>
                      <div className="report-churn-kpi-card"><dt>New members in period</dt><dd className="is-accent">{Number(summary.newMembersInPeriod ?? 0).toLocaleString()}</dd></div>
                      <div className="report-churn-kpi-card"><dt>Active share</dt><dd>{share(Number(summary.activeMembers ?? 0), Number(summary.totalMembers ?? 0))}</dd></div>
                      <div className="report-churn-kpi-card"><dt>Exit share</dt><dd>{share(Number(summary.exitedMembers ?? 0), Number(summary.totalMembers ?? 0))}</dd></div>
                      <div className="report-churn-kpi-card is-wide"><dt>Period</dt><dd>{periodLabel}</dd></div>
                    </dl>
                  )}
        </div>
      </section>
    </div>
  );
}
