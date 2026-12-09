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
  const isCollateral = item.id.startsWith('collateral-');
  const entityId = isCollateral ? item.id.slice('collateral-'.length) : item.id;
  try {
    const headers = await csrfHeaders();
    const response = await fetch('/api/access/document-audit', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        action,
        entityType: isCollateral ? 'LoanApplicationCollateral' : 'LoanApplicationDocument',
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
