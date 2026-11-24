import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Banknote, CircleAlert, RefreshCw, UserCheck, UserPlus, Users } from 'lucide-react';
import { apiGet, isApiError } from './api/client';
import { ErrorState, ForbiddenState, LoadingState } from './ui/States';
import { PageTabs } from './ui/PageTabs';
import './accounts/loan-applications.css';

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];
type MetricKey =
  | 'totalMembers'
  | 'activeMembers'
  | 'newMembersThisMonth'
  | 'membersWithActiveLoans'
  | 'clientsWithOverdueLoanAccounts'
  | 'loansDisbursed'
  | 'amountDisbursedMinor'
  | 'loanApplicationsRecorded';
type ChartKey =
  | 'fundsInVsFundsOut'
  | 'totalSavingsSharesLoans'
  | 'riskSnapshotParBuckets'
  | 'memberGrowth'
  | 'memberActivity'
  | 'loanParticipation'
  | 'loanDisbursementTrends'
  | 'defaultsByLoanProduct'
  | 'portfolioAtRisk';
type ValueFormat = 'count' | 'minor-units';
type DashboardMetric = { state: 'ready'; value: string; format: ValueFormat; reason: string | null };
type DashboardSeries = { label: string; values: string[]; format: ValueFormat };
type DashboardChart = {
  kind: 'line' | 'bar' | 'donut';
  state: 'ready' | 'empty' | 'unavailable';
  labels: string[];
  series: DashboardSeries[];
  emptyMessage: string | null;
  reason: string | null;
};
type DashboardReport = {
  generatedAtUtc: string;
  metrics: Record<MetricKey, DashboardMetric>;
  charts: Record<ChartKey, DashboardChart>;
};
type ViewContent = {
  metrics: { key: MetricKey; label: string; icon: typeof Users }[];
  charts: { key: ChartKey; title: string }[];
};

