/**
 * Antiforgery request tokens. The token cookie is sent by the browser; the
 * matching request token is cached here for the lifetime of the page session.
 */
let cachedToken: string | null = null;
let cacheGeneration = 0;

function tokenFromPayload(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const candidate = payload as Record<string, unknown>;
  for (const key of ['token', 'requestToken', 'RequestVerificationToken']) {
    const value = candidate[key];
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return null;
}

export function clearCsrfToken(): void {
  cachedToken = null;
  cacheGeneration += 1;
}

export async function csrfHeaders(): Promise<Record<string, string>> {
  if (cachedToken !== null) return { RequestVerificationToken: cachedToken };

  const generation = cacheGeneration;
  try {
    const response = await fetch('/api/antiforgery/token', {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (response.status === 401 || response.status === 403) {
      clearCsrfToken();
      return {};
    }
    if (!response.ok) return {};

    const token = tokenFromPayload(await response.json().catch(() => null));
    if (token !== null && generation === cacheGeneration) {
      cachedToken = token;
      return { RequestVerificationToken: token };
    }
  } catch {
    // The endpoint may be absent in mocked or partially deployed environments.
    return {};
  }
  return {};
}
