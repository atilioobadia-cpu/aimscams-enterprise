import ReportPage from './ReportPage';

export default function GuarantorsReportPage() {
  return <ReportPage
    title="Guarantor exposure"
    columns={[
      'Guarantor name',
      'Guarantor client ID',
      'Loans guaranteed',
      'Total guaranteed (TZS minor units)',
      'Outstanding principal (TZS minor units)',
    ]}
    columnFields={{
      'Guarantor name': 'guarantorName',
      'Guarantor client ID': 'guarantorClientId',
      'Loans guaranteed': 'loanCount',
      'Total guaranteed (TZS minor units)': 'totalGuaranteedMinorUnits',
      'Outstanding principal (TZS minor units)': 'totalOutstandingPrincipalMinorUnits',
    }}
    dataEndpoint="/api/reports/guarantor-exposure"
  />;
}
