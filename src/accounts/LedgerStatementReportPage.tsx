import { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Play, RotateCcw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { getJournalLines, type JournalLineView } from '../api/transactions';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv } from '../ui/download';
import { Modal } from '../ui/Modal';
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
  return `TZS ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function balanceText(minorUnits: number): string {
  if (minorUnits === 0) return '-';
  return `${minorUnits > 0 ? 'Dr' : 'Cr'} ${money(minorUnits)}`;
}

function amountText(minorUnits: number): string {
  return minorUnits === 0 ? '-' : money(minorUnits);
}

function formatPostingDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

function dayBefore(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function signedOpening(ledger: LedgerOption | undefined): number {
  const amount = ledger?.openingBalanceMinorUnits ?? 0;
  return ledger?.openingBalanceDc === 'Credit' ? -amount : amount;
}

export default function LedgerStatementReportPage() {
  const location = useLocation();
  const [ledgers, setLedgers] = useState<LedgerOption[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [postingDate, setPostingDate] = useState('');
  const [booksAsOf, setBooksAsOf] = useState(false);
  const [asOfDate, setAsOfDate] = useState('');
  const [ledgerId, setLedgerId] = useState('');
  const [entryType, setEntryType] = useState('');
  const [applied, setApplied] = useState<AppliedFilters>({ from: '', to: '', postingDate: '', ledgerId: '', entryType: '', asOf: '' });
  const [rawLines, setRawLines] = useState<JournalLineView[]>([]);
  const [lines, setLines] = useState<JournalLineView[]>([]);
  const [openingMinorUnits, setOpeningMinorUnits] = useState(0);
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
    return () => controller.abort();
  }, []);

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
    setApplied(next);
  }, [location.search, ledgers]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ take: '1000' });
    if (applied.ledgerId) params.set('ledgerId', applied.ledgerId);
    if (applied.asOf) params.set('to', applied.asOf);
    else {
      if (applied.from) params.set('from', applied.from);
      if (applied.to) params.set('to', applied.to);
    }
    setLoading(true);
    setError(null);
    setForbidden(false);
    const rowsRequest = apiGet<JournalLineView[]>(`/api/accounting/journal-lines?${params.toString()}`, controller.signal);
    const selectedLedger = ledgers.find((ledger) => ledger.id === applied.ledgerId);
    const openingRequest = applied.ledgerId && applied.from && !applied.asOf
      ? apiGet<JournalLineView[]>(`/api/accounting/journal-lines?ledgerId=${encodeURIComponent(applied.ledgerId)}&to=${encodeURIComponent(dayBefore(applied.from))}&take=1000`, controller.signal)
      : Promise.resolve([] as JournalLineView[]);
    Promise.all([rowsRequest, openingRequest])
      .then(([rows, priorRows]) => {
        if (controller.signal.aborted) return;
        setRawLines(rows);
        setLines(rows.filter((row) =>
          (!applied.postingDate || row.postingDate.slice(0, 10) === applied.postingDate) &&
          (!applied.entryType || row.transactionType === applied.entryType)));
        const priorNet = priorRows.reduce((sum, row) => sum + row.debitMinorUnits - row.creditMinorUnits, 0);
        setOpeningMinorUnits(signedOpening(selectedLedger) + priorNet);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(isApiError(cause) ? cause.message : 'The ledger statement could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied, ledgers]);

  const entries = useMemo(() => {
    const grouped = new Map<string, EntryView>();
    for (const line of lines) {
      const key = `${line.transactionId}:${line.entryNumber}`;
      const entry = grouped.get(key) ?? {
        key,
        entryNumber: line.entryNumber,
        transactionId: line.transactionId,
        transactionType: line.transactionType,
        postingDate: line.postingDate,
        lines: [],
        debitMinorUnits: 0,
        creditMinorUnits: 0,
        netMinorUnits: 0,
        balanceMinorUnits: 0,
        ledgerLabel: '',
        narration: line.transactionNarration,
        comment: line.transactionCategory,
      };
      entry.lines.push(line);
      entry.debitMinorUnits += line.debitMinorUnits;
      entry.creditMinorUnits += line.creditMinorUnits;
      entry.netMinorUnits += line.debitMinorUnits - line.creditMinorUnits;
      grouped.set(key, entry);
    }
    const sorted = [...grouped.values()].sort((a, b) =>
      a.postingDate.localeCompare(b.postingDate) || a.entryNumber.localeCompare(b.entryNumber));
    let running = openingMinorUnits;
    for (const entry of sorted) {
      running += entry.netMinorUnits;
      entry.balanceMinorUnits = running;
      entry.ledgerLabel = entry.lines
        .map((line) => `${line.ledgerCode} ${line.ledgerName}`)
        .filter((value, index, values) => values.indexOf(value) === index)
        .join(', ');
    }
    return sorted;
  }, [lines, openingMinorUnits]);

  const { pagination, visibleRows } = usePagedRows(entries, 'Ledger Statement', 'entries');
  const closingMinorUnits = entries.length > 0 ? entries[entries.length - 1].balanceMinorUnits : openingMinorUnits;
  const ledgerOptions = [{ value: '', label: 'All ledgers' }, ...ledgers.map((ledger) => ({ value: ledger.id, label: `${ledger.code} ${ledger.name}` }))];
  const entryTypeOptions = [
    { value: '', label: 'All entry types' },
    ...[...new Set(rawLines.map((line) => line.transactionType))].sort().map((value) => ({ value, label: value.replaceAll('_', ' ') })),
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

  function downloadReport() {
    downloadCsv('ledger-statement.csv', ['Date', 'Number', 'Ledger', 'Type', 'Debit', 'Credit', 'Balance'],
      entries.map((entry) => [
        formatPostingDate(entry.postingDate),
        entry.entryNumber,
        entry.ledgerLabel,
        entry.transactionType.replaceAll('_', ' '),
        amountText(entry.debitMinorUnits),
        amountText(entry.creditMinorUnits),
        balanceText(entry.balanceMinorUnits),
      ]));
  }

  return (
    <>
      <div className="shell-heading">
        <div><h1>Ledger Statement</h1></div>
        <div className="panel-actions report-panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadReport} disabled={loading || forbidden || entries.length === 0}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Ledger Statement">
        <div className="clients-filters accounts-list-filters report-filters accounts-compact-filters">
          <span className="accounts-filter-date"><span>Date range</span></span>
          <label className="accounts-filter-date" htmlFor="ls-from"><span>From</span><DatePicker id="ls-from" value={fromDate} onChange={setFromDate} disabled={booksAsOf} /></label>
          <label className="accounts-filter-date" htmlFor="ls-to"><span>To</span><DatePicker id="ls-to" value={toDate} onChange={setToDate} disabled={booksAsOf} /></label>
          <label className="accounts-filter-date" htmlFor="ls-posting"><span>Posting date</span><DatePicker id="ls-posting" value={postingDate} onChange={setPostingDate} disabled={booksAsOf} /></label>
          <label className="report-books-toggle"><input type="checkbox" checked={booksAsOf} onChange={(event) => setBooksAsOf(event.target.checked)} />Books (As of)</label>
          <label className="accounts-filter-date" htmlFor="ls-as-of"><span>As of</span><DatePicker id="ls-as-of" value={asOfDate} onChange={setAsOfDate} disabled={!booksAsOf} /></label>
          <PopupSelect ariaLabel="Ledger account filter" label="Ledger account" value={ledgerId} options={ledgerOptions} onChange={setLedgerId} floatingMenu />
          <PopupSelect ariaLabel="Entry type filter" label="Entry type" value={entryType} options={entryTypeOptions} onChange={setEntryType} floatingMenu disabled={rawLines.length === 0} />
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
              <th scope="col">Number</th>
              <th scope="col">Ledger</th>
              <th scope="col">Type</th>
              <th scope="col" className="report-number-column">Debit (TZS)</th>
              <th scope="col" className="report-number-column">Credit (TZS)</th>
              <th scope="col" className="report-number-column">Balance (TZS)</th>
              <th scope="col">Actions</th>
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={8}><LoadingState label="Loading ledger statement" /></td></tr>
                : forbidden ? <tr><td colSpan={8}><ForbiddenState /></td></tr>
                  : error ? <tr><td colSpan={8}><ErrorState message={error} onRetry={retry} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No entries for this period.</td></tr>
                      : visibleRows.map((entry) => <tr key={entry.key}>
                        <td>{formatPostingDate(entry.postingDate)}</td>
                        <td><button type="button" className="report-entry-link" onClick={() => void openEntry(entry)}>{entry.entryNumber}</button></td>
                        <td>{entry.ledgerLabel || '-'}</td>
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
      <Modal title={`Entry Details - ${selectedEntry?.entryNumber ?? ''}`} open={Boolean(selectedEntry)} onClose={closeEntry} className="report-entry-dialog">
        {selectedEntry && (entryLoading
          ? <LoadingState label="Loading entry details" />
          : entryError
            ? <p className="report-entry-error">{entryError}</p>
            : <div className="report-entry-details">
              <div className="report-entry-fields">
                <div><span>Entry number</span><strong>{selectedEntry.entryNumber}</strong></div>
                <div><span>Date</span><strong>{formatPostingDate(selectedEntry.postingDate)}</strong></div>
                <div><span>Entry type</span><strong>{selectedEntry.transactionType.replaceAll('_', ' ')}</strong></div>
                <div><span>Tag</span><strong>N/A</strong></div>
              </div>
              <h3>Ledger entries</h3>
              <table className="loan-applications-table report-entry-table">
                <thead><tr>
                  <th scope="col">Dr/Cr</th>
                  <th scope="col">Code</th>
                  <th scope="col">Ledger</th>
                  <th scope="col" className="report-number-column">Debit (TZS)</th>
                  <th scope="col" className="report-number-column">Credit (TZS)</th>
                </tr></thead>
                <tbody>{selectedEntry.lines.map((line) => <tr key={line.id}>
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
      </Modal>
    </>
  );
}
