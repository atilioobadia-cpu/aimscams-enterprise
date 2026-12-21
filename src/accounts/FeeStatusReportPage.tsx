import ReportPage from './ReportPage';

export default function FeeStatusReportPage() {
  return <ReportPage
    title="Fee Status Report"
    dataEndpoint="/api/reports/fee-status"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="dueDate"
    resultMessage="No fee status data available."
    filters={["Date range", "Start date", "End date", "Fee type", "Status", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Fee type",
      "Fee amount",
      "Paid amount",
      "Outstanding amount",
      "Status",
      "Due date",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "clientName",
      "Fee type": "feeType",
      "Fee amount": "feeAmountMinorUnits",
      "Paid amount": "paidAmountMinorUnits",
      "Outstanding amount": "outstandingAmountMinorUnits",
      Status: "status",
      "Due date": "dueDate",
    }}
    filterFields={{ "Fee type": "feeType", Status: "status" }}
  />;
}
