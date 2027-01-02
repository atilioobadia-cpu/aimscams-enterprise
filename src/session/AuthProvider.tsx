import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clearCsrfToken, csrfHeaders } from '../api/csrf';
import { apiRequest, clearApiCache, sessionExpiredEvent } from '../api/client';
import { clearSessionScopedLocalCache } from './localCache';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous' | 'unavailable';

export type SessionUser = {
  id: string;
  institutionId: string | null;
  organisationName: string | null;
  licenceNumber: string | null;
  registrationNumber: string | null;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
  branchNames: string[];
  hasAccessToAllBranches: boolean;
};

export type AuthValue = {
  status: SessionStatus;
  user: SessionUser | null;
  permissions: ReadonlySet<string>;
  can: (permission: string | null | undefined) => boolean;
  refresh: () => Promise<SessionStatus>;
  signOut: () => Promise<SignOutResult>;
};

export type SignOutResult =
  | { ok: true }
  | { ok: false; message: string };

type SessionResponse = {
  authenticated?: unknown;
  userId?: unknown;
  institutionId?: unknown;
  organisationName?: unknown;
  licenceNumber?: unknown;
  registrationNumber?: unknown;
  name?: unknown;
  fullName?: unknown;
  email?: unknown;
  phoneNumber?: unknown;
  avatarUrl?: unknown;
  branchNames?: unknown;
  hasAccessToAllBranches?: unknown;
  permissions?: unknown;
};

type ReadResult = {
  status: SessionStatus;
  user: SessionUser | null;
  permissions: ReadonlySet<string>;
};

const AuthContext = createContext<AuthValue | null>(null);

function readSession(value: unknown): ReadResult {
  if (typeof value !== 'object' || value === null) {
    return { status: 'unavailable', user: null, permissions: new Set() };
  }
  const body = value as SessionResponse;
  if (body.authenticated === false) {
    return { status: 'anonymous', user: null, permissions: new Set() };
  }
  if (body.authenticated !== true || typeof body.userId !== 'string' || !body.userId) {
    return { status: 'unavailable', user: null, permissions: new Set() };
  }
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim() : null;
  const phoneNumber = typeof body.phoneNumber === 'string' && body.phoneNumber.trim() ? body.phoneNumber.trim() : null;
  const avatarUrl = typeof body.avatarUrl === 'string' && body.avatarUrl.startsWith('/api/') ? body.avatarUrl : null;
  const fullName = typeof body.fullName === 'string' && body.fullName.trim() ? body.fullName.trim() : null;
  const claimName = typeof body.name === 'string' && body.name.trim() && !body.name.includes('@')
    ? body.name.trim()
    : null;
  const name = fullName ?? claimName ?? 'Staff account';
  const permissions = Array.isArray(body.permissions)
    ? new Set(body.permissions.filter((item): item is string => typeof item === 'string' && item.length > 0))
    : new Set<string>();
  const branchNames = Array.isArray(body.branchNames)
    ? body.branchNames.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  const institutionId = typeof body.institutionId === 'string' && body.institutionId.trim() ? body.institutionId.trim() : null;
  const organisationName = typeof body.organisationName === 'string' && body.organisationName.trim() ? body.organisationName.trim() : null;
  const licenceNumber = typeof body.licenceNumber === 'string' && body.licenceNumber.trim() ? body.licenceNumber.trim() : null;
  const registrationNumber = typeof body.registrationNumber === 'string' && body.registrationNumber.trim() ? body.registrationNumber.trim() : null;
  return {
    status: 'authenticated',
    user: {
      id: body.userId,
      institutionId,
      organisationName,
      licenceNumber,
      registrationNumber,
      name,
      email,
      phoneNumber,
      avatarUrl,
      branchNames,
      hasAccessToAllBranches: body.hasAccessToAllBranches === true,
    },
    permissions,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ReadResult>({
    status: 'loading',
    user: null,
    permissions: new Set(),
  });

  const refresh = useCallback(async (): Promise<SessionStatus> => {
    try {
      const value = await apiRequest<unknown>('/api/auth/me', { method: 'GET' });
      const result = readSession(value);
      setState(result);
      return result.status;
    } catch (error) {
      const status = typeof error === 'object' && error !== null && 'status' in error
        ? (error as { status: unknown }).status
        : null;
      const result: ReadResult = status === 401 || status === 403
        ? { status: 'anonymous', user: null, permissions: new Set() }
        : { status: 'unavailable', user: null, permissions: new Set() };
      setState(result);
      return result.status;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    function onExpired() {
      clearApiCache();
      clearSessionScopedLocalCache();
      setState({ status: 'anonymous', user: null, permissions: new Set() });
    }
    window.addEventListener(sessionExpiredEvent, onExpired);
    return () => window.removeEventListener(sessionExpiredEvent, onExpired);
  }, []);

  const signOut = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: await csrfHeaders(),
      });
      // A request can arrive after the server has already expired or revoked
      // the cookie. Treat that as an already completed sign-out instead of
      // leaving the user stuck on a false logout error.
      if (response.ok || response.status === 401) {
        clearCsrfToken();
        clearApiCache();
        clearSessionScopedLocalCache();
        setState({ status: 'anonymous', user: null, permissions: new Set() });
        return { ok: true } as const;
      }
      if (response.status === 403) {
        return { ok: false, message: 'The server blocked sign-out. Reload the page and try again.' } as const;
      }
      if (response.status >= 500) {
        return {
          ok: false,
          message: `The server could not end your session (HTTP ${response.status}). Check the API and database, then try again.`,
        } as const;
      }
      return { ok: false, message: `Sign-out failed (HTTP ${response.status}). Try again.` } as const;
    } catch {
      return {
        ok: false,
        message: 'Could not reach the server to end your session. Check your connection and try again.',
      } as const;
    }
  }, []);

  const value = useMemo<AuthValue>(() => ({
    status: state.status,
    user: state.user,
    permissions: state.permissions,
    can: (permission) => !permission || state.permissions.has(permission),
    refresh,
    signOut,
  }), [state, refresh, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
