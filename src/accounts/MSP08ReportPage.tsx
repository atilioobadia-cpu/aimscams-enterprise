import { useCallback, useEffect, useState } from 'react';
import { Download, Play, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';

type Msp08Line = {
  itemName: string;
  amountMinorUnits: number;
};

const notes: [string, string][] = [
  ['Cash in hand', 'Cash On Hand'],
  ['Current Accounts with banks and other financial institutions', 'Current Accounts Banks Other Financial Institutions'],
  ['Accounts Receivable due in <=30 days', 'Accounts Receivable Less 30Days'],
  ['Government Securities <= 30 days to maturity', 'Government Securities Less 30Days'],
  ['Investments in banks and other Financial Institutions <= 30 days to maturity (FDR)', 'Investments Banks Other Financial Institutions Less 30Days'],
  ['Balances with Mobile Money Networks e.g MPESA, TIGOPESA', 'Balances Mobile Money Networks'],
  ['Agent Banking Account Balances (Wakala)', 'Agent Banking Account Balances'],
  ['Other Liquid assets maturing <= 30 days to maturity', 'Other Liquid Assets Maturing'],
  ['Total Savings and Deposits', 'Savings Accounts, Term Deposits, Special Savings, Other Savings'],
  ['AccountsPayableLess30days', 'Accounts Payable Less 30 Days'],
  ['Short-Term Borrowings from other SACCOs and 2nd Tier Organizations(<=30 days to maturity)', 'Short Term Borrowings Less 30days Other SACCO'],
  ['Short-Term Borrowings from Banks and Financial Insititutions(< =30 days to maturity)', 'Short Term Borrowings Less 30Days Banks'],
];

export default function Msp08ReportPage() {
  const [asOfDate, setAsOfDate] = useState('');
  const [lines, setLines] = useState<Msp08Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const fetchData = useCallback(async (date: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = date ? `/api/reports/msp08?asOfDate=${date}` : '/api/reports/msp08';
      const data = await apiGet<{ lines: Msp08Line[] }>(url);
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
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP08 Report</h1>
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
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={2}>NAME OF SACCOS : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={2}>MSP CODE: TCDC-MSP08</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={2}>COMPUTATION OF LIQUID ASSETS FOR THE MONTH ENDED: {dateStr}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={2}>TCDC FORM 16-6 to be submitted Monthly (This return is autofilled from other returns)</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={2}>(Amount reported in TZS 0.00)</td></tr>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '70%' }}>REQUIRED MINIMUM AMOUNT OF LIQUID ASSETS</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount</th>
            </tr>
            {loading ? (
              <tr><td colSpan={2}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={2} style={{ textAlign: 'center', padding: '16px' }}>No MSP08 entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isTotal = line.itemName.startsWith('Total') || line.itemName.startsWith('A:') || line.itemName.startsWith('B:') || line.itemName.startsWith('C:') || line.itemName.startsWith('D:') || line.itemName.startsWith('E:');
                return (
                  <tr key={line.itemName} style={{ backgroundColor: isTotal ? '#e8e8e8' : 'transparent', fontWeight: isTotal ? 700 : 420 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.itemName}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.amountMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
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
