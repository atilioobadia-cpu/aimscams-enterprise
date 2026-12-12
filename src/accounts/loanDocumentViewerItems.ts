import type { ViewerItem } from '../ui/record-viewer/types';

export type LoanApplicationDocumentRow = {
  id: string;
  documentType?: string;
  fileName?: string;
  comments?: string | null;
  uploadedAt?: string | null;
  contentType?: string | null;
  sizeBytes?: number | null;
  sha256?: string | null;
  version?: number | null;
};

export type LoanCollateralDocumentRow = {
  id?: string;
  assetName?: string;
  comment?: string | null;
  documentFileName?: string | null;
  documentContentType?: string | null;
  documentSizeBytes?: number | null;
  documentSha256?: string | null;
  documentVersion?: number | null;
  documentUploadedAt?: string | null;
  documentVersions?: LoanCollateralDocumentVersionRow[];
};

export type LoanCollateralDocumentVersionRow = {
  version: number;
  fileName: string;
  contentType?: string | null;
  sha256?: string | null;
  uploadedAt?: string | null;
  isCurrent?: boolean;
};

export function createLoanViewerItems(
  applicationId: string,
  documents: LoanApplicationDocumentRow[],
  collaterals: LoanCollateralDocumentRow[],
): ViewerItem[] {
  const documentItems: ViewerItem[] = documents.map((document) => ({
    id: document.id,
    type: 'file',
    title: document.documentType || document.fileName || 'Loan document',
    subtitle: document.comments ?? undefined,
    fileName: document.fileName || 'document',
    url: `/api/access/loan-applications/${applicationId}/documents/${document.id}/download`,
    mimeType: document.contentType,
    sizeBytes: document.sizeBytes,
    sha256: document.sha256,
    version: document.version,
    uploadedAt: document.uploadedAt,
    auditEntityType: 'LoanApplicationDocument',
    auditEntityId: document.id,
    requires: 'loans.view',
    downloadRequires: 'loans.view',
  }));
  const collateralItems: ViewerItem[] = collaterals.flatMap((collateral) => {
    const { id, documentFileName } = collateral;
    if (!id) return [];
    const revisions = collateral.documentVersions?.length
      ? collateral.documentVersions
      : documentFileName
        ? [{
          version: collateral.documentVersion ?? 1,
          fileName: documentFileName,
          contentType: collateral.documentContentType,
          sha256: collateral.documentSha256,
          uploadedAt: collateral.documentUploadedAt,
          isCurrent: true,
        }]
        : [];
    return revisions.map((revision): ViewerItem => ({
      id: `collateral-${id}-version-${revision.version}`,
      type: 'file',
      title: collateral.assetName || 'Collateral document',
      subtitle: `Version ${revision.version}${collateral.comment ? ` · ${collateral.comment}` : ''}`,
      fileName: revision.fileName,
      url: `/api/access/loan-applications/${applicationId}/collaterals/${id}/document/download?version=${revision.version}`,
      mimeType: revision.contentType,
      sizeBytes: collateral.documentSizeBytes,
      sha256: revision.sha256,
      version: revision.version,
      uploadedAt: revision.uploadedAt,
      auditEntityType: 'LoanApplicationCollateral',
      auditEntityId: id,
      requires: 'loans.view',
      downloadRequires: 'loans.view',
    }));
  });
  return [...documentItems, ...collateralItems];
}
