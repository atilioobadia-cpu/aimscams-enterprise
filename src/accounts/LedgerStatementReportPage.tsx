import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Eye, FileSpreadsheet, FileText, Inbox, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { getJournalLines, getLedgerStatement, type JournalLineView, type LedgerStatementView } from '../api/transactions';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { formatDate } from '../ui/format';
import { downloadCsv, downloadExcel } from '../ui/download';
import { downloadPdf } from '../ui/downloadPdf';
import { notify } from '../ui/notify';
import { DialogShell } from '../ui/DialogShell';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useLocation } from '../routing/router';
import '../accounts/loan-applications.css';
import './reports.css';

type LedgerOption = {
  id: string;
  code: string;
  name: string;
  openingBalanceMinorUnits?: number | null;
  openingBalanceDc?: string;
};

type EntryView = {
  key: string;
  entryNumber: string;
  transactionId: string;
  transactionType: string;
  postingDate: string;
  lines: JournalLineView[];
  debitMinorUnits: number;
  creditMinorUnits: number;
  netMinorUnits: number;
  balanceMinorUnits: number;
  ledgerLabel: string;
  narration: string;
  comment: string;
  channel: string;
};

type AppliedFilters = {
  from: string;
  to: string;
  postingDate: string;
  ledgerId: string;
  entryType: string;
  asOf: string;
};

