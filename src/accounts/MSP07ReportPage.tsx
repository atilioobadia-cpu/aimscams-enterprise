import { useCallback, useEffect, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';

type Msp07Line = {
  geographicalArea: string;
  numberOfBranches: number;
  employeesUpTo35Female: number;
  employeesUpTo35Male: number;
  employeesAbove35Female: number;
  employeesAbove35Male: number;
  borrowersUpTo35Female: number;
  borrowersUpTo35Male: number;
  borrowersAbove35Female: number;
  borrowersAbove35Male: number;
  loansUpTo35Female: number;
  loansUpTo35Male: number;
  loansAbove35Female: number;
  loansAbove35Male: number;
  outstandingUpTo35FemaleMinorUnits: number;
  outstandingUpTo35MaleMinorUnits: number;
  outstandingAbove35FemaleMinorUnits: number;
  outstandingAbove35MaleMinorUnits: number;
  isSubBranch: boolean;
  isGrandTotal: boolean;
};

export default function Msp07ReportPage() {
  const [asOfDate, setAsOfDate] = useState('');
  const [lines, setLines] = useState<Msp07Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const fetchData = useCallback(async (date: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = date ? `/api/reports/msp07?asOfDate=${date}` : '/api/reports/msp07';
      const data = await apiGet<{ lines: Msp07Line[] }>(url);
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
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP07 Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <div className="accounts-filter-date">
          <span>End Date</span>
          <DatePicker ariaLabel="End date" placeholder="Dd mmm yyyy" value={asOfDate} onChange={setAsOfDate} />
        </div>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSubmit}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleClear}>Clear</ActionButton>
      </div>
      <div className="table-scroll loan-applications-table-wrap">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%', fontSize: '11px' }}>
          <tbody>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: 'none' }} colSpan={15}>NAME OF SACCOS : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: 'none' }} colSpan={15}>MSP CODE: TCDC-MSP07</td></tr>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: 'none' }} colSpan={15}>GEOGRAPHICAL DISTRIBUTION OF BRANCHES, EMPLOYEES AND LOANS BY AGE FOR THE MONTH ENDED : {dateStr}</td></tr>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={15}>TCDC Form MSP3-10 To be submitted Monthly TZS 0.00</td></tr>
            <tr>
              <th scope="col" rowSpan={3} style={{ textAlign: 'left', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Geographical Area</th>
              <th scope="col" rowSpan={3} style={{ textAlign: 'right', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Number of Branches (Including HQ)</th>
              <th scope="col" colSpan={4} style={{ textAlign: 'center', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Number Of Employees</th>
              <th scope="col" colSpan={4} style={{ textAlign: 'center', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Number of Borrowers</th>
              <th scope="col" colSpan={4} style={{ textAlign: 'center', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Number of Loans</th>
              <th scope="col" colSpan={4} style={{ textAlign: 'center', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)' }}>Outstanding Loans (Amount in TZS 0.00)</th>
            </tr>
            <tr>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Up to 35 Years</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Above 35 Years</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Up to 35 Years</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Above 35 Years</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Up to 35 Years</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Above 35 Years</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Up to 35 Years</th>
              <th scope="col" colSpan={2} style={{ textAlign: 'center', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Above 35 Years</th>
            </tr>
            <tr>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Female</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Male</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Female</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Male</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Female</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Male</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Female</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Male</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Female</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Male</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Female</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Male</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Female</th>
              <th scope="col" style={{ textAlign: 'right', padding: '2px 8px', fontWeight: 700, fontSize: '9px', borderBottom: '1px solid var(--color-border)' }}>Male</th>
            </tr>
            {loading ? (
              <tr><td colSpan={18}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={18} style={{ textAlign: 'center', padding: '16px' }}>No MSP07 entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isGrandTotal = line.isGrandTotal;
                return (
                  <tr key={`${line.geographicalArea}-${line.isSubBranch}-${line.isGrandTotal}`} style={{ backgroundColor: isGrandTotal ? '#e8e8e8' : 'transparent', fontWeight: isGrandTotal ? 700 : 420 }}>
                    <td style={{ padding: '4px 8px', borderBottom: '1px solid var(--color-border)' }}>{line.geographicalArea}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.numberOfBranches}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.employeesUpTo35Female}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.employeesUpTo35Male}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.employeesAbove35Female}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.employeesAbove35Male}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.borrowersUpTo35Female}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.borrowersUpTo35Male}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.borrowersAbove35Female}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.borrowersAbove35Male}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.loansUpTo35Female}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.loansUpTo35Male}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.loansAbove35Female}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.loansAbove35Male}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.outstandingUpTo35FemaleMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.outstandingUpTo35MaleMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.outstandingAbove35FemaleMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.outstandingAbove35MaleMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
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
