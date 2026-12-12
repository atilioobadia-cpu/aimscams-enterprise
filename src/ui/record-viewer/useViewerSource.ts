import { useCallback, useEffect, useState } from 'react';
import { sha256Hex, type IntegrityState, compareIntegrity } from './hash';

export type ViewerSourceState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  blob?: Blob;
  buffer?: ArrayBuffer;
  objectUrl?: string;
  error?: string;
  sha256: string | null;
  integrity: IntegrityState;
  sizeBytes: number;
  version: number | null;
};

const initialState: ViewerSourceState = {
  status: 'idle',
  sha256: null,
  integrity: 'unknown',
  sizeBytes: 0,
  version: null,
};

const MAX_PREVIEW_BYTES = 50 * 1024 * 1024;

function friendlyStatus(status: number): string {
  if (status === 401) return 'Your session has expired. Sign in again.';
  if (status === 403) return 'Your role cannot open this document.';
  if (status === 404) return 'This document could not be found.';
  if (status === 409) return 'The document integrity check failed.';
  if (status >= 500) return 'The document service is unavailable.';
  return 'The document could not be loaded.';
}

export function sameOriginDocumentUrl(url: string, origin = window.location.origin): string | null {
  try {
    const destination = new URL(url, origin);
    return destination.origin === origin ? destination.href : null;
  } catch {
    return null;
  }
}

export function documentDownloadUrl(url: string, origin = window.location.origin): string | null {
  const safeUrl = sameOriginDocumentUrl(url, origin);
  if (!safeUrl) return null;
  const downloadUrl = new URL(safeUrl);
  downloadUrl.searchParams.set('intent', 'download');
  return downloadUrl.href;
}

export function useViewerSource(url: string, expectedSha256?: string | null) {
  const [state, setState] = useState<ViewerSourceState>(initialState);
  const [reloadToken, setReloadToken] = useState(0);

  const retry = useCallback(() => setReloadToken((token) => token + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reloadToken deliberately triggers a retry without changing the source URL.
  useEffect(() => {
    if (!url) {
      setState(initialState);
      return;
    }
    const requestUrl = sameOriginDocumentUrl(url);
    if (!requestUrl) {
      setState({ ...initialState, status: 'error', error: 'This document link is not available.' });
      return;
    }
    const fetchUrl = requestUrl;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    setState({ ...initialState, status: 'loading' });

    async function load() {
      try {
        const response = await fetch(fetchUrl, { credentials: 'include', signal: controller.signal });
        if (!response.ok) {
          setState({ ...initialState, status: 'error', error: friendlyStatus(response.status) });
          return;
        }
        const contentLength = Number(response.headers.get('content-length'));
        if (Number.isFinite(contentLength) && contentLength > MAX_PREVIEW_BYTES) {
          await response.body?.cancel();
          setState({ ...initialState, status: 'error', error: 'This document is too large to preview.' });
          return;
        }
        const blob = await response.blob();
        if (blob.size > MAX_PREVIEW_BYTES) {
          setState({ ...initialState, status: 'error', error: 'This document is too large to preview.' });
          return;
        }
        const buffer = await blob.arrayBuffer();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        const hash = await sha256Hex(buffer);
        if (controller.signal.aborted) return;
        const headerHash = response.headers.get('x-document-sha256');
        const headerVersion = Number(response.headers.get('x-document-version') ?? '');
        setState({
          status: 'ready',
          blob,
          buffer,
          objectUrl,
          sha256: hash,
          integrity: compareIntegrity(hash, expectedSha256 ?? headerHash),
          sizeBytes: blob.size,
          version: Number.isFinite(headerVersion) && headerVersion > 0 ? headerVersion : null,
        });
      } catch {
        if (controller.signal.aborted) return;
        setState({
          ...initialState,
          status: 'error',
          error: 'The document could not be loaded.',
        });
      }
    }

    void load();

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, expectedSha256, reloadToken]);

  return { ...state, retry };
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName || 'document';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
