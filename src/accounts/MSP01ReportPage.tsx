import { useCallback, useEffect, useState } from 'react';
import { Download, Play, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';
import './reports.css';

type Msp01Line = {
  itemName: string;
  monthToDateMinorUnits: number;
  previousMonthMinorUnits: number;
};

const notes: [string, string][] = [
  ['Loan Participations*', 'Loan Participations'],
  ['(Less the Allowance for Loan Losses)', 'Less Allowance Loan Losses'],
  ['Government Securities <= 30 days to maturity', 'Government Securities Less 30Days'],
  ['Government Securities > 30 days to maturity', 'Government Securities Greater 30Days'],
  ['Investments in Banks and other Financial Institutions <= 30 days to maturity(FDR)', 'Investments Banks Other Financial Institutions Less 30Days'],
  ['Investments in Banks and other Financial Institutions > 30 days to maturity (FDR)', 'Investments Banks Other Financial Institutions Greater 30Days'],
  ['Investment in other SACCOS or 2nd tier organizations', 'Investment Other SACCOS Organizations'],
  ['Other Investments', 'Other Investments'],
  ['(Less the Allowance for Investment Loss)', 'Less Allowance Investment Loss'],
  ['Non-Financial Investments', 'Non Financial Investments'],
  ['Cash on Hand', 'Cash On Hand'],
  ['Current Accounts with banks and other financial institutions', 'Current Accounts Banks Other Financial Institutions'],
  ['Other Non-earning Deposits with banks and other financial institutions*', 'Other Non Earning Deposits Banks Other Financial Institutions'],
  ['Balances with Mobile Money Networks e.g MPESA, TIGOPESA', 'Balances Mobile Money Networks'],
  ['Agent Banking Account Balances ( NMB OR CRDB Wakala)', 'Agent Banking Account Balances'],
  ['Land (cost)', 'Land Cost'],
  ['Buildings (cost)', 'Buildings Cost'],
  ['Furniture, Fixtures and Equipment (cost)', 'Furniture Fixtures Equipment Cost'],
  ['Other Fixed Assets (cost)', 'Other Fixed Assets'],
  ['Leasehold Improvements (cost)', 'Leasehold Improvements'],
  ['Revaluation of Fixed Assets', 'Revaluation Fixed Assets'],
  ['(Less Accumulated Depreciation)', 'Less Accumulated Depreciation'],
  ['Accounts Receivable due in <=30 days', 'Accounts Receivable Less 30Days'],
  ['Accounts Receivable due in > 30 days', 'Accounts Receivable Greater 30Days'],
  ['Accrued Income on Loans', 'Accrued Income Loans'],
  ['Accrued Income on Investments', 'Accrued Income Investments'],
  ['Other Accrued Income', 'Other Accrued Income'],
  ['Prepaid Expenses', 'Prepaid Expenses'],
  ['Internal Receivables', 'Internal Receivables'],
  ['Assets in Liquidation', 'Assets Liquidation'],
  ['Suspense Accounts', 'Non Earning Assets Suspense Accounts'],
  ['Other Assets', 'Other Assets'],
  ['(Less Allowance for Other Asset Losses)', 'Less Allowance Other Asset Losses'],
  ['Savings Accounts', 'Savings Accounts'],
  ['Term Deposits', 'Term Deposits'],
  ['Special Savings', 'Special Savings'],
  ['Other Savings', 'Other Savings'],
  ['Accounts Payable due in < 30 days', 'Accounts Payable Less 30 Days'],
  ['Other Payables', 'Other Payables'],
  ['Accrued Interest Payable on Savings', 'Accrued Interest Payable Savings'],
  ['Accrued Interest Payable on External Credit', 'Accrued Interest Payable External Credit'],
  ['Taxes Payable', 'Taxes Payable'],
  ['Internal Payable', 'Internal Payable'],
  ['Suspense Accounts', 'Non Interest Bearing Liabilities Suspense Accounts'],
  ['Other Liabilities', 'Other Liabilities'],
  ['Short-Term Borrowings from other SACCOs and 2nd Tier Organizations(< =30 days to maturity)', 'Short Term Borrowings Less 30days Other SACCO'],
  ['Short-Term Borrowings from Banks and Financial Insititutions(< =30 days to maturity)', 'Short Term Borrowings Less 30Days Banks'],
  ['Long-Term Borrowings from other SACCOs and 2nd Tier Organizations (> 30 days to maturity)', 'Long Term Borrowings Greater 30Days Other SACCO'],
  ['Long-Term Borrowings from Banks and Financial Institutions(> 30 days to maturity)', 'Long Term Borrowings Greater 30Days Banks'],
  ['Member Shares', 'Member Shares'],
  ['Voluntary Shares', 'Voluntary Shares'],
  ['Other Shares', 'Other Shares'],
  ['Fixed Asset Revaluation Reserve', 'Fixed Asset Revaluation Reserve'],
  ['Transitory Capital', 'Transitory Capital'],
  ['Donations and Grants (cash only)', 'Donations Grants Cash Only'],
  ['Reserve Funds', 'Reserve Funds'],
  ['Retained Earnings (Profit/Loss for Past Years)', 'Retained Earnings Profit Loss Past Years'],
  ['Off Balance Sheet Other SACCOS Commitments and Obligations such as unfunded member lines of credit.', 'Off Balance Sheet Other SACCOS Commitments'],
];

export default function Msp01ReportPage() {
  const [asOfDate, setAsOfDate] = useState('');
  const [lines, setLines] = useState<Msp01Line[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const fetchData = useCallback(async (date: string) => {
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
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP01 Report</h1>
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
      <section className="table-scroll loan-applications-table-wrap" tabIndex={0} aria-label="MSP01 Report table">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }}>NAME OF SACCOS : MFSL MFI</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }}>MSP CODE: TCDC-MSP01</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }}>STATEMENT OF FINANCIAL POSITION FOR THE MONTH ENDED : {dateStr}</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }}>TCDC FORM 16-20: To be submitted Monthly for Category B and QUATERLY or Category A</td><td style={{ borderBottom: 'none' }}></td><td style={{ borderBottom: 'none' }}></td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }}>(Amount reported in TZS 0.00)</td><td style={{ borderBottom: '2px solid var(--color-border)' }}></td><td style={{ borderBottom: '2px solid var(--color-border)' }}></td></tr>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '60%' }}>Earning Assets Loans</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount in TZS (month to date)</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount in TZS (Previous Month)</th>
            </tr>
            {loading ? (
              <tr><td colSpan={3}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={3} style={{ textAlign: 'center', padding: '16px' }}>No MSP01 entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isSection = line.itemName.startsWith('Total') || line.itemName.startsWith('Earning') || line.itemName.startsWith('Non-Earning') || line.itemName.startsWith('Liabilities') || line.itemName.startsWith('Equity') || line.itemName.startsWith('Interest Bearing') || line.itemName.startsWith('Non-Interest') || line.itemName.startsWith('Off Balance');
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
            <div style={{ fontWeight: 700, marginBottom: '4px' }}>NB *Loan Participations (Loans provided to other SACCOS or Guarantees to Other SACCOS)</div>
            <div style={{ fontWeight: 700, marginBottom: '4px' }}>*Non-Earning Deposit (Compulsory savings/cash collateral against borrowings in financial insitutions)</div>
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
