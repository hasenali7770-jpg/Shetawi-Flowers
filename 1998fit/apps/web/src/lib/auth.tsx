import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, setAccessToken, type MeResponse, type VerifyResponse } from './api';

interface AuthState {
  session: MeResponse | null;
  signIn: (target: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<MeResponse | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);

  const signIn = useCallback(async (target: string, code: string) => {
    const r = await api<VerifyResponse>('/auth/otp/verify', { method: 'POST', json: { target, code, deviceName: 'web' } });
    setAccessToken(r.accessToken);
    setRefreshToken(r.refreshToken);
    setSession({ user: r.user, memberships: r.memberships });
  }, []);

  const signOut = useCallback(async () => {
    if (refreshToken) await api('/auth/logout', { method: 'POST', json: { refreshToken } }).catch(() => undefined);
    setAccessToken(null);
    setRefreshToken(null);
    setSession(null);
  }, [refreshToken]);

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
