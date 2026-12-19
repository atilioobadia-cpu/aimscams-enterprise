import ReportPage from './ReportPage';

export default function PaidOffLoansReportPage() {
  return <ReportPage
    title="Paid Off Loans Report"
    dataEndpoint="/api/reports/paid-off-loans"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="paidOffDate"
    resultMessage="No paid off loans found."
    filters={["Date range", "Start date", "End date", "Branch", "Product name", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Branch",
      "Loan product",
      "Loan amount",
      "Total repaid",
      "Disbursement date",
      "Paid off date",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "clientName",
      Branch: "branch",
      "Loan product": "loanProduct",
      "Loan amount": "loanAmountMinorUnits",
      "Total repaid": "totalRepaidMinorUnits",
      "Disbursement date": "disbursementDate",
      "Paid off date": "paidOffDate",
    }}
    filterFields={{ Branch: "branchId", "Product name": "productId" }}
  />;
}
