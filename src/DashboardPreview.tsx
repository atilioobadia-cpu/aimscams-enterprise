import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, isApiError } from './api/client';
import { Link } from './routing/router';

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];

const metricKeys = [
  'totalMembers',
  'activeMembers',
  'newMembersThisMonth',
  'membersWithActiveLoans',
  'clientsWithOverdueLoanAccounts',
  'loansDisbursed',
  'amountDisbursedMinor',
  'loanApplicationsRecorded',
] as const;
const chartKeys = [
  'membersGrowth',
  'loanDisbursementsByMonth',
  'loanDisbursementsByProduct',
  'loanApplicationStages',
  'clientsByStatus',
] as const;

type MetricKey = (typeof metricKeys)[number];
type ChartKey = (typeof chartKeys)[number];
type ValueFormat = 'count' | 'minor-units';

type DashboardMetric = {
  state: 'ready';
  value: string;
  format: ValueFormat;
  reason: null;
};

type DashboardSeries = {
  label: string;
  values: string[];
  format: ValueFormat;
};

type DashboardChart = {
  state: 'ready';
  labels: string[];
  series: DashboardSeries[];
  reason: string | null;
};

type DashboardReport = {
  generatedAtUtc: string;
  metrics: Record<MetricKey, DashboardMetric>;
  charts: Record<ChartKey, DashboardChart>;
  unavailable: { key: string; title: string; reason: string }[];
};

type ReportState =
  | { kind: 'loading' }
  | { kind: 'ready'; report: DashboardReport }
  | { kind: 'error'; message: string };

type ViewDefinition = {
  metrics: readonly { key: MetricKey; label: string }[];
  charts: readonly { key: ChartKey | null; title: string; labels: string[]; seriesLabels: string[]; format: ValueFormat }[];
};

