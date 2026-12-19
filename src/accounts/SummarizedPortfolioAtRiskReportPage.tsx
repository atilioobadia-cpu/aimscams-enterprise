import ReportPage from './ReportPage';

export default function SummarizedPortfolioAtRiskReportPage() {
  return <ReportPage
    title="Summarized Portfolio At Risk Report"
    dataEndpoint="/api/reports/summarized-portfolio-at-risk"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    resultMessage="No portfolio at risk data available."
    columns={[
      "Range",
      "Loan count",
      "Total outstanding",
      "Total arrears",
      "Portfolio at risk (%)",
    ]}
    columnFields={{
      Range: "range",
      "Loan count": "loanCount",
      "Total outstanding": "totalOutstandingMinorUnits",
      "Total arrears": "totalArrearsMinorUnits",
      "Portfolio at risk (%)": "parPercent",
    }}
  />;
}
