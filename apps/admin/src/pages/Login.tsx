import { useState } from 'react';
import { useAuth } from '../lib/auth.js';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@crowdmix.live');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-center">CROWD:MIX Admin</h1>
        <label className="block">
          <span className="text-sm text-neutral-400">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="username"
            className="mt-1 w-full rounded-lg bg-neutral-900 border border-neutral-800 px-3 py-2 focus:border-fuchsia-500 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-sm text-neutral-400">Mot de passe</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg bg-neutral-900 border border-neutral-800 px-3 py-2 focus:border-fuchsia-500 focus:outline-none"
          />
        </label>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button
          disabled={loading}
          className="w-full rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:bg-neutral-700 py-2 font-semibold transition"
        >
          {loading ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </div>
  );
}
