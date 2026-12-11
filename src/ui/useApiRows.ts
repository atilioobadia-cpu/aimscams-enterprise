import { useCallback, useEffect, useState } from 'react';
import { apiGet, isApiError } from '../api/client';

/**
 * Loads an API list into a page while preserving a stable, retryable loading,
 * error and forbidden state. Pages own filtering and rendering; this hook owns
 * only the request lifecycle.
 */
export function useApiRows<T>(endpoint: string | null) {
  const [rows, setRows] = useState<readonly T[]>([]);
  const [loading, setLoading] = useState(Boolean(endpoint));
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    // reloadToken is an intentional refetch trigger even though it is not used in the request itself.
    void reloadToken;
    if (!endpoint) {
      setRows([]);
      setLoading(false);
      setError(null);
      setForbidden(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setForbidden(false);

    apiGet<unknown>(endpoint, controller.signal)
      .then((payload) => {
        if (!Array.isArray(payload)) throw new Error('The API response was not a list.');
        if (!controller.signal.aborted) setRows(payload as readonly T[]);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(cause instanceof Error ? cause.message : 'The list could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });

    return () => controller.abort();
  }, [endpoint, reloadToken]);

  return { rows, loading, error, forbidden, reload };
}
