import ReportPage from './ReportPage';

export default function TransactionReportPage() {
  return <ReportPage
    title="Transaction Report"
    dataEndpoint="/api/reports/transaction"
    filterOptionsEndpoint="/api/reports/transaction-filter-options"
    dateField="transactionDate"
    resultMessage="No transaction data available."
    filters={["Date range", "Start date", "End date", "Branch", "Submit", "Clear"]}
    columns={[
      "Transaction number",
      "Transaction date",
      "Transaction time",
      "Type",
      "Amount",
      "Dr/cr",
      "Branch",
      "Region",
      "Account number",
      "Account type",
      "Product name",
      "Client name",
      "Member ID",
      "Group",
      "Origin",
      "Comment",
      "Reference code",
      "Phone number",
    ]}
    columnFields={{
      "Transaction number": "transactionNumber",
      "Transaction date": "transactionDate",
      "Transaction time": "transactionTime",
      Type: "type",
      Amount: "amountMinorUnits",
      "Dr/cr": "drCr",
      Branch: "branch",
      Region: "region",
      "Account number": "accountNumber",
      "Account type": "accountType",
      "Product name": "productName",
      "Client name": "clientName",
      "Member ID": "memberId",
      Group: "group",
      Origin: "origin",
      Comment: "comment",
      "Reference code": "transactionReferenceCode",
      "Phone number": "phoneNumber",
    }}
    filterFields={{ Branch: "branch" }}
  />;
}
