import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  clearTabSession,
  loadTabSession,
  saveTabSession,
} from '@/services/api/sessionCache';
import type { LoginRequest, User } from '@/types/api';
import { useApi } from './ApiProvider';

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  login: (payload: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const api = useApi();
  const [status, setStatus] = useState<AuthStatus>(() => {
    if (api.getAccessToken()) return 'checking';
    if (loadTabSession(api.mode)) return 'checking';
    return api.mode === 'http' ? 'checking' : 'unauthenticated';
  });
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function bootstrapSession() {
      // 1. Try existing in-memory token or tab-scoped session (preserves route on F5)
      let candidateToken = api.getAccessToken();
      if (!candidateToken) {
        const cached = loadTabSession(api.mode);
        if (cached) {
          candidateToken = cached.accessToken;
          api.setAccessToken(candidateToken);
        }
      }

      if (candidateToken) {
        try {
          const me = await api.getCurrentUser();
          if (!cancelled) {
            setUser(me);
            setStatus('authenticated');
          }
          return;
        } catch {
          api.setAccessToken(null);
          clearTabSession();
        }
      }

      // 2. Fall back to HttpOnly refresh cookie when talking to real backend
      if (api.mode === 'http') {
        try {
          const refreshed = await api.refreshSession();
          saveTabSession(refreshed.accessToken, refreshed.expiresIn, api.mode);
          const me = await api.getCurrentUser();
          if (!cancelled) {
            setUser(me);
            setStatus('authenticated');
          }
          return;
        } catch {
          api.setAccessToken(null);
          clearTabSession();
        }
      }

      if (!cancelled) {
        setUser(null);
        setStatus('unauthenticated');
      }
    }

    if (status === 'checking') {
      void bootstrapSession();
    }

    return () => {
      cancelled = true;
    };
  }, [api, status]);

  const login = useCallback(
    async (payload: LoginRequest) => {
      const authRes = await api.login(payload);
      saveTabSession(authRes.accessToken, authRes.expiresIn, api.mode);
      const me = await api.getCurrentUser();
      setUser(me);
      setStatus('authenticated');
    },
    [api]
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      clearTabSession();
      setUser(null);
      setStatus('unauthenticated');
    }
  }, [api]);

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      const updated = await api.updateCurrentUser({ displayName });
      setUser(updated);
      return updated;
    },
    [api]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      login,
      logout,
      updateDisplayName,
    }),
    [status, user, login, logout, updateDisplayName]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
