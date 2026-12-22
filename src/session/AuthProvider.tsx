import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clearCsrfToken } from '../api/csrf';
import { apiRequest, sessionExpiredEvent } from '../api/client';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous' | 'unavailable';

export type SessionUser = {
  id: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  branchNames: string[];
  hasAccessToAllBranches: boolean;
};

export type AuthValue = {
  status: SessionStatus;
  user: SessionUser | null;
  permissions: ReadonlySet<string>;
  can: (permission: string | null | undefined) => boolean;
  refresh: () => Promise<SessionStatus>;
  signOut: () => Promise<boolean>;
};

type SessionResponse = {
  authenticated?: unknown;
  userId?: unknown;
  name?: unknown;
  fullName?: unknown;
  email?: unknown;
  phoneNumber?: unknown;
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
  return {
    status: 'authenticated',
    user: {
      id: body.userId,
      name,
      email,
      phoneNumber,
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
      setState({ status: 'anonymous', user: null, permissions: new Set() });
    }
    window.addEventListener(sessionExpiredEvent, onExpired);
    return () => window.removeEventListener(sessionExpiredEvent, onExpired);
  }, []);

  const signOut = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      if (!response.ok) return false;
      clearCsrfToken();
      setState({ status: 'anonymous', user: null, permissions: new Set() });
      return true;
    } catch {
      return false;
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
