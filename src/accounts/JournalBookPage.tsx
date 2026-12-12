import ReportPage from './ReportPage';

export default function JournalBookPage() {
  return <ReportPage
    title="Journal book"
    dataEndpoint="/api/accounting/journal-lines"
    filters={['Start date', 'End date']}
    columns={[
      'Entry number',
      'Transaction number',
      'Type',
      'Posting date',
      'Ledger code',
      'Ledger name',
      'Debit (TZS minor units)',
      'Credit (TZS minor units)',
      'Memo',
    ]}
    columnFields={{
      'Entry number': 'entryNumber',
      'Transaction number': 'transactionNumber',
      Type: 'transactionType',
      'Posting date': 'postingDate',
      'Ledger code': 'ledgerCode',
      'Ledger name': 'ledgerName',
      'Debit (TZS minor units)': 'debitMinorUnits',
      'Credit (TZS minor units)': 'creditMinorUnits',
      Memo: 'memo',
    }}
    dateField="postingDate"
  />;
}
