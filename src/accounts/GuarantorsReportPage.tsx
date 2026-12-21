import ReportPage from './ReportPage';

export default function GuarantorsReportPage() {
  return <ReportPage
    title="Guarantors Report"
    dataEndpoint="/api/reports/guarantors"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    resultMessage="No guarantor data available."
    columns={[
      "Loan number",
      "Account number",
      "Client name",
      "Guarantor name",
      "Guarantor phone",
      "Guarantor national ID",
      "Relationship",
      "Status",
    ]}
    columnFields={{
      "Loan number": "loanNumber",
      "Account number": "accountNumber",
      "Client name": "clientName",
      "Guarantor name": "guarantorName",
      "Guarantor phone": "guarantorPhone",
      "Guarantor national ID": "guarantorNationalId",
      Relationship: "relationship",
      Status: "status",
    }}
    filterFields={{ Status: "status" }}
  />;
}
