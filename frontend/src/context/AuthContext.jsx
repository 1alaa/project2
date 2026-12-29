import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/index.js';
import { setUnauthorizedHandler } from '../api/client.js';
import { TOKEN_STORAGE_KEY } from '../utils/constants.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [initializing, setInitializing] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setSubscription(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const data = await authApi.me();
    setUser(data.user);
    setSubscription(data.subscription || null);
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      if (!token) {
        setInitializing(false);
        return;
      }
      try {
        const data = await authApi.me();
        if (active) {
          setUser(data.user);
          setSubscription(data.subscription || null);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setInitializing(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const login = useCallback(async (identifier, password) => {
    const data = await authApi.login({ identifier, password });
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await authApi.signup(payload);
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on stateless logout
    }
    clearSession();
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        subscription,
        token,
        initializing,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'admin',
        login,
        signup,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
