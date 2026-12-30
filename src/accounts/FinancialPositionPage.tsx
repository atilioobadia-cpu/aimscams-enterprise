import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarRange, Download, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { downloadPdf } from '../ui/downloadPdf';
import { formatDate, formatMoney } from '../ui/format';

import { DialogShell } from '../ui/DialogShell';
import { PopupSelect } from '../ui/PopupSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useRouter } from '../routing/router';
import '../accounts/loan-applications.css';
import './reports.css';

type FinancialPositionLine = {
  ledgerCode: string;
  ledgerName: string;
  noteNumber: string;
  currentMinorUnits: number;
  priorMinorUnits: number;
};

type FinancialPositionView = {
  asAtDate: string;
  priorAsAtDate: string;
  assetLines: FinancialPositionLine[];
  totalAssetsCurrentMinorUnits: number;
  totalAssetsPriorMinorUnits: number;
  liabilityLines: FinancialPositionLine[];
  totalLiabilitiesCurrentMinorUnits: number;
  totalLiabilitiesPriorMinorUnits: number;
  equityLines: FinancialPositionLine[];
  totalEquityCurrentMinorUnits: number;
  totalEquityPriorMinorUnits: number;
  unclosedEarningsCurrentMinorUnits: number;
  unclosedEarningsPriorMinorUnits: number;
  totalLiabilitiesAndEquityCurrentMinorUnits: number;
  totalLiabilitiesAndEquityPriorMinorUnits: number;
};

type AppliedFilters = { asAt: string };

