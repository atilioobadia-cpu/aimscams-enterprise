import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Play, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './reports.css';

type Msp05MfiLine = {
  itemName: string;
  amountMinorUnits: number;
};

const notes: [string, string][] = [
  ['Cash in hand', 'Cash On Hand'],
  ['Balances with Banks and Financial Institutions', 'Agent Banking Account Balances, Non-Agent Banking Balances'],
  ['Balances with Micro finance Service Providers', 'Balances with Microfinance Service Providers'],
  ['MNOs Float Cash Balances', 'Balances Mobile Money Networks'],
  ['Treasury Bills (Unencumbered)', 'Treasury Bills'],
  ['Other Government Securities with Residual Maturity of One - Year or Less (Unencumbered)', 'Other Government Securities'],
  ['Private Securities with Residual Maturity of One Year or Less (Unencumbered)', 'Private Securities'],
  ['Other Liquid Assets Maturing within 12 Months', 'Other Liquid Assets Maturing within 12 Months'],
];

export default function Msp05MFIReportPage() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [quarter, setQuarter] = useState('4');
  const [lines, setLines] = useState<Msp05MfiLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const fetchData = useCallback(async (y: string, q: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = `/api/reports/msp05-mfi?year=${y}&quarter=${q}`;
      const data = await apiGet<{ lines: Msp05MfiLine[] }>(url);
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
    <div className="loan-applications-page msp-report-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP05 MFI Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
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
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable table region must be keyboard reachable */}
      <section className="table-scroll loan-applications-table-wrap" tabIndex={0} aria-label="MSP05 MFI Report table">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={2}>NAME OF INSTITUTION : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={2}>MSP CODE: BOT-MSP05-MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={2}>COMPUTATION OF LIQUID ASSETS FOR THE QUARTER ENDED: {year} Q{quarter}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={2}>BOT Form MSP2-05 To be submitted Quarterly (Amount in TZS 0.00)</td></tr>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '70%' }}>REQUIRED MINIMUM AMOUNT OF LIQUID ASSETS</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount</th>
            </tr>
            {loading ? (
              <tr><td colSpan={2}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={2} style={{ textAlign: 'center', padding: '16px' }}>No MSP05 MFI entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isTotal = line.itemName.startsWith('A:') || line.itemName.startsWith('B.') || line.itemName.startsWith('C:') || line.itemName.startsWith('D:') || line.itemName.startsWith('E:');
                const isBold = isTotal || line.itemName === 'A: TOTAL AVAILABLE LIQUID ASSETS';
                return (
                  <tr key={line.itemName} style={{ backgroundColor: isTotal ? '#e8e8e8' : 'transparent', fontWeight: isBold ? 700 : 420 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.itemName}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.amountMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>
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
          <>
            <table style={{ width: '100%', marginTop: '8px', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontWeight: 700 }}>Record</th>
                  <th style={{ textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontWeight: 700 }}>Category</th>
                </tr>
              </thead>
              <tbody>
                {notes.map(([record, category]) => (
                <tr key={`${record}-${category}`}>
                    <td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>{record}</td>
                    <td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>{category}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
