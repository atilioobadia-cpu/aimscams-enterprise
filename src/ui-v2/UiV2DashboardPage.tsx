import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Banknote, RefreshCw, Users, Wallet } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { Link } from '../routing/router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { UiV2AppShell } from './UiV2AppShell';
import { LoadingState } from '../ui/States';
import { formatDateTime } from '../ui/format';

type View = 'Overview' | 'Members' | 'Loans';
type MetricKey = 'totalMembers' | 'activeMembers' | 'newMembersThisMonth' | 'membersWithActiveLoans' | 'clientsWithOverdueLoanAccounts' | 'outstandingLoanPrincipal' | 'principalInArrears' | 'loansDisbursed' | 'amountDisbursedMinor' | 'loanApplicationsRecorded';
type ChartKey = 'fundsInVsFundsOut' | 'totalSavingsSharesLoans' | 'riskSnapshotParBuckets' | 'memberGrowth' | 'memberActivity' | 'loanParticipation' | 'loanDisbursementTrends' | 'loanDisbursementsByProduct' | 'loanApplicationsByStage' | 'loanTransactionsAmount' | 'defaultsByLoanProduct' | 'portfolioAtRisk';
type ValueFormat = 'count' | 'minor-units';
type DashboardSeries = { key: string; label: string; format: ValueFormat; values: string[] };
type DashboardChart = { kind: 'line' | 'bar'; state: 'ready' | 'empty' | 'unavailable'; labels: string[]; series: DashboardSeries[]; emptyMessage?: string; reason?: string };
type DashboardReport = { generatedAtUtc: string; metrics: Record<MetricKey, { key: string; format: ValueFormat; state: 'ready' | 'unavailable'; value: string | null }>; charts: Record<ChartKey, DashboardChart> };

function formatMinorUnits(value: string) { const sign = value.startsWith('-') ? '-' : ''; const abs = sign ? value.slice(1) : value; const padded = abs.padStart(3, '0'); const whole = padded.slice(0, -2).replace(/^0+(?=\d)/, ''); return `${sign}${whole}.${padded.slice(-2)}`; }
function formatInteger(value: string) { return Number(value).toLocaleString('en-US'); }

