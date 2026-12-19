import ReportPage from './ReportPage';

export default function RiskClassificationOfAssetsReportPage() {
  return <ReportPage
    title="Risk Classification of Assets"
    dataEndpoint="/api/reports/risk-classification-of-assets"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    resultMessage="No risk classification data available."
    columns={[
      "Category",
      "Loan count",
      "Total amount",
      "Provision amount",
    ]}
    columnFields={{
      Category: "category",
      "Loan count": "loanCount",
      "Total amount": "totalAmountMinorUnits",
      "Provision amount": "provisionAmountMinorUnits",
    }}
  />;
}
