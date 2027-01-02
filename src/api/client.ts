/**
 * Shared API client. Every request carries the session cookie, reads the API
 * error envelope and turns HTTP status codes into a typed error, so pages do
 * not each re-invent 401/403 handling.
 */
import { clearCsrfToken, csrfHeaders } from './csrf';

export type ApiErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'validation'
  | 'conflict'
  | 'unavailable'
  | 'unknown';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: unknown;

  constructor(status: number, code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const sessionExpiredEvent = 'aimscams:session-expired';

type ErrorEnvelope = {
  message?: unknown;
};

function codeForStatus(status: number): ApiErrorCode {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not-found';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  if (status >= 500) return 'unavailable';
  return 'unknown';
}

function messageForStatus(status: number) {
  if (status === 401) return 'Your session has expired. Sign in again.';
  if (status === 403) return 'You do not have access to this resource.';
  if (status === 404) return 'The requested record was not found.';
  if (status === 409) return 'The record changed since it was loaded. Reload and try again.';
  if (status >= 500) return 'The service did not respond. Try again shortly.';
  return 'The request could not be completed.';
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function assertJsonResponse(response: Response): void {
  if (response.status === 204) return;
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
  if (contentType.includes('application/json') || contentType.includes('+json')) return;
  throw new ApiError(
    502,
    'unavailable',
    'The API returned an unexpected response. Check API routing and try again.',
  );
}

const inFlightGets = new Map<string, Promise<unknown>>();
const referenceCache = new Map<string, { expiresAt: number; data: unknown }>();

export function clearApiCache(prefix?: string): void {
  if (!prefix) {
    referenceCache.clear();
    return;
  }
  for (const key of referenceCache.keys()) {
    if (key.startsWith(prefix)) referenceCache.delete(key);
  }
}

function createAbortError(): Error {
  return new DOMException('The operation was aborted.', 'AbortError');
}

function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(createAbortError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(createAbortError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

async function throwForResponse(response: Response, payload: unknown): Promise<never> {
  const envelope = typeof payload === 'object' && payload !== null ? (payload as ErrorEnvelope) : {};
  const message = typeof envelope.message === 'string' && envelope.message.trim()
    ? envelope.message
    : messageForStatus(response.status);
  const error = new ApiError(
    response.status,
    codeForStatus(response.status),
    message,
    payload,
  );
  if (response.status === 401) {
    clearCsrfToken();
    clearApiCache();
    window.dispatchEvent(new CustomEvent(sessionExpiredEvent, { detail: error }));
  }
  throw error;
}

export type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options;
  const method = String(rest.method ?? 'GET').toUpperCase();
  const isUnsafe = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  const isForm = body instanceof FormData;
  const response = await fetch(path, {
    ...rest,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(body === undefined || isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(isUnsafe ? await csrfHeaders() : {}),
      ...headers,
    },
    body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = await readBody(response);

  if (!response.ok) await throwForResponse(response, payload);
  assertJsonResponse(response);
  if (isUnsafe) clearApiCache();
  return payload as T;
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) return Promise.reject(createAbortError());
  const existing = inFlightGets.get(path);
  if (existing) return raceWithSignal(existing as Promise<T>, signal);

  const shared = apiRequest<T>(path, { method: 'GET' }).finally(() => {
    inFlightGets.delete(path);
  });
  inFlightGets.set(path, shared);
  return raceWithSignal(shared, signal);
}

export async function apiGetCached<T>(path: string, ttlMs = 30_000, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) throw createAbortError();
  const cached = referenceCache.get(path);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data as T;
  }
  const data = await apiGet<T>(path, signal);
  referenceCache.set(path, { expiresAt: Date.now() + ttlMs, data });
  return data;
}

export async function apiGetBlob(path: string, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch(path, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: '*/*' },
    signal,
  });
  if (!response.ok) await throwForResponse(response, await readBody(response));
  return response.blob();
}

export function apiSend<T>(method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, { method, body });
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
