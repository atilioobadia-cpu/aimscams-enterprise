import { useCallback, useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { Activity, Banknote, CircleAlert, RefreshCw, UserCheck, UserPlus, Users, WalletCards, TriangleAlert, UserRound } from 'lucide-react';
import { apiGet, isApiError } from './api/client';
import { ErrorState, ForbiddenState, LoadingState } from './ui/States';
import { PopupSelect } from './ui/PopupSelect';
import { DatePicker } from './ui/DatePicker';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatDateTime } from './ui/format';
import './accounts/loan-applications.css';

type View = 'Overview' | 'Members' | 'Loans';
type MetricKey =
  | 'totalMembers'
  | 'activeMembers'
  | 'newMembersThisMonth'
  | 'membersWithActiveLoans'
  | 'clientsWithOverdueLoanAccounts'
  | 'outstandingLoanPrincipal'
  | 'principalInArrears'
  | 'loansDisbursed'
  | 'amountDisbursedMinor'
  | 'loanApplicationsRecorded'
  | 'totalDefaults';
type ChartKey =
  | 'fundsInVsFundsOut'
  | 'totalSavingsSharesLoans'
  | 'riskSnapshotParBuckets'
  | 'memberGrowth'
  | 'memberActivity'
  | 'loanParticipation'
  | 'loanDisbursementTrends'
  | 'loanDisbursementsByProduct'
  | 'loanApplicationsByStage'
  | 'loanTransactionsAmount'
  | 'defaultsByLoanProduct'
  | 'portfolioAtRisk';
type ValueFormat = 'count' | 'minor-units';
type DashboardMetric = { state: 'ready' | 'unavailable'; value: string | null; format: ValueFormat; reason: string | null };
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
  tables: Record<TableKey, DashboardTable>;
  filterOptions: {
    branches: { value: string; label: string }[];
    products: { value: string; label: string }[];
    clientTypes: { value: string; label: string }[];
    genders: { value: string; label: string }[];
    ages: { value: string; label: string }[];
  };
};
type TableKey = 'loanProductInsights' | 'loanParSummary' | 'loanLossRatios' | 'loanGuarantorExposure' | 'churnedMembersByGender';
type DashboardTable = { state: 'ready' | 'unavailable'; columns: string[]; rows: string[][]; reason: string | null };
type DashboardFilters = { branch: string; product: string; clientType: string; gender: string; age: string; startDate: string; endDate: string };
type ViewContent = {
  metrics: { key?: MetricKey; label: string; icon: typeof Users }[];
  charts: { key?: ChartKey; table?: TableKey; title: string; full?: boolean; chartKind?: DashboardChart['kind'] }[];
};