export default function UiV2DashboardPage() {
  const { status } = useAuth();
  const [view, setView] = useState<View>('Overview');
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true); setError('');
    try {
      const raw = await apiGet<DashboardReport>('/api/dashboard/reports', controller.signal);
      if (!controller.signal.aborted) setReport(raw as DashboardReport);
    } catch (cause) {
      if (!controller.signal.aborted) setError(isApiError(cause) ? cause.message : 'Could not load dashboard data.');
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { if (status !== 'authenticated') return; void load(); return () => controllerRef.current?.abort(); }, [load, status]);

  if (status === 'loading') return <div className="ui-app-state"><LoadingState label="Loading dashboard…" /></div>;
  if (status !== 'authenticated') return <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6" style={{ fontFamily: 'Roboto, sans-serif' }}><Card className="max-w-md w-full"><CardHeader><CardTitle>Sign in required</CardTitle></CardHeader><CardContent className="text-sm text-slate-600">Open the normal sign-in page, then return to this V2 preview. <div className="mt-4"><Link to="/access" className="text-[#087bb5] underline">Go to sign in</Link></div></CardContent></Card></div>;

  const metric = (key: MetricKey) => report?.metrics?.[key];
  const line = report?.charts?.fundsInVsFundsOut;
  const labels = line?.labels ?? [];
  const a = line?.series?.[0]?.values ?? [];
  const b = line?.series?.[1]?.values ?? [];
  const max = Math.max(1, ...a.map(Number), ...b.map(Number));
  const points = (vals: string[]) => vals.map((v, i) => `${vals.length <= 1 ? 50 : (i / (vals.length - 1)) * 100},${100 - (Number(v) / max) * 100}`).join(' ');

  const cards = [
    { label: 'Total members', value: metric('totalMembers'), icon: Users, tone: 'bg-sky-50 text-[#087bb5] border-sky-100' },
    { label: 'Outstanding loan principal', value: metric('outstandingLoanPrincipal'), icon: Wallet, tone: 'bg-sky-50 text-[#087bb5] border-sky-100' },
    { label: 'Principal in arrears', value: metric('principalInArrears'), icon: Banknote, tone: 'bg-amber-50 text-amber-700 border-amber-100' },
    { label: 'Clients in arrears', value: metric('clientsWithOverdueLoanAccounts'), icon: Activity, tone: 'bg-rose-50 text-rose-700 border-rose-100' },
  ];

  return (
    <UiV2AppShell title="Dashboard">
      <div className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-5" style={{ fontFamily: 'Roboto, sans-serif' }}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">Dashboard</h1>
            <p className="mt-1 text-[13px] text-slate-500">Monitor members, loans, and financial activity.</p>
          </div>
          <div className="flex items-center gap-3">
            {report?.generatedAtUtc && <span className="text-xs text-slate-500">Updated {formatDateTime(report.generatedAtUtc)}</span>}
            <Button variant="outline" size="sm" className="h-8 bg-white px-3 text-[13px]" onClick={() => void load()} disabled={loading}><RefreshCw size={14} className={cn(loading && 'animate-spin')} />Refresh</Button>
          </div>
        </div>

        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList className="h-9 bg-slate-100 p-1">
            <TabsTrigger value="Overview" className="h-7 px-3 text-[13px]">Overview</TabsTrigger>
            <TabsTrigger value="Members" className="h-7 px-3 text-[13px]">Members</TabsTrigger>
            <TabsTrigger value="Loans" className="h-7 px-3 text-[13px]">Loans</TabsTrigger>
          </TabsList>
        </Tabs>

        {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const m = card.value;
            const value = m?.state === 'ready' && m.value !== null ? (m.format === 'minor-units' ? `TZS ${formatMinorUnits(m.value)}` : formatInteger(m.value)) : '—';
            return (
              <Card key={card.label} className="border-slate-200 shadow-sm">
                <CardContent className="flex items-center gap-3 p-3 min-h-[84px]">
                  <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-md border', card.tone)}><card.icon size={16} /></div>
                  <div className="min-w-0">
                    <p className="text-[12px] leading-4 text-slate-500">{card.label}</p>
                    <p className="mt-1 text-[20px] font-semibold leading-7 tracking-tight text-slate-900 tabular-nums">{value}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="border-slate-200 shadow-sm xl:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 py-3 border-b border-slate-100">
              <div>
                <CardTitle className="text-[14px] font-semibold text-slate-900">Funds in vs funds out</CardTitle>
                <p className="mt-0.5 text-[12px] text-slate-500">Cash movement comparison</p>
              </div>
              <Badge variant="secondary" className="bg-slate-100 text-slate-600">Live data</Badge>
            </CardHeader>
            <CardContent className="p-4">
              {labels.length > 0 ? (
                <div>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-[220px] w-full" role="img" aria-label="Funds in vs funds out">
                    <polyline fill="none" stroke="#087bb5" strokeWidth="2" points={points(a)} />
                    <polyline fill="none" stroke="#94a3b8" strokeWidth="2" points={points(b)} />
                  </svg>
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#087bb5]" />Funds in</span>
                    <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" />Funds out</span>
                  </div>
                </div>
              ) : (
                <div className="flex h-[220px] items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">No chart data available for the selected period.</div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="px-4 py-3 border-b border-slate-100">
              <CardTitle className="text-[14px] font-semibold text-slate-900">Risk snapshot</CardTitle>
              <p className="mt-0.5 text-[12px] text-slate-500">Portfolio at risk buckets</p>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              {['PAR 1-30', 'PAR 31-60', 'PAR 61-90', 'PAR 90+'].map((label) => (
                <div key={label} className="space-y-2">
                  <div className="flex items-center justify-between text-[13px]"><span className="text-slate-600">{label}</span><span className="font-medium text-slate-900">0%</span></div>
                  <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-[#087bb5]/20" style={{ width: '4%' }} /></div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </UiV2AppShell>
  );
}

