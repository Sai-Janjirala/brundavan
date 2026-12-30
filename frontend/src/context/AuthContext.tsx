import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ApiError,
  getStoredToken,
  isAbortError,
  readStoredUser,
  setStoredToken,
  writeStoredUser,
} from '../lib/api';
import { authService } from '../services/auth.service';
import type { AuthPayload, LoginInput, OtpVerifyInput, RegisterInput, User } from '../types';

export function hasAdminAccess(user: User | null) {
  return user?.role === 'admin' && user.isAdmin !== false;
}

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  initializing: boolean;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  loginWithGoogle: (idToken: string) => Promise<User>;
  verifyOtp: (input: OtpVerifyInput) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<User | null>(() =>
    getStoredToken() ? readStoredUser<User>() : null,
  );
  const [initializing, setInitializing] = useState<boolean>(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    setStoredToken(null);
    writeStoredUser(null);
    setToken(null);
    setUser(null);
  }, []);

  const applySession = useCallback((payload: AuthPayload): User => {
    setStoredToken(payload.token);
    writeStoredUser(payload.user);
    setToken(payload.token);
    setUser(payload.user);
    return payload.user;
  }, []);

  useEffect(() => {
    const onUnauthorized = () => clearSession();
    window.addEventListener('bf-unauthorized', onUnauthorized);
    return () => window.removeEventListener('bf-unauthorized', onUnauthorized);
  }, [clearSession]);

  useEffect(() => {
    if (!token) {
      setInitializing(false);
      return undefined;
    }
    let cancelled = false;
    setInitializing(true);
    authService
      .me()
      .then((freshUser) => {
        if (cancelled) return;
        setUser(freshUser);
        writeStoredUser(freshUser);
      })
      .catch((error: unknown) => {
        if (cancelled || isAbortError(error)) return;
        if (error instanceof ApiError && error.status === 401) clearSession();
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, clearSession]);

  const login = useCallback(
    async (input: LoginInput) => applySession(await authService.login(input)),
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterInput) => applySession(await authService.register(input)),
    [applySession],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string) => applySession(await authService.googleLogin(idToken)),
    [applySession],
  );

  const verifyOtp = useCallback(
    async (input: OtpVerifyInput) => applySession(await authService.verifyOtp(input)),
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Local sign-out should always succeed even if the API is unreachable.
    }
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    if (!getStoredToken()) return null;
    try {
      const freshUser = await authService.me();
      setUser(freshUser);
      writeStoredUser(freshUser);
      return freshUser;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) clearSession();
      throw error;
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      initializing,
      login,
      register,
      loginWithGoogle,
      verifyOtp,
      logout,
      refreshUser,
    }),
    [user, initializing, login, register, loginWithGoogle, verifyOtp, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
