import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, isApiError } from './api/client';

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

type MetricKey = (typeof metricKeys)[number];
type ValueFormat = 'count' | 'minor-units';
type ChartKind = 'bar' | 'line' | 'donut';

type DashboardMetric = { state: 'ready'; value: string; format: ValueFormat; reason: null };
type DashboardSeries = { label: string; values: string[]; format: ValueFormat; color: string | null };
type DashboardChart = { kind: ChartKind; state: 'ready' | 'empty' | 'unavailable'; labels: string[]; series: DashboardSeries[]; emptyMessage: string | null };
type DashboardReport = { generatedAtUtc: string; metrics: Record<MetricKey, DashboardMetric>; charts: Record<string, DashboardChart> };
type ReportState = { kind: 'loading' } | { kind: 'ready'; report: DashboardReport } | { kind: 'error'; message: string };

type ViewDefinition = {
  metrics: readonly { key: MetricKey; label: string }[];
  charts: readonly { key: string; title: string; span: 'full' | 'half' }[];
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
      { key: 'fundsInVsFundsOut', title: 'Funds In vs Funds Out', span: 'full' },
      { key: 'totalSavingsSharesLoans', title: 'Total Savings, Shares & Loans', span: 'half' },
      { key: 'riskSnapshotParBuckets', title: 'Risk Snapshot: PAR Buckets', span: 'half' },
    ],
  },
  Members: {
    metrics: [
      { key: 'totalMembers', label: 'Total members' },
      { key: 'activeMembers', label: 'Active members' },
      { key: 'newMembersThisMonth', label: 'New members this month' },
      { key: 'membersWithActiveLoans', label: 'Members with active loans' },
    ],
    charts: [
      { key: 'memberGrowth', title: 'Member Growth', span: 'full' },
      { key: 'memberActivity', title: 'Member Activity', span: 'half' },
      { key: 'loanParticipation', title: 'Loan Participation', span: 'half' },
    ],
  },
  Loans: {
    metrics: [
      { key: 'loansDisbursed', label: 'Loans disbursed' },
      { key: 'amountDisbursedMinor', label: 'Amount disbursed' },
      { key: 'loanApplicationsRecorded', label: 'Loan applications recorded' },
    ],
    charts: [
      { key: 'loanDisbursementTrends', title: 'Loan Disbursement Trends', span: 'full' },
      { key: 'defaultsByLoanProduct', title: 'Defaults by Loan Product', span: 'half' },
      { key: 'portfolioAtRisk', title: 'Portfolio at Risk (PAR)', span: 'half' },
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
function parseKind(value: unknown): ChartKind | null {
  return value === 'bar' || value === 'line' || value === 'donut' ? value : null;
}
function parseMetric(value: unknown): DashboardMetric | null {
  if (!isRecord(value) || value.state !== 'ready' || value.reason != null) return null;
  const metricValue = parseDigits(value.value);
  const format = parseFormat(value.format);
  if (metricValue === null || format === null) return null;
  return { state: 'ready', value: metricValue, format, reason: null };
}
function parseSeries(value: unknown): DashboardSeries | null {
  if (!isRecord(value) || typeof value.label !== 'string' || !Array.isArray(value.values)) return null;
  const format = parseFormat(value.format);
  if (format === null || !value.values.every((v) => typeof v === 'string' && /^\d+$/.test(v))) return null;
  return { label: value.label, values: value.values, format, color: typeof value.color === 'string' ? value.color : null };
}
function parseChart(value: unknown): DashboardChart | null {
  if (!isRecord(value)) return null;
  const kind = parseKind(value.kind);
  const state = value.state === 'ready' || value.state === 'empty' || value.state === 'unavailable' ? value.state : null;
  if (!kind || !state || !Array.isArray(value.labels) || !value.labels.every((l) => typeof l === 'string')) return null;
  if (!Array.isArray(value.series)) return null;
  const labels = value.labels;
  const series = value.series.map(parseSeries);
  if (series.some((s) => s === null || s.values.length !== labels.length)) return null;
  if (new Set(labels).size !== labels.length || new Set(series.map((s) => s?.label)).size !== series.length) return null;
  if (state === 'ready' && (value.labels.length === 0 || series.length === 0)) return null;
  if (state !== 'ready' && (labels.length !== 0 || series.length !== 0)) return null;
  if (state === 'unavailable' && typeof value.reason !== 'string') return null;
  if (state === 'empty' && typeof value.emptyMessage !== 'string') return null;
  if (state === 'ready' && kind === 'donut' && series.length !== 1) return null;
  return { kind, state, labels: value.labels, series: series as DashboardSeries[], emptyMessage: typeof value.emptyMessage === 'string' ? value.emptyMessage : null };
}
function parseReport(value: unknown): DashboardReport | null {
  if (!isRecord(value) || typeof value.generatedAtUtc !== 'string' || !isRecord(value.metrics) || !isRecord(value.charts)) return null;
  const metrics = {} as Record<MetricKey, DashboardMetric>;
  for (const key of metricKeys) {
    const metric = parseMetric(value.metrics[key]);
    if (!metric || metric.format !== (key === 'amountDisbursedMinor' ? 'minor-units' : 'count')) return null;
    metrics[key] = metric;
  }
  if (BigInt(metrics.activeMembers.value) > BigInt(metrics.totalMembers.value)) return null;
  const charts: Record<string, DashboardChart> = {};
  for (const { key } of Object.values(viewContent).flatMap((view) => view.charts)) {
    const chart = parseChart(value.charts[key]);
    if (!chart) return null;
    charts[key] = chart;
  }
  return { generatedAtUtc: value.generatedAtUtc, metrics, charts };
}

function parseWholeNumber(value: string): bigint | null {
  return /^\d+$/.test(value) ? BigInt(value) : null;
}
function groupDigits(value: string): string {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function formatCompactTzs(minorUnits: string): string {
  const parsed = parseWholeNumber(minorUnits);
  if (parsed === null) return '0';
  const abs = parsed < 0n ? -parsed : parsed;
  const sign = parsed < 0n ? '-' : '';
  const units = abs / 100n;
  if (units >= 1000000000n) return `${sign}${formatScaled(units, 1000000000n)}B`;
  if (units >= 1000000n) return `${sign}${formatScaled(units, 1000000n)}M`;
  if (units >= 1000n) return `${sign}${formatScaled(units, 1000n)}K`;
  const minor = abs % 100n;
  return `${sign}${groupDigits(units.toString())}${minor ? `.${minor.toString().padStart(2, '0')}` : ''}`;
}
function formatScaled(value: bigint, scale: bigint): string {
  const whole = value / scale;
  const tenths = ((value % scale) * 10n) / scale;
  return tenths === 0n ? whole.toString() : `${whole.toString()}.${tenths.toString()}`;
}
function formatFullTzs(minorUnits: string): string {
  const parsed = parseWholeNumber(minorUnits);
  if (parsed === null) return 'TZS 0';
  const sign = parsed < 0n ? '-' : '';
  const abs = parsed < 0n ? -parsed : parsed;
  const units = abs / 100n;
  const minor = abs % 100n;
  const base = `${sign}TZS ${groupDigits(units.toString())}`;
  return minor === 0n ? base : `${base}.${minor.toString().padStart(2, '0')}`;
}
function formatCount(value: string): string {
  const parsed = parseWholeNumber(value);
  return parsed === null ? '0' : groupDigits(parsed.toString());
}
function formatValue(value: string, format: ValueFormat): string {
  return format === 'minor-units' ? formatCompactTzs(value) : formatCount(value);
}
function formatTooltipValue(value: string, format: ValueFormat): string {
  return format === 'minor-units' ? formatFullTzs(value) : formatCount(value);
}
function displayMetric(metric: DashboardMetric): string {
  return metric.format === 'minor-units' ? formatFullTzs(metric.value) : formatCount(metric.value);
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="dashboard-chart-empty" role="status">
      <div className="dashboard-chart-empty-icon" aria-hidden="true">
        <svg aria-hidden="true" viewBox="0 0 64 40" width="64" height="40"><path d="M4 36H60M8 30V18M20 30V10M32 30V22M44 30V14M56 30V8" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>
      </div>
      <p>{message}</p>
    </div>
  );
}

function chartMax(values: number[]): number {
  const max = Math.max(0, ...values);
  if (max <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  return Math.ceil(max / magnitude) * magnitude;
}
function formatAxisTick(value: number, format: ValueFormat): string {
  if (format === 'count') return groupDigits(Math.round(value).toString());
  if (value >= 1000000000) return `${trimTick(value / 1000000000)}B`;
  if (value >= 1000000) return `${trimTick(value / 1000000)}M`;
  if (value >= 1000) return `${trimTick(value / 1000)}K`;
  return trimTick(value);
}
function trimTick(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
function ChartLegend({ series }: { series: DashboardSeries[] }) {
  return (
    <div className="dashboard-chart-legend">
      {series.map((s) => (
        <div key={s.label} className="dashboard-chart-legend-item">
          <span className="dashboard-chart-legend-swatch" style={{ background: s.color ?? '#04a9f5' }} />
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}

function DashboardBarChart({ title, chart, metadata = [] }: { title: string; chart: DashboardChart; metadata?: DashboardSeries[] }) {
  if (chart.state === 'empty' || chart.labels.length === 0) return <EmptyChartState message={chart.emptyMessage ?? 'No data available yet'} />;
  const numeric = chart.series.map((s) => s.values.map((v) => Number(v) / (s.format === 'minor-units' ? 100 : 1)));
  const max = chartMax(numeric.flat());
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => max * p);
  const axisFormat = chart.series.find((s) => s.format === 'minor-units')?.format ?? chart.series[0]?.format ?? 'count';
  return (
    <div className="dashboard-chart-card" role="img" aria-label={`${title} chart`}>
      <div className="dashboard-chart-plot">
        <div className="dashboard-chart-yaxis">
          {ticks.slice().reverse().map((tick) => <span key={tick}>{formatAxisTick(tick, axisFormat)}</span>)}
        </div>
        <div className="dashboard-chart-bars-area">
          <div className="dashboard-chart-grid">{ticks.map((tick) => <span key={tick} />)}</div>
          <div className="dashboard-chart-groups">
            {chart.labels.map((label, index) => (
              <div key={label} className="dashboard-chart-group">
                <div className="dashboard-chart-group-bars">
                  {chart.series.map((series) => {
                    const value = series.values[index] ?? '0';
                    const num = Number(value) / (series.format === 'minor-units' ? 100 : 1);
                    const height = max > 0 ? (num / max) * 100 : 0;
                    const tooltip = [
                      `${label} · ${series.label}: ${formatTooltipValue(value, series.format)}`,
                      ...metadata.map((item) => `${item.label}: ${formatTooltipValue(item.values[index], item.format)}`),
                    ].join(' · ');
                    const display = series.label === 'Disbursement count' ? formatCount(value) : formatValue(value, series.format);
                    return (
                      <div key={series.label} className="dashboard-chart-bar-wrap" title={tooltip}>
                        <span className="dashboard-chart-bar-value">{display}</span>
                        <div className="dashboard-chart-bar" style={{ height: `${height}%`, background: series.color ?? '#04a9f5' }}>
                          <span className="shell-sr-only">{tooltip}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <span className="dashboard-chart-label">{label}</span>
                {metadata.map((series) => (
                  <span key={series.label} className="dashboard-chart-label">
                    {series.label}: {formatTooltipValue(series.values[index], series.format)}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <ChartLegend series={chart.series} />
    </div>
  );
}

function DashboardLineChart({ title, chart }: { title: string; chart: DashboardChart }) {
  if (chart.state === 'empty' || chart.labels.length === 0) return <EmptyChartState message={chart.emptyMessage ?? 'No data available yet'} />;
  const width = Math.max(720, chart.labels.length * 90);
  const height = Math.max(280, chart.series.length * 14 + 80);
  const lastIndex = chart.labels.length - 1;
  const lastPointLabels = chart.series.map((series) => formatValue(series.values[lastIndex], series.format));
  const lastLabelLength = Math.max(chart.labels[lastIndex].length, ...lastPointLabels.map((label) => label.length));
  const pad = { top: 22, right: Math.max(40, lastLabelLength * 5 + 12), bottom: 34, left: 52 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const numeric = chart.series.map((s) => s.values.map((v) => Number(v) / (s.format === 'minor-units' ? 100 : 1)));
  const max = chartMax(numeric.flat());
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => max * p);
  const x = (i: number) => pad.left + (i / Math.max(1, chart.labels.length - 1)) * innerW;
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const labelPositions = chart.labels.map((_, index) => {
    const positions = numeric.map((values, seriesIndex) => ({
      seriesIndex,
      position: Math.max(10, y(values[index]) - 10),
    })).sort((a, b) => a.position - b.position);
    positions.forEach((item, i) => {
      if (i > 0) item.position = Math.max(item.position, positions[i - 1].position + 12);
    });
    const overflow = Math.max(0, positions[positions.length - 1].position - (height - pad.bottom - 3));
    return positions.map((item) => ({ ...item, position: item.position - overflow }));
  });
  return (
    <div className="dashboard-chart-card">
      <section className="dashboard-line-scroll" aria-label={`${title} chart`}>
      <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} className="dashboard-line-svg" style={{ minWidth: width }} preserveAspectRatio="none">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="rgba(255,255,255,0.08)" />
            <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.62)">{formatAxisTick(tick, chart.series[0].format)}</text>
          </g>
        ))}
        {chart.series.map((series, si) => {
          const nums = numeric[si];
          const points = nums.map((n, i) => `${x(i)},${y(n)}`).join(' ');
          return (
            <g key={series.label}>
              <polyline points={points} fill="none" stroke={series.color ?? '#04a9f5'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {nums.map((n, i) => (
                <g key={chart.labels[i]}>
                  <circle cx={x(i)} cy={y(n)} r="4" fill={series.color ?? '#04a9f5'} stroke="#1d1a1d" strokeWidth="2">
                    <title>{`${series.label} · ${chart.labels[i]}: ${formatTooltipValue(series.values[i], series.format)}`}</title>
                  </circle>
                  <text x={x(i)} y={labelPositions[i].find((item) => item.seriesIndex === si)?.position} textAnchor="middle" fontSize="9" fill={series.color ?? '#04a9f5'}>{formatValue(series.values[i], series.format)}</text>
                </g>
              ))}
            </g>
          );
        })}
        {chart.labels.map((label, i) => (
          <text key={label} x={x(i)} y={height - 10} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.65)">{label}</text>
        ))}
      </svg>
      </section>
      <ChartLegend series={chart.series} />
    </div>
  );
}

function DashboardDonutChart({ title, chart }: { title: string; chart: DashboardChart }) {
  if (chart.state === 'empty' || chart.labels.length === 0) return <EmptyChartState message={chart.emptyMessage ?? 'No data available yet'} />;
  const series = chart.series[0];
  const values = series?.values.map((v) => Number(parseWholeNumber(v) ?? 0n)) ?? [];
  const exactTotal = series.values.reduce((sum, value) => sum + BigInt(value), 0n);
  const total = values.reduce((a, b) => a + b, 0);
  const colors = (series?.color ?? '#0F766E,#C45B45').split(',');
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="dashboard-chart-card dashboard-donut-card" role="img" aria-label={`${title} chart`}>
      <div className="dashboard-donut-wrap">
        <svg aria-hidden="true" viewBox="0 0 200 200" className="dashboard-donut-svg">
          <circle cx="100" cy="100" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="24" />
          {total === 0 ? null : values.map((value, i) => {
            const fraction = value / total;
            const dash = fraction * circumference;
            const dashArray = `${dash} ${circumference - dash}`;
            const currentOffset = offset;
            offset += dash;
            return (
              <circle key={chart.labels[i]} cx="100" cy="100" r={radius} fill="none" stroke={colors[i] ?? colors[colors.length - 1]} strokeWidth="24" strokeDasharray={dashArray} strokeDashoffset={-currentOffset} transform="rotate(-90 100 100)">
                <title>{`${chart.labels[i]}: ${formatCount(series?.values[i] ?? '0')}`}</title>
              </circle>
            );
          })}
          <text x="100" y="96" textAnchor="middle" fontSize="12" fill="rgba(255,255,255,0.65)">Total</text>
          <text x="100" y="116" textAnchor="middle" fontSize="20" fill="rgba(255,255,255,0.95)">{formatTooltipValue(exactTotal.toString(), series.format)}</text>
        </svg>
        <div className="dashboard-donut-legend">
          {chart.labels.map((label, i) => (
            <div key={label} className="dashboard-chart-legend-item">
              <span className="dashboard-chart-legend-swatch" style={{ background: colors[i] ?? colors[colors.length - 1] }} />
              <span>{label}: {formatCount(series?.values[i] ?? '0')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DashboardChartCard({ title, chart }: { title: string; chart: DashboardChart | undefined }) {
  const plottedSeries = chart?.series.some((series) => series.format === 'minor-units')
    ? chart.series.filter((series) => series.format === 'minor-units')
    : chart?.series ?? [];
  return (
    <article className="dashboard-panel dashboard-chart-panel">
      <h3 className="dashboard-panel-title">{title}</h3>
      <div className="dashboard-panel-body">
        {!chart ? <EmptyChartState message="Data unavailable" /> : chart.state === 'unavailable' ? <EmptyChartState message="Data unavailable" /> : chart.state === 'empty' ? <EmptyChartState message={chart.emptyMessage ?? 'No data available yet'} /> : (() => {
          const group = { ...chart, series: plottedSeries };
          return <div>
            <p>{plottedSeries[0].format === 'minor-units' ? 'Amount (TZS)' : 'Count'}</p>
            {chart.kind === 'line' ? <DashboardLineChart title={title} chart={group} /> : chart.kind === 'donut' ? <DashboardDonutChart title={title} chart={group} /> : <DashboardBarChart title={title} chart={group} metadata={chart.series.filter((series) => !plottedSeries.includes(series))} />}
          </div>;
        })()}
        {chart?.state === 'ready' && <table className="shell-sr-only">
          <caption>{title} values</caption>
          <thead><tr><th scope="col">Period or category</th>{chart.series.map((series) => <th scope="col" key={series.label}>{series.label}</th>)}</tr></thead>
          <tbody>{chart.labels.map((label, index) => <tr key={label}><th scope="row">{label}</th>{chart.series.map((series) => <td key={series.label}>{formatTooltipValue(series.values[index], series.format)}</td>)}</tr>)}</tbody>
        </table>}
      </div>
    </article>
  );
}

export default function DashboardPreview() {
  const [view, setView] = useState<View>('Overview');
  const [reportState, setReportState] = useState<ReportState>({ kind: 'loading' });
  const requestVersion = useRef(0);
  const isInitialLoad = useRef(true);

  const loadReport = useCallback(async (signal?: AbortSignal) => {
    const version = ++requestVersion.current;
    if (!isInitialLoad.current) setReportState({ kind: 'loading' });
    isInitialLoad.current = false;
    try {
      const result = await apiGet<unknown>('/api/dashboard/reports', signal);
      if (signal?.aborted || version !== requestVersion.current) return;
      const report = parseReport(result);
      setReportState(report ? { kind: 'ready', report } : { kind: 'error', message: 'Dashboard data could not be read.' });
    } catch (error) {
      if (signal?.aborted || version !== requestVersion.current) return;
      const status = isApiError(error) ? error.status : null;
      setReportState({ kind: 'error', message: status === 401 ? 'Sign in to view dashboard data.' : status === 403 ? 'Dashboard access is not available for this account.' : 'Dashboard data could not be loaded.' });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadReport(controller.signal);
    return () => controller.abort();
  }, [loadReport]);

  const content = viewContent[view];
  const report = reportState.kind === 'ready' ? reportState.report : null;

  return (
    <div className="dashboard-page">
      <div className="dashboard-header-row">
        <div>
          <h1 className="dashboard-title">Dashboard</h1>
          <p className="dashboard-subtitle">{reportState.kind === 'error' ? reportState.message : report ? 'Live dashboard data' : 'Loading dashboard data'}</p>
        </div>
        <button type="button" className="shell-button dashboard-refresh" onClick={() => void loadReport()} disabled={reportState.kind === 'loading'}>
          {reportState.kind === 'loading' ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="dashboard-tabs" role="tablist" aria-label="Dashboard views">
        {views.map((item, index) => (
          <button key={item} id={`dashboard-tab-${item}`} aria-controls="dashboard-view" tabIndex={view === item ? 0 : -1} type="button" role="tab" aria-selected={view === item} className={`dashboard-tab${view === item ? ' is-active' : ''}`} onClick={() => setView(item)} onKeyDown={(event) => {
            const next = event.key === 'ArrowRight' ? (index + 1) % views.length : event.key === 'ArrowLeft' ? (index + views.length - 1) % views.length : event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1 : -1;
            if (next < 0) return;
            event.preventDefault();
            setView(views[next]);
            document.getElementById(`dashboard-tab-${views[next]}`)?.focus();
          }}>
            {item}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="dashboard-view" aria-labelledby={`dashboard-tab-${view}`}>
      <section className="dashboard-metrics" aria-label={`${view} metrics`}>
        {content.metrics.map((metric) => {
          const value = report ? displayMetric(report.metrics[metric.key]) : '—';
          return (
            <article key={metric.key} className="dashboard-metric-card">
              <p className="dashboard-metric-label">{metric.label}</p>
              <p className="dashboard-metric-value">{value}</p>
            </article>
          );
        })}
      </section>

      <section className="dashboard-charts-grid" aria-label={`${view} charts`}>
        {content.charts.map((chart) => (
          <div key={chart.key} className={`dashboard-chart-slot dashboard-chart-slot-${chart.span}`}>
            <DashboardChartCard title={chart.title} chart={report?.charts[chart.key]} />
          </div>
        ))}
      </section>
      </div>
    </div>
  );
}
