import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarRange, Download, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { standalonePrintTypography } from '../ui/printTypography';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useRouter } from '../routing/router';
import '../accounts/loan-applications.css';
import './reports.css';

type IncomeStatementLine = {
  ledgerCode: string;
  ledgerName: string;
  noteNumber: string;
  currentMinorUnits: number;
  priorMinorUnits: number;
};

type IncomeStatementView = {
  asAtDate: string;
  priorAsAtDate: string;
  incomeLines: IncomeStatementLine[];
  totalIncomeCurrentMinorUnits: number;
  totalIncomePriorMinorUnits: number;
  expenseLines: IncomeStatementLine[];
  totalExpenseCurrentMinorUnits: number;
  totalExpensePriorMinorUnits: number;
  surplusBeforeTaxCurrentMinorUnits: number;
  surplusBeforeTaxPriorMinorUnits: number;
  taxCurrentMinorUnits: number;
  taxPriorMinorUnits: number;
  netSurplusCurrentMinorUnits: number;
  netSurplusPriorMinorUnits: number;
};

type Condition = 'between' | 'on' | 'before' | 'after';
type AppliedFilters = { asAt: string; condition: Condition };

const CURRENT_YEAR = new Date().getFullYear();
const TODAY = `${CURRENT_YEAR}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

const CONDITION_OPTIONS = [
  { value: 'between', label: 'Between' },
  { value: 'on', label: 'On' },
  { value: 'before', label: 'Before' },
  { value: 'after', label: 'After' },
];

function money(minorUnits: number): string {
  const value = Math.abs(minorUnits) / 100;
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function incomeAmount(minorUnits: number): string {
  if (minorUnits === 0) return '-';
  return `${minorUnits >= 0 ? 'Cr' : 'Dr'} ${money(minorUnits)}`;
}

function expenseAmount(minorUnits: number): string {
  if (minorUnits === 0) return '-';
  return `${minorUnits >= 0 ? 'Dr' : 'Cr'} ${money(minorUnits)}`;
}

function summaryAmount(minorUnits: number): string {
  if (minorUnits === 0) return '-';
  return `${minorUnits >= 0 ? 'Cr' : 'Dr'} ${money(minorUnits)}`;
}

function longDate(value: string): string {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function hyphenDate(value: string): string {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  return `${day}-${month}-${date.getFullYear()}`;
}

export default function IncomeStatementPage() {
  const { navigate } = useRouter();
  const [period, setPeriod] = useState('year');
  const [applied, setApplied] = useState<AppliedFilters>(() => ({ asAt: TODAY, condition: 'on' }));
  const [statement, setStatement] = useState<IncomeStatementView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftCondition, setDraftCondition] = useState<Condition>('on');
  const [draftDate, setDraftDate] = useState(TODAY);
  const [draftEnd, setDraftEnd] = useState('');

  const periodOptions = useMemo(() => [
    { value: 'year', label: `${CURRENT_YEAR}-01-01 to ${CURRENT_YEAR}-12-31` },
    { value: 'last-year', label: `${CURRENT_YEAR - 1}-01-01 to ${CURRENT_YEAR - 1}-12-31` },
    { value: 'ytd', label: `${CURRENT_YEAR}-01-01 to ${TODAY}` },
    { value: 'all', label: 'All posted entries' },
  ], []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ asOfDate: applied.asAt });
    setLoading(true);
    setError(null);
    setForbidden(false);
    apiGet<IncomeStatementView>(`/api/accounting/income-statement?${params.toString()}`, controller.signal)
      .then((payload) => { if (!controller.signal.aborted) setStatement(payload); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(isApiError(cause) ? cause.message : 'The income statement could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied]);

  useEffect(() => {
    if (!downloadOpen) return;
    function onPointer(event: MouseEvent) {
      if (!downloadRef.current?.contains(event.target as Node)) setDownloadOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setDownloadOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [downloadOpen]);

  function changePeriod(value: string) {
    const asAt = value === 'last-year' ? `${CURRENT_YEAR - 1}-12-31` : TODAY;
    setPeriod(value);
    setApplied({ asAt, condition: 'on' });
  }

  function openFilter() {
    setDraftCondition(applied.condition);
    setDraftDate(applied.asAt);
    setDraftEnd('');
    setFilterOpen(true);
  }

  function applyFilter() {
    const asAt = draftCondition === 'before' ? draftDate
      : draftCondition === 'after' ? TODAY
      : draftCondition === 'between' ? (draftEnd || draftDate)
      : draftDate;
    setApplied({ asAt, condition: draftCondition });
    setPeriod('custom');
    setFilterOpen(false);
  }

  function clearFilters() {
    setApplied({ asAt: TODAY, condition: 'on' });
    setPeriod('year');
    setFilterOpen(false);
  }

  function downloadReport(as: 'csv' | 'excel' | 'pdf') {
    if (!statement) return;
    const headers = ['Description', 'Notes No.', `Amount (TSh) ${longDate(statement.asAtDate)}`, `Amount (TSh) ${hyphenDate(statement.priorAsAtDate)}`];
    const rows: string[][] = [];
    rows.push(['INCOME', 'Notes No.', `Amount (TSh) ${longDate(statement.asAtDate)}`, `Amount (TSh) ${hyphenDate(statement.priorAsAtDate)}`]);
    for (const line of statement.incomeLines) rows.push([`[${line.ledgerCode}] ${line.ledgerName}`, line.noteNumber || '-', incomeAmount(line.currentMinorUnits), incomeAmount(line.priorMinorUnits)]);
    rows.push(['Total Income', '-', incomeAmount(statement.totalIncomeCurrentMinorUnits), incomeAmount(statement.totalIncomePriorMinorUnits)]);
    rows.push(['EXPENSES', 'Notes No.', `Amount (TSh) ${longDate(statement.asAtDate)}`, `Amount (TSh) ${hyphenDate(statement.priorAsAtDate)}`]);
    for (const line of statement.expenseLines) rows.push([`[${line.ledgerCode}] ${line.ledgerName}`, line.noteNumber || '-', expenseAmount(line.currentMinorUnits), expenseAmount(line.priorMinorUnits)]);
    rows.push(['Total Expenses', '-', expenseAmount(statement.totalExpenseCurrentMinorUnits), expenseAmount(statement.totalExpensePriorMinorUnits)]);
    rows.push(['SUMMARY', 'Notes No.', `Amount (TSh) ${longDate(statement.asAtDate)}`, `Amount (TSh) ${hyphenDate(statement.priorAsAtDate)}`]);
    rows.push(['Surplus/Loss before Tax', '-', summaryAmount(statement.surplusBeforeTaxCurrentMinorUnits), summaryAmount(statement.surplusBeforeTaxPriorMinorUnits)]);
    rows.push(['Tax (30%)', '-', money(statement.taxCurrentMinorUnits), money(statement.taxPriorMinorUnits)]);
    rows.push(['Net Surplus/Loss for the year', '-', summaryAmount(statement.netSurplusCurrentMinorUnits), summaryAmount(statement.netSurplusPriorMinorUnits)]);
    if (as !== 'pdf') {
      downloadCsv('income-statement.csv', headers, rows);
      setDownloadOpen(false);
      return;
    }
    const popup = window.open('', '_blank', 'noopener,noreferrer,width=1200,height=900');
    if (!popup) { setDownloadOpen(false); return; }
    const esc = (value: unknown) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    popup.document.write(`<!doctype html><html><head><title>Income Statement</title><style>
      ${standalonePrintTypography} body{padding:24px;color:#111} h1{font-size:20px;margin:0 0 8px} p{margin:0 0 16px;color:#444}
      table{width:100%;border-collapse:collapse;font-size:12px} th,td{border:1px solid #d7dce3;padding:8px;text-align:left;vertical-align:top}
      th{text-align:center;background:#f6f8fb} td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
      .section td{font-weight:700;background:#f6f8fb} .total td{font-weight:700;border-top:2px solid #333}
    </style></head><body><h1>Income Statement</h1><p>THE STATEMENT OF COMPREHENSIVE INCOME AS AT ${esc(longDate(statement.asAtDate))}</p><table><thead><tr>${headers.map((h, i) => `<th class="${i > 1 ? 'num' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map((row) => `<tr class="${row[0] === 'INCOME' || row[0] === 'EXPENSES' || row[0] === 'SUMMARY' ? 'section' : row[0].startsWith('Total') || row[0].startsWith('Net') || row[0].startsWith('Surplus') ? 'total' : ''}"><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td class="num">${esc(row[2])}</td><td class="num">${esc(row[3])}</td></tr>`).join('')}
    </tbody></table></body></html>`);
    popup.document.close();
    popup.focus();
    popup.print();
    setDownloadOpen(false);
  }

  const headerDate = statement ? longDate(statement.asAtDate) : '';
  const priorHeaderDate = statement ? hyphenDate(statement.priorAsAtDate) : '';

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Income Statement</h1>
          <p className="report-period-label">{statement ? `THE STATEMENT OF COMPREHENSIVE INCOME AS AT ${longDate(statement.asAtDate)}` : 'Income Statement'}</p>
        </div>
        <div className="panel-actions report-panel-actions">
          <PopupSelect ariaLabel="Period" value={period} options={periodOptions} onChange={changePeriod} className="report-period-select" />
          <div className="report-download-menu" ref={downloadRef}>
            <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => setDownloadOpen((v) => !v)} disabled={loading || forbidden || !statement} aria-haspopup="menu" aria-expanded={downloadOpen}>Download</ActionButton>
            {downloadOpen && <div className="report-download-popover" role="menu" aria-label="Download options">
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('pdf')}>PDF</button>
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('excel')}>Excel</button>
              <button type="button" role="menuitem" className="report-download-option" onClick={() => downloadReport('csv')}>CSV</button>
            </div>}
          </div>
        </div>
      </div>
      <section className="shell-panel" aria-label="Income Statement">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <ActionButton type="button" icon={<CalendarRange />} className="button-secondary" onClick={openFilter}>Filter by Date Range</ActionButton>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          </div>
        </div>
        <Modal title="Date Range" open={filterOpen} onClose={() => setFilterOpen(false)} className="report-filter-dialog" footer={
          <>
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setDraftCondition('on'); setDraftDate(TODAY); setDraftEnd(''); }} disabled={false}>Clear</ActionButton>
            <ActionButton type="button" icon={<SlidersHorizontal />} className="button-primary" onClick={applyFilter}>Apply</ActionButton>
          </>
        }>
          <div className="report-filter-fields">
            <div className="report-filter-field"><span>Condition</span><PopupSelect ariaLabel="Condition" value={draftCondition} options={CONDITION_OPTIONS} onChange={(value) => setDraftCondition(value as Condition)} /></div>
            <div className="report-filter-field"><span>Value</span><DatePicker ariaLabel="Filter date" value={draftDate} onChange={setDraftDate} placeholder="Select date" /></div>
            {draftCondition === 'between' && <div className="report-filter-field"><span>To</span><DatePicker ariaLabel="Filter end date" value={draftEnd} onChange={setDraftEnd} placeholder="Select end date" /></div>}
          </div>
        </Modal>
        {loading ? <LoadingState label="Loading income statement" />
          : forbidden ? <ForbiddenState />
            : error ? <ErrorState message={error} onRetry={() => setApplied({ ...applied })} />
              : !statement ? null
                : <>
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table report-hierarchy-table income-statement-table">
                      <thead><tr>
                        <th scope="col">INCOME</th>
                        <th scope="col">Notes No.</th>
                        <th scope="col" className="report-number-column">Amount (TSh) {headerDate}</th>
                        <th scope="col" className="report-number-column">Amount (TSh) {priorHeaderDate}</th>
                      </tr></thead>
                      <tbody>
                        {statement.incomeLines.map((line) => <tr key={`income-${line.ledgerCode}`} className="is-clickable" onClick={() => {
                          const params = new URLSearchParams({ ledgerCode: line.ledgerCode });
                          if (statement?.asAtDate) params.set('asOf', statement.asAtDate);
                          navigate(`/accounting/reports/LedgerStatement?${params.toString()}`);
                        }}>
                          <td>{`[${line.ledgerCode}] ${line.ledgerName}`}</td>
                          <td>{line.noteNumber || '-'}</td>
                          <td className="report-number-column">{incomeAmount(line.currentMinorUnits)}</td>
                          <td className="report-number-column">{incomeAmount(line.priorMinorUnits)}</td>
                        </tr>)}
                        <tr className="report-totals-row"><td>Total Income</td><td>-</td><td className="report-number-column">{incomeAmount(statement.totalIncomeCurrentMinorUnits)}</td><td className="report-number-column">{incomeAmount(statement.totalIncomePriorMinorUnits)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table report-hierarchy-table income-statement-table">
                      <thead><tr>
                        <th scope="col">EXPENSES</th>
                        <th scope="col">Notes No.</th>
                        <th scope="col" className="report-number-column">Amount (TSh) {headerDate}</th>
                        <th scope="col" className="report-number-column">Amount (TSh) {priorHeaderDate}</th>
                      </tr></thead>
                      <tbody>
                        {statement.expenseLines.map((line) => <tr key={`expense-${line.ledgerCode}`} className="is-clickable" onClick={() => {
                          const params = new URLSearchParams({ ledgerCode: line.ledgerCode });
                          if (statement?.asAtDate) params.set('asOf', statement.asAtDate);
                          navigate(`/accounting/reports/LedgerStatement?${params.toString()}`);
                        }}>
                          <td>{`[${line.ledgerCode}] ${line.ledgerName}`}</td>
                          <td>{line.noteNumber || '-'}</td>
                          <td className="report-number-column">{expenseAmount(line.currentMinorUnits)}</td>
                          <td className="report-number-column">{expenseAmount(line.priorMinorUnits)}</td>
                        </tr>)}
                        <tr className="report-totals-row"><td>Total Expenses</td><td>-</td><td className="report-number-column">{expenseAmount(statement.totalExpenseCurrentMinorUnits)}</td><td className="report-number-column">{expenseAmount(statement.totalExpensePriorMinorUnits)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table report-hierarchy-table income-statement-table">
                      <thead><tr>
                        <th scope="col">SUMMARY</th>
                        <th scope="col">Notes No.</th>
                        <th scope="col" className="report-number-column">Amount (TSh) {headerDate}</th>
                        <th scope="col" className="report-number-column">Amount (TSh) {priorHeaderDate}</th>
                      </tr></thead>
                      <tbody>
                        <tr><td>Surplus/Loss before Tax</td><td>-</td><td className="report-number-column">{summaryAmount(statement.surplusBeforeTaxCurrentMinorUnits)}</td><td className="report-number-column">{summaryAmount(statement.surplusBeforeTaxPriorMinorUnits)}</td></tr>
                        <tr><td>Tax (30%)</td><td>-</td><td className="report-number-column">{money(statement.taxCurrentMinorUnits)}</td><td className="report-number-column">{money(statement.taxPriorMinorUnits)}</td></tr>
                        <tr className="report-totals-row"><td>Net Surplus/Loss for the year</td><td>-</td><td className="report-number-column">{summaryAmount(statement.netSurplusCurrentMinorUnits)}</td><td className="report-number-column">{summaryAmount(statement.netSurplusPriorMinorUnits)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </>}
      </section>
    </>
  );
}
