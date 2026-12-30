import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './loan-applications.css';

type Msp10MfiLine = {
  geographicalArea: string;
  numberOfBranches: number;
  employeesUpTo35Female: number;
  employeesUpTo35Male: number;
  employeesAbove35Female: number;
  employeesAbove35Male: number;
  compulsorySavingsMinorUnits: number;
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
  isGrandTotal: boolean;
};

export default function Msp10MFIReportPage() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [quarter, setQuarter] = useState('4');
  const [lines, setLines] = useState<Msp10MfiLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const fetchData = useCallback(async (y: string, q: string) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const url = `/api/reports/msp10-mfi?year=${y}&quarter=${q}`;
      const data = await apiGet<{ lines: Msp10MfiLine[] }>(url);
      setLines(data.lines ?? []);
    } catch (e) {
      if (isApiError(e) && e.status === 403) setForbidden(true);
      else setError(e instanceof Error ? e : new Error('Could not load report'));
    } finally {
      setLoading(false);
    }
  }, []);

  const initialPeriod = useRef({ year, quarter });
  useEffect(() => {
    fetchData(initialPeriod.current.year, initialPeriod.current.quarter);
  }, [fetchData]);

  const handleSubmit = () => {
    fetchData(year, quarter);
  };

  const handleClear = () => {
    setYear(String(new Date().getFullYear()));
    setQuarter('4');
    fetchData(String(new Date().getFullYear()), '4');
  };

  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error.message} onRetry={() => fetchData(year, quarter)} />;

  return (
    <div className="loan-applications-page">
      <div className="loan-applications-header" style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0' }}>MSP10 MFI Report</h1>
        <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {}}>Download</ActionButton>
      </div>
      <div className="report-filters" style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px' }}>
        <div className="accounts-filter-date">
          <span>Year</span>
          <select value={year} onChange={(e) => setYear(e.target.value)} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }}>
            <option value="2024">2024</option>
            <option value="2025">2025</option>
            <option value="2026">2026</option>
          </select>
        </div>
        <div className="accounts-filter-date">
          <span>Quarter</span>
          <select value={quarter} onChange={(e) => setQuarter(e.target.value)} style={{ padding: '4px 8px', height: '32px', border: '1px solid var(--color-border)' }}>
            <option value="1">Q1</option>
            <option value="2">Q2</option>
            <option value="3">Q3</option>
            <option value="4">Q4</option>
          </select>
        </div>
        <ActionButton type="button" icon={<Play />} className="button-primary" onClick={handleSubmit}>Submit</ActionButton>
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={handleClear}>Clear</ActionButton>
      </div>
      <div className="table-scroll loan-applications-table-wrap">
        <table className="loan-applications-table report-data-table report-table-normalized" style={{ width: '100%', fontSize: '11px' }}>
          <tbody>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: 'none' }} colSpan={16}>NAME OF INSTITUTION : MFSL MFI</td></tr>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: 'none' }} colSpan={16}>MSP CODE: BOT-MSP10-MFI</td></tr>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: 'none' }} colSpan={16}>GEOGRAPHICAL DISTRIBUTION OF BRANCHES, EMPLOYEES AND LOANS BY AGE FOR QUARTER ENDED: {year} Q{quarter}</td></tr>
            <tr><td style={{ padding: '4px 8px', fontWeight: 700, borderBottom: '2px solid var(--color-border)' }} colSpan={16}>BOT Form MSP2-10 To be submitted Quarterly (Amount in TZS 0.00)</td></tr>
            <tr>
              <th scope="col" rowSpan={3} style={{ textAlign: 'left', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Geographical Area</th>
              <th scope="col" rowSpan={3} style={{ textAlign: 'right', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Number of Branches</th>
              <th scope="col" rowSpan={3} style={{ textAlign: 'right', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Number Of Employees</th>
              <th scope="col" rowSpan={3} style={{ textAlign: 'right', padding: '4px 8px', fontWeight: 700, fontSize: '11px', borderBottom: '1px solid var(--color-border)', verticalAlign: 'bottom' }}>Compulsory savings</th>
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
            </tr>
            {loading ? (
              <tr><td colSpan={16}><LoadingState label="Loading report rows" /></td></tr>
            ) : lines.length === 0 ? (
              <tr><td colSpan={16} style={{ textAlign: 'center', padding: '16px' }}>No MSP10 MFI entries found.</td></tr>
            ) : (
              lines.map((line) => {
                const isGrandTotal = line.isGrandTotal;
                return (
                  <tr key={`${line.geographicalArea}-${line.isGrandTotal}`} style={{ backgroundColor: isGrandTotal ? '#e8e8e8' : 'transparent', fontWeight: isGrandTotal ? 700 : 420 }}>
                    <td style={{ padding: '4px 8px', borderBottom: '1px solid var(--color-border)' }}>{line.geographicalArea}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.numberOfBranches}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{line.employeesUpTo35Female + line.employeesUpTo35Male + line.employeesAbove35Female + line.employeesAbove35Male}</td>
                    <td style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{(line.compulsorySavingsMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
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
            <tr><td colSpan={16} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>CC-City Council</td></tr>
            <tr><td colSpan={16} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>MC-Municipal Council</td></tr>
            <tr><td colSpan={16} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>DC-District Council</td></tr>
            <tr><td colSpan={16} style={{ padding: '8px 12px', fontWeight: 700, borderBottom: '1px solid var(--color-border)' }}>TC-Town Council</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