function money(minorUnits: number): string {
  const value = Math.abs(minorUnits) / 100;
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function balanceText(minorUnits: number): string {
  if (minorUnits === 0) return 'Dr 0.00';
  return `${minorUnits > 0 ? 'Dr' : 'Cr'} ${money(minorUnits)}`;
}

function amountText(minorUnits: number): string {
  return minorUnits === 0 ? '-' : money(minorUnits);
}

function formatPostingDate(value: string): string {
  return formatDate(value.slice(0, 10));
}

type GroupOption = {
  id: string;
  code: string;
  name: string;
};

type LedgerStatementReportPageProps = {
  mode?: 'ledger' | 'group';
};

export default function LedgerStatementReportPage({ mode = 'ledger' }: LedgerStatementReportPageProps) {
  const location = useLocation();
  const [ledgers, setLedgers] = useState<LedgerOption[]>([]);
  const [accountGroups, setAccountGroups] = useState<GroupOption[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [postingDate, setPostingDate] = useState('');
  const [booksAsOf, setBooksAsOf] = useState(false);
  const [asOfDate, setAsOfDate] = useState('');
  const [ledgerId, setLedgerId] = useState('');
  const [entryType, setEntryType] = useState('');
  const queryGroupCode = new URLSearchParams(location.search).get('groupCode') ?? '';
  const [selectedGroupCode, setSelectedGroupCode] = useState(queryGroupCode);
  const isGroupMode = mode === 'group' || Boolean(queryGroupCode);
  const groupCode = selectedGroupCode || queryGroupCode;
  const pageTitle = isGroupMode ? 'Group Ledger Statement' : 'Ledger Statement';
  const [applied, setApplied] = useState<AppliedFilters>({ from: '', to: '', postingDate: '', ledgerId: '', entryType: '', asOf: '' });
  const [statement, setStatement] = useState<LedgerStatementView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<EntryView | null>(null);
  const [entryLoading, setEntryLoading] = useState(false);
  const [entryError, setEntryError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    apiGet<LedgerOption[]>('/api/accounting/ledgers', controller.signal)
      .then((payload) => setLedgers(Array.isArray(payload) ? payload : []))
      .catch(() => { if (!controller.signal.aborted) setLedgers([]); });
    if (mode === 'group') {
      apiGet<GroupOption[]>('/api/accounting/groups', controller.signal)
        .then((payload) => setAccountGroups(Array.isArray(payload) ? payload : []))
        .catch(() => { if (!controller.signal.aborted) setAccountGroups([]); });
    }
    return () => controller.abort();
  }, [mode]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get('ledgerCode') ?? '';
    const matched = ledgers.find((ledger) => ledger.code === code)?.id ?? params.get('ledgerId') ?? '';
    const books = Boolean(params.get('asOfDate'));
    const next: AppliedFilters = {
      from: params.get('from') ?? '',
      to: params.get('to') ?? '',
      postingDate: '',
      ledgerId: matched,
      entryType: '',
      asOf: params.get('asOfDate') ?? '',
    };
    setFromDate(next.from);
    setToDate(next.to);
    setPostingDate(next.postingDate);
    setLedgerId(next.ledgerId);
    setEntryType(next.entryType);
    setAsOfDate(next.asOf);
    setBooksAsOf(books);
    setSelectedGroupCode(params.get('groupCode') ?? '');
    setApplied(next);
  }, [location.search, ledgers]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setForbidden(false);
    getLedgerStatement({
      ledgerId: applied.ledgerId || undefined,
      transactionId: undefined,
      groupCode: groupCode || undefined,
      from: applied.asOf ? undefined : (applied.from || undefined),
      to: applied.asOf ? undefined : (applied.to || undefined),
      postingDate: applied.postingDate || undefined,
      entryType: applied.entryType || undefined,
      asOf: applied.asOf || undefined,
      take: 5000,
    })
      .then((payload) => {
        if (controller.signal.aborted) return;
        setStatement(payload);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(isApiError(cause) ? cause.message : 'The ledger statement could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied, groupCode]);

  const openingMinorUnits = statement?.openingBalanceMinorUnits ?? 0;
  const entries = useMemo(() => {
    if (!statement || !Array.isArray(statement.entries)) return [];
    return statement.entries.map((entry) => ({
      key: `${entry.transactionId}:${entry.entryNumber}`,
      entryNumber: entry.entryNumber,
      transactionId: entry.transactionId,
      transactionType: entry.transactionType,
      postingDate: entry.postingDate,
      lines: (Array.isArray(entry.lines) ? entry.lines : []) as unknown as JournalLineView[],
      debitMinorUnits: entry.debitMinorUnits,
      creditMinorUnits: entry.creditMinorUnits,
      netMinorUnits: entry.netMinorUnits,
      balanceMinorUnits: entry.balanceMinorUnits,
      ledgerLabel: entry.ledgerLabel,
      narration: entry.transactionNarration,
      comment: entry.transactionCategory,
      channel: entry.channel,
    }));
  }, [statement]);

  const { pagination, visibleRows } = usePagedRows(entries, 'Ledger Statement', 'entries');
  const closingMinorUnits = statement?.closingBalanceMinorUnits ?? (entries.length > 0 ? entries[entries.length - 1].balanceMinorUnits : openingMinorUnits);
  const ledgerOptions = [{ value: '', label: 'All ledgers' }, ...ledgers.map((ledger) => ({ value: ledger.id, label: `${ledger.code} ${ledger.name}` }))];
  const groupOptions = [{ value: '', label: 'All account groups' }, ...accountGroups.map((group) => ({ value: group.code, label: `${group.code} ${group.name}` }))];
  const entryTypeOptions = [
    { value: '', label: 'All entry types' },
    ...(statement?.entryTypes ?? []).map((value) => ({ value, label: value.replaceAll('_', ' ') })),
  ];
  const detailTotals = selectedEntry?.lines.reduce((total, line) => ({
    debit: total.debit + line.debitMinorUnits,
    credit: total.credit + line.creditMinorUnits,
  }), { debit: 0, credit: 0 }) ?? { debit: 0, credit: 0 };

  function clearFilters() {
    setFromDate('');
    setToDate('');
    setPostingDate('');
    setBooksAsOf(false);
    setAsOfDate('');
    setLedgerId('');
    setEntryType('');
    if (mode === 'group') setSelectedGroupCode('');
    setApplied({ from: '', to: '', postingDate: '', ledgerId: '', entryType: '', asOf: '' });
  }

  function runReport() {
    setApplied({
      from: booksAsOf ? '' : fromDate,
      to: booksAsOf ? '' : toDate,
      postingDate,
      ledgerId,
      entryType,
      asOf: booksAsOf ? asOfDate : '',
    });
  }

  function retry() {
    setApplied((current) => ({ ...current }));
  }

  async function openEntry(entry: EntryView) {
    setSelectedEntry(entry);
    setEntryLoading(true);
    setEntryError('');
    try {
      const fullLines = await getJournalLines({ transactionId: entry.transactionId, take: 1000 });
      if (fullLines.length === 0) return;
      setSelectedEntry((current) => current && current.key === entry.key ? {
        ...current,
        lines: fullLines,
        narration: fullLines.find((line) => line.transactionNarration)?.transactionNarration ?? current.narration,
        comment: fullLines.find((line) => line.transactionCategory)?.transactionCategory ?? current.comment,
      } : current);
    } catch {
      setEntryError('The entry details could not be loaded.');
    } finally {
      setEntryLoading(false);
    }
  }

  function closeEntry() {
    setSelectedEntry(null);
    setEntryLoading(false);
    setEntryError('');
  }

  function exportLedger(format: 'pdf' | 'excel' | 'csv') {
    const headers = ['Date', 'Number', 'Ledger', 'Type', 'Debit', 'Credit', 'Balance'];
    const rows = entries.map((entry) => [
      formatPostingDate(entry.postingDate),
      entry.entryNumber,
      entry.ledgerLabel,
      entry.transactionType.replaceAll('_', ' '),
      amountText(entry.debitMinorUnits),
      amountText(entry.creditMinorUnits),
      balanceText(entry.balanceMinorUnits),
    ]);
    try {
      if (format === 'pdf') downloadPdf('ledger-statement', headers, rows);
      else if (format === 'excel') downloadExcel('ledger-statement.xls', headers, rows);
      else downloadCsv('ledger-statement.csv', headers, rows);
      notify.success({ title: 'Ledger statement downloaded', message: `The filtered statement was exported as ${format.toUpperCase()}.` });
    } catch (cause) {
      notify.error({ title: 'Ledger export failed', message: cause instanceof Error ? cause.message : 'The ledger statement could not be exported.' });
    }
  }

  return (
    <>
      <div className="shell-heading loans-page-heading report-actions-heading ledger-statement-page-header">
        <div className="ledger-statement-page-heading"><h1><BookOpen className="loans-title-icon" size={22} aria-hidden="true" />{pageTitle}</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<FileText />} className="accounts-outline-action" onClick={() => exportLedger('pdf')} disabled={loading || forbidden || entries.length === 0}>Download PDF</ActionButton>
          <ActionButton type="button" icon={<FileSpreadsheet />} className="accounts-outline-action" onClick={() => exportLedger('excel')} disabled={loading || forbidden || entries.length === 0}>Download Excel</ActionButton>
          <ActionButton type="button" icon={<Download />} className="accounts-outline-action" onClick={() => exportLedger('csv')} disabled={loading || forbidden || entries.length === 0}>Download CSV</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label={pageTitle}>
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <span className="accounts-filter-date"><span>Date range</span></span>
          <label className="accounts-filter-date" htmlFor="ls-from"><span>From</span><DatePicker id="ls-from" value={fromDate} onChange={setFromDate} disabled={booksAsOf} /></label>
          <label className="accounts-filter-date" htmlFor="ls-to"><span>To</span><DatePicker id="ls-to" value={toDate} onChange={setToDate} disabled={booksAsOf} /></label>
          <label className="accounts-filter-date" htmlFor="ls-posting"><span>Posting date</span><DatePicker id="ls-posting" value={postingDate} onChange={setPostingDate} disabled={booksAsOf} /></label>
          <label className="report-books-toggle"><input type="checkbox" checked={booksAsOf} onChange={(event) => setBooksAsOf(event.target.checked)} />Books (As of)</label>
          <label className="accounts-filter-date" htmlFor="ls-as-of"><span>As of</span><DatePicker id="ls-as-of" value={asOfDate} onChange={setAsOfDate} disabled={!booksAsOf} /></label>
          {mode === 'group' && (
            <PopupSelect ariaLabel="Account group filter" label="Account group" value={selectedGroupCode} options={groupOptions} onChange={setSelectedGroupCode} floatingMenu />
          )}
          <PopupSelect ariaLabel="Ledger account filter" label="Ledger account" value={ledgerId} options={ledgerOptions} onChange={setLedgerId} floatingMenu />
          <PopupSelect ariaLabel="Entry type filter" label="Entry type" value={entryType} options={entryTypeOptions} onChange={setEntryType} floatingMenu disabled={loading} />
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
            <ActionButton type="button" icon={<Play />} className="button-primary" onClick={runReport} disabled={loading}>Run report</ActionButton>
          </div>
        </div>
        <div className="report-balance-strip">
          <span>Opening balance: <strong>{balanceText(openingMinorUnits)}</strong></span>
          <span>Closing balance: <strong>{balanceText(closingMinorUnits)}</strong></span>
        </div>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead><tr>
              <th scope="col">Date</th>
              <th scope="col" className="report-entry-number-column">Number</th>
              <th scope="col">Ledger</th>
              <th scope="col">Type</th>
              <th scope="col" className="report-number-column">Debit Amount (TSh)</th>
              <th scope="col" className="report-number-column">Credit Amount (TSh)</th>
              <th scope="col" className="report-number-column">Balance Amount (TSh)</th>
              <th scope="col">Actions</th>
            </tr></thead>
            <tbody>
              {!loading && !forbidden && !error && statement && (
                <tr>
                  <td colSpan={3}>Opening Balance:</td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td className="report-number-column">{balanceText(openingMinorUnits)}</td>
                  <td></td>
                </tr>
              )}
              {loading ? <tr><td colSpan={8}><LoadingState label="Loading ledger statement" /></td></tr>
                : forbidden ? <tr><td colSpan={8}><ForbiddenState /></td></tr>
                  : error ? <tr><td colSpan={8}><ErrorState message={error} onRetry={retry} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={8}><div className="client-empty-state" role="status"><Inbox size={28} aria-hidden="true" /><strong>No Entries Found</strong><span>No entries match your current filter criteria.</span></div></td></tr>
                      : visibleRows.map((entry) => <tr key={entry.key}>
                        <td>{formatPostingDate(entry.postingDate)}</td>
                        <td className="report-entry-number-column"><button type="button" className="report-entry-link" onClick={() => void openEntry(entry)}>{entry.entryNumber}</button></td>
                        <td>
                          <div className="report-ledger-lines">
                            {entry.lines.map((line) => (
                              <div key={`${entry.key}-${line.ledgerCode}-${line.debitMinorUnits}-${line.creditMinorUnits}`} className="report-ledger-line">
                                {line.debitMinorUnits > 0 ? 'Dr' : 'Cr'} [{line.ledgerCode}] {line.ledgerName} ({line.debitMinorUnits > 0 ? 'Dr' : 'Cr'} {amountText(line.debitMinorUnits > 0 ? line.debitMinorUnits : line.creditMinorUnits)})
                              </div>
                            ))}
                          </div>
                          {entry.narration && (
                            <>
                              <div className="report-ledger-divider" />
                              <div className="report-ledger-narration">{entry.narration}</div>
                            </>
                          )}
                        </td>
                        <td>{entry.transactionType.replaceAll('_', ' ')}</td>
                        <td className="report-number-column">{amountText(entry.debitMinorUnits)}</td>
                        <td className="report-number-column">{amountText(entry.creditMinorUnits)}</td>
                        <td className="report-number-column">{balanceText(entry.balanceMinorUnits)}</td>
                        <td><ActionButton type="button" icon={<Eye />} className="button-secondary" onClick={() => void openEntry(entry)}>View</ActionButton></td>
                      </tr>)}
            </tbody>
          </table>
        </div>
        {pagination}
      </section>
      <DialogShell title={`Entry Details - ${selectedEntry?.entryNumber ?? ''}`} open={Boolean(selectedEntry)} onClose={closeEntry} className="report-entry-dialog">
        {selectedEntry && (entryLoading
          ? <LoadingState label="Loading entry details" />
          : entryError
            ? <p className="report-entry-error">{entryError}</p>
            : <div className="report-entry-details">
              <div className="report-entry-fields">
                <div><span>Entry number</span><strong>{selectedEntry.entryNumber}</strong></div>
                <div><span>Date</span><strong>{formatPostingDate(selectedEntry.postingDate)}</strong></div>
                <div><span>Entry type</span><strong>{selectedEntry.transactionType.replaceAll('_', ' ')}</strong></div>
                <div><span>Channel</span><strong>{selectedEntry.channel || 'Unknown'}</strong></div>
                <div><span>Tag</span><strong>N/A</strong></div>
              </div>
              <h3>Ledger entries</h3>
              <table className="loan-applications-table report-entry-table">
                <thead><tr>
                  <th scope="col">Dr/Cr</th>
                  <th scope="col">Code</th>
                  <th scope="col">Ledger</th>
                  <th scope="col" className="report-number-column">Debit Amount (TSh)</th>
                  <th scope="col" className="report-number-column">Credit Amount (TSh)</th>
                </tr></thead>
                <tbody>{selectedEntry.lines.map((line) => <tr key={`${line.ledgerCode}-${line.debitMinorUnits}-${line.creditMinorUnits}`}>
                  <td>{line.debitMinorUnits > 0 ? 'Dr' : 'Cr'}</td>
                  <td>{line.ledgerCode}</td>
                  <td>{line.ledgerName}</td>
                  <td className="report-number-column">{amountText(line.debitMinorUnits)}</td>
                  <td className="report-number-column">{amountText(line.creditMinorUnits)}</td>
                </tr>)}</tbody>
                <tfoot><tr className="report-totals-row">
                  <td colSpan={3}>Total</td>
                  <td className="report-number-column">{amountText(detailTotals.debit)}</td>
                  <td className="report-number-column">{amountText(detailTotals.credit)}</td>
                </tr></tfoot>
              </table>
              <div className="report-entry-fields">
                <div><span>Narration</span><strong>{selectedEntry.narration || selectedEntry.lines.find((line) => line.memo)?.memo || '-'}</strong></div>
                <div><span>Comment</span><strong>{selectedEntry.comment || selectedEntry.transactionType.replaceAll('_', ' ')}</strong></div>
              </div>
            </div>)}
      </DialogShell>
    </>
  );
}
