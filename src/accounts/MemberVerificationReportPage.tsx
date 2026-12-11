import ReportPage from './ReportPage';

export default function MemberVerificationReportPage() {
  return <ReportPage
    title="Member Verification Report"
    dataEndpoint="/api/clients"
    resultMessage="Verification status reflects the KYC status currently saved on each client record."
    filters={["Verification status", "Submit", "Clear"]}
    columns={["Member name", "Member ID", "Verification status", "Reference ID"]}
    columnFields={{
      "Member name": "fullName",
      "Member ID": "memberNo",
      "Verification status": "kycStatus",
      "Reference ID": "referenceNo",
    }}
    filterFields={{ "Verification status": "kycStatus" }}
  />;
}
