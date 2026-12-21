import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';
import { disconnectSocket } from '../services/socket';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const token = localStorage.getItem('skillswap_token');
    if (!token) { setLoading(false); return; }
    authApi.me().then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem('skillswap_token'))
      .finally(() => setLoading(false));
  }, []);
  const persist = (data) => {
    localStorage.setItem('skillswap_token', data.token);
    setUser(data.user);
    return data.user;
  };
  const login = async (payload) => persist(await authApi.login(payload));
  const register = async (payload) => persist(await authApi.register(payload));
  const logout = () => { disconnectSocket(); localStorage.removeItem('skillswap_token'); setUser(null); };
  const refreshUser = async () => { const d = await authApi.me(); setUser(d.user); return d.user; };
  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);

// Landing page per account role (legacy users without a role are students).
export const homeForRole = (role) =>
  role === 'organisation' ? '/organisation' : role === 'admin' ? '/admin' : '/dashboard';
