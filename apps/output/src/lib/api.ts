const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

function token(): string | null {
  return localStorage.getItem('crowdmix:token');
}

export function setToken(t: string | null) {
  if (t) localStorage.setItem('crowdmix:token', t);
  else localStorage.removeItem('crowdmix:token');
}

export async function api<T = unknown>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string> | undefined),
  };
  const t = token();
  if (t) headers.Authorization = `Bearer ${t}`;
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  if (!res.ok) {
    let msg = `${res.status}`;
    try { const body = await res.json(); if (body?.error) msg = typeof body.error === 'string' ? body.error : JSON.stringify(body.error); } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export const API_URL = API;
