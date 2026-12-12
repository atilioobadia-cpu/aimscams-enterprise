import { ImportWorkspace } from './ImportWorkspace';
const COLUMNS = ['Batch ID', 'File name', 'Batch reference', 'Date', 'Status', 'Total records', 'Imported records', 'Uploaded by', 'Actions'] as const;
export default function MemberImportPage() { return <ImportWorkspace title="Member" singular="Member" description="Review member import batches and processing results." columns={COLUMNS} />; }