const metricKeys: MetricKey[] = [
  'totalMembers', 'activeMembers', 'newMembersThisMonth', 'membersWithActiveLoans',
  'clientsWithOverdueLoanAccounts', 'loansDisbursed', 'amountDisbursedMinor', 'loanApplicationsRecorded',
];
const chartKeys: ChartKey[] = [
  'fundsInVsFundsOut', 'totalSavingsSharesLoans', 'riskSnapshotParBuckets', 'memberGrowth',
  'memberActivity', 'loanParticipation', 'loanDisbursementTrends', 'defaultsByLoanProduct', 'portfolioAtRisk',
];
const viewsContent: Record<View, ViewContent> = {
  Overview: {
    metrics: [
      { key: 'totalMembers', label: 'Total members', icon: Users },
      { key: 'activeMembers', label: 'Active members', icon: UserCheck },
      { key: 'newMembersThisMonth', label: 'New members this month', icon: UserPlus },
      { key: 'loansDisbursed', label: 'Loans disbursed', icon: Banknote },
    ],
    charts: [
      { key: 'memberGrowth', title: 'Member Growth' },
      { key: 'loanDisbursementTrends', title: 'Loan Disbursements' },
      { key: 'fundsInVsFundsOut', title: 'Funds In vs Funds Out' },
      { key: 'totalSavingsSharesLoans', title: 'Total Savings, Shares & Loans' },
      { key: 'riskSnapshotParBuckets', title: 'Risk Snapshot: PAR Buckets' },
    ],
  },
  Members: {
    metrics: [
      { key: 'totalMembers', label: 'Total members', icon: Users },
      { key: 'activeMembers', label: 'Active members', icon: UserCheck },
      { key: 'newMembersThisMonth', label: 'New members this month', icon: UserPlus },
      { key: 'membersWithActiveLoans', label: 'Members with active loans', icon: Banknote },
      { key: 'clientsWithOverdueLoanAccounts', label: 'Members with overdue loans', icon: CircleAlert },
    ],
    charts: [
      { key: 'memberGrowth', title: 'Member Growth' },
      { key: 'memberActivity', title: 'Member Activity' },
      { key: 'loanParticipation', title: 'Loan Participation' },
    ],
  },
  Loans: {
    metrics: [
      { key: 'loansDisbursed', label: 'Loans disbursed', icon: Banknote },
      { key: 'amountDisbursedMinor', label: 'Amount disbursed', icon: Activity },
      { key: 'loanApplicationsRecorded', label: 'Loan applications', icon: Users },
    ],
    charts: [
      { key: 'loanDisbursementTrends', title: 'Loan Disbursement Trends' },
      { key: 'defaultsByLoanProduct', title: 'Defaults by Loan Product' },
      { key: 'portfolioAtRisk', title: 'Portfolio at Risk (PAR)' },
    ],
  },
};
const chartPalette = ['var(--color-blue)', 'var(--color-success)', 'var(--color-warning)', 'var(--color-danger)'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function validDigits(value: unknown): value is string {
  return typeof value === 'string' && /^\d+$/.test(value);
}
function parseReport(value: unknown): DashboardReport | null {
  if (!isRecord(value) || typeof value.generatedAtUtc !== 'string' || !isRecord(value.metrics) || !isRecord(value.charts)) return null;
  const metrics = {} as Record<MetricKey, DashboardMetric>;
  for (const key of metricKeys) {
    const item = value.metrics[key];
    if (!isRecord(item) || item.state !== 'ready' || !validDigits(item.value) ||
      (key === 'amountDisbursedMinor' ? item.format !== 'minor-units' : item.format !== 'count') ||
      (item.reason !== null && item.reason !== undefined && typeof item.reason !== 'string')) return null;
    metrics[key] = { state: 'ready', value: item.value, format: item.format as ValueFormat, reason: (item.reason as string | null | undefined) ?? null };
  }
  if (BigInt(metrics.activeMembers.value) > BigInt(metrics.totalMembers.value) ||
    BigInt(metrics.newMembersThisMonth.value) > BigInt(metrics.totalMembers.value) ||
    BigInt(metrics.membersWithActiveLoans.value) > BigInt(metrics.totalMembers.value) ||
    BigInt(metrics.clientsWithOverdueLoanAccounts.value) > BigInt(metrics.totalMembers.value)) return null;
  const charts = {} as Record<ChartKey, DashboardChart>;
  for (const key of chartKeys) {
    const item = value.charts[key];
    if (!isRecord(item) || !['line', 'bar', 'donut'].includes(String(item.kind)) ||
      !['ready', 'empty', 'unavailable'].includes(String(item.state)) ||
      !Array.isArray(item.labels) || !item.labels.every((label) => typeof label === 'string') ||
      !Array.isArray(item.series)) return null;
    const labels = item.labels as string[];
    const series: DashboardSeries[] = [];
    for (const candidate of item.series) {
      if (!isRecord(candidate) || typeof candidate.label !== 'string' ||
        !Array.isArray(candidate.values) || candidate.values.length !== labels.length ||
        !candidate.values.every(validDigits) ||
        (candidate.format !== 'count' && candidate.format !== 'minor-units')) return null;
      series.push({ label: candidate.label, values: candidate.values as string[], format: candidate.format });
    }
    if (item.state === 'ready' && (!labels.length || !series.length)) return null;
    charts[key] = {
      kind: item.kind as DashboardChart['kind'],
      state: item.state as DashboardChart['state'],
      labels,
      series,
      emptyMessage: typeof item.emptyMessage === 'string' ? item.emptyMessage : null,
      reason: typeof item.reason === 'string' ? item.reason : null,
    };
  }
  return { generatedAtUtc: value.generatedAtUtc, metrics, charts };
}
function formatInteger(value: string) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function maxBigInt(left: bigint, right: bigint) {
  if (left > right) return left;
  return right;
}

function scaledValue(value: string, max: bigint) {
  return max === 0n ? 0 : Number((BigInt(value) * 10000n) / max) / 100;
}

function DashboardChartCard({ title, chart }: { title: string; chart: DashboardChart }) {
  if (chart.state !== 'ready') {
    const message = chart.state === 'unavailable' ? 'Data unavailable' : 'No data available yet';
    return (
      <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card dashboard-chart-empty-panel">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-chart-empty" role="status">
            {chart.state === 'unavailable' && <CircleAlert size={18} aria-hidden="true" />}
            <strong>{message}</strong>
          </div>
        </div>
      </article>
    );
  }

  const hasChartData = chart.series.some((series) => series.values.some((value) => BigInt(value) !== 0n));
  if (!hasChartData) {
    return (
      <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card dashboard-chart-empty-panel">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-chart-empty" role="status"><strong>No data available yet</strong></div>
        </div>
      </article>
    );
  }

  if (chart.kind === 'donut') {
    const values = chart.series[0]?.values ?? [];
    const total = values.reduce((sum, value) => sum + BigInt(value), 0n);
    const circumference = 263.9;
    let offset = 0;
    return (
      <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-donut-wrap">
            <svg className="dashboard-donut-svg" viewBox="0 0 120 120" role="img" aria-label={`${title} chart`}>
              <circle cx="60" cy="60" r="42" fill="none" stroke="var(--color-border)" strokeWidth="16" />
              {chart.labels.map((label, index) => {
                const amount = BigInt(values[index] ?? '0');
                const segment = total === 0n ? 0 : Number(amount * 10000n / total) / 10000 * circumference;
                const value = formatSeriesValue(values[index] ?? '0', chart.series[0]?.format ?? 'count');
                const circle = (
                  <circle key={label} cx="60" cy="60" r="42" fill="none"
                    stroke={chartPalette[index % chartPalette.length]} strokeWidth="16" tabIndex={0} aria-label={`${label}: ${value}`}
                    strokeDasharray={`${segment} ${circumference - segment}`}
                    strokeDashoffset={-offset} transform="rotate(-90 60 60)">
                    <title>{label}: {value}</title>
                  </circle>
                );
                offset += segment;
                return circle;
              })}
              <text x="60" y="57" textAnchor="middle" className="dashboard-donut-total">{formatSeriesValue(total.toString(), chart.series[0]?.format ?? 'count')}</text>
              <text x="60" y="72" textAnchor="middle" className="dashboard-donut-caption">{chart.series[0]?.label ?? 'Total'}</text>
            </svg>
            <ul className="dashboard-donut-legend">
              {chart.labels.map((label, index) => (
                <li key={label}>
                  <span><i style={{ background: chartPalette[index % chartPalette.length] }} />{label}</span>
                  <strong>{formatSeriesValue(values[index] ?? '0', chart.series[0]?.format ?? 'count')}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </article>
    );
  }

  const max = chart.series.flatMap((series) => series.values).reduce((current, value) => maxBigInt(current, BigInt(value)), 0n);
  if (chart.kind === 'line') {
    const width = Math.max(420, chart.labels.length * 48);
    const height = 220;
    const plotLeft = 18;
    const plotRight = width - 14;
    const plotTop = 16;
    const plotBottom = height - 30;
    const pointsFor = (values: string[]) => values.map((value, index) => {
      const x = chart.labels.length === 1 ? width / 2 : plotLeft + index * (plotRight - plotLeft) / (chart.labels.length - 1);
      const y = plotBottom - scaledValue(value, max) / 100 * (plotBottom - plotTop);
      return { x, y, value };
    });
    return (
      <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-line-scroll">
            <svg className="dashboard-line-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title} chart`}>
              {[0, 1, 2, 3].map((line) => {
                const y = plotTop + line * (plotBottom - plotTop) / 3;
                return <line key={line} x1={plotLeft} x2={plotRight} y1={y} y2={y} className="dashboard-chart-gridline" />;
              })}
              {chart.series.map((series, seriesIndex) => {
                const points = pointsFor(series.values);
                return (
                  <g key={series.label}>
                    <polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                      fill="none" stroke={chartPalette[seriesIndex % chartPalette.length]} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    {points.map((point, index) => (
                      <circle key={chart.labels[index]} cx={point.x} cy={point.y} r="4" tabIndex={0}
                        aria-label={`${series.label}, ${chart.labels[index]}: ${formatSeriesValue(point.value, series.format)}`}
                        fill={chartPalette[seriesIndex % chartPalette.length]}>
                        <title>{chart.labels[index]}: {formatSeriesValue(point.value, series.format)}</title>
                      </circle>
                    ))}
                  </g>
                );
              })}
              {chart.labels.map((label, index) => {
                const x = chart.labels.length === 1 ? width / 2 : plotLeft + index * (plotRight - plotLeft) / (chart.labels.length - 1);
                return <text key={label} x={x} y={height - 8} textAnchor="middle" className="dashboard-chart-label">{label}</text>;
              })}
            </svg>
          </div>
          <ChartLegend series={chart.series} />
        </div>
      </article>
    );
  }

  const amountSeries = chart.series.find((series) => series.format === 'minor-units') ?? chart.series[0];
  const countSeries = chart.series.find((series) => series !== amountSeries);
  const groups = chart.labels.map((label, index) => {
    const amount = amountSeries?.values[index] ?? '0';
    const count = countSeries?.values[index];
    const tooltip = `${label} · ${amountSeries?.label ?? 'Value'}: ${formatSeriesValue(amount, amountSeries?.format ?? 'count')}${countSeries && count !== undefined ? ` · ${countSeries.label}: ${formatSeriesValue(count, countSeries.format)}` : ''}`;
    return { label, index, amount, count, tooltip };
  });
  return (
    <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card">
      <h3 className="dashboard-panel-title">{title}</h3>
      <div className="dashboard-panel-body">
        <div className="dashboard-chart-bars-area" role="img" aria-label={`${title} chart`}>
          <div className="dashboard-chart-groups">
            {groups.map(({ label, amount, count, tooltip }) => (
              <div className="dashboard-chart-group" key={label}>
                <div className="dashboard-chart-group-bars">
                  <div className="dashboard-chart-bar-wrap" title={tooltip} role="img" aria-label={tooltip}>
                    <span className="dashboard-chart-bar-value">{formatCompactValue(amount, amountSeries?.format ?? 'count')}</span>
                    <i className="dashboard-chart-bar" style={{ height: `${scaledValue(amount, max)}%`, background: chartPalette[0] }} />
                  </div>
                </div>
                <span className="dashboard-chart-label">{label}</span>
                {countSeries && count !== undefined && <span className="dashboard-chart-count">{countSeries.label}: {formatSeriesValue(count, countSeries.format)}</span>}
              </div>
            ))}
          </div>
        </div>
        <ChartLegend series={chart.series} />
        <table className="shell-sr-only" aria-label={`${title} values`}>
          <thead><tr><th>Period</th>{chart.series.map((series) => <th key={series.label}>{series.label}</th>)}</tr></thead>
          <tbody>{chart.labels.map((label, index) => <tr key={label}><th>{label}</th>{chart.series.map((series) => <td key={series.label}>{formatSeriesValue(series.values[index] ?? '0', series.format)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </article>
  );
}

function formatMinorUnits(value: string) {
  const minorUnits = BigInt(value);
  const whole = minorUnits / 100n;
  const fraction = minorUnits % 100n;
  return fraction === 0n
    ? formatInteger(whole.toString())
    : `${formatInteger(whole.toString())}.${fraction.toString().padStart(2, '0')}`;
}

function formatSeriesValue(value: string, format: ValueFormat) {
  return format === 'minor-units' ? `TZS ${formatMinorUnits(value)}` : formatInteger(value);
}

function formatCompactValue(value: string, format: ValueFormat) {
  if (format === 'minor-units') {
    const whole = BigInt(value) / 100n;
    if (whole >= 1_000_000n) return `${(whole / 1_000_000n).toString()}M`;
    if (whole >= 1_000n) return `${(whole / 1_000n).toString()}K`;
    return formatInteger(whole.toString());
  }
  const amount = BigInt(value);
  if (amount >= 1_000_000n) return `${(amount / 1_000_000n).toString()}M`;
  if (amount >= 1_000n) return `${(amount / 1_000n).toString()}K`;
  return formatInteger(value);
}

function ChartLegend({ series }: { series: DashboardSeries[] }) {
  return (
    <ul className="dashboard-chart-legend">
      {series.map((item, index) => (
        <li key={item.label}><i style={{ background: chartPalette[index % chartPalette.length] }} />{item.label}</li>
      ))}
    </ul>
  );
}

export default function DashboardPreview() {
  const [view, setView] = useState<View>('Overview');
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const loadReport = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const payload = await apiGet<unknown>('/api/dashboard/reports', controller.signal);
      if (controller.signal.aborted) return;
      const parsed = parseReport(payload);
      if (!parsed) {
        setError('Dashboard data could not be read.');
        return;
      }
      setReport(parsed);
      setUpdatedAt(parsed.generatedAtUtc);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError('Dashboard data could not be loaded.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport();
    return () => controllerRef.current?.abort();
  }, [loadReport]);

  const content = viewsContent[view];
  const formattedUpdated = updatedAt
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(updatedAt))
    : null;

  return (
    <>
      <div className="shell-heading dashboard-heading">
        <div>
          <h1 id="dashboard-title">Dashboard</h1>
          {formattedUpdated && <p className="dashboard-updated">Updated {formattedUpdated}</p>}
        </div>
        <button type="button" className="button-secondary dashboard-refresh" onClick={() => void loadReport()} disabled={loading}>
          <RefreshCw size={15} aria-hidden="true" className={loading ? 'dashboard-refresh-icon is-spinning' : 'dashboard-refresh-icon'} />
          Refresh
        </button>
      </div>
      <section className="dashboard-home dashboard-page" aria-labelledby="dashboard-title">
        <PageTabs ariaLabel="Dashboard views" options={views.map((item) => ({ value: item, label: item }))} value={view} onChange={setView} idPrefix="dashboard" className="dashboard-tabs" />
        <div id="dashboard-panel" aria-labelledby={`dashboard-tab-${view}`} role="tabpanel">
          {loading && !report ? <LoadingState label="Loading dashboard data…" /> :
            forbidden && !report ? <ForbiddenState message="Dashboard access is not available for this account." /> :
              error && !report ? <ErrorState title="Dashboard unavailable" message={error} onRetry={() => void loadReport()} /> :
                <div className="dashboard-content">
                {error && report && <p className="dashboard-inline-error" role="status">{error} Showing the last successfully loaded report.</p>}
                <div className="dashboard-metrics">
                  {content.metrics.map(({ key, label, icon: Icon }) => {
                    const metric = report?.metrics[key];
                    return (
                      <article className="dashboard-metric-card" key={key}>
                        <span className="dashboard-metric-icon"><Icon size={17} aria-hidden="true" /></span>
                        <div className="dashboard-metric-copy">
                          <p className="dashboard-metric-label">{label}</p>
                          <strong className="dashboard-metric-value">{metric ? (metric.format === 'minor-units' ? `TZS ${formatMinorUnits(metric.value)}` : formatInteger(metric.value)) : '—'}</strong>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="dashboard-charts-grid">
                  {content.charts.map(({ key, title }) => {
                    const chart = report?.charts[key];
                    return (
                      <div className="dashboard-chart-slot-half" key={key}>
                        {chart ? <DashboardChartCard title={title} chart={chart} /> : (
                          <section className="dashboard-panel dashboard-chart-panel dashboard-chart-empty-panel"><h3 className="dashboard-panel-title">{title}</h3><div className="dashboard-panel-body"><LoadingState label="Loading chart…" /></div></section>
                        )}
                      </div>
                    );
                  })}
                </div>
                </div>}
        </div>
      </section>
    </>
  );
}
