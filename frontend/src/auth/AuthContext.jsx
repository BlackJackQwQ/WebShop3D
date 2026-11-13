import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/client';

const AuthContext = createContext({
  user: null,
  ready: false,
  login: async () => {},
  register: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await authApi.me();
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    authApi
      .me()
      .then(data => active && setUser(data.user))
      .catch(() => active && setUser(null))
      .finally(() => active && setReady(true));

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload) => {
    const data = await authApi.login(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const updateUsername = useCallback(async (payload) => {
    await authApi.updateUsername(payload);
    await refresh();
  }, [refresh]);

  const updatePassword = useCallback(async ({ currentPassword, newPassword, confirmPassword } = {}) => {
    await authApi.updatePassword({
      current_password: currentPassword ?? '',
      password: newPassword ?? '',
      confirm: confirmPassword ?? newPassword ?? '',
    });
    await refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ user, ready, login, register, logout, refresh, updateUsername, updatePassword }),
    [user, ready, login, register, logout, refresh, updateUsername, updatePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
