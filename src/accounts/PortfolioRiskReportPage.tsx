import ReportPage from './ReportPage';

export default function PortfolioRiskReportPage() {
  return <ReportPage
    title="Portfolio Risk Report"
    dataEndpoint="/api/reports/portfolio-risk"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    resultMessage="No portfolio risk data available."
    columns={[
      "Risk category",
      "Loan count",
      "Total loan amount",
      "Total outstanding",
      "Total arrears",
      "Portfolio at risk (%)",
    ]}
    columnFields={{
      "Risk category": "riskCategory",
      "Loan count": "loanCount",
      "Total loan amount": "totalLoanAmountMinorUnits",
      "Total outstanding": "totalOutstandingMinorUnits",
      "Total arrears": "totalArrearsMinorUnits",
      "Portfolio at risk (%)": "portfolioAtRiskPercent",
    }}
  />;
}
