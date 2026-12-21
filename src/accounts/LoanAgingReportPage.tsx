import ReportPage from './ReportPage';
import { conciseClassification } from './loanReportFields';

const columns = [
  "Client Name",
  "Account Number",
  "Member Type",
  "Group",
  "Membership Policy",
  "Creation Date",
  "Disbursement Date",
  "Expiry Date",
  "Gender",
  "Age",
  "Branch",
  "No Of Dependent",
  "Is Person With Disability",
  "Impairment Type",
  "Loan Officer",
  "Tenure Type",
  "Tenure",
  "Overdue Days",
  "LOAN PRINCIPAL- Total Loan Disbursed (Principal Amount)",
  "LOAN PRINCIPAL- Total Outstanding Amount",
  "LOAN PRINCIPAL- Total Installment Amount Due",
  "LOAN PRINCIPAL- Repayments Installments Paid",
  "Performing",
  "Watch",
  "Substandard",
  "Doubtful",
  "Loss",
  "Total",
  "Classification Status",
];

export default function LoanAgingReportPage() {
  return <ReportPage
    title="Loan Aging Report"
    dataEndpoint="/api/reports/loan-aging"
    filterOptionsEndpoint="/api/reports/loan-aging/options"
    asOfDateParam="asOfDate"
    filters={["End Date", "Loan Officer", "Product Name", "Branch", "Group", "Region", "Submit", "Clear"]}
    columns={columns}
    columnFields={{
      "Client Name": "clientName",
      "Account Number": "accountNumber",
      "Member Type": "memberType",
      Group: "group",
      "Membership Policy": "membershipPolicy",
      "Creation Date": "creationDate",
      "Disbursement Date": "disbursementDate",
      "Expiry Date": "expiryDate",
      Gender: "gender",
      Age: "age",
      Branch: "branch",
      "No Of Dependent": "noOfDependent",
      "Is Person With Disability": "isPersonWithDisability",
      "Impairment Type": "impairmentType",
      "Loan Officer": "loanOfficer",
      "Tenure Type": "tenureType",
      Tenure: "tenure",
      "Overdue Days": "overdueDays",
      "LOAN PRINCIPAL- Total Loan Disbursed (Principal Amount)": "disbursedPrincipal",
      "LOAN PRINCIPAL- Total Outstanding Amount": "outstandingPrincipal",
      "LOAN PRINCIPAL- Total Installment Amount Due": "installmentAmountDue",
      "LOAN PRINCIPAL- Repayments Installments Paid": "installmentsPaid",
      Performing: "performing",
      Watch: "watch",
      Substandard: "substandard",
      Doubtful: "doubtful",
      Loss: "loss",
      Total: "total",
      "Classification Status": "classificationStatus",
    }}
    filterFields={{
      "Loan Officer": "loanOfficerId",
      "Product Name": "productId",
      Branch: "branchId",
      Group: "groupId",
      Region: "region",
    }}
    derivedFields={{ classificationStatus: conciseClassification }}
    majorMoneyFields={['disbursedPrincipal', 'outstandingPrincipal', 'installmentAmountDue', 'total']}
  />;
}
