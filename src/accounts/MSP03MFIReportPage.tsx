import { useEffect, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';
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

  const totalLine = lines.find(l => l.sector === 'Total');
  const totalOutstanding = totalLine?.totalOutstandingMinorUnits ?? 0;
  const totalEsm = totalLine?.esmMinorUnits ?? 0;
  const totalSubstandard = totalLine?.substandardMinorUnits ?? 0;
  const totalDoubtful = totalLine?.doubtfulMinorUnits ?? 0;
  const totalLoss = totalLine?.lossMinorUnits ?? 0;
  const totalCurrent = totalLine?.currentMinorUnits ?? 0;
  const totalWrittenOff = totalLine?.writtenOffMinorUnits ?? 0;

  // Provision amounts (using Wakandi's rates: 1%, 5%, 25%, 50%, 100%)
  const provisionEsm = Math.round(totalEsm * 0.01);
  const provisionSubstandard = Math.round(totalSubstandard * 0.05);
  const provisionDoubtful = Math.round(totalDoubtful * 0.25);
  const provisionLoss = Math.round(totalLoss * 0.50);
  const provisionWrittenOff = Math.round(totalWrittenOff * 1.0);
  // NPL ratio
  const nplRatio = totalOutstanding > 0 ? ((totalSubstandard + totalDoubtful + totalLoss) / totalOutstanding * 100) : 0;

  // Net amounts
  const netEsm = totalEsm - provisionEsm;
  const netSubstandard = totalSubstandard - provisionSubstandard;
  const netDoubtful = totalDoubtful - provisionDoubtful;
  const netLoss = totalLoss - provisionLoss;
  const netWrittenOff = totalWrittenOff - provisionWrittenOff;
  const totalNet = netEsm + netSubstandard + netDoubtful + netLoss + netWrittenOff + totalCurrent;

  return (
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP03 MFI Report</h1>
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
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={9}>NAME OF INSTITUTION : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={9}>MSP CODE: BOT-MSP03-MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={9}>SECTORAL CLASSIFICATION OF LOANS AS AT : {year} Q{quarter}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={9}>BOT Form MSP2-03 To be submitted Quarterly (Amount in TZS 0.00)</td></tr>
            <tr>
              <th scope="col" rowSpan={2} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Sector</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Number of Borrowers</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Total Outstanding</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Current</th>
              <th scope="col" colSpan={4} style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)' }}>PAST DUE</th>
              <th scope="col" rowSpan={2} style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '12px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Amount Written-off during the quarter</th>
            </tr>
            <tr>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>ESM</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Substandard</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Doubtful</th>
              <th scope="col" style={{ textAlign: 'right', padding: '4px 12px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Loss</th>
            </tr>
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

      {/* Provision Rate & Amount Section */}
      <div className="loan-applications-table-wrap" style={{ marginTop: '16px' }}>
        <table className="loan-applications-table report-data-table" style={{ width: '100%' }}>
          <tbody>
            <tr>
              <td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Provision Rate</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>1%</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>5%</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>25%</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>50%</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>100%</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Provision Amount</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionEsm.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionSubstandard.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionDoubtful.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionLoss.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionWrittenOff.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Less Cash Collateral/Insurance Guarantee/Compulsory Saving</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Net Provision Amount</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionEsm.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionSubstandard.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionDoubtful.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionLoss.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{provisionWrittenOff.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>TOTAL (Net Amount)</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{totalNet.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{totalNet.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Ratio of Non-Performing Loans to Gross Loans</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{nplRatio.toFixed(2)}</td>
              <td colSpan={7}></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: '16px', fontSize: '12px', lineHeight: '1.6' }}>
        <div style={{ fontWeight: 700, marginBottom: '4px' }}>1. Loans classification on days past due</div>
        <table style={{ width: '50%', marginTop: '8px', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontWeight: 700 }}>Days Past Due</th>
              <th style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontWeight: 700 }}>Provision Rate</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>0-5 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>1 %</td></tr>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>6-30 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>5 %</td></tr>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>31-60 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>25 %</td></tr>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>61-90 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>50 %</td></tr>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>&gt; 90 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>100 %</td></tr>
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: '16px', fontSize: '12px', lineHeight: '1.6' }}>
        <div style={{ fontWeight: 700, marginBottom: '4px' }}>2. Housing Microfinance Loans Classification</div>
        <table style={{ width: '50%', marginTop: '8px', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontWeight: 700 }}>Days Past Due</th>
              <th style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontWeight: 700 }}>Provision Rate</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>91-180 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>25 %</td></tr>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>181-360 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>50 %</td></tr>
            <tr><td style={{ padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>&gt; 360 Days</td><td style={{ textAlign: 'right', padding: '2px 8px', borderBottom: '1px solid var(--color-border)' }}>100 %</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}