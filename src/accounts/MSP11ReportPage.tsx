import { useState } from 'react';
import { Download, Play, RotateCcw, Pencil, Plus } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import './loan-applications.css';

type Msp11Row = {
  category: string;
  bankName: string;
  depositAmount: number;
  loanAmount: number;
};

export default function Msp11ReportPage() {
  const [asOfDate, setAsOfDate] = useState('');
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<Msp11Row[]>([]);
  const [newRow, setNewRow] = useState<Msp11Row>({ category: '', bankName: '', depositAmount: 0, loanAmount: 0 });

  const handleAddRow = () => {
    if (newRow.bankName) {
      setRows([...rows, { ...newRow }]);
      setNewRow({ category: '', bankName: '', depositAmount: 0, loanAmount: 0 });
    }
  };

  const handleSave = () => {
    setEditing(false);
  };

  const handleCancel = () => {
    setEditing(false);
  };

  const displayDate = asOfDate ? new Date(asOfDate) : new Date();
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dateStr = `${months[displayDate.getMonth()]} ${displayDate.getDate()} ${displayDate.getFullYear()}`;

  const totalDeposits = rows.reduce((s, r) => s + r.depositAmount, 0);
  const totalLoans = rows.reduce((s, r) => s + r.loanAmount, 0);

  return (
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP11 Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <label className="accounts-filter-date">
          <span>End Date</span>
          <DatePicker value={asOfDate} onChange={setAsOfDate} />
        </label>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={() => {}}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setAsOfDate('')}>Clear</ActionButton>
        <ActionButton type="button" icon={<Pencil />} className="button-secondary" onClick={() => setEditing(!editing)}>Edit</ActionButton>
      </div>
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table report-data-table" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={3}>NAME OF SACCOS : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={3}>MSP CODE: TCDC-MSP11</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={3}>DEPOSITS AND LOANS IN BANKS AND FINANCIAL INSTITUTIONS FOR THE MONTH ENDED: {dateStr}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={3}>TCDC Schedule 01: To be submitted Monthly (Amount in TZS 0.00)</td></tr>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '60%' }}>Name of Bank or Financial Institution</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Deposit Amounts</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Loan Amount</th>
            </tr>
            {editing && (
              <tr>
                <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <select value={newRow.category} onChange={(e) => setNewRow(r => ({ ...r, category: e.target.value }))} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }}>
                      <option value="">Select Category</option>
                      <option value="Bank">Bank</option>
                      <option value="Financial Institution">Financial Institution</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="SACCO">SACCO</option>
                    </select>
                    <input type="text" placeholder="Bank name" value={newRow.bankName} onChange={(e) => setNewRow(r => ({ ...r, bankName: e.target.value }))} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)', flex: 1 }} />
                  </div>
                </td>
                <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                  <input type="number" placeholder="Deposit amount" value={newRow.depositAmount} onChange={(e) => setNewRow(r => ({ ...r, depositAmount: Number(e.target.value) }))} style={{ width: '100%', textAlign: 'right', padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }} />
                </td>
                <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input type="number" placeholder="Loan amount" value={newRow.loanAmount} onChange={(e) => setNewRow(r => ({ ...r, loanAmount: Number(e.target.value) }))} style={{ width: '100%', textAlign: 'right', padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }} />
                    <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={handleAddRow}>Add Row</ActionButton>
                  </div>
                </td>
              </tr>
            )}
            {rows.length === 0 ? (
              <tr><td colSpan={3} style={{ textAlign: 'center', padding: '16px' }}>No data available</td></tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={idx}>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{row.bankName || row.category}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(row.depositAmount / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(row.loanAmount / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                </tr>
              ))
            )}
            <tr style={{ fontWeight: 700, backgroundColor: '#e8e8e8' }}>
              <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>TOTAL BALANCES WITH BANKS AND OTHER FINANCIAL INSTITUTIONS</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(totalDeposits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(totalLoans / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>AGENT BANKING ACCOUNT BALANCES (WAKALA)</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>TOTAL BALANCES WITH MOBILE MONEY NETWORKS</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>LENDING TO SACCOS AND SECOND TIER ORGANIZATION</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>BORROWING FROM SACCOS AND SECOND TIER ORGANIZATION</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>0.00</td>
            </tr>
            <tr style={{ fontWeight: 700, backgroundColor: '#e8e8e8' }}>
              <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Total Net exposures*</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(totalDeposits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(totalLoans / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr><td colSpan={3} style={{ padding: '8px 12px', fontSize: '11px', borderBottom: 'none' }}>Return version is 0.0.0.0</td></tr>
            <tr><td colSpan={3} style={{ padding: '4px 12px', fontSize: '11px', borderBottom: 'none' }}>*Total Exposures</td></tr>
            <tr><td colSpan={3} style={{ padding: '4px 12px', fontSize: '11px', borderBottom: 'none' }}>(a) Total Net Loans Exposures: (Loans from Banks and Financial Institutions sum lending to SACCOs and 2nd Tier Organizations less Borrowing from other SACCOs and 2nd Tier Organizations)</td></tr>
            <tr><td colSpan={3} style={{ padding: '4px 12px', fontSize: '11px', borderBottom: 'none' }}>(b) Total Net Deposit Exposures: summation of (Deposits from Banks and Financial Institutions, Agent Banking Balances and Total Balances with Mobile Money Networks)</td></tr>
          </tbody>
        </table>
      </div>
      {editing && (
        <div style={{ marginTop: '16px', display: 'flex', gap: '8px' }}>
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleCancel}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSave}>Save</ActionButton>
        </div>
      )}
    </div>
  );
}