const metricKeys: MetricKey[] = [
  'totalMembers', 'activeMembers', 'newMembersThisMonth', 'membersWithActiveLoans',
  'clientsWithOverdueLoanAccounts', 'outstandingLoanPrincipal', 'principalInArrears',
  'loansDisbursed', 'amountDisbursedMinor', 'loanApplicationsRecorded', 'totalDefaults',
];
const minorUnitMetricKeys = new Set<MetricKey>(['amountDisbursedMinor', 'outstandingLoanPrincipal', 'principalInArrears']);
const chartKeys: ChartKey[] = [
  'fundsInVsFundsOut', 'totalSavingsSharesLoans', 'riskSnapshotParBuckets', 'memberGrowth',
  'memberActivity', 'loanParticipation', 'loanDisbursementTrends', 'loanDisbursementsByProduct', 'loanApplicationsByStage', 'loanTransactionsAmount', 'defaultsByLoanProduct', 'portfolioAtRisk',
];
const viewsContent: Record<View, ViewContent> = {
  Overview: {
    metrics: [
      { key: 'totalMembers', label: 'Total members', icon: Users },
      { key: 'outstandingLoanPrincipal', label: 'Outstanding loan principal', icon: WalletCards },
      { key: 'principalInArrears', label: 'Principal in arrears', icon: TriangleAlert },
      { key: 'clientsWithOverdueLoanAccounts', label: 'Clients in arrears', icon: UserRound },
    ],
    charts: [
      { key: 'fundsInVsFundsOut', title: 'Funds In vs Funds Out', full: true },
      { key: 'riskSnapshotParBuckets', title: 'Risk Snapshot: PAR Buckets' },
      { key: 'totalSavingsSharesLoans', title: 'Total Savings, Shares & Loans' },
    ],
  },
  Members: {
    metrics: [
      { key: 'activeMembers', label: 'Active members', icon: UserCheck },
      { key: 'newMembersThisMonth', label: 'New members this month', icon: UserPlus },
      { key: 'membersWithActiveLoans', label: 'Members with active loans', icon: Banknote },
    ],
    charts: [
      { key: 'memberGrowth', title: 'Member Growth', full: true },
      { key: 'memberActivity', title: 'Member Activity' },
      { key: 'loanParticipation', title: 'Loan Participation' },
    ],
  },
  Loans: {
    metrics: [
      { key: 'loansDisbursed', label: 'Loans disbursed', icon: Banknote },
      { key: 'amountDisbursedMinor', label: 'Amount disbursed', icon: Activity },
      { key: 'totalDefaults', label: 'Total defaults', icon: CircleAlert },
    ],
    charts: [
      { key: 'loanDisbursementTrends', title: 'Loan Disbursement Trends', full: true },
      { key: 'loanDisbursementsByProduct', title: 'Loan Disbursements by Product' },
      { key: 'loanApplicationsByStage', title: 'Loan Applications by Stage' },
      { key: 'loanTransactionsAmount', title: 'Loan Disbursements and Repayments', full: true },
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
function readyBigInt(metric: DashboardMetric): bigint | null {
  return metric.state === 'ready' && metric.value !== null && validDigits(metric.value) ? BigInt(metric.value) : null;
}
function parseReport(value: unknown): DashboardReport | null {
  if (!isRecord(value) || typeof value.generatedAtUtc !== 'string' || !isRecord(value.metrics) || !isRecord(value.charts)) return null;
  const metrics = {} as Record<MetricKey, DashboardMetric>;
  for (const key of metricKeys) {
    const item = value.metrics[key];
    if (!isRecord(item) || (item.state !== 'ready' && item.state !== 'unavailable') ||
      (item.format !== (minorUnitMetricKeys.has(key) ? 'minor-units' : 'count')) ||
      (item.reason !== null && item.reason !== undefined && typeof item.reason !== 'string')) return null;
    if (item.state === 'ready' && !validDigits(item.value)) return null;
    if (item.state === 'unavailable' && item.value !== null) return null;
    metrics[key] = { state: item.state, value: item.state === 'ready' ? item.value as string : null, format: item.format as ValueFormat, reason: (item.reason as string | null | undefined) ?? null };
  }
  const totalMembers = readyBigInt(metrics.totalMembers);
  if (totalMembers === null) return null;
  for (const key of ['activeMembers', 'newMembersThisMonth', 'membersWithActiveLoans', 'clientsWithOverdueLoanAccounts'] as const) {
    const value = readyBigInt(metrics[key]);
    if (value !== null && value > totalMembers) return null;
  }
  const charts = {} as Record<ChartKey, DashboardChart>;
  for (const key of chartKeys) {
    const item = value.charts[key];
    if (item === undefined && ['loanDisbursementsByProduct', 'loanApplicationsByStage', 'loanTransactionsAmount'].includes(key)) {
      charts[key] = { kind: 'bar', state: 'unavailable', labels: [], series: [], emptyMessage: 'No chart data', reason: null };
      continue;
    }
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
  const tableKeys: TableKey[] = ['loanProductInsights', 'loanParSummary', 'loanLossRatios', 'loanGuarantorExposure', 'churnedMembersByGender'];
  const columns: Record<TableKey, string[]> = {
    loanProductInsights: ['Product(s)', 'Number of Loans', 'Number of Default(s)', 'Average Period'],
    loanParSummary: ['Bucket (DPD)', 'Number of Member(s)', 'Number of Loan(s)', 'Amount at Risk (p)', 'PAR %', 'Overdue Amount'],
    loanLossRatios: ['Ratio', 'Value'],
    loanGuarantorExposure: ['Guarantor', 'Loans Guaranteed', 'Self Loans Guaranteed', 'Total Exposure', 'Loans in Arrears'],
    churnedMembersByGender: ['Gender', '# of Churned Members'],
  };
  const unavailableRows: Partial<Record<TableKey, string[][]>> = {
    loanParSummary: ['Current', '1-30 days', '30-90 days', '90+ days', 'Total'].map((label) => [label, '—', '—', '—', '—', '—']),
    loanLossRatios: ['Charge-off Ratio', 'Recovery Ratio', 'Net Charge-off Ratio', 'Annual Loss Rate'].map((label) => [label, '—']),
    churnedMembersByGender: ['Male', 'Female', 'Not Defined', 'Total'].map((label) => [label, '—']),
  };
  const tables = {} as Record<TableKey, DashboardTable>;
  for (const key of tableKeys) {
    const candidate = isRecord(value.tables) ? value.tables[key] : undefined;
    if (!isRecord(candidate) || !Array.isArray(candidate.columns) || !candidate.columns.every((column) => typeof column === 'string') ||
      !Array.isArray(candidate.rows) || !candidate.rows.every((row) => Array.isArray(row) && row.every((cell) => typeof cell === 'string'))) {
      tables[key] = { state: 'unavailable', columns: columns[key], rows: unavailableRows[key] ?? [], reason: null };
      continue;
    }
    tables[key] = {
      state: candidate.state === 'ready' ? 'ready' : 'unavailable',
      columns: candidate.columns as string[],
      rows: candidate.rows as string[][],
      reason: typeof candidate.reason === 'string' ? candidate.reason : null,
    };
  }
  const filterOptions = isRecord(value.filterOptions) ? value.filterOptions : {};
  const readOptions = (field: string) => Array.isArray(filterOptions[field])
    ? (filterOptions[field] as unknown[]).flatMap((item) => isRecord(item) && typeof item.value === 'string' && typeof item.label === 'string' ? [{ value: item.value, label: item.label }] : [])
    : [];
  return {
    generatedAtUtc: value.generatedAtUtc,
    metrics,
    charts,
    tables,
    filterOptions: {
      branches: readOptions('branches'),
      products: readOptions('products'),
      clientTypes: readOptions('clientTypes'),
      genders: readOptions('genders'),
      ages: readOptions('ages'),
    },
  };
}

function DashboardTableCard({ title, table }: { title: string; table: DashboardTable }) {
  return (
    <article className="dashboard-panel dashboard-table-panel">
      <h3 className="dashboard-panel-title">{title}</h3>
      <div className="dashboard-table-wrap">
        <table className="dashboard-data-table">
          <thead><tr>{table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>
            {table.rows.length ? table.rows.map((row) => (
              <tr key={`${title}:${row.join('|')}`}>
                {table.columns.map((column, cellIndex) => <td key={column} className={cellIndex === 0 ? 'dashboard-table-label' : undefined} title={row[cellIndex] === '—' ? 'Unavailable' : undefined}>{row[cellIndex] ?? '—'}</td>)}
              </tr>
            )) : <tr><td className="dashboard-table-empty" colSpan={table.columns.length}>No data</td></tr>}
          </tbody>
        </table>
      </div>
      {table.state === 'unavailable' && <p className="dashboard-table-status" role="status">{table.reason ?? 'Some values are unavailable'}</p>}
    </article>
  );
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

function smoothChartPath(points: Array<{ x: number; y: number }>) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const before = points[index - 1] ?? previous;
    const after = points[index + 1] ?? point;
    const controlOneX = previous.x + (point.x - before.x) / 6;
    const controlOneY = previous.y + (point.y - before.y) / 6;
    const controlTwoX = point.x - (after.x - previous.x) / 6;
    const controlTwoY = point.y - (after.y - previous.y) / 6;
    return `${path} C ${controlOneX} ${controlOneY}, ${controlTwoX} ${controlTwoY}, ${point.x} ${point.y}`;
  }, `M ${points[0].x} ${points[0].y}`);
}

function LineChart({ title, chart, max }: { title: string; chart: DashboardChart; max: bigint }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(460);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const chartId = useId().replace(/:/g, '');
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setWidth(w);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const height = 220;
  const plotLeft = 52;
  const plotRight = width - 14;
  const plotTop = 16;
  const plotBottom = height - 34;
  const axisFormat = chart.series.find((series) => series.format === 'minor-units')?.format ?? chart.series[0].format;
  const pointsFor = (values: string[]) => values.map((value, index) => {
    const x = chart.labels.length === 1 ? width / 2 : plotLeft + index * (plotRight - plotLeft) / (chart.labels.length - 1);
    const y = plotBottom - scaledValue(value, max) / 100 * (plotBottom - plotTop);
    return { x, y, value };
  });
  const hoveredX = hoveredIndex === null ? null : chart.labels.length === 1
    ? width / 2
    : plotLeft + hoveredIndex * (plotRight - plotLeft) / (chart.labels.length - 1);
  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || chart.labels.length === 0) return;
    const viewX = ((event.clientX - bounds.left) / bounds.width) * width;
    const index = chart.labels.length === 1
      ? 0
      : Math.round(((viewX - plotLeft) / (plotRight - plotLeft)) * (chart.labels.length - 1));
    setHoveredIndex(index >= 0 && index < chart.labels.length ? index : null);
  };
  return (
    <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card">
      <h3 className="dashboard-panel-title">{title}</h3>
      <div className="dashboard-panel-body">
        <div className="dashboard-line-scroll" ref={containerRef}>
          <svg
            className="dashboard-line-svg"
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${title} chart`}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoveredIndex(null)}
          >
            <defs>
              {chart.series.map((series, seriesIndex) => (
                <linearGradient key={series.label} id={`${chartId}-area-${seriesIndex}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartPalette[seriesIndex % chartPalette.length]} stopOpacity=".22" />
                  <stop offset="100%" stopColor={chartPalette[seriesIndex % chartPalette.length]} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>
            {[0, 1, 2, 3].map((line) => {
              const y = plotTop + line * (plotBottom - plotTop) / 3;
              const tick = max * BigInt(3 - line) / 3n;
              return (
                <g key={line}>
                  <line x1={plotLeft} x2={plotRight} y1={y} y2={y} className="dashboard-chart-gridline" />
                  <text x={plotLeft - 6} y={y + 3} textAnchor="end" className="dashboard-chart-axis-label">
                    {formatCompactValue(tick.toString(), axisFormat)}
                  </text>
                </g>
              );
            })}
            <line x1={plotLeft} x2={plotRight} y1={plotBottom} y2={plotBottom} className="dashboard-chart-axis" />
            <line x1={plotLeft} x2={plotLeft} y1={plotTop} y2={plotBottom} className="dashboard-chart-axis" />
            {hoveredX !== null && (
              <line x1={hoveredX} x2={hoveredX} y1={plotTop} y2={plotBottom} className="dashboard-chart-crosshair" />
            )}
            {chart.series.map((series, seriesIndex) => {
              const points = pointsFor(series.values);
              const path = smoothChartPath(points);
              const areaPath = points.length > 1
                ? `${path} L ${points[points.length - 1].x} ${plotBottom} L ${points[0].x} ${plotBottom} Z`
                : '';
              const color = chartPalette[seriesIndex % chartPalette.length];
              return (
                <g key={series.label}>
                  {areaPath && <path d={areaPath} fill={`url(#${chartId}-area-${seriesIndex})`} className="dashboard-chart-area" />}
                  <path d={path} pathLength="1" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                    className="dashboard-chart-line" style={{ animationDelay: `${seriesIndex * 110}ms` }} />
                  {points.map((point, index) => (
                    // biome-ignore lint/a11y/useSemanticElements: SVG chart data point cannot be an HTML button
                    <circle key={chart.labels[index]} cx={point.x} cy={point.y} r={hoveredIndex === index ? 5.5 : 3.5} tabIndex={0} role="button"
                      aria-label={`${series.label}, ${chart.labels[index]}: ${formatSeriesValue(point.value, series.format)}`}
                      fill={color} className="dashboard-chart-point"
                      onFocus={() => setHoveredIndex(index)} onBlur={() => setHoveredIndex(null)}>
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
          {hoveredIndex !== null && (
            <div
              className="dashboard-chart-tooltip"
              role="status"
              style={{ left: Math.max(8, Math.min(hoveredX ?? 8, width - 156)) }}
            >
              <strong>{chart.labels[hoveredIndex]}</strong>
              {chart.series.map((series, seriesIndex) => (
                <div className="dashboard-chart-tooltip-row" key={series.label}>
                  <i style={{ background: chartPalette[seriesIndex % chartPalette.length] }} aria-hidden="true" />
                  <span>{series.label}</span>
                  <b>{formatSeriesValue(series.values[hoveredIndex] ?? '0', series.format)}</b>
                </div>
              ))}
            </div>
          )}
        </div>
        <ChartLegend series={chart.series} />
      </div>
    </article>
  );
}

function DashboardChartCard({ title, chart }: { title: string; chart: DashboardChart }) {
  if (chart.state !== 'ready') {
    const noTrend = chart.kind === 'line';
    const unavailable = chart.state === 'unavailable';
    const message = unavailable
      ? (noTrend ? 'No trend data available' : 'No chart data available')
      : noTrend ? 'No trend data for the selected period' : 'No records for the selected period';
    return (
      <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card dashboard-chart-empty-panel">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-chart-empty" role="status">
            {unavailable ? <CircleAlert size={20} aria-hidden="true" /> : <Activity size={20} aria-hidden="true" />}
            <strong>{unavailable ? 'Data unavailable' : 'No records yet'}</strong>
            <span className="dashboard-chart-empty-note">{message}</span>
          </div>
        </div>
      </article>
    );
  }

  const hasChartData = chart.series.some((series) => series.values.some((value) => BigInt(value) !== 0n));
  if (!hasChartData) {
    const noTrend = chart.kind === 'line';
    return (
      <article className="dashboard-panel dashboard-chart-panel dashboard-chart-card dashboard-chart-empty-panel">
        <h3 className="dashboard-panel-title">{title}</h3>
        <div className="dashboard-panel-body">
          <div className="dashboard-chart-empty" role="status">
            <Activity size={20} aria-hidden="true" />
            <strong>{noTrend ? 'No trend data' : 'No activity recorded'}</strong>
            <span className="dashboard-chart-empty-note">{noTrend ? 'There is no trend to display for the selected period.' : 'Values are currently zero for the selected period.'}</span>
          </div>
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
    return <LineChart title={title} chart={chart} max={max} />;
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

function DashboardMetricValue({ metric, hasMetric, refreshId }: { metric?: DashboardMetric; hasMetric: boolean; refreshId: number }) {
  const target = metric?.state === 'ready' && metric.value !== null ? BigInt(metric.value) : null;
  const [value, setValue] = useState(0n);

  useEffect(() => {
    void refreshId;
    if (target === null) {
      setValue(0n);
      return;
    }

    if (target === 0n || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }

    const duration = 700;
    const scale = 1_000_000n;
    let startedAt: number | null = null;
    let frame = 0;
    const update = (now: number) => {
      if (startedAt === null) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const fraction = BigInt(Math.round(eased * 1_000_000));
      const next = (target * fraction) / scale;
      setValue(next);
      if (progress < 1) frame = window.requestAnimationFrame(update);
      else {
        setValue(target);
      }
    };

    frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  }, [target, refreshId]);

  const displayValue = target === null
    ? (hasMetric ? 'Unavailable' : 'No data')
    : metric?.format === 'minor-units'
      ? `TZS ${formatMinorUnits(value.toString())}`
      : formatInteger(value.toString());

  return <strong aria-live="off" className={`dashboard-metric-value${target === null ? ' is-unavailable' : ''}`}>{displayValue}</strong>;
}

export default function DashboardPreview() {
  const [view, setView] = useState<View>('Overview');
  const [filters, setFilters] = useState<DashboardFilters>({ branch: '', product: '', clientType: '', gender: '', age: '', startDate: '', endDate: '' });
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [metricRefreshId, setMetricRefreshId] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const loadReport = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const query = new URLSearchParams();
      if (filters.branch) query.set('branch', filters.branch);
      if (filters.product) query.set('product', filters.product);
      if (filters.clientType) query.set('clientType', filters.clientType);
      if (filters.gender) query.set('gender', filters.gender);
      if (filters.age) query.set('age', filters.age);
      if (filters.startDate) query.set('startDate', filters.startDate);
      if (filters.endDate) query.set('endDate', filters.endDate);
      const suffix = query.size ? `?${query.toString()}` : '';
      const payload = await apiGet<unknown>(`/api/dashboard/reports${suffix}`, controller.signal);
      if (controller.signal.aborted) return;
      const parsed = parseReport(payload);
      if (!parsed) {
        setError('Dashboard data could not be read.');
        return;
      }
      setReport(parsed);
      setUpdatedAt(parsed.generatedAtUtc);
      setMetricRefreshId((current) => current + 1);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError('Dashboard data could not be loaded.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadReport();
    return () => controllerRef.current?.abort();
  }, [loadReport]);

  const content = viewsContent[view];
  const formattedUpdated = updatedAt
    ? formatDateTime(updatedAt)
    : null;

  return (
    <div className="dashboard-page-wrap">
      <div className="shell-heading dashboard-heading">
        <div className="dashboard-heading-copy">
          <h1 id="dashboard-title">Dashboard</h1>

        </div>
        <div className="dashboard-heading-actions">
          {formattedUpdated && <span className="dashboard-updated">Updated {formattedUpdated}</span>}
          <Button type="button" variant="outline" size="sm" className="dashboard-refresh" onClick={() => void loadReport()} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" className={loading ? 'dashboard-refresh-icon is-spinning' : 'dashboard-refresh-icon'} />
            Refresh
          </Button>
        </div>
      </div>
      <section className="dashboard-home dashboard-page" aria-labelledby="dashboard-title">
        <Tabs value={view} onValueChange={(value) => setView(value as View)} className="dashboard-tabs-root">
          <TabsList aria-label="Dashboard views" className="page-tabs">
            <TabsTrigger value="Overview" className="dashboard-tab-trigger focus-visible:ring-0 focus-visible:ring-offset-0"><Activity size={15} aria-hidden="true" />Overview</TabsTrigger>
            <TabsTrigger value="Members" className="dashboard-tab-trigger focus-visible:ring-0 focus-visible:ring-offset-0"><Users size={15} aria-hidden="true" />Members</TabsTrigger>
            <TabsTrigger value="Loans" className="dashboard-tab-trigger focus-visible:ring-0 focus-visible:ring-offset-0"><Banknote size={15} aria-hidden="true" />Loans</TabsTrigger>
          </TabsList>
        </Tabs>
        <div id="dashboard-panel" aria-labelledby={`dashboard-tab-${view}`} role="tabpanel">
          {loading && !report ? <LoadingState label="Loading dashboard data…" /> :
            forbidden && !report ? <ForbiddenState message="Dashboard access is not available for this account." /> :
              error && !report ? <ErrorState title="Dashboard unavailable" message={error} onRetry={() => void loadReport()} /> :
                <div className="dashboard-content" key={view} data-dashboard-view={view}>
                {error && report && <p className="dashboard-inline-error" role="status">{error} Showing the last successfully loaded report.</p>}
                {view !== 'Overview' && <fieldset className="dashboard-filter-bar" aria-label={`${view} dashboard filters`}>
                  <div className="dashboard-filter-field"><span>Branch</span><div><PopupSelect ariaLabel="Branch filter" label="Branch" value={filters.branch} options={[{ value: '', label: 'All branches' }, ...(report?.filterOptions.branches ?? [])]} onChange={(branch) => setFilters((current) => ({ ...current, branch }))} /></div></div>
                  <div className="dashboard-filter-field"><span>Gender</span><div><PopupSelect ariaLabel="Gender filter" label="Gender" value={filters.gender} options={[{ value: '', label: 'All genders' }, ...(report?.filterOptions.genders ?? [])]} onChange={(gender) => setFilters((current) => ({ ...current, gender }))} /></div></div>
                  <div className="dashboard-filter-field"><span>Age</span><div><input aria-label="Age filter" inputMode="numeric" min="0" step="1" type="number" placeholder="All ages" value={filters.age} onChange={(event) => setFilters((current) => ({ ...current, age: event.target.value.replace(/[^0-9]/g, '') }))} /></div></div>
                  <div className="dashboard-filter-field"><span>Client type</span><div><PopupSelect ariaLabel="Client type filter" label="Client type" value={filters.clientType} options={[{ value: '', label: 'All client types' }, ...(report?.filterOptions.clientTypes ?? [])]} onChange={(clientType) => setFilters((current) => ({ ...current, clientType }))} /></div></div>
                  <div className="dashboard-filter-field"><span>Product</span><div><PopupSelect ariaLabel="Product filter" label="Product" value={filters.product} options={[{ value: '', label: 'All products' }, ...(report?.filterOptions.products ?? [])]} onChange={(product) => setFilters((current) => ({ ...current, product }))} /></div></div>
                  <div className="dashboard-filter-field"><span>From</span><div><DatePicker name="startDateFilter" ariaLabel="Start date filter" value={filters.startDate} max={filters.endDate || undefined} onChange={(startDate) => setFilters((current) => ({ ...current, startDate }))} /></div></div>
                  <div className="dashboard-filter-field"><span>To</span><div><DatePicker name="endDateFilter" ariaLabel="End date filter" value={filters.endDate} min={filters.startDate || undefined} onChange={(endDate) => setFilters((current) => ({ ...current, endDate }))} /></div></div>
                  <button className="dashboard-clear-filters" type="button" onClick={() => setFilters({ branch: '', product: '', clientType: '', gender: '', age: '', startDate: '', endDate: '' })} disabled={!filters.branch && !filters.product && !filters.clientType && !filters.gender && !filters.age && !filters.startDate && !filters.endDate}>Clear filters</button>
                </fieldset>}
                <div className="dashboard-metrics">
                  {content.metrics.map(({ key, label, icon: Icon }) => {
                    const metric = key ? report?.metrics[key] : undefined;
                    return (
                      <Card className="dashboard-metric-card" key={label}>
                        <span className="dashboard-metric-icon"><Icon size={17} aria-hidden="true" /></span>
                        <div className="dashboard-metric-copy">
                          <p className="dashboard-metric-label">{label}</p>
                          <DashboardMetricValue metric={metric} hasMetric={Boolean(key)} refreshId={metricRefreshId} />
                        </div>
                      </Card>
                    );
                  })}
                </div>
                <div className="dashboard-charts-grid">
                  {content.charts.map(({ key, table, title, full, chartKind }) => {
                    const chart = key ? report?.charts[key] : undefined;
                    const unsupportedChart: DashboardChart = {
                      kind: chartKind ?? 'bar',
                      state: 'unavailable',
                      labels: [],
                      series: [],
                      emptyMessage: 'No chart data',
                      reason: null,
                    };
                    return (
                      <div className={full ? 'dashboard-chart-slot-full' : 'dashboard-chart-slot-half'} key={title}>
                        {table && report ? <DashboardTableCard title={title} table={report.tables[table]} /> : !key ? (
                          <DashboardChartCard title={title} chart={unsupportedChart} />
                        ) : chart ? <DashboardChartCard title={title} chart={chart} /> : (
                          <section className="dashboard-panel dashboard-chart-panel dashboard-chart-empty-panel"><h3 className="dashboard-panel-title">{title}</h3><div className="dashboard-panel-body"><LoadingState label="Loading chart…" /></div></section>
                        )}
                      </div>
                    );
                  })}
                </div>
                </div>}
        </div>
      </section>
    </div>
  );
}
