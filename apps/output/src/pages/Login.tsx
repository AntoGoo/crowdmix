import { useState } from 'react';
import { api, setToken } from '../lib/api.js';

interface Props {
  onLoggedIn: () => void;
}

export function LoginPage({ onLoggedIn }: Props) {
  const [email, setEmail] = useState('admin@crowdmix.live');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const r = await api<{ token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(r.token);
      onLoggedIn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <h1 className="text-3xl font-bold text-center">CROWD:MIX <span className="text-amber-400">Output</span></h1>
        <p className="text-center text-sm text-neutral-400">Régie audio — sortie sono</p>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full rounded-lg bg-neutral-900 border border-neutral-800 px-3 py-2" />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full rounded-lg bg-neutral-900 border border-neutral-800 px-3 py-2" />
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button disabled={loading} className="w-full rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-neutral-700 py-2 font-semibold text-neutral-950">
          {loading ? '…' : 'Connexion'}
        </button>
      </form>
    </div>
  );
}
