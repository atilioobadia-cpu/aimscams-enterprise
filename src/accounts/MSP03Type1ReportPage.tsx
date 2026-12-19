import { useEffect, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';

type Msp03Type1Line = {
  sector: string;
  subSector: string;
  numberOfBorrowers: number;
  totalOutstandingMinorUnits: number;
  currentMinorUnits: number;
  esmMinorUnits: number;
  substandardMinorUnits: number;
  doubtfulMinorUnits: number;
  lossMinorUnits: number;
  writtenOffMinorUnits: number;
  isSubTotal: boolean;
  isGrandTotal: boolean;
};

export default function Msp03Type1ReportPage() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [quarter, setQuarter] = useState('4');
  const [lines, setLines] = useState<Msp03Type1Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const fetchData = async (y: string, q: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = `/api/reports/msp03-type1?year=${y}&quarter=${q}`;
      const data = await apiGet<{ lines: Msp03Type1Line[] }>(url);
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
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP03 Type1 Report</h1>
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
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={10}>NAME OF INSTITUTION : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={10}>MSP CODE: TCDC-MSP03-1</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={10}>SECTORAL CLASSIFICATION OF LOANS AS AT : {year} Q{quarter}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={10}>BOT Form MSP2-03 To be submitted Quarterly (Amount in TZS 0.00)</td></tr>
            <tr>
              <th scope="col" rowSpan={2} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Sector</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Sub Sector</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Number of Borrowers</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Total Outstanding</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Current</th>
              <th scope="col" colSpan={4} style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>PAST DUE</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Write-offs during the quarter</th>
            </tr>
            <tr>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>ESM</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Substandard</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Doubtful</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Loss</th>
            </tr>
            {loading ? (
              <tr><td colSpan={10}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: '16px' }}>No MSP03 Type1 Report data found.</td></tr>
            ) : (
              lines.map((line, idx) => {
                const isSubTotal = line.isSubTotal;
                const isGrandTotal = line.isGrandTotal;
                const isBold = isSubTotal || isGrandTotal;
                return (
                  <tr key={idx} style={{ backgroundColor: isBold ? '#e8e8e8' : 'transparent', fontWeight: isBold ? 700 : 400 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{isSubTotal ? line.sector + ' Sub Total' : line.sector}</td>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.subSector}</td>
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
            {/* Grand Total row */}
            {lines.length > 0 && (
              <>
                <tr><td colSpan={10} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Gross Loans (a)</td></tr>
                <tr>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}></td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}></td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.numberOfBorrowers, 0)}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.totalOutstandingMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.currentMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.esmMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.substandardMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.doubtfulMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.lossMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.writtenOffMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                </tr>
                <tr><td colSpan={10} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Provision Rate</td></tr>
                <tr>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>0-30 Days</td>
                  <td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Current: 0%</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>31-90 Days</td>
                  <td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>ESM: 10%, Substandard: 30%</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>91-180 Days</td>
                  <td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Substandard: 30%, Doubtful: 50%</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>181-365 Days</td>
                  <td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Doubtful: 50%, Loss: 100%</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>&gt; 365 Days</td>
                  <td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Loss: 100%</td>
                </tr>
                <tr><td colSpan={10} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>1. Loans classification on days past due</td></tr>
                <tr><td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>0-30 Days</td><td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Current: 0%</td></tr>
                <tr><td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>31-90 Days</td><td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>ESM: 10%, Substandard: 30%</td></tr>
                <tr><td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>91-180 Days</td><td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Substandard: 30%, Doubtful: 50%</td></tr>
                <tr><td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>181-365 Days</td><td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Doubtful: 50%, Loss: 100%</td></tr>
                <tr><td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>&gt; 365 Days</td><td colSpan={9} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Loss: 100%</td></tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}