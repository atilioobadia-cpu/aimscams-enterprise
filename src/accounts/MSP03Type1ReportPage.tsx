import { useCallback, useEffect, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './reports.css';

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
  const [asOfDate, setAsOfDate] = useState('');
  const [lines, setLines] = useState<Msp03Type1Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const fetchData = useCallback(async (date: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = date ? `/api/reports/msp03-type1?asOfDate=${date}` : '/api/reports/msp03-type1';
      const data = await apiGet<{ lines: Msp03Type1Line[] }>(url);
      setLines(data.lines ?? []);
    } catch (e) {
      if (isApiError(e) && e.status === 403) setForbidden(true);
      else setError(e instanceof Error ? e : new Error('Could not load report'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData('');
  }, [fetchData]);

  const handleSubmit = () => {
    fetchData(asOfDate);
  };

  const handleClear = () => {
    setAsOfDate('');
    fetchData('');
  };

  const displayDate = asOfDate ? new Date(asOfDate) : new Date();
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dateStr = `${months[displayDate.getMonth()]} ${displayDate.getDate()} ${displayDate.getFullYear()}`;

  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error.message} onRetry={() => fetchData(asOfDate)} />;

  return (
    <div className="loan-applications-page msp-report-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP03 Type1 Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <div className="accounts-filter-date">
          <span>End Date</span>
          <DatePicker ariaLabel="End date" placeholder="Dd mmm yyyy" value={asOfDate} onChange={setAsOfDate} />
        </div>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSubmit}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleClear}>Clear</ActionButton>
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable table region must be keyboard reachable */}
      <section className="table-scroll loan-applications-table-wrap" tabIndex={0} aria-label="MSP03 Type1 Report table">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={10}>NAME OF INSTITUTION : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={10}>MSP CODE: TCDC-MSP03-1</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={10}>SECTORAL CLASSIFICATION OF LOANS AS AT : {dateStr}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={10}>(BOT Form MSP2-03 To be submitted Quarterly Amount in TZS 0.00)</td></tr>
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
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: '16px' }}>No MSP03 Type1 entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isSubTotal = line.isSubTotal;
                const isGrandTotal = line.isGrandTotal;
                const isBold = isSubTotal || isGrandTotal;
                return (
                  <tr key={`${line.sector}-${line.subSector}`} style={{ backgroundColor: isBold ? '#e8e8e8' : 'transparent', fontWeight: isBold ? 700 : 420 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{isSubTotal ? line.sector + ' Sub Total' : line.sector}</td>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.subSector}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.numberOfBorrowers}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.totalOutstandingMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.currentMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.esmMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.substandardMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.doubtfulMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.lossMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.writtenOffMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  </tr>
                );
              })
            )}
            {/* Gross Loans (a) */}
            {lines.length > 0 && (
              <>
                <tr><td colSpan={10} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>Gross Loans (a)</td></tr>
                <tr>
                  <td colSpan={3} style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Gross Loans (a)</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.totalOutstandingMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.currentMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.esmMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.substandardMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.doubtfulMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.lossMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{lines.filter(l => l.isGrandTotal).reduce((s, l) => s + l.writtenOffMinorUnits, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                </tr>
                {/* Provision Rate */}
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
                {/* Loans classification on days past due */}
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
      </section>
    </div>
  );
}
