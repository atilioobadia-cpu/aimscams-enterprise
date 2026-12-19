import { useEffect, useState } from 'react';
import { Download, Play, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';

type Msp03MfiLine = {
  sector: string;
  numberOfBorrowers: number;
  totalOutstandingMinorUnits: number;
  currentMinorUnits: number;
  esmMinorUnits: number;
  substandardMinorUnits: number;
  doubtfulMinorUnits: number;
  lossMinorUnits: number;
  writtenOffMinorUnits: number;
};

export default function Msp03MFIReportPage() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [quarter, setQuarter] = useState('4');
  const [lines, setLines] = useState<Msp03MfiLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const fetchData = async (y: string, q: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = `/api/reports/msp03-mfi?year=${y}&quarter=${q}`;
      const data = await apiGet<{ lines: Msp03MfiLine[] }>(url);
      setLines(data.lines ?? []);
    } catch (e) {
      if (isApiError(e) && e.status === 403) setForbidden(true);
      else setError(e instanceof Error ? e : new Error('Could not load report'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(year, quarter);
  }, []);

  const handleSubmit = () => {
    fetchData(year, quarter);
  };

  const handleClear = () => {
    setYear(String(new Date().getFullYear()));
    setQuarter('4');
    fetchData(String(new Date().getFullYear()), '4');
  };

  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error.message} />;

  return (
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP03 MFI Report</h1>
        <div style={{ fontSize: '13px', lineHeight: '1.6', margin: '8px 0' }}>
          <div>NAME OF INSTITUTION : MFSL MFI</div>
          <div>MSP CODE: BOT-MSP03-MFI</div>
          <div>SECTORAL CLASSIFICATION OF LOANS AS AT : {year} Q{quarter}</div>
          <div>BOT Form MSP2-03 To be submitted Quarterly (Amount in TZS 0.00)</div>
        </div>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <label className="accounts-filter-date">
          <span>Year</span>
          <select value={year} onChange={(e) => setYear(e.target.value)} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }}>
            <option value="2024">2024</option>
            <option value="2025">2025</option>
            <option value="2026">2026</option>
          </select>
        </label>
        <label className="accounts-filter-date">
          <span>Quarter</span>
          <select value={quarter} onChange={(e) => setQuarter(e.target.value)} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }}>
            <option value="1">Q1</option>
            <option value="2">Q2</option>
            <option value="3">Q3</option>
            <option value="4">Q4</option>
          </select>
        </label>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSubmit}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleClear}>Clear</ActionButton>
      </div>
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table report-data-table" style={{ width: '100%' }}>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Sector</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Number of Borrowers</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Total Outstanding</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Current</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>ESM</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Substandard</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Doubtful</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Loss</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>Amount Written-off</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={9} style={{ textAlign: 'center', padding: '16px' }}>No MSP03 MFI Report data found.</td></tr>
            ) : (
              lines.map((line, idx) => {
                const isTotal = line.sector === 'Total';
                return (
                  <tr key={idx} style={{ backgroundColor: isTotal ? '#e8e8e8' : 'transparent', fontWeight: isTotal ? 700 : 400 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.sector}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.numberOfBorrowers}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.totalOutstandingMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.currentMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.esmMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.substandardMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.doubtfulMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.lossMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.writtenOffMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: '16px', fontSize: '12px', lineHeight: '1.6' }}>
        <button
          type="button"
          onClick={() => setShowNotes(!showNotes)}
          style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '12px', padding: '4px 0', color: 'inherit' }}
        >
          {showNotes ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          Notes
        </button>
        {showNotes && (
          <div style={{ marginTop: '8px' }}>
            <div>Provision Rate: 1% (0-5 days), 5% (6-30 days), 25% (31-60 days), 50% (61-90 days), 100% (&gt;90 days)</div>
            <div>Housing Microfinance: 25% (91-180 days), 50% (181-360 days), 100% (&gt;360 days)</div>
          </div>
        )}
      </div>
    </div>
  );
}