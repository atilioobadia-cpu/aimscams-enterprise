import { useEffect, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './ReconciliationReportPage.css';

type Msp01Line = {
  itemName: string;
  monthToDateMinorUnits: number;
  previousMonthMinorUnits: number;
};

export default function Msp01ReportPage() {
  const [asOfDate, setAsOfDate] = useState('');
  const [lines, setLines] = useState<Msp01Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const fetchData = async (date: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = date ? `/api/reports/msp01?asOfDate=${date}` : '/api/reports/msp01';
      const data = await apiGet<{ lines: Msp01Line[] }>(url);
      setLines(data.lines ?? []);
    } catch (e) {
      if (isApiError(e) && e.status === 403) setForbidden(true);
      else setError(e instanceof Error ? e : new Error('Could not load report'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData('');
  }, []);

  const handleSubmit = () => {
    fetchData(asOfDate);
  };

  const handleClear = () => {
    setAsOfDate('');
    fetchData('');
  };



  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error.message} />;

  return (
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP01 Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <label className="accounts-filter-date">
          <span>End Date</span>
          <DatePicker value={asOfDate} onChange={setAsOfDate} />
        </label>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSubmit}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleClear}>Clear</ActionButton>
      </div>
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table report-data-table" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={1}>NAME OF SACCOS : MFSL MFI</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={1}>MSP CODE: TCDC-MSP01</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={1}>STATEMENT OF FINANCIAL POSITION FOR THE MONTH ENDED : {(() => { const d = asOfDate ? new Date(asOfDate) : new Date(); const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return `${months[d.getMonth()]} ${d.getDate()} ${d.getFullYear()}`; })()}</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={1}>TCDC FORM 16-20: To be submitted Monthly for Category B and QUATERLY or Category A</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid #333' }} colSpan={1}>(Amount reported in TZS 0.00)</td><td style={{ borderBottom: '2px solid #333' }}></td><td style={{ borderBottom: '2px solid #333' }}></td></tr>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '2px solid #333', width: '60%' }}>Earning Assets Loans</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '2px solid #333' }}>Amount in TZS (month to date)</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '2px solid #333' }}>Amount in TZS (Previous Month)</th>
            </tr>
            {loading ? (
              <tr><td colSpan={3}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={3} style={{ textAlign: 'center', padding: '16px' }}>No MSP01 Report data found.</td></tr>
            ) : (
              lines.map((line: any, idx: number) => {
                const isSection = line.itemName.startsWith('Total') || line.itemName.startsWith('Earning') || line.itemName.startsWith('Non-Earning') || line.itemName.startsWith('Liabilities') || line.itemName.startsWith('Equity') || line.itemName.startsWith('Interest Bearing') || line.itemName.startsWith('Non-Interest') || line.itemName.startsWith('Off Balance');
                return (
                  <tr key={idx} style={{ backgroundColor: isSection ? '#e8e8e8' : 'transparent', fontWeight: isSection ? 700 : 400 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid #ddd' }}>{line.itemName}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid #ddd', fontVariantNumeric: 'tabular-nums' }}>{line.monthToDateMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid #ddd', fontVariantNumeric: 'tabular-nums' }}>{line.previousMonthMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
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