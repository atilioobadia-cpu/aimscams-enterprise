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
};

function inferDocumentVersions(documents: LoanApplicationDocumentRow[]): Map<string, number> {
  const countsByType = new Map<string, number>();
  const versionById = new Map<string, number>();
  const chronological = documents
    .map((document, position) => ({ document, position, uploadedAt: Date.parse(document.uploadedAt ?? '') }))
    .sort((left, right) => {
      if (Number.isFinite(left.uploadedAt) && Number.isFinite(right.uploadedAt) && left.uploadedAt !== right.uploadedAt) {
        return left.uploadedAt - right.uploadedAt;
      }
      return left.position - right.position;
    });

  for (const { document } of chronological) {
    const type = (document.documentType || document.fileName || 'Loan document').trim().toLowerCase();
    const version = (countsByType.get(type) ?? 0) + 1;
    countsByType.set(type, version);
    versionById.set(document.id, version);
  }

  return versionById;
}

export function createLoanViewerItems(
  applicationId: string,
  documents: LoanApplicationDocumentRow[],
  collaterals: LoanCollateralDocumentRow[],
): ViewerItem[] {
  const inferredVersions = inferDocumentVersions(documents);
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
    version: document.version ?? inferredVersions.get(document.id),
    uploadedAt: document.uploadedAt,
    requires: 'loans.view',
    downloadRequires: 'loans.view',
  }));
  const collateralItems: ViewerItem[] = collaterals.flatMap((collateral) => {
    const { id, documentFileName } = collateral;
    if (!id || !documentFileName) return [];
    return [{
      id: `collateral-${id}`,
      type: 'file',
      title: collateral.assetName || 'Collateral document',
      subtitle: collateral.comment ?? undefined,
      fileName: documentFileName,
      url: `/api/access/loan-applications/${applicationId}/collaterals/${id}/document/download`,
      mimeType: collateral.documentContentType,
      sizeBytes: collateral.documentSizeBytes,
      sha256: collateral.documentSha256,
      version: collateral.documentVersion,
      requires: 'loans.view',
      downloadRequires: 'loans.view',
    }];
  });
  return [...documentItems, ...collateralItems];
}
