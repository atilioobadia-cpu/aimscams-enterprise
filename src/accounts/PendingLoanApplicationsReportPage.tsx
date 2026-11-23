import ReportPage from './ReportPage';

export default function PendingLoanApplicationsReportPage() {
  return <ReportPage
    title="Pending Loan Applications"
    dataEndpoint="/api/access/loan-applications"
    filters={["Application status", "Application stage", "Product name", "Submit", "Clear"]}
    columns={[
      "Created date",
      "Member",
      "Loan product",
      "Requested amount",
      "Loan officer",
      "Application stage",
      "Application status",
      "Debt capacity",
      "Description",
    ]}
    columnFields={{
      "Created date": "createdAt",
      Member: "memberName",
      "Loan product": "productName",
      "Requested amount": "principalAmount",
      "Loan officer": "loanOfficerName",
      "Application stage": "stage",
      "Application status": "status",
      "Debt capacity": "debtCapacity",
      Description: "description",
    }}
    filterFields={{
      "Application status": "status",
      "Application stage": "stage",
      "Product name": "productName",
    }}
  />;
}
