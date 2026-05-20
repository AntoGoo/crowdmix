import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CATEGORIES,
  SOCKET_EVENTS,
  StemCategory,
  VotePhase,
  type PhaseChangePayload,
  type SessionConfig,
  type SpectatorCountPayload,
  type Stem,
  type VoteCastPayload,
  type VoteResult,
  type VoteUpdatePayload,
} from '@crowdmix/shared';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { getVisitorId } from '../lib/fingerprint.js';

function vibrate(pattern: number | number[]) {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}

export function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<SessionConfig | null>(null);
  const [stems, setStems] = useState<Stem[]>([]);
  const [phase, setPhase] = useState<VotePhase>(VotePhase.WAITING);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [results, setResults] = useState<VoteResult[]>([]);
  const [winnerIds, setWinnerIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<Record<StemCategory, string | null>>({
    bass: null, drums: null, hihat: null, synth: null, sample: null,
  } as Record<StemCategory, string | null>);
  const [visitorId, setVisitorId] = useState<string>('');
  const [spectatorCount, setSpectatorCount] = useState(0);

  useEffect(() => {
    void getVisitorId().then(setVisitorId);
  }, []);

  useEffect(() => {
    if (!id) return;
    void Promise.all([
      api<SessionConfig>(`/api/sessions/${id}`).then(setSession).catch(() => null),
      api<Stem[]>(`/api/stems/${id}`).then(setStems).catch(() => []),
    ]);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const s = getSocket();
    s.emit(SOCKET_EVENTS.SESSION_JOIN, id);

    const onPhase = (p: PhaseChangePayload) => {
      if (p.sessionId !== id) return;
      setPhase(p.phase);
      setEndsAt(p.endsAt ? new Date(p.endsAt).getTime() : null);
      setWinnerIds(p.winningStemIds ?? []);
      if (p.phase === VotePhase.VOTING) {
        setResults([]);
        setSelected({ bass: null, drums: null, hihat: null, synth: null, sample: null } as Record<StemCategory, string | null>);
      }
      if (p.phase === VotePhase.COUNTDOWN) vibrate([60, 40, 60]);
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

  useEffect(() => {
    if (!endsAt) return;
    const i = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(i);
  }, [endsAt]);

  function cast(category: StemCategory, stemId: string) {
    if (!id || !visitorId) return;
    setSelected((prev) => ({ ...prev, [category]: stemId }));
    vibrate(30);
    const payload: VoteCastPayload = { sessionId: id, visitorId, category, stemId };
    getSocket().emit(SOCKET_EVENTS.VOTE_CAST, payload);
  }

  const remaining = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const winnerById = useMemo(() => new Map(stems.map((s) => [s.id, s])), [stems]);

  if (!session) {
    return <div className="min-h-screen flex items-center justify-center text-neutral-400">Chargement…</div>;
  }

  // ── COUNTDOWN ──
  if (phase === VotePhase.COUNTDOWN) {
    const beatMs = (60 * 1000) / session.bpm;
    const remMs = endsAt ? Math.max(0, endsAt - now) : 0;
    const beatsLeft = Math.max(1, Math.ceil(remMs / beatMs));
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-fuchsia-900 text-white">
        <div className="text-[40vmin] font-black leading-none animate-pulse">{beatsLeft}</div>
      </div>
    );
  }

  // ── PLAYING ──
  if (phase === VotePhase.PLAYING) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-neutral-950 to-fuchsia-950/40">
        <h1 className="text-2xl font-bold mb-6">▶ NOW PLAYING</h1>
        <div className="space-y-3 w-full max-w-md">
          {winnerIds.map((sid) => {
            const stem = winnerById.get(sid);
            if (!stem) return null;
            const cat = CATEGORIES.find((c) => c.id === stem.category);
            return (
              <div key={sid} className="rounded-xl p-3 bg-neutral-900 border-l-4" style={{ borderColor: cat?.color }}>
                <div className="text-xs uppercase tracking-wider" style={{ color: cat?.color }}>{cat?.label}</div>
                <div className="font-semibold">{stem.name}</div>
              </div>
            );
          })}
        </div>
        <div className="mt-8 flex gap-1">
          {Array.from({ length: 40 }).map((_, i) => (
            <span
              key={i}
              className="inline-block w-1.5 rounded-full bg-fuchsia-400"
              style={{ height: `${10 + Math.abs(Math.sin((now / 100) + i)) * 30}px`, transition: 'height 0.1s' }}
            />
          ))}
        </div>
      </div>
    );
  }

  // ── WAITING ──
  if (phase === VotePhase.WAITING) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4 text-center">
        <h1 className="text-2xl font-bold">{session.name}</h1>
        <p className="text-neutral-400">En attente du démarrage…</p>
        <div className="text-sm text-neutral-500">👥 {spectatorCount} connectés</div>
        <div className="flex gap-1 mt-4">
          {[0, 1, 2].map((i) => (
            <span key={i} className="w-3 h-3 rounded-full bg-fuchsia-500 animate-pulse" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </div>
    );
  }

  // ── VOTING ──
  return (
    <div className="min-h-screen p-4 pb-32">
      <header className="sticky top-0 -mx-4 px-4 py-3 bg-neutral-950/90 backdrop-blur flex items-center justify-between mb-4 border-b border-neutral-900">
        <div>
          <div className="text-xs text-neutral-500">VOTE EN COURS</div>
          <div className="text-sm">👥 {spectatorCount}</div>
        </div>
        <div className="text-4xl font-black tabular-nums text-fuchsia-300">{remaining}s</div>
      </header>
      <div className="h-1 rounded-full bg-neutral-900 overflow-hidden mb-4">
        <div
          className="h-full bg-fuchsia-500 transition-all"
          style={{
            width: endsAt ? `${Math.max(0, Math.min(100, ((endsAt - now) / (session.voteDuration * 1000)) * 100))}%` : '100%',
          }}
        />
      </div>

      <div className="space-y-6">
        {CATEGORIES.map((cat) => {
          const list = stems.filter((s) => s.category === cat.id);
          return (
            <section key={cat.id}>
              <h2 className="font-bold mb-2 flex items-center gap-2" style={{ color: cat.color }}>
                <span>{cat.icon}</span>{cat.label}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {list.map((stem) => {
                  const r = results.find((x) => x.stemId === stem.id);
                  const isSelected = selected[cat.id] === stem.id;
                  return (
                    <button
                      key={stem.id}
                      onClick={() => cast(cat.id as StemCategory, stem.id)}
                      className="relative rounded-xl p-3 text-left border transition active:scale-95"
                      style={{
                        borderColor: isSelected ? cat.color : 'transparent',
                        background: isSelected ? `${cat.color}22` : '#171717',
                      }}
                    >
                      <div className="text-sm font-semibold truncate">{stem.name}</div>
                      <div className="text-xs text-neutral-500">{r?.percentage ?? 0}%</div>
                      <div className="absolute left-0 bottom-0 h-1 rounded-b-xl" style={{ width: `${r?.percentage ?? 0}%`, backgroundColor: cat.color }} />
                    </button>
                  );
                })}
                {list.length === 0 && <p className="col-span-2 text-xs text-neutral-500">—</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
