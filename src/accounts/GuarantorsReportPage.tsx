import ReportPage from './ReportPage';

export default function GuarantorsReportPage() {
  return <ReportPage
    title="Guarantor exposure"
    columns={[
      'Guarantor name',
      'Guarantor client ID',
      'Loans guaranteed',
      'Total guaranteed (TZS)',
      'Outstanding principal (TZS)',
    ]}
    columnFields={{
      'Guarantor name': 'guarantorName',
      'Guarantor client ID': 'guarantorClientId',
      'Loans guaranteed': 'loanCount',
      'Total guaranteed (TZS)': 'totalGuaranteedMinorUnits',
      'Outstanding principal (TZS)': 'totalOutstandingPrincipalMinorUnits',
    }}
    dataEndpoint="/api/reports/guarantors" filterOptionsEndpoint="/api/reports/loan-filter-options"
  filterFields={{ 'Branch': 'branchId' }}
  />;
}
