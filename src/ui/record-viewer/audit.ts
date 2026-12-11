import { csrfHeaders } from '../../api/csrf';
import { notify } from '../notify';
import type { ViewerItem } from './types';

export type ViewerAuditAction = 'printed' | 'exported' | 'downloaded';

/**
 * Records viewer actions that happen after the document is opened. The API
 * also records document access on the download endpoint, so this only covers
 * client-side actions that never reach the server otherwise.
 */
export async function logViewerAudit(action: ViewerAuditAction, item: ViewerItem): Promise<void> {
  if (item.type !== 'file') return;
  const isCollateral = item.auditEntityType === 'LoanApplicationCollateral' || item.id.startsWith('collateral-');
  const entityType = item.auditEntityType ?? (isCollateral ? 'LoanApplicationCollateral' : 'LoanApplicationDocument');
  const fallbackId = item.id.startsWith('collateral-')
    ? item.id.slice('collateral-'.length).split('-version-')[0]
    : item.id;
  const entityId = item.auditEntityId ?? (isCollateral ? fallbackId : item.id);
  try {
    const headers = await csrfHeaders();
    const response = await fetch('/api/access/document-audit', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        action,
        entityType,
        entityId,
      }),
    });
    if (!response.ok) {
      notify.warning({
        title: 'Audit log unavailable',
        message: 'This document action could not be recorded.',
      });
    }
  } catch {
    notify.warning({
      title: 'Audit log unavailable',
      message: 'This document action could not be recorded.',
    });
  }
}
