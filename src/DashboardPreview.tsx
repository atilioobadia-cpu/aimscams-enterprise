import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Banknote, CircleAlert, RefreshCw, UserCheck, UserPlus, Users } from 'lucide-react';
import { apiGet, isApiError } from './api/client';
import { ErrorState, ForbiddenState, LoadingState } from './ui/States';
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
      { key: 'memberGrowth', title: 'Member growth' },
      { key: 'loanDisbursementTrends', title: 'Loan disbursements' },
      { key: 'fundsInVsFundsOut', title: 'Funds in vs funds out' },
      { key: 'totalSavingsSharesLoans', title: 'Savings, shares and loans' },
      { key: 'riskSnapshotParBuckets', title: 'Risk snapshot' },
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
      { key: 'memberGrowth', title: 'Member growth' },
      { key: 'memberActivity', title: 'Member activity' },
      { key: 'loanParticipation', title: 'Loan participation' },
    ],
  },
  Loans: {
    metrics: [
      { key: 'loansDisbursed', label: 'Loans disbursed', icon: Banknote },
      { key: 'amountDisbursedMinor', label: 'Disbursed amount (minor units)', icon: Activity },
      { key: 'loanApplicationsRecorded', label: 'Loan applications', icon: Users },
    ],
    charts: [
      { key: 'loanDisbursementTrends', title: 'Loan disbursement trends' },
      { key: 'defaultsByLoanProduct', title: 'Defaults by loan product' },
      { key: 'portfolioAtRisk', title: 'Portfolio at risk' },
    ],
  },
};
const chartPalette = ['var(--color-blue)', 'var(--color-success, #16a085)', 'var(--color-warning, #e5a823)', 'var(--color-danger, #d9534f)'];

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
      (item.format !== 'count' && item.format !== 'minor-units') ||
      (item.reason !== null && item.reason !== undefined && typeof item.reason !== 'string')) return null;
    metrics[key] = { state: 'ready', value: item.value, format: item.format, reason: (item.reason as string | null | undefined) ?? null };
  }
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
function scaledValue(value: string, max: bigint) {
  return max === 0n ? 0 : Number((BigInt(value) * 10000n) / max) / 100;
}

