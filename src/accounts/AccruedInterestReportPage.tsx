import ReportPage from './ReportPage';
import { derivedOutstandingBalance } from './loanReportFields';

export default function AccruedInterestReportPage() {
  return <ReportPage
    title="Accrued Interest Report"
    dataEndpoint="/api/access/loan-accounts"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="createdAt"
    resultMessage="No accrued interest data available."
    filters={["Date range", "Start date", "End date", "Status", "Product name", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Product name",
      "Status",
      "Loan officer",
      "Tenure",
      "Tenure unit",
      "Principal amount",
      "Repaid principal",
      "Accrued interest",
      "Suspended interest",
      "Outstanding balance",
      "Overdue days",
      "Created date",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "memberName",
      "Product name": "productName",
      Status: "status",
      "Loan officer": "loanOfficerName",
      Tenure: "tenure",
      "Tenure unit": "tenureUnit",
      "Principal amount": "disbursedPrincipalMinorUnits",
      "Repaid principal": "repaidPrincipalMinorUnits",
      "Accrued interest": "accruedInterestMinorUnits",
      "Suspended interest": "suspendedInterestMinorUnits",
      "Outstanding balance": "balance",
      "Overdue days": "overdueDays",
      "Created date": "createdAt",
    }}
    filterFields={{ Status: "status", "Product name": "productName" }}
    derivedFields={{ balance: derivedOutstandingBalance }}
    majorMoneyFields={['balance']}
  />;
}
