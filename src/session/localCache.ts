export const DEFAULT_SNAPSHOT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const MSP_SNAPSHOT_PREFIX = 'aimscams_msp_saved_';
export const RECONCILE_ADJUSTMENTS_PREFIX = 'aimscams.reconcileAdjustments.';

export function scopedStoragePrefix(
  institutionId: string | null | undefined,
  userId: string | null | undefined,
): string | null {
  const inst = institutionId?.trim();
  const uid = userId?.trim();
  if (!uid) return null;
  return `${inst || 'default'}:${uid}`;
}

/** Removes all session-scoped cached report snapshots and reconciliation drafts. */
export function clearSessionScopedLocalCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(MSP_SNAPSHOT_PREFIX) || key.startsWith(RECONCILE_ADJUSTMENTS_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors gracefully.
  }
}
