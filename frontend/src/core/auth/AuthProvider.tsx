import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ApiClientError, httpClient, registerAuthHandlers } from '@/core/api/httpClient';
import type { AuthUser, UserRole } from '@/core/types/api';

export const ACCESS_TOKEN_STORAGE_KEY = 'codearena.accessToken';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
export type DevMockRole = UserRole | 'GUEST';

export interface AuthContextValue {
  accessToken: string | null;
  user: AuthUser | null;
  status: AuthStatus;
  sessionNotice: string | null;
  sessionExpiredInPlace: boolean;
  isDevMockSession: boolean;
  isInWorkspace: boolean;
  setIsInWorkspace: (active: boolean) => void;
  login: (accessToken: string, user: AuthUser) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (roles: UserRole[]) => boolean;
  clearSessionNotice: () => void;
  setDevMockRole: (role: DevMockRole) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_MOCK_USERS: Record<UserRole, AuthUser> = {
  CODER: {
    id: 9001,
    username: 'dev_coder',
    displayName: 'Dev Coder',
    role: 'CODER',
    eloRating: 1420,
    rankTitle: 'Specialist',
  },
  SETTER: {
    id: 9002,
    username: 'dev_setter',
    displayName: 'Dev Setter',
    role: 'SETTER',
    eloRating: 1680,
    rankTitle: 'Expert',
  },
  ORGANIZER: {
    id: 9003,
    username: 'dev_organizer',
    displayName: 'Dev Organizer',
    role: 'ORGANIZER',
    eloRating: 1550,
    rankTitle: 'Candidate',
  },
  ADMIN: {
    id: 9004,
    username: 'dev_admin',
    displayName: 'Dev Admin',
    role: 'ADMIN',
    eloRating: 1900,
    rankTitle: 'Master',
  },
};

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string): void {
  try {
    window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore restricted storage errors.
  }
}

function removeStoredToken(): void {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore restricted storage errors.
  }
}

function toAuthUser(profile: AuthUser & { avatarUrl?: string | null }): AuthUser {
  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.displayName,
    avatarUrl: profile.avatarUrl ?? null,
    role: profile.role,
    eloRating: profile.eloRating,
    rankTitle: profile.rankTitle,
  };
}

export interface AuthProviderProps {
  children: ReactNode;
}

