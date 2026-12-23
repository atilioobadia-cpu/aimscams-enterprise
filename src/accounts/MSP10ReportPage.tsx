import { useState } from 'react';
import { Download, Play, RotateCcw, Pencil } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import './loan-applications.css';

export default function Msp10ReportPage() {
  const [asOfDate, setAsOfDate] = useState('');

  const [editing, setEditing] = useState(false);
  const [complaints, setComplaints] = useState({
    beginning: 0,
    newReceived: 0,
    resolvedByInstitution: 0,
    resolvedByOthers: 0,
    referredToTcdc: 0,
    referredToCourts: 0,
  });

  const handleSubmit = () => {
    // Form-based report - no backend fetch needed
  };

  const handleClear = () => {
    setAsOfDate('');
    setComplaints({
      beginning: 0,
      newReceived: 0,
      resolvedByInstitution: 0,
      resolvedByOthers: 0,
      referredToTcdc: 0,
      referredToCourts: 0,
    });
  };

  const unresolved = complaints.beginning + complaints.newReceived - complaints.resolvedByInstitution - complaints.resolvedByOthers;

  const displayDate = asOfDate ? new Date(asOfDate) : new Date();
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dateStr = `${months[displayDate.getMonth()]} ${displayDate.getDate()} ${displayDate.getFullYear()}`;

  // No loading/error/forbidden states needed for form-based report

  return (
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP10 Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <label className="accounts-filter-date">
          <span>End Date</span>
          <DatePicker ariaLabel="End date" placeholder="Dd mmm yyyy" value={asOfDate} onChange={setAsOfDate} />
        </label>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSubmit}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleClear}>Clear</ActionButton>
        <ActionButton type="button" icon={<Pencil />} className="button-secondary" onClick={() => setEditing(!editing)}>Edit</ActionButton>
      </div>
      <div className="table-scroll loan-applications-table-wrap">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%' }}>
          <tbody>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={3}>NAME OF SACCOS : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={3}>MSP CODE: TCDC-MSP10</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: 'none' }} colSpan={3}>COMPLAINT REPORT FOR THE MONTHLY ENDED: {dateStr}</td></tr>
            <tr><td style={{ padding: '4px 12px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={3}>TCDC FORM 16-35: To be submitted monthly</td></tr>
            <tr>
              <th scope="col" style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '10%' }}>S.No.</th>
              <th scope="col" style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)', width: '70%' }}>Particulars</th>
              <th scope="col" style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 700, fontSize: '14px', borderBottom: '1px solid var(--color-border)' }}>Number</th>
            </tr>
            <>
              <tr>
                  <td style={{ textAlign: 'center', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>1</td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Number of complaints at the beginning of the Month</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                    {editing ? <input type="number" value={complaints.beginning} onChange={(e) => setComplaints(c => ({ ...c, beginning: Number(e.target.value) }))} style={{ width: '80px', textAlign: 'right', padding: '2px 4px' }} /> : complaints.beginning}
                  </td>
                </tr>
                <tr>
                  <td style={{ textAlign: 'center', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>2</td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>New complaints received during the month</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                    {editing ? <input type="number" value={complaints.newReceived} onChange={(e) => setComplaints(c => ({ ...c, newReceived: Number(e.target.value) }))} style={{ width: '80px', textAlign: 'right', padding: '2px 4px' }} /> : complaints.newReceived}
                  </td>
                </tr>
                <tr>
                  <td style={{ textAlign: 'center', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>3</td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Complaints resolved during the month by the institution</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                    {editing ? <input type="number" value={complaints.resolvedByInstitution} onChange={(e) => setComplaints(c => ({ ...c, resolvedByInstitution: Number(e.target.value) }))} style={{ width: '80px', textAlign: 'right', padding: '2px 4px' }} /> : complaints.resolvedByInstitution}
                  </td>
                </tr>
                <tr>
                  <td style={{ textAlign: 'center', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>4</td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Complaints resolved during the month by other parties (eg Courts, TCDC)</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                    {editing ? <input type="number" value={complaints.resolvedByOthers} onChange={(e) => setComplaints(c => ({ ...c, resolvedByOthers: Number(e.target.value) }))} style={{ width: '80px', textAlign: 'right', padding: '2px 4px' }} /> : complaints.resolvedByOthers}
                  </td>
                </tr>
                <tr style={{ fontWeight: 700, backgroundColor: '#e8e8e8' }}>
                  <td style={{ textAlign: 'center', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>5</td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Unresolved complaints at the end of the month (1+2-3-4)</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>{unresolved}</td>
                </tr>
                <tr>
                  <td style={{ textAlign: 'center', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>6</td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Unresolved complaints referred to TCDC</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                    {editing ? <input type="number" value={complaints.referredToTcdc} onChange={(e) => setComplaints(c => ({ ...c, referredToTcdc: Number(e.target.value) }))} style={{ width: '80px', textAlign: 'right', padding: '2px 4px' }} /> : complaints.referredToTcdc}
                  </td>
                </tr>
                <tr>
                  <td style={{ textAlign: 'center', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>7</td>
                  <td style={{ padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>Unresolved complaints referred to Courts</td>
                  <td style={{ textAlign: 'right', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
                    {editing ? <input type="number" value={complaints.referredToCourts} onChange={(e) => setComplaints(c => ({ ...c, referredToCourts: Number(e.target.value) }))} style={{ width: '80px', textAlign: 'right', padding: '2px 4px' }} /> : complaints.referredToCourts}
                  </td>
                </tr>
              </>
          </tbody>
        </table>
      </div>
    </div>
  );
}
