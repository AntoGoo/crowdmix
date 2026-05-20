import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import type { SessionConfig } from '@crowdmix/shared';
import { DEFAULT_BPM, DEFAULT_BARS, DEFAULT_VOTE_DURATION, DEFAULT_BEATS_PER_BAR } from '@crowdmix/shared';

export function DashboardPage() {
  const [sessions, setSessions] = useState<SessionConfig[]>([]);
  const [name, setName] = useState('');
  const [bpm, setBpm] = useState(DEFAULT_BPM);
  const [bars, setBars] = useState(DEFAULT_BARS);
  const [voteDuration, setVoteDuration] = useState(DEFAULT_VOTE_DURATION);
  const [busy, setBusy] = useState(false);

  async function load() {
    const list = await api<SessionConfig[]>('/api/sessions');
    setSessions(list);
  }
  useEffect(() => {
    void load();
  }, []);

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await api<SessionConfig>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({ name, bpm, totalBars: bars, beatsPerBar: DEFAULT_BEATS_PER_BAR, voteDuration }),
      });
      setName('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm('Supprimer la session ?')) return;
    await api(`/api/sessions/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sessions</h1>
      </header>

      <form onSubmit={createSession} className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <label className="block lg:col-span-2">
          <span className="text-xs text-neutral-400">Nom</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg bg-neutral-950 border border-neutral-800 px-3 py-2"
            placeholder="Ex: Live Paris #3"
          />
        </label>
        <label className="block">
          <span className="text-xs text-neutral-400">BPM ({bpm})</span>
          <input type="range" min={60} max={200} value={bpm} onChange={(e) => setBpm(+e.target.value)} className="mt-2 w-full" />
        </label>
        <label className="block">
          <span className="text-xs text-neutral-400">Bars ({bars})</span>
          <input type="range" min={4} max={64} value={bars} onChange={(e) => setBars(+e.target.value)} className="mt-2 w-full" />
        </label>
        <label className="block">
          <span className="text-xs text-neutral-400">Vote ({voteDuration}s)</span>
          <input type="range" min={10} max={120} value={voteDuration} onChange={(e) => setVoteDuration(+e.target.value)} className="mt-2 w-full" />
        </label>
        <button disabled={busy} className="lg:col-span-5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:bg-neutral-700 py-2 font-semibold">
          Créer une session
        </button>
      </form>

      <ul className="space-y-3">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center justify-between rounded-2xl bg-neutral-900 border border-neutral-800 p-4">
            <div>
              <div className="font-semibold">{s.name}</div>
              <div className="text-xs text-neutral-400">
                {s.bpm} BPM · {s.totalBars} bars · vote {s.voteDuration}s · phase: {s.currentPhase}
              </div>
            </div>
            <div className="flex gap-2">
              <Link to={`/session/${s.id}`} className="rounded-lg bg-neutral-800 hover:bg-neutral-700 px-3 py-1.5 text-sm">
                Ouvrir
              </Link>
              <button onClick={() => remove(s.id)} className="rounded-lg bg-red-900/40 hover:bg-red-900/60 px-3 py-1.5 text-sm text-red-200">
                Supprimer
              </button>
            </div>
          </li>
        ))}
        {sessions.length === 0 && <li className="text-neutral-500 text-sm">Aucune session.</li>}
      </ul>
    </div>
  );
}
