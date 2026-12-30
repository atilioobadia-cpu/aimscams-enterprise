import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';

type Msp09MfiLine = {
  sector: string;
  femaleCount: number;
  femaleAmountMinorUnits: number;
  maleCount: number;
  maleAmountMinorUnits: number;
  totalCount: number;
  totalAmountMinorUnits: number;
};

export default function Msp09MFIReportPage() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [quarter, setQuarter] = useState('4');
  const [lines, setLines] = useState<Msp09MfiLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const fetchData = useCallback(async (y: string, q: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = `/api/reports/msp09-mfi?year=${y}&quarter=${q}`;
      const data = await apiGet<{ lines: Msp09MfiLine[] }>(url);
      setLines(data.lines ?? []);
    } catch (e) {
      if (isApiError(e) && e.status === 403) setForbidden(true);
      else setError(e instanceof Error ? e : new Error('Could not load report'));
    } finally {
      setLoading(false);
    }
  }, []);

  const initialPeriod = useRef({ year, quarter });
  useEffect(() => {
    fetchData(initialPeriod.current.year, initialPeriod.current.quarter);
  }, [fetchData]);

  const handleSubmit = () => {
    fetchData(year, quarter);
  };

  const handleClear = () => {
    setYear(String(new Date().getFullYear()));
    setQuarter('4');
    fetchData(String(new Date().getFullYear()), '4');
  };

  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error.message} onRetry={() => fetchData(year, quarter)} />;

  return (
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP09 MFI Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <div className="accounts-filter-date">
          <span>Year</span>
          <select value={year} onChange={(e) => setYear(e.target.value)} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }}>
            <option value="2024">2024</option>
            <option value="2025">2025</option>
            <option value="2026">2026</option>
          </select>
        </div>
        <div className="accounts-filter-date">
          <span>Quarter</span>
          <select value={quarter} onChange={(e) => setQuarter(e.target.value)} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }}>
            <option value="1">Q1</option>
            <option value="2">Q2</option>
            <option value="3">Q3</option>
            <option value="4">Q4</option>
          </select>
        </div>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSubmit}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleClear}>Clear</ActionButton>
      </div>
      <div className="table-scroll loan-applications-table-wrap">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={7}>NAME OF INSTITUTION : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={7}>MSP CODE: BOT-MSP09-MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={7}>LOANS DISBURSED DURING THE QUARTER ENDED: {year} Q{quarter}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={7}>BOT Form MSP2-09 To be submitted Quarterly (Amount in TZS 0.00)</td></tr>
            <tr>
              <th scope="col" rowSpan={2} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Sector</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Loans Disbursed to Female</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Loans Disbursed to Male</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Total Loans Disbursed</th>
            </tr>
            <tr>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Number</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Amount</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Number</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Amount</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Number</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Amount</th>
            </tr>
            {loading ? (
              <tr><td colSpan={7}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: '16px' }}>No MSP09 MFI entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isTotal = line.sector === 'Total';
                return (
                  <tr key={line.sector} style={{ backgroundColor: isTotal ? '#e8e8e8' : 'transparent', fontWeight: isTotal ? 700 : 420 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.sector}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.femaleCount}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.femaleAmountMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.maleCount}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.maleAmountMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.totalCount}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.totalAmountMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
