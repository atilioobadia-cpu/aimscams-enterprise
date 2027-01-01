import { ImportWorkspace } from './ImportWorkspace';

const COLUMNS = ['Batch ID', 'File name', 'Batch reference', 'Date', 'Template type', 'Status', 'Total records', 'Imported records', 'Uploaded by', 'Actions'] as const;

export default function AccountImportPage() {
  return (
    <ImportWorkspace
      title="Account"
      singular="Account"
      description="Import member savings, shares, and loan accounts."
      columns={COLUMNS}
    />
  );
}
