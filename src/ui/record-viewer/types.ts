export type ViewerDocumentKind = 'pdf' | 'image' | 'word' | 'excel' | 'text' | 'unsupported';
export type ViewerItemKind = ViewerDocumentKind | 'record' | 'report';

export type ViewerFitMode = 'width' | 'page' | 'actual';

export type ViewerPermissions = {
  view?: boolean;
  download?: boolean;
  print?: boolean;
  export?: boolean;
  navigate?: boolean;
  info?: boolean;
};

export type ViewerField = {
  label: string;
  value: string;
  wide?: boolean;
};

export type ViewerTable = {
  columns: string[];
  rows: string[][];
  caption?: string;
};

export type ViewerSection = {
  heading: string;
  fields?: ViewerField[];
  table?: ViewerTable;
  text?: string;
};

type ViewerItemBase = {
  id: string;
  title: string;
  subtitle?: string;
  /** Permission codes resolved against the signed-in user. */
  requires?: string;
  /** Extra permission code required to download the original. */
  downloadRequires?: string;
  permissions?: ViewerPermissions;
  uploadedAt?: string | null;
  version?: number | null;
};

export type ViewerFileItem = ViewerItemBase & {
  type: 'file';
  url: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  /** Stored checksum, when the API supplies one. */
  sha256?: string | null;
  /** Canonical audit entity when the viewer item represents a revision. */
  auditEntityType?: 'LoanApplicationDocument' | 'LoanApplicationCollateral';
  auditEntityId?: string;
  /** Optional override when the file name is ambiguous. */
  kindHint?: ViewerDocumentKind;
  /** Keeps the original upload distinct from any converted preview. */
  originalLabel?: string;
};

export type ViewerRecordItem = ViewerItemBase & {
  type: 'record';
  sections: ViewerSection[];
  meta?: ViewerField[];
};

export type ViewerReportItem = ViewerItemBase & {
  type: 'report';
  columns: string[];
  rows: string[][];
  summary?: ViewerField[];
};

export type ViewerItem = ViewerFileItem | ViewerRecordItem | ViewerReportItem;

export type ViewerSearchInfo = {
  total: number;
  pages: Array<{ page: number; matches: number }>;
};

export type ViewerRendererProps = {
  zoom: number;
  rotation: number;
  fitMode: ViewerFitMode;
  query: string;
  onSearchInfo?: (info: ViewerSearchInfo) => void;
};
