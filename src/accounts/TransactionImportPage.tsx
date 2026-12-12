import { ImportWorkspace } from './ImportWorkspace';
const COLUMNS = ['Batch ID', 'File name', 'Batch reference', 'Date', 'Status', 'Total records', 'Imported records', 'Uploaded by', 'Actions'] as const;
export default function TransactionImportPage() { return <ImportWorkspace title="Transaction" singular="Transaction" description="Review transaction import batches and processing results." columns={COLUMNS} />; }