const CURRENT_YEAR = new Date().getFullYear();
const TODAY = `${CURRENT_YEAR}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

function money(minorUnits: number): string {
  const abs = Math.abs(minorUnits);
  return Number.isSafeInteger(abs)
    ? formatMoney(String(abs), { currency: 'TZS', scale: 2 }).replace(/^TZS\s+/, '')
    : '—';
}

function assetAmount(minorUnits: number): string {
  if (!Number.isSafeInteger(minorUnits)) return '—';
  if (minorUnits === 0) return '-';
  return `${minorUnits >= 0 ? 'Dr' : 'Cr'} ${money(minorUnits)}`;
}

function liabilityAmount(minorUnits: number): string {
  if (!Number.isSafeInteger(minorUnits)) return '—';
  if (minorUnits === 0) return '-';
  return `${minorUnits >= 0 ? 'Cr' : 'Dr'} ${money(minorUnits)}`;
}

function longDate(value: string): string {
  return value ? formatDate(value) : '';
}

function hyphenDate(value: string): string {
  return value ? formatDate(value) : '';
}

export default function FinancialPositionPage() {
  const { navigate } = useRouter();
  const [period, setPeriod] = useState('year');
  const [applied, setApplied] = useState<AppliedFilters>(() => ({ asAt: TODAY }));
  const [statement, setStatement] = useState<FinancialPositionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(TODAY);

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
    apiGet<FinancialPositionView>(`/api/accounting/financial-position?${params.toString()}`, controller.signal)
      .then((payload) => { if (!controller.signal.aborted) setStatement(payload); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(isApiError(cause) ? cause.message : 'The financial position could not be loaded.');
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
    setApplied({ asAt });
  }

  function openFilter() {
    setDraftDate(applied.asAt);
    setFilterOpen(true);
  }

  function applyFilter() {
    setApplied({ asAt: draftDate || TODAY });
    setPeriod('custom');
    setFilterOpen(false);
  }

  function clearFilters() {
    setApplied({ asAt: TODAY });
    setPeriod('year');
    setFilterOpen(false);
  }

  function openLedgerStatement(ledgerCode: string) {
    const params = new URLSearchParams({ ledgerCode });
    if (statement?.asAtDate) params.set('asOf', statement.asAtDate);
    navigate(`/accounting/reports/LedgerStatement?${params.toString()}`);
  }

  function buildExportRows() {
    if (!statement) return { headers: [] as string[], rows: [] as string[][] };
    const headers = ['Section / Account', 'Notes No.', `Amount (TZS) ${headerDate}`, `Amount (TZS) ${priorHeaderDate}`];
    const rows: string[][] = [
      ...statement.assetLines.map((line) => [`[Asset] [${line.ledgerCode}] ${line.ledgerName}`, line.noteNumber || '-', assetAmount(line.currentMinorUnits), assetAmount(line.priorMinorUnits)]),
      ['Total Assets', '-', assetAmount(statement.totalAssetsCurrentMinorUnits), assetAmount(statement.totalAssetsPriorMinorUnits)],
      ...statement.liabilityLines.map((line) => [`[Liability] [${line.ledgerCode}] ${line.ledgerName}`, line.noteNumber || '-', liabilityAmount(line.currentMinorUnits), liabilityAmount(line.priorMinorUnits)]),
      ['Total Liabilities', '-', liabilityAmount(statement.totalLiabilitiesCurrentMinorUnits), liabilityAmount(statement.totalLiabilitiesPriorMinorUnits)],
      ...statement.equityLines.map((line) => [`[Equity] [${line.ledgerCode}] ${line.ledgerName}`, line.noteNumber || '-', liabilityAmount(line.currentMinorUnits), liabilityAmount(line.priorMinorUnits)]),
      ['Unclosed earnings', '-', liabilityAmount(statement.unclosedEarningsCurrentMinorUnits), liabilityAmount(statement.unclosedEarningsPriorMinorUnits)],
      ['Total Equity', '-', liabilityAmount(statement.totalEquityCurrentMinorUnits), liabilityAmount(statement.totalEquityPriorMinorUnits)],
      ['Total Liabilities & Equity', '-', liabilityAmount(statement.totalLiabilitiesAndEquityCurrentMinorUnits), liabilityAmount(statement.totalLiabilitiesAndEquityPriorMinorUnits)],
    ];
    return { headers, rows };
  }

  function handleExport(format: 'pdf' | 'csv') {
    setDownloadOpen(false);
    if (!statement) return;
    const { headers, rows } = buildExportRows();
    const baseName = `financial-position-${statement.asAtDate}`;
    if (format === 'pdf') downloadPdf(baseName, headers, rows);
    else downloadCsv(`${baseName}.csv`, headers, rows);
  }

  const headerDate = statement ? longDate(statement.asAtDate) : '';
  const priorHeaderDate = statement ? hyphenDate(statement.priorAsAtDate) : '';

  return (
    <>
      <div className="shell-heading report-actions-heading">
        <div>
          <h1>Financial Position</h1>
          <p className="report-period-label">{statement ? `THE STATEMENT OF FINANCIAL POSITION AS AT ${longDate(statement.asAtDate)}` : 'Financial Position'}</p>
        </div>
        <div className="panel-actions report-panel-actions">
          <PopupSelect ariaLabel="Period" value={period} options={periodOptions} onChange={changePeriod} className="report-period-select" />
          <div className="report-download-menu" ref={downloadRef}>
            <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => setDownloadOpen((v) => !v)} disabled={loading || forbidden || !statement} aria-haspopup="menu" aria-expanded={downloadOpen}>Download</ActionButton>
            {downloadOpen && <div className="report-download-popover" role="menu" aria-label="Download options">
              <button type="button" role="menuitem" className="report-download-option" onClick={() => handleExport('pdf')}>PDF</button>
              <button type="button" role="menuitem" className="report-download-option" onClick={() => handleExport('csv')}>CSV</button>
            </div>}
          </div>
        </div>
      </div>
      <section className="shell-panel" aria-label="Financial Position">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <ActionButton type="button" icon={<CalendarRange />} className="button-secondary" onClick={openFilter}>Filter by As-At Date</ActionButton>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          </div>
        </div>
        <DialogShell title="As-At Date" open={filterOpen} onClose={() => setFilterOpen(false)} className="report-filter-dialog" footer={
          <>
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setDraftDate(TODAY); }} disabled={false}>Clear</ActionButton>
            <ActionButton type="button" icon={<SlidersHorizontal />} className="button-primary" onClick={applyFilter}>Apply</ActionButton>
          </>
        }>
          <div className="report-filter-fields">
            <div className="report-filter-field"><span>As at date</span><DatePicker ariaLabel="As at date" value={draftDate} onChange={setDraftDate} placeholder="Select date" /></div>
          </div>
        </DialogShell>
        {loading ? <LoadingState label="Loading financial position" />
          : forbidden ? <ForbiddenState />
            : error ? <ErrorState message={error} onRetry={() => setApplied({ ...applied })} />
              : !statement ? null
                : <>
                  {!loading && !forbidden && !error && (statement.totalAssetsCurrentMinorUnits !== statement.totalLiabilitiesAndEquityCurrentMinorUnits) && (
                    <div className="report-alert" role="status">
                      There is a difference in Total Equity &amp; Liabilities and Total Assets of {assetAmount(statement.totalAssetsCurrentMinorUnits - statement.totalLiabilitiesAndEquityCurrentMinorUnits)}.
                    </div>
                  )}
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table report-hierarchy-table income-statement-table">
                      <thead><tr>
                        <th scope="col">ASSETS</th>
                        <th scope="col">Notes No.</th>
                        <th scope="col" className="report-number-column">Amount (TZS) {headerDate}</th>
                        <th scope="col" className="report-number-column">Amount (TZS) {priorHeaderDate}</th>
                      </tr></thead>
                      <tbody>
                        {statement.assetLines.map((line) => (
                          <tr
                            key={`asset-${line.ledgerCode}`}
                            className="is-clickable"
                            tabIndex={0}
                            onClick={() => openLedgerStatement(line.ledgerCode)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                openLedgerStatement(line.ledgerCode);
                              }
                            }}
                          >
                            <td>{`[${line.ledgerCode}] ${line.ledgerName}`}</td>
                            <td>{line.noteNumber || '-'}</td>
                            <td className="report-number-column">{assetAmount(line.currentMinorUnits)}</td>
                            <td className="report-number-column">{assetAmount(line.priorMinorUnits)}</td>
                          </tr>
                        ))}
                        <tr className="report-totals-row"><td>Total Assets</td><td>-</td><td className="report-number-column">{assetAmount(statement.totalAssetsCurrentMinorUnits)}</td><td className="report-number-column">{assetAmount(statement.totalAssetsPriorMinorUnits)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table report-hierarchy-table income-statement-table">
                      <thead><tr>
                        <th scope="col">LIABILITIES</th>
                        <th scope="col">Notes No.</th>
                        <th scope="col" className="report-number-column">Amount (TZS) {headerDate}</th>
                        <th scope="col" className="report-number-column">Amount (TZS) {priorHeaderDate}</th>
                      </tr></thead>
                      <tbody>
                        {statement.liabilityLines.map((line) => (
                          <tr
                            key={`liability-${line.ledgerCode}`}
                            className="is-clickable"
                            tabIndex={0}
                            onClick={() => openLedgerStatement(line.ledgerCode)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                openLedgerStatement(line.ledgerCode);
                              }
                            }}
                          >
                            <td>{`[${line.ledgerCode}] ${line.ledgerName}`}</td>
                            <td>{line.noteNumber || '-'}</td>
                            <td className="report-number-column">{liabilityAmount(line.currentMinorUnits)}</td>
                            <td className="report-number-column">{liabilityAmount(line.priorMinorUnits)}</td>
                          </tr>
                        ))}
                        <tr className="report-totals-row"><td>Total Liabilities</td><td>-</td><td className="report-number-column">{liabilityAmount(statement.totalLiabilitiesCurrentMinorUnits)}</td><td className="report-number-column">{liabilityAmount(statement.totalLiabilitiesPriorMinorUnits)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="loan-applications-table-wrap">
                    <table className="loan-applications-table report-hierarchy-table income-statement-table">
                      <thead><tr>
                        <th scope="col">EQUITY</th>
                        <th scope="col">Notes No.</th>
                        <th scope="col" className="report-number-column">Amount (TZS) {headerDate}</th>
                        <th scope="col" className="report-number-column">Amount (TZS) {priorHeaderDate}</th>
                      </tr></thead>
                      <tbody>
                        {statement.equityLines.map((line) => (
                          <tr
                            key={`equity-${line.ledgerCode}`}
                            className="is-clickable"
                            tabIndex={0}
                            onClick={() => openLedgerStatement(line.ledgerCode)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                openLedgerStatement(line.ledgerCode);
                              }
                            }}
                          >
                            <td>{`[${line.ledgerCode}] ${line.ledgerName}`}</td>
                            <td>{line.noteNumber || '-'}</td>
                            <td className="report-number-column">{liabilityAmount(line.currentMinorUnits)}</td>
                            <td className="report-number-column">{liabilityAmount(line.priorMinorUnits)}</td>
                          </tr>
                        ))}
                        <tr><td>Unclosed earnings</td><td>-</td><td className="report-number-column">{liabilityAmount(statement.unclosedEarningsCurrentMinorUnits)}</td><td className="report-number-column">{liabilityAmount(statement.unclosedEarningsPriorMinorUnits)}</td></tr>
                        <tr className="report-totals-row"><td>Total Equity</td><td>-</td><td className="report-number-column">{liabilityAmount(statement.totalEquityCurrentMinorUnits)}</td><td className="report-number-column">{liabilityAmount(statement.totalEquityPriorMinorUnits)}</td></tr>
                        <tr className="report-totals-row"><td>Total Liabilities &amp; Equity</td><td>-</td><td className="report-number-column">{liabilityAmount(statement.totalLiabilitiesAndEquityCurrentMinorUnits)}</td><td className="report-number-column">{liabilityAmount(statement.totalLiabilitiesAndEquityPriorMinorUnits)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </>}
      </section>
    </>
  );
}
