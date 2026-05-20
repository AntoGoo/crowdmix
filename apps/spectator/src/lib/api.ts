const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export async function api<T = unknown>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export const API_URL = API;
