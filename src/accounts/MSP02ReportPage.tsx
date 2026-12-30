import { useCallback, useEffect, useState } from 'react';
import { Download, Play, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './reports.css';

type Msp02Line = {
  itemName: string;
  monthToDateMinorUnits: number;
  previousMonthMinorUnits: number;
};

const notes: [string, string][] = [
  ['Interest Income on Loans', 'Interest Income Loans'],
  ['Interest Income - Government Securities', 'Interest Income Government Securities'],
  ['Interest Income Deposits in Financial Institutions', 'Interest Income Deposits Financial Institutions'],
  ['Interest Income Other SACCOS and 2nd Tier organizations', 'Interest Income Other SACCOS'],
  ['Interest Income Other Investments', 'Interest Income Other Investment'],
  ['Commissions and Fees', 'Commissions Fees'],
  ['Penalties', 'Penalties'],
  ['Other Non Interest Income', 'Other Non Interest Income'],
  ['Extraordinary Income', 'Extraordinary Income'],
  ['Donations and Grants (cash only)', 'Donations Grants Cash Only'],
  ['Prior Period Adjustments', 'Prior Period Adjustments'],
  ['Provision for Loan Losses', 'Provision for Loan Losses'],
  ['(Less: Recoveries)', 'Less Recoveries'],
  ['Provisions for Investments and Other Losses', 'Provisions Investments Other Losses'],
  ['Interest Expense on Borrowings', 'Interest Expense Borrowings'],
  ['Interest Expense on Member Savings and Deposit Accounts', 'Interest Expense Member Savings Deposit'],
  ['Other Interest Expense', 'Other Interest Expense'],
  ['Salaries and Wages', 'Salaries Wages'],
  ['Other Personnel Costs and Benefits', 'Other Personnel Costs Benefits'],
  ['Office Occupancy (Rent)', 'Office Occupancy'],
  ['Operations Expenses (supplies, travel, training, communications, utilities, marketing, other administrative)', 'Operating Expenses'],
  ['Professional Fees and Services', 'Professional Fees Services'],
  ['Depreciation', 'Depreciation'],
  ['Maintenance/Repairs', 'Maintenance Repairs'],
  ['Other Operating Expenses', 'Other Operating Expenses'],
  ['Extraordinary Expenses', 'Extraordinary Expenses'],
  ['Dividend Paid on Shares*', 'Dividend Paid on Shares'],
];

export default function Msp02ReportPage() {
  const [asOfDate, setAsOfDate] = useState('');
  const [lines, setLines] = useState<Msp02Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const fetchData = useCallback(async (date: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = date ? `/api/reports/msp02?asOfDate=${date}` : '/api/reports/msp02';
      const data = await apiGet<{ lines: Msp02Line[] }>(url);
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
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP02 Report</h1>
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
      <section className="table-scroll loan-applications-table-wrap" tabIndex={0} aria-label="MSP02 Report table">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={1}>NAME OF SACCOS : MFSL MFI</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={1}>MSP CODE: TCDC-MSP02</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={1}>STATEMENT OF COMPREHENSIVE INCOME FOR THE MONTH ENDED : {dateStr}</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={1}>(Amount reported in TZS 0.00)</td><td style={{ borderBottom: '2px solid var(--color-border)' }}></td><td style={{ borderBottom: '2px solid var(--color-border)' }}></td></tr>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '60%' }}>Particular</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount in TZS (month to date)</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount in TZS (Previous Month)</th>
            </tr>
            {loading ? (
              <tr><td colSpan={3}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={3} style={{ textAlign: 'center', padding: '16px' }}>No MSP02 entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isSection = line.itemName.startsWith('Total') || line.itemName.startsWith('Net') || line.itemName.startsWith('Gross') || line.itemName === 'Interest Income' || line.itemName === 'Interest Expense' || line.itemName === 'Non Interest Income' || line.itemName === 'Operating Expenses' || line.itemName === 'Loan Loss Provisions (Recoveries)' || line.itemName === 'Extraordinary Items';
                return (
                  <tr key={line.itemName} style={{ backgroundColor: isSection ? '#e8e8e8' : 'transparent', fontWeight: isSection ? 700 : 420 }}>
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.itemName}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.monthToDateMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.previousMonthMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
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
