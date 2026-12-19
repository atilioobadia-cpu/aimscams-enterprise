import ReportPage from './ReportPage';

export default function LoanRepaymentScheduleReportPage() {
  return <ReportPage
    title="Loan Repayment Schedule Report"
    dataEndpoint="/api/reports/loan-repayment-schedule"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="dueDate"
    resultMessage="No loan repayment schedule data available."
    filters={["Date range", "Start date", "End date", "Account number", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Sequence",
      "Due date",
      "Principal due",
      "Interest due",
      "Charges due",
      "Total due",
      "Principal paid",
      "Interest paid",
      "Charges paid",
      "Total paid",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "clientName",
      Sequence: "sequence",
      "Due date": "dueDate",
      "Principal due": "principalDueMinorUnits",
      "Interest due": "interestDueMinorUnits",
      "Charges due": "chargesDueMinorUnits",
      "Total due": "totalDueMinorUnits",
      "Principal paid": "principalPaidMinorUnits",
      "Interest paid": "interestPaidMinorUnits",
      "Charges paid": "chargesPaidMinorUnits",
      "Total paid": "totalPaidMinorUnits",
    }}
    filterFields={{ "Account number": "accountNumber" }}
  />;
}
