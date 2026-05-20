import { useEffect, useState } from 'react';
import { api, setToken } from './api.js';

export function useAuth() {
  const [authed, setAuthed] = useState<boolean>(!!localStorage.getItem('crowdmix:token'));

  async function login(email: string, password: string) {
    const res = await api<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    setAuthed(true);
  }

  function logout() {
    setToken(null);
    setAuthed(false);
  }

  useEffect(() => {
    if (!authed) return;
    api('/api/auth/me').catch(() => logout());
  }, [authed]);

  return { authed, login, logout };
}
