import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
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
  const [showNotes, setShowNotes] = useState(false);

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
        <div style={{ fontSize: '13px', lineHeight: '1.6', margin: '8px 0' }}>
          <div>NAME OF SACCOS : MFSL MFI</div>
          <div>MSP CODE: TCDC-MSP01</div>
          <div>STATEMENT OF FINANCIAL POSITION FOR THE MONTH ENDED : {(() => { const d = asOfDate ? new Date(asOfDate) : new Date(); const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return `${months[d.getMonth()]} ${d.getDate()} ${d.getFullYear()}`; })()}</div>
          <div>TCDC FORM 16-20: To be submitted Monthly for Category B and QUATERLY or Category A</div>
          <div>(Amount reported in TZS 0.00)</div>
        </div>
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
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '60%' }}>Earning Assets Loans</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount in TZS (month to date)</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Amount in TZS (Previous Month)</th>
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
                    <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{line.itemName}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.monthToDateMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.previousMonthMinorUnits.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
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
        <div style={{ fontWeight: 700, marginBottom: '4px' }}>NB *Loan Participations (Loans provided to other SACCOS or Guarantees to Other SACCOS)</div>
        <div style={{ fontWeight: 700, marginBottom: '4px' }}>*Non-Earning Deposit (Compulsory savings/cash collateral against borrowings in financial insitutions)</div>
        <div style={{ marginTop: '8px' }}>
          <div>Loan Participations* → Loan Participations</div>
          <div>(Less the Allowance for Loan Losses) → Less Allowance Loan Losses</div>
          <div>Government Securities &lt;= 30 days to maturity → Government Securities Less 30Days</div>
          <div>Government Securities &gt; 30 days to maturity → Government Securities Greater 30Days</div>
          <div>Investments in Banks and other Financial Institutions &lt;= 30 days to maturity(FDR) → Investments Banks Other Financial Institutions Less 30Days</div>
          <div>Investments in Banks and other Financial Institutions &gt; 30 days to maturity (FDR) → Investments Banks Other Financial Institutions Greater 30Days</div>
          <div>Investment in other SACCOS or 2nd tier organizations → Investment Other SACCOS Organizations</div>
          <div>Other Investments → Other Investments</div>
          <div>(Less the Allowance for Investment Loss) → Less Allowance Investment Loss</div>
          <div>Non-Financial Investments → Non Financial Investments</div>
          <div>Cash on Hand → Cash On Hand</div>
          <div>Current Accounts with banks and other financial institutions → Current Accounts Banks Other Financial Institutions</div>
          <div>Other Non-earning Deposits with banks and other financial institutions* → Other Non Earning Deposits Banks Other Financial Institutions</div>
          <div>Balances with Mobile Money Networks e.g MPESA, TIGOPESA → Balances Mobile Money Networks</div>
          <div>Agent Banking Account Balances ( NMB OR CRDB Wakala) → Agent Banking Account Balances</div>
          <div>Land (cost) → Land Cost</div>
          <div>Buildings (cost) → Buildings Cost</div>
          <div>Furniture, Fixtures and Equipment (cost) → Furniture Fixtures Equipment Cost</div>
          <div>Other Fixed Assets (cost) → Other Fixed Assets</div>
          <div>Leasehold Improvements (cost) → Leasehold Improvements</div>
          <div>Revaluation of Fixed Assets → Revaluation Fixed Assets</div>
          <div>(Less Accumulated Depreciation) → Less Accumulated Depreciation</div>
          <div>Accounts Receivable due in &lt;=30 days → Accounts Receivable Less 30Days</div>
          <div>Accounts Receivable due in &gt; 30 days → Accounts Receivable Greater 30Days</div>
          <div>Accrued Income on Loans → Accrued Income Loans</div>
          <div>Accrued Income on Investments → Accrued Income Investments</div>
          <div>Other Accrued Income → Other Accrued Income</div>
          <div>Prepaid Expenses → Prepaid Expenses</div>
          <div>Internal Receivables → Internal Receivables</div>
          <div>Assets in Liquidation → Assets Liquidation</div>
          <div>Suspense Accounts → Non Earning Assets Suspense Accounts</div>
          <div>Other Assets → Other Assets</div>
          <div>(Less Allowance for Other Asset Losses) → Less Allowance Other Asset Losses</div>
          <div>Savings Accounts → Savings Accounts</div>
          <div>Term Deposits → Term Deposits</div>
          <div>Special Savings → Special Savings</div>
          <div>Other Savings → Other Savings</div>
          <div>Accounts Payable due in &lt; 30 days → Accounts Payable Less 30 Days</div>
          <div>Other Payables → Other Payables</div>
          <div>Accrued Interest Payable on Savings → Accrued Interest Payable Savings</div>
          <div>Accrued Interest Payable on External Credit → Accrued Interest Payable External Credit</div>
          <div>Taxes Payable → Taxes Payable</div>
          <div>Internal Payable → Internal Payable</div>
          <div>Suspense Accounts → Non Interest Bearing Liabilities Suspense Accounts</div>
          <div>Other Liabilities → Other Liabilities</div>
          <div>Short-Term Borrowings from other SACCOs and 2nd Tier Organizations(&lt; =30 days to maturity) → Short Term Borrowings Less 30days Other SACCO</div>
          <div>Short-Term Borrowings from Banks and Financial Insititutions(&lt; =30 days to maturity) → Short Term Borrowings Less 30Days Banks</div>
          <div>Long-Term Borrowings from other SACCOs and 2nd Tier Organizations (&gt; 30 days to maturity) → Long Term Borrowings Greater 30Days Other SACCO</div>
          <div>Long-Term Borrowings from Banks and Financial Institutions(&gt; 30 days to maturity) → Long Term Borrowings Greater 30Days Banks</div>
          <div>Member Shares → Member Shares</div>
          <div>Voluntary Shares → Voluntary Shares</div>
          <div>Other Shares → Other Shares</div>
          <div>Fixed Asset Revaluation Reserve → Fixed Asset Revaluation Reserve</div>
          <div>Transitory Capital → Transitory Capital</div>
          <div>Donations and Grants (cash only) → Donations Grants Cash Only</div>
          <div>Reserve Funds → Reserve Funds</div>
          <div>Retained Earnings (Profit/Loss for Past Years) → Retained Earnings Profit Loss Past Years</div>
          <div>Off Balance Sheet Other SACCOS Commitments and Obligations such as unfunded member lines of credit. → Off Balance Sheet Other SACCOS Commitments</div>
        </div>
          </>
        )}
      </div>
    </div>
  );
}