const viewContent: Record<View, ViewDefinition> = {
  Overview: {
    metrics: [
      { key: 'totalMembers', label: 'Total members' },
      { key: 'activeMembers', label: 'Active members' },
      { key: 'newMembersThisMonth', label: 'New members this month' },
      { key: 'loansDisbursed', label: 'Loans disbursed' },
    ],
    charts: [
      { key: 'membersGrowth', title: 'Members growth (cumulative)', labels: [], seriesLabels: [], format: 'count' },
      { key: 'loanDisbursementsByMonth', title: 'Loans disbursed by month', labels: [], seriesLabels: [], format: 'minor-units' },
      { key: null, title: 'Funds in vs funds out', labels: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'], seriesLabels: ['Funds in', 'Funds out'], format: 'minor-units' },
      { key: null, title: 'Total savings, shares & loans', labels: ['Savings', 'Shares', 'Loans'], seriesLabels: ['Value'], format: 'minor-units' },
      { key: null, title: 'Risk snapshot: PAR buckets', labels: ['Current', '1-30 days', '31-90 days', '90+ days'], seriesLabels: ['Amount'], format: 'minor-units' },
    ],
  },
  Members: {
    metrics: [
      { key: 'totalMembers', label: 'Total members' },
      { key: 'activeMembers', label: 'Active members' },
      { key: 'newMembersThisMonth', label: 'New members this month' },
      { key: 'membersWithActiveLoans', label: 'Members with active loan records' },
      { key: 'clientsWithOverdueLoanAccounts', label: 'Clients with overdue loan accounts' },
    ],
    charts: [
      { key: 'membersGrowth', title: 'Members growth (cumulative)', labels: [], seriesLabels: [], format: 'count' },
      { key: 'clientsByStatus', title: 'Clients by status', labels: [], seriesLabels: [], format: 'count' },
      { key: null, title: 'Loan participation', labels: ['With active loans', 'Without active loans'], seriesLabels: ['Members'], format: 'count' },
    ],
  },
  Loans: {
    metrics: [
      { key: 'loansDisbursed', label: 'Loans disbursed' },
      { key: 'amountDisbursedMinor', label: 'Amount disbursed (minor units)' },
      { key: 'loanApplicationsRecorded', label: 'Loan applications recorded' },
    ],
    charts: [
      { key: 'loanDisbursementsByMonth', title: 'Loans disbursed by month', labels: [], seriesLabels: [], format: 'minor-units' },
      { key: 'loanDisbursementsByProduct', title: 'Disbursements by product', labels: [], seriesLabels: [], format: 'minor-units' },
      { key: 'loanApplicationStages', title: 'Loan application stages', labels: [], seriesLabels: [], format: 'count' },
      { key: null, title: 'Loan defaults by product', labels: [], seriesLabels: ['Defaults'], format: 'count' },
      { key: null, title: 'PAR by aging buckets', labels: ['Current', '1-30 days', '31-90 days', '90+ days'], seriesLabels: ['Amount'], format: 'minor-units' },
    ],
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDigits(value: unknown): string | null {
  return typeof value === 'string' && /^\d+$/.test(value) ? value : null;
}

function parseFormat(value: unknown): ValueFormat | null {
  return value === 'count' || value === 'minor-units' ? value : null;
}

function parseMetric(value: unknown): DashboardMetric | null {
  if (!isRecord(value) || value.state !== 'ready' || value.reason !== null && value.reason !== undefined) {
    return null;
  }
  const metricValue = parseDigits(value.value);
  const format = parseFormat(value.format);
  if (metricValue === null || format === null) return null;
  return { state: 'ready', value: metricValue, format, reason: null };
}

function parseSeries(value: unknown, labelCount: number): DashboardSeries | null {
  if (!isRecord(value) || typeof value.label !== 'string' || !Array.isArray(value.values)) return null;
  const format = parseFormat(value.format);
  if (format === null || value.values.length !== labelCount) return null;
  const values: string[] = [];
  for (const candidate of value.values) {
    const parsed = parseDigits(candidate);
    if (parsed === null) return null;
    values.push(parsed);
  }
  return { label: value.label, values, format };
}

function parseChart(value: unknown): DashboardChart | null {
  if (!isRecord(value) || value.state !== 'ready' || !Array.isArray(value.labels)) return null;
  if (!value.labels.every((label) => typeof label === 'string')) return null;
  const labels = value.labels as string[];
  if (!Array.isArray(value.series)) return null;

  const series: DashboardSeries[] = [];
  for (const candidate of value.series) {
    const parsed = parseSeries(candidate, labels.length);
    if (parsed === null) return null;
    series.push(parsed);
  }

  let reason: string | null = null;
  if (typeof value.reason === 'string') reason = value.reason;
  else if (value.reason !== null && value.reason !== undefined) return null;

  if (labels.length === 0 && (series.length !== 0 || reason === null)) return null;
  if (labels.length > 0 && series.length === 0) return null;
  return { state: 'ready', labels, series, reason };
}

function parseReport(value: unknown): DashboardReport | null {
  if (!isRecord(value) || typeof value.generatedAtUtc !== 'string') return null;
  if (!isRecord(value.metrics) || !isRecord(value.charts) || !Array.isArray(value.unavailable)) return null;

  const metrics = {} as Record<MetricKey, DashboardMetric>;
  for (const key of metricKeys) {
    const parsed = parseMetric(value.metrics[key]);
    if (parsed === null) return null;
    metrics[key] = parsed;
  }
  if (BigInt(metrics.activeMembers.value) > BigInt(metrics.totalMembers.value)) return null;

  const charts = {} as Record<ChartKey, DashboardChart>;
  for (const key of chartKeys) {
    const parsed = parseChart(value.charts[key]);
    if (parsed === null) return null;
    charts[key] = parsed;
  }

  const unavailable: { key: string; title: string; reason: string }[] = [];
  for (const candidate of value.unavailable) {
    if (!isRecord(candidate) || typeof candidate.key !== 'string' ||
        typeof candidate.title !== 'string' || typeof candidate.reason !== 'string') {
      return null;
    }
    unavailable.push({ key: candidate.key, title: candidate.title, reason: candidate.reason });
  }

  return { generatedAtUtc: value.generatedAtUtc, metrics, charts, unavailable };
}

function groupDigits(value: string): string {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatKiloMega(value: string): string {
  const num = Number(value);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return groupDigits(value);
}

function makeEmptyChart(labels: string[], seriesLabels: string[], format: ValueFormat): DashboardChart {
  return {
    state: 'ready',
    labels,
    series: seriesLabels.map((label) => ({
      label,
      values: labels.map(() => '0'),
      format,
    })),
    reason: null,
  };
}

function DashboardBarChart({ title, chart }: { title: string; chart: DashboardChart }) {
  const series = chart.series;
  if (!series.length || !chart.labels.length) {
    return <p className="dashboard-panel-note">No data available.</p>;
  }

  const width = 420;
  const height = 160;
  const left = 12;
  const right = 12;
  const top = 24;
  const bottom = 38;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const allValues = series.flatMap((s) => s.values.map((v) => BigInt(v)));
  let max = 0n;
  for (const value of allValues) {
    if (value > max) max = value;
  }
  if (max === 0n) max = 1n;
  const band = plotWidth / Math.max(chart.labels.length, 1);
  const barWidth = series.length > 1 ? band * 0.28 : band * 0.64;
  const seriesGap = band * 0.04;

  return (
    <>
      {series.some((s) => s.format === 'minor-units') && (
        <p className="dashboard-panel-note">Values are integer minor units.</p>
      )}
      <svg
        className="dashboard-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title}: bar chart from database records`}
        preserveAspectRatio="xMidYMid meet"
      >
        <title>{title}</title>
        <line className="dashboard-chart-axis" x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} />
        {chart.labels.map((label, index) => {
          const groupStart = left + index * band + band * 0.08;
          return (
            <g key={label}>
              {series.map((currentSeries, seriesIndex) => {
                const value = BigInt(currentSeries.values[index]);
                const barHeight = max === 0n ? 0 : Number((value * BigInt(plotHeight)) / max);
                const x = groupStart + seriesIndex * (barWidth + seriesGap);
                const y = height - bottom - barHeight;
                return (
                  <g key={`${label}-${currentSeries.label}`}>
                    <rect
                      className="dashboard-chart-bar"
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={2}
                      data-series={currentSeries.label}
                    />
                    <text className="dashboard-chart-value" x={x + barWidth / 2} y={Math.max(y - 5, 13)} textAnchor="middle">
                      {formatKiloMega(currentSeries.values[index])}
                    </text>
                  </g>
                );
              })}
              <text className="dashboard-chart-label" x={groupStart + (series.length * (barWidth + seriesGap) - seriesGap) / 2} y={height - 12} textAnchor="middle">
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      {series.length > 1 && (
        <ul className="dashboard-chart-legend" aria-label={`${title} series`}>
          {series.map((currentSeries) => (
            <li className="dashboard-chart-legend-item" key={currentSeries.label}>
              <span className="dashboard-chart-legend-swatch" aria-hidden="true" />
              {currentSeries.label}
            </li>
          ))}
        </ul>
      )}
      <dl className="dashboard-panel-rows">
        {chart.labels.map((label, index) => (
          <div className="dashboard-panel-row" key={`row-${label}`}>
            <dt>{label}</dt>
            <dd>
              {series.map((currentSeries) => (
                <span className="dashboard-panel-value" key={currentSeries.label}>
                  {groupDigits(currentSeries.values[index])}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export default function DashboardPreview() {
  const [view, setView] = useState<View>('Overview');
  const [reportState, setReportState] = useState<ReportState>({ kind: 'loading' });
  const requestVersion = useRef(0);
  const isInitialLoad = useRef(true);

  const loadReport = useCallback(async (signal?: AbortSignal) => {
    const version = ++requestVersion.current;
    if (!isInitialLoad.current) {
      setReportState({ kind: 'loading' });
    }
    isInitialLoad.current = false;
    try {
      const result = await apiGet<unknown>('/api/dashboard/reports', signal);
      if (signal?.aborted || version !== requestVersion.current) return;
      const parsed = parseReport(result);
      setReportState(parsed === null
        ? { kind: 'error', message: 'Report data could not be read.' }
        : { kind: 'ready', report: parsed });
    } catch (error) {
      if (signal?.aborted || version !== requestVersion.current) return;
      const status = isApiError(error) ? error.status : null;
      setReportState({
        kind: 'error',
        message: status === 401 ? 'Sign in to view report data.'
          : status === 403 ? 'You do not have access to report data.'
          : 'Report data could not be loaded.',
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadReport(controller.signal);
    return () => {
      requestVersion.current += 1;
      controller.abort();
    };
  }, [loadReport]);

  const content = viewContent[view];
  const report = reportState.kind === 'ready' ? reportState.report : null;
  const status = report === null
    ? reportState.kind === 'error' ? reportState.message : 'Loading database report.'
    : report.metrics.totalMembers.value === '0'
      ? 'No records in the current branch scope.'
      : 'Showing records in your granted branch scope.';

  // Build chart list: use backend data if available, otherwise show 0/empty
  const charts = content.charts.map(({ key, title, labels, seriesLabels, format }) => {
    if (key !== null && report?.charts[key]) {
      return { title, chart: report.charts[key] };
    }
    // Only show empty charts when report is ready (not on error)
    if (report !== null) {
      if (key !== null) {
        return { title, chart: makeEmptyChart(labels.length ? labels : ['No data'], seriesLabels.length ? seriesLabels : ['Value'], format) };
      }
      if (labels.length > 0 && seriesLabels.length > 0) {
        return { title, chart: makeEmptyChart(labels, seriesLabels, format) };
      }
    }
    return { title, chart: null };
  });

  return (
    <>
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <Link to="/dashboard">Home</Link>
        <span aria-hidden="true">&gt;</span>
        <span className="shell-breadcrumb-current">Dashboard</span>
      </nav>
      <div className="shell-heading">
        <div>
          <p>Workspace</p>
          <h1>Dashboard</h1>
        </div>
      </div>
      <section className="shell-panel" aria-labelledby="dashboard-title">
        <div className="shell-panel-header">
          <h2 id="dashboard-title">Dashboard</h2>
          <div className="panel-actions">
            <button type="button" className="panel-action" onClick={() => void loadReport()}>
              Refresh
            </button>
          </div>
        </div>
        <div className="shell-tabs" role="tablist" aria-label="Dashboard views">
          {views.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={view === item}
              className={`shell-tab${view === item ? ' is-active' : ''}`}
              onClick={() => setView(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="dashboard-content">
          <div className="dashboard-notice">
            <strong>Report data</strong>
            <p role="status" aria-live="polite">
              {status}
              {reportState.kind === 'loading' && <span className="dashboard-loading-indicator" aria-hidden="true" />}
            </p>
          </div>
          <div className="dashboard-metrics">
            {content.metrics.map(({ key, label }) => (
              <div className="dashboard-metric" key={key}>
                <span>{label}</span>
                <strong>{report ? groupDigits(report.metrics[key].value) : '0'}</strong>
                <small>{report?.metrics[key].format === 'minor-units' ? 'minor units' : 'records'}</small>
              </div>
            ))}
          </div>
          <div className="dashboard-panels">
            {charts.map(({ title, chart }) => (
              <section className="dashboard-data-panel" key={title}>
                <h3>{title}</h3>
                <div className="dashboard-panel-body">
                  {chart ? (
                    <DashboardBarChart title={title} chart={chart} />
                  ) : (
                    <p className="dashboard-panel-note">
                      {reportState.kind === 'loading' ? 'Loading database report.' : 'No data available.'}
                    </p>
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}