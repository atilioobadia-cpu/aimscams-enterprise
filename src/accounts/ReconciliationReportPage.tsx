import ReportPage from './ReportPage';

export default function ReconciliationReportPage() {
  return <ReportPage
    title="Reconciliation"
    dataEndpoint="/api/accounting/reconciliation"
    columns={[
      'Ledger code',
      'Ledger name',
      'Debit (TSh minor units)',
      'Credit (TSh minor units)',
      'Net (TSh minor units)',
      'Journal net (TSh minor units)',
      'Variance (TSh minor units)',
    ]}
    columnFields={{
      'Ledger code': 'ledgerCode',
      'Ledger name': 'ledgerName',
      'Debit (TSh minor units)': 'debitMinorUnits',
      'Credit (TSh minor units)': 'creditMinorUnits',
      'Net (TSh minor units)': 'netMinorUnits',
      'Journal net (TSh minor units)': 'journalNetMinorUnits',
      'Variance (TSh minor units)': 'varianceMinorUnits',
    }}
  />;
}
