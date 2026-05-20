import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import {
  CATEGORIES,
  SOCKET_EVENTS,
  type SessionConfig,
  type Stem,
  type VoteResult,
  type SpectatorCountPayload,
  type VoteUpdatePayload,
  type PhaseChangePayload,
  StemCategory,
} from '@crowdmix/shared';
import { StemUploader } from '../components/StemUploader.js';
import { StemCard } from '../components/StemCard.js';
import { QrDialog } from '../components/QrDialog.js';

const SPECTATOR_URL = import.meta.env.VITE_SPECTATOR_URL ?? 'http://localhost:4174';

export function SessionViewPage() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<SessionConfig | null>(null);
  const [stems, setStems] = useState<Stem[]>([]);
  const [results, setResults] = useState<VoteResult[]>([]);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [showQr, setShowQr] = useState(false);
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    if (!id) return;
    const [s, st] = await Promise.all([
      api<SessionConfig>(`/api/sessions/${id}`),
      api<Stem[]>(`/api/stems/${id}`),
    ]);
    setSession(s);
    setStems(st);
  }

  useEffect(() => {
    void loadAll();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const s = getSocket();
    s.emit(SOCKET_EVENTS.SESSION_JOIN, id);

    const onPhase = (p: PhaseChangePayload) => {
      if (p.sessionId === id) {
        setSession((prev) => (prev ? { ...prev, currentPhase: p.phase } : prev));
        if (p.phase === 'voting') setResults([]);
      }
    };
    const onVote = (p: VoteUpdatePayload) => {
      if (p.sessionId === id) setResults(p.results);
    };
    const onCount = (p: SpectatorCountPayload) => {
      if (p.sessionId === id) setSpectatorCount(p.count);
    };

    s.on(SOCKET_EVENTS.PHASE_CHANGE, onPhase);
    s.on(SOCKET_EVENTS.VOTE_UPDATE, onVote);
    s.on(SOCKET_EVENTS.SPECTATOR_COUNT, onCount);
    return () => {
      s.emit(SOCKET_EVENTS.SESSION_LEAVE, id);
      s.off(SOCKET_EVENTS.PHASE_CHANGE, onPhase);
      s.off(SOCKET_EVENTS.VOTE_UPDATE, onVote);
      s.off(SOCKET_EVENTS.SPECTATOR_COUNT, onCount);
    };
  }, [id]);

  async function startVote() {
    if (!id) return;
    setBusy(true);
    try {
      await api(`/api/sessions/${id}/start-vote`, { method: 'POST' });
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!id) return;
    setBusy(true);
    try {
      await api(`/api/sessions/${id}/stop`, { method: 'POST' });
    } finally {
      setBusy(false);
    }
  }

  async function patchSession(patch: Partial<SessionConfig>) {
    if (!id || !session) return;
    setSession({ ...session, ...patch });
    await api(`/api/sessions/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  }

  if (!session) return <div className="p-8 text-neutral-400">Chargement…</div>;

  const publicUrl = `${SPECTATOR_URL.replace(/\/$/, '')}/session/${session.id}`;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link to="/" className="text-neutral-400 hover:text-white text-sm">← Sessions</Link>
          <h1 className="text-2xl font-bold mt-1">{session.name}</h1>
          <div className="text-xs text-neutral-400 flex gap-3 mt-1">
            <span>Phase: <span className="text-fuchsia-300 font-semibold">{session.currentPhase}</span></span>
            <span>👥 {spectatorCount} spectateurs</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowQr(true)} className="rounded-lg bg-neutral-800 hover:bg-neutral-700 px-4 py-2">QR code</button>
          <button onClick={startVote} disabled={busy} className="rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:bg-neutral-700 px-4 py-2 font-semibold">Lancer / Round suivant</button>
          <button onClick={stop} disabled={busy} className="rounded-lg bg-red-900/40 hover:bg-red-900/60 px-4 py-2 text-red-200">Stop</button>
        </div>
      </div>

      {/* Session config */}
      <div className="rounded-2xl bg-neutral-900 border border-neutral-800 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="block">
          <span className="text-xs text-neutral-400">BPM ({session.bpm})</span>
          <input type="range" min={60} max={200} value={session.bpm} onChange={(e) => patchSession({ bpm: +e.target.value })} className="mt-2 w-full" />
        </label>
        <label className="block">
          <span className="text-xs text-neutral-400">Bars ({session.totalBars})</span>
          <input type="range" min={4} max={64} value={session.totalBars} onChange={(e) => patchSession({ totalBars: +e.target.value })} className="mt-2 w-full" />
        </label>
        <label className="block">
          <span className="text-xs text-neutral-400">Vote ({session.voteDuration}s)</span>
          <input type="range" min={10} max={120} value={session.voteDuration} onChange={(e) => patchSession({ voteDuration: +e.target.value })} className="mt-2 w-full" />
        </label>
      </div>

      {/* Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {CATEGORIES.map((cat) => {
          const catStems = stems.filter((s) => s.category === cat.id);
          return (
            <section key={cat.id} className="rounded-2xl bg-neutral-900 border border-neutral-800 p-4 space-y-3">
              <header className="flex items-center justify-between">
                <h2 className="font-bold text-lg flex items-center gap-2" style={{ color: cat.color }}>
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </h2>
                <span className="text-xs text-neutral-500">{catStems.length}</span>
              </header>
              <StemUploader sessionId={session.id} category={cat.id as StemCategory} onUploaded={loadAll} />
              <div className="space-y-2">
                {catStems.map((s) => {
                  const result = results.find((r) => r.stemId === s.id);
                  return (
                    <div key={s.id} className="space-y-1">
                      <StemCard stem={s} color={cat.color} onChanged={loadAll} />
                      {result && (
                        <div className="ml-2 mr-2 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                          <div
                            className="h-full transition-all"
                            style={{ width: `${result.percentage}%`, backgroundColor: cat.color }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                {catStems.length === 0 && <p className="text-xs text-neutral-500 italic">Aucun stem</p>}
              </div>
            </section>
          );
        })}
      </div>

      {showQr && <QrDialog url={publicUrl} onClose={() => setShowQr(false)} />}
    </div>
  );
}
