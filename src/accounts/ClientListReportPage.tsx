import ReportPage from './ReportPage';

export default function ClientListReportPage() {
  return <ReportPage
    title="Client List Report"
    dataEndpoint="/api/clients"
    filters={["Status", "Client type", "Submit", "Clear"]}
    columns={[
      "Reference ID",
      "Member ID",
      "Client name",
      "Phone",
      "Email",
      "Status",
      "KYC status",
      "Client type",
      "National ID",
      "Joining date",
    ]}
    columnFields={{
      "Reference ID": "referenceNo",
      "Member ID": "memberNo",
      "Client name": "fullName",
      "Phone": "phone",
      "Email": "email",
      "Status": "status",
      "KYC status": "kycStatus",
      "Client type": "clientType",
      "National ID": "nationalId",
      "Joining date": "joinedAt",
    }}
    filterFields={{ Status: "status", "Client type": "clientType" }}
  />;
}