/**
 * Provides authentication state, JWT persistence, global 401/403 lock handling,
 * workspace in-place re-authentication state, and DEV-only mock role switching.
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [accessToken, setAccessToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() =>
    accessToken ? 'loading' : 'unauthenticated'
  );
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [sessionExpiredInPlace, setSessionExpiredInPlace] = useState(false);
  const [isDevMockSession, setIsDevMockSession] = useState(false);
  const [isInWorkspace, setIsInWorkspaceState] = useState(false);

  const accessTokenRef = useRef<string | null>(accessToken);
  const statusRef = useRef<AuthStatus>(status);
  const sessionExpiredInPlaceRef = useRef(false);
  const isDevMockSessionRef = useRef(false);
  const isInWorkspaceRef = useRef(false);
  const isLoggingOutRef = useRef(false);
  const sessionVersionRef = useRef(0);

  const updateStatus = useCallback((next: AuthStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const updateSessionExpiredInPlace = useCallback((next: boolean) => {
    sessionExpiredInPlaceRef.current = next;
    setSessionExpiredInPlace(next);
  }, []);

  const setIsInWorkspace = useCallback(
    (active: boolean) => {
      isInWorkspaceRef.current = active;
      setIsInWorkspaceState(active);

      if (!active && statusRef.current === 'unauthenticated' && sessionExpiredInPlaceRef.current) {
        updateSessionExpiredInPlace(false);
        setUser(null);
      }
    },
    [updateSessionExpiredInPlace]
  );

  const handleUnauthorized = useCallback(() => {
    if (isDevMockSessionRef.current || isLoggingOutRef.current) {
      return;
    }

    sessionVersionRef.current += 1;
    removeStoredToken();
    accessTokenRef.current = null;
    setAccessToken(null);
    updateStatus('unauthenticated');

    if (isInWorkspaceRef.current) {
      updateSessionExpiredInPlace(true);
      setSessionNotice('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.');
      return;
    }

    setUser(null);
    updateSessionExpiredInPlace(false);
    setSessionNotice('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }, [updateSessionExpiredInPlace, updateStatus]);

  const handleAccountLocked = useCallback(
    (message: string) => {
      if (isDevMockSessionRef.current) {
        return;
      }

      sessionVersionRef.current += 1;
      removeStoredToken();
      accessTokenRef.current = null;
      setAccessToken(null);
      setUser(null);
      updateStatus('unauthenticated');
      updateSessionExpiredInPlace(false);
      setSessionNotice(message);
    },
    [updateSessionExpiredInPlace, updateStatus]
  );

  const login = useCallback(
    (nextToken: string, nextUser: AuthUser) => {
      sessionVersionRef.current += 1;
      writeStoredToken(nextToken);
      accessTokenRef.current = nextToken;
      isDevMockSessionRef.current = false;
      setAccessToken(nextToken);
      setUser(toAuthUser(nextUser));
      updateStatus('authenticated');
      setSessionNotice(null);
      updateSessionExpiredInPlace(false);
      setIsDevMockSession(false);
    },
    [updateSessionExpiredInPlace, updateStatus]
  );

  const logout = useCallback(async () => {
    sessionVersionRef.current += 1;
    const shouldCallApi = !isDevMockSessionRef.current && Boolean(accessTokenRef.current);

    if (shouldCallApi) {
      isLoggingOutRef.current = true;
      try {
        await httpClient.post('/auth/logout');
      } catch {
        // Logout is best-effort: always clear local session even if server/network fails.
      } finally {
        isLoggingOutRef.current = false;
      }
    }

    removeStoredToken();
    accessTokenRef.current = null;
    isDevMockSessionRef.current = false;
    setAccessToken(null);
    setUser(null);
    updateStatus('unauthenticated');
    updateSessionExpiredInPlace(false);
    setIsDevMockSession(false);
    setSessionNotice(null);
  }, [updateSessionExpiredInPlace, updateStatus]);

  const hydrateUser = useCallback(
    async (token: string, isMounted?: () => boolean) => {
      accessTokenRef.current = token;
      const requestVersion = sessionVersionRef.current;

      try {
        const response = await httpClient.get<AuthUser>('/users/me');
        if (
          (isMounted && !isMounted()) ||
          requestVersion !== sessionVersionRef.current ||
          isDevMockSessionRef.current
        ) {
          return;
        }
        setAccessToken(token);
        setUser(toAuthUser(response.data));
        updateStatus('authenticated');
        updateSessionExpiredInPlace(false);
      } catch (err: unknown) {
        if (
          (isMounted && !isMounted()) ||
          requestVersion !== sessionVersionRef.current ||
          isDevMockSessionRef.current
        ) {
          return;
        }
        if (err instanceof ApiClientError) {
          if (err.status === 401) {
            handleUnauthorized();
            return;
          }
          if (err.status === 403 && err.message.startsWith('Account is locked')) {
            handleAccountLocked(err.message);
            return;
          }
        }
        // Keep stored token intact on network or transient errors so user can retry when backend recovers.
        updateStatus('unauthenticated');
      }
    },
    [handleAccountLocked, handleUnauthorized, updateSessionExpiredInPlace, updateStatus]
  );

  const refreshUser = useCallback(async () => {
    if (isDevMockSessionRef.current) {
      return;
    }

    const token = accessTokenRef.current ?? readStoredToken();
    if (!token) {
      updateStatus('unauthenticated');
      setUser(null);
      return;
    }

    await hydrateUser(token);
  }, [hydrateUser, updateStatus]);

  const hasRole = useCallback(
    (roles: UserRole[]) => Boolean(user && roles.includes(user.role)),
    [user]
  );

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const setDevMockRole = useCallback(
    (role: DevMockRole) => {
      if (!import.meta.env.DEV) {
        return;
      }

      sessionVersionRef.current += 1;
      // Never touch localStorage or expose a fake Bearer token in dev mock mode.
      accessTokenRef.current = null;
      isDevMockSessionRef.current = true;
      setAccessToken(null);
      setIsDevMockSession(true);
      updateSessionExpiredInPlace(false);
      setSessionNotice(null);

      if (role === 'GUEST') {
        setUser(null);
        updateStatus('unauthenticated');
        return;
      }

      setUser(DEV_MOCK_USERS[role]);
      updateStatus('authenticated');
    },
    [updateSessionExpiredInPlace, updateStatus]
  );

  useEffect(() => {
    let mounted = true;

    const unregister = registerAuthHandlers({
      getAccessToken: () => (isDevMockSessionRef.current ? null : accessTokenRef.current),
      onUnauthorized: () => {
        handleUnauthorized();
      },
      onAccountLocked: (message) => {
        handleAccountLocked(message);
      },
    });

    const bootToken = accessTokenRef.current;
    if (bootToken && !isDevMockSessionRef.current) {
      void hydrateUser(bootToken, () => mounted);
    }

    return () => {
      mounted = false;
      unregister();
    };
  }, [handleAccountLocked, handleUnauthorized, hydrateUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      user,
      status,
      sessionNotice,
      sessionExpiredInPlace,
      isDevMockSession,
      isInWorkspace,
      setIsInWorkspace,
      login,
      logout,
      refreshUser,
      hasRole,
      clearSessionNotice,
      setDevMockRole,
    }),
    [
      accessToken,
      user,
      status,
      sessionNotice,
      sessionExpiredInPlace,
      isDevMockSession,
      isInWorkspace,
      setIsInWorkspace,
      login,
      logout,
      refreshUser,
      hasRole,
      clearSessionNotice,
      setDevMockRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Returns the active {@link AuthContextValue} from {@link AuthProvider}.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