function DashboardChartCard({ title, chart }: { title: string; chart: DashboardChart }) {
  if (chart.state !== 'ready') {
    const unavailable = chart.state === 'unavailable';
    return (
      <section className="dashboard-panel dashboard-chart-panel">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-chart-empty">
            <CircleAlert className="dashboard-chart-empty-icon" size={22} aria-hidden="true" />
            <strong>{unavailable ? 'Not available yet' : (chart.emptyMessage ?? 'No data available yet')}</strong>
            {unavailable && chart.reason && <p>{chart.reason}</p>}
          </div>
        </div>
      </section>
    );
  }

  if (chart.kind === 'donut') {
    const values = chart.series[0]?.values ?? [];
    const total = values.reduce((sum, value) => sum + BigInt(value), 0n);
    const circumference = 263.9;
    let offset = 0;
    return (
      <section className="dashboard-panel dashboard-chart-panel">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-donut-wrap">
            <svg className="dashboard-donut-svg" viewBox="0 0 120 120" role="img" aria-label={title}>
              <circle cx="60" cy="60" r="42" fill="none" stroke="var(--color-border)" strokeWidth="16" />
              {chart.labels.map((label, index) => {
                const amount = BigInt(values[index] ?? '0');
                const segment = total === 0n ? 0 : Number(amount * 10000n / total) / 10000 * circumference;
                const circle = (
                  <circle key={label} cx="60" cy="60" r="42" fill="none"
                    stroke={chartPalette[index % chartPalette.length]} strokeWidth="16"
                    strokeDasharray={segment + ' ' + (circumference - segment)}
                    strokeDashoffset={-offset} transform="rotate(-90 60 60)">
                    <title>{label}: {formatInteger(values[index] ?? '0')}</title>
                  </circle>
                );
                offset += segment;
                return circle;
              })}
              <text x="60" y="57" textAnchor="middle" className="dashboard-donut-total">{formatInteger(total.toString())}</text>
              <text x="60" y="72" textAnchor="middle" className="dashboard-donut-caption">members</text>
            </svg>
            <ul className="dashboard-donut-legend">
              {chart.labels.map((label, index) => (
                <li key={label}>
                  <span><i style={{ background: chartPalette[index % chartPalette.length] }} />{label}</span>
                  <strong>{formatInteger(values[index] ?? '0')}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    );
  }

  const max = chart.series.flatMap((series) => series.values).reduce((current, value) => {
    const parsed = BigInt(value);
    return parsed > current ? parsed : current;
  }, 0n);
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
      <section className="dashboard-panel dashboard-chart-panel">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-line-scroll">
            <svg className="dashboard-line-svg" viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={title}>
              {[0, 1, 2, 3].map((line) => {
                const y = plotTop + line * (plotBottom - plotTop) / 3;
                return <line key={line} x1={plotLeft} x2={plotRight} y1={y} y2={y} className="dashboard-chart-gridline" />;
              })}
              {chart.series.map((series, seriesIndex) => {
                const points = pointsFor(series.values);
                return (
                  <g key={series.label}>
                    <polyline points={points.map((point) => point.x + ',' + point.y).join(' ')}
                      fill="none" stroke={chartPalette[seriesIndex % chartPalette.length]} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    {points.map((point, index) => (
                      <circle key={chart.labels[index]} cx={point.x} cy={point.y} r="4" fill={chartPalette[seriesIndex % chartPalette.length]}>
                        <title>{chart.labels[index]}: {formatInteger(point.value)}</title>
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
      </section>
    );
  }

  return (
    <section className="dashboard-panel dashboard-chart-panel">
      <h3 className="dashboard-panel-title">{title}</h3>
      <div className="dashboard-panel-body">
        <div className="dashboard-value-bars">
          {chart.labels.map((label, index) => (
            <div className="dashboard-value-row" key={label}>
              <span className="dashboard-value-label">{label}</span>
              <div className="dashboard-value-series">
                {chart.series.map((series, seriesIndex) => (
                  <div className="dashboard-value-series-row" key={series.label}>
                    <span>{series.label}</span>
                    <div className="dashboard-value-track">
                      <i style={{ width: scaledValue(series.values[index] ?? '0', max) + '%', background: chartPalette[seriesIndex % chartPalette.length] }} />
                    </div>
                    <strong>{formatInteger(series.values[index] ?? '0')}</strong>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <ChartLegend series={chart.series} />
      </div>
    </section>
  );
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
        setError('The dashboard report returned data in an unexpected format.');
        return;
      }
      setReport(parsed);
      setUpdatedAt(parsed.generatedAtUtc);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Dashboard data could not be loaded.');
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
      <div className="shell-heading">
        <div>
          <h1 id="dashboard-title">Dashboard</h1>
          <p>Live activity from your permitted branch scope</p>
        </div>
      </div>
      <section className="shell-panel dashboard-home" aria-labelledby="dashboard-title">
        <div className="shell-panel-header dashboard-home-header">
          <div>
            <p>{formattedUpdated ? 'Last updated ' + formattedUpdated : 'Current branch summary'}</p>
          </div>
          <button type="button" className="button-secondary dashboard-refresh" onClick={() => void loadReport()} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" className={loading ? 'dashboard-refresh-icon is-spinning' : 'dashboard-refresh-icon'} />
            Refresh
          </button>
        </div>
        <div className="dashboard-tabs" role="tablist" aria-label="Dashboard views">
          {views.map((item) => (
            <button key={item} id={`dashboard-tab-${item.toLowerCase()}`} type="button" role="tab"
              aria-selected={view === item} aria-controls={`dashboard-panel-${item.toLowerCase()}`} tabIndex={view === item ? 0 : -1}
              className={'dashboard-tab' + (view === item ? ' is-active' : '')}
              onClick={() => setView(item)}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                event.preventDefault();
                const currentIndex = views.indexOf(item);
                const offset = event.key === 'ArrowRight' ? 1 : -1;
                const nextIndex = (currentIndex + offset + views.length) % views.length;
                setView(views[nextIndex]);
                document.getElementById(`dashboard-tab-${views[nextIndex].toLowerCase()}`)?.focus();
              }}>{item}</button>
          ))}
        </div>
        <div id={`dashboard-panel-${view.toLowerCase()}`} role="tabpanel" aria-labelledby={`dashboard-tab-${view.toLowerCase()}`} tabIndex={0}>
          {loading && !report ? <LoadingState label="Loading dashboard data…" /> :
            forbidden && !report ? <ForbiddenState message="Your role does not grant access to dashboard data." /> :
              error && !report ? <ErrorState title="Dashboard unavailable" message={error} onRetry={() => void loadReport()} /> :
                <div className="dashboard-content">
                {error && report && <p className="dashboard-inline-error" role="status">{error} Showing the last successfully loaded report.</p>}
                {!error && <p className="dashboard-scope-note" role="status">
                  {report?.metrics.totalMembers.value === '0' ? 'No records in your current branch scope.' : 'Showing records in your permitted branch scope.'}
                </p>}
                <div className="dashboard-metrics">
                  {content.metrics.map(({ key, label, icon: Icon }) => {
                    const metric = report?.metrics[key];
                    const minorUnits = metric?.format === 'minor-units';
                    return (
                      <article className="dashboard-metric-card" key={key}>
                        <span className="dashboard-metric-icon"><Icon size={18} aria-hidden="true" /></span>
                        <p className="dashboard-metric-label">{label}</p>
                        <strong className="dashboard-metric-value">{metric ? formatInteger(metric.value) : '—'}</strong>
                        {minorUnits && <small>Minor units; no conversion applied</small>}
                      </article>
                    );
                  })}
                </div>
                <div className="dashboard-charts-grid">
                  {content.charts.map(({ key, title }, index) => {
                    const chart = report?.charts[key];
                    return (
                      <div className={index === 0 && chart?.kind === 'line' ? 'dashboard-chart-slot-full' : 'dashboard-chart-slot-half'} key={key}>
                        {chart ? <DashboardChartCard title={title} chart={chart} /> : (
                          <section className="dashboard-panel dashboard-chart-panel"><h3 className="dashboard-panel-title">{title}</h3><div className="dashboard-panel-body"><LoadingState label="Loading chart…" /></div></section>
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
