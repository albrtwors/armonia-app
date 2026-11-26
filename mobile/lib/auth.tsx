import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { deleteToken, get, getToken, patch, post, setToken } from '@/lib/api';
import type { User } from '@/lib/types';

type AuthResult = { user: User };
type LoginInput = { email: string; password: string };
type RegisterInput = { name: string; email: string; password: string };
export type AvatarAsset = { uri: string; name: string; type: string };

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<User | null>;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (name: string) => Promise<User>;
  uploadAvatar: (asset: AvatarAsset) => Promise<User>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await get<AuthResult>('/auth/me');
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (input: LoginInput) => {
    const data = await post<AuthResult & { token?: string }>('/auth/login', input);
    if (data.token) await setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    await post<AuthResult>('/auth/register', input);
    return login({ email: input.email, password: input.password });
  }, [login]);

  const logout = useCallback(async () => {
    try {
      await post('/auth/logout');
    } finally {
      await deleteToken();
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (name: string) => {
    const data = await patch<AuthResult>('/users/me', { name });
    setUser(data.user);
    return data.user;
  }, []);

  const uploadAvatar = useCallback(async (asset: AvatarAsset) => {
    const form = new FormData();
    form.append('avatar', asset as unknown as string);
    const data = await post<AuthResult>('/users/me/avatar', form);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, refresh, login, register, logout, updateProfile, uploadAvatar }),
    [user, loading, refresh, login, register, logout, updateProfile, uploadAvatar],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}
