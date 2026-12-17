import { useSyncExternalStore } from 'react';

export type OperationLabel = 'Saving…' | 'Updating…' | 'Deleting…' | 'Sending…' | 'Canceling…' | 'Verifying…' | 'Processing…' | 'Creating…' | 'Loading…';

type ProgressSnapshot = { active: boolean; label: OperationLabel };
type TrackedOperation = { label: OperationLabel; visible: boolean };

const listeners = new Set<() => void>();
const operations = new Map<number, TrackedOperation>();
let nextId = 1;
let snapshot: ProgressSnapshot = { active: false, label: 'Processing…' };

function publish() {
  const visibleOperations = [...operations.values()].filter((operation) => operation.visible);
  const latest = visibleOperations.at(-1);
  const nextSnapshot = latest
    ? { active: true, label: latest.label }
    : { active: false, label: 'Processing…' as const };

  if (snapshot.active === nextSnapshot.active && snapshot.label === nextSnapshot.label) return;
  snapshot = nextSnapshot;
  for (const listener of listeners) listener();
}

export function useOperationProgress(): ProgressSnapshot {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
    () => ({ active: false, label: 'Processing…' }),
  );
}

export function startOperationProgress(label: OperationLabel, visibleAfterMs = 180): () => void {
  const id = nextId++;
  const operation = { label, visible: visibleAfterMs <= 0 };
  operations.set(id, operation);
  const delay = visibleAfterMs > 0 ? window.setTimeout(() => {
    const current = operations.get(id);
    if (!current) return;
    current.visible = true;
    publish();
  }, visibleAfterMs) : null;
  if (operation.visible) publish();

  return () => {
    if (delay !== null) window.clearTimeout(delay);
    operations.delete(id);
    publish();
  };
}

export function startPageLoadProgress(): () => void {
  if (typeof window === 'undefined' || document.readyState === 'complete') return () => undefined;

  const finish = startOperationProgress('Loading…', 0);
  const finishAfterLoad = () => {
    window.setTimeout(finish, 250);
  };
  window.addEventListener('load', finishAfterLoad, { once: true });

  return () => {
    window.removeEventListener('load', finishAfterLoad);
    finish();
  };
}

export function operationLabelForMutation(method: string, path: string): OperationLabel {
  const normalizedPath = path.toLowerCase();
  if (/cancel|cancellation|revoke/.test(normalizedPath)) return 'Canceling…';
  if (/verify|verification|challenge|two-factor|2fa|login|authenticate|validate/.test(normalizedPath)) return 'Verifying…';
  if (/send|email|otp|notification|password-reset\/start/.test(normalizedPath)) return 'Sending…';
  if (method === 'DELETE') return 'Deleting…';
  if (method === 'PUT' || method === 'PATCH') return 'Updating…';
  if (/approve|submit|post|execute|run|reconcile|disburse|repay/.test(normalizedPath)) return 'Processing…';
  if (/create|register|invite|provision/.test(normalizedPath)) return 'Creating…';
  if (method === 'POST' && /settings|preferences|configuration|profile/.test(normalizedPath)) return 'Saving…';
  if (method === 'POST') return 'Creating…';
  return 'Saving…';
}

/** Add shared progress feedback to every same-origin API mutation. */
export function installOperationProgressFetch(): void {
  if (typeof window === 'undefined' ||
      (window.fetch as typeof fetch & { __aimscamsProgressInstalled?: boolean }).__aimscamsProgressInstalled) return;

  const nativeFetch = window.fetch.bind(window);
  const trackedFetch: typeof fetch & { __aimscamsProgressInstalled?: boolean } = async (input, init) => {
    const requestMethod = input instanceof Request ? input.method : 'GET';
    const method = String(init?.method ?? requestMethod).toUpperCase();
    const requestUrl = input instanceof Request ? input.url : String(input);
    let url: URL | null = null;
    try {
      url = new URL(requestUrl, window.location.href);
    } catch {
      url = null;
    }

    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
    const apiPath = url !== null && url.origin === window.location.origin && /^\/api(?:\/|$)/i.test(url.pathname)
      ? url.pathname
      : null;
    const finish = isMutation && apiPath !== null
      ? startOperationProgress(operationLabelForMutation(method, apiPath))
      : null;

    try {
      return await nativeFetch(input, init);
    } finally {
      finish?.();
    }
  };

  trackedFetch.__aimscamsProgressInstalled = true;
  window.fetch = trackedFetch;
}
