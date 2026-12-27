import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking
  useEffect(() => {
    api('/auth/me').then((d) => setUser(d.user), () => setUser(null));
    const out = () => setUser(null);
    window.addEventListener('signed-out', out);
    return () => window.removeEventListener('signed-out', out);
  }, []);
  const value = useMemo(() => ({
    user, setUser,
    login: async (b) => setUser((await api('/auth/login', { method: 'POST', body: b })).user),
    register: async (b) => setUser((await api('/auth/register', { method: 'POST', body: b })).user),
    logout: async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); },
  }), [user]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
