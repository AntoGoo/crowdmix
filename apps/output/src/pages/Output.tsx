import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CATEGORIES,
  SOCKET_EVENTS,
  VotePhase,
  type PhaseChangePayload,
  type SessionConfig,
  type Stem,
  type StemsPreloadPayload,
} from '@crowdmix/shared';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { AudioEngine } from '../audio/AudioEngine.js';

export function OutputPage() {
  const { id } = useParams<{ id: string }>();
  const engineRef = useRef<AudioEngine>(new AudioEngine());
  const [audioReady, setAudioReady] = useState(false);
  const [session, setSession] = useState<SessionConfig | null>(null);
  const [stems, setStems] = useState<Stem[]>([]);
  const [phase, setPhase] = useState<VotePhase>(VotePhase.WAITING);
  const [winnerIds, setWinnerIds] = useState<string[]>([]);
  const [masterGain, setMasterGain] = useState(0.8);
  const [meterLevels, setMeterLevels] = useState<Map<string, number>>(new Map());
  const [preloading, setPreloading] = useState(false);

  const byId = useMemo(() => new Map(stems.map((s) => [s.id, s])), [stems]);

  async function unlockAudio() {
    await engineRef.current.init();
    engineRef.current.setMasterGain(masterGain);
    setAudioReady(true);
  }

  useEffect(() => {
    if (!id) return;
    void Promise.all([
      api<SessionConfig>(`/api/sessions/${id}`).then(setSession).catch(() => null),
      api<Stem[]>(`/api/stems/${id}`).then(setStems).catch(() => []),
    ]);
  }, [id]);

  useEffect(() => {
    const off = engineRef.current.onMeter(setMeterLevels);
    return off;
  }, []);

  useEffect(() => {
    if (!id) return;
    const s = getSocket();
    s.emit(SOCKET_EVENTS.SESSION_JOIN, id);

    const onPreload = async (p: StemsPreloadPayload) => {
      if (p.sessionId !== id) return;
      setPreloading(true);
      await engineRef.current.preloadStems(p.stemIds);
      setPreloading(false);
    };
    const onPhase = (p: PhaseChangePayload) => {
      if (p.sessionId !== id) return;
      setPhase(p.phase);
      if (p.phase === VotePhase.PLAYING && p.winningStemIds && session) {
        setWinnerIds(p.winningStemIds);
        engineRef.current.play(p.winningStemIds, {
          bpm: session.bpm,
          totalBars: session.totalBars,
          beatsPerBar: session.beatsPerBar,
        });
      } else if (p.phase !== VotePhase.PLAYING) {
        engineRef.current.stop();
      }
    };

    s.on(SOCKET_EVENTS.STEMS_PRELOAD, onPreload);
    s.on(SOCKET_EVENTS.PHASE_CHANGE, onPhase);
    return () => {
      s.emit(SOCKET_EVENTS.SESSION_LEAVE, id);
      s.off(SOCKET_EVENTS.STEMS_PRELOAD, onPreload);
      s.off(SOCKET_EVENTS.PHASE_CHANGE, onPhase);
    };
  }, [id, session?.bpm, session?.totalBars, session?.beatsPerBar]);

  if (!audioReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-3xl font-bold">CROWD:MIX <span className="text-amber-400">Output</span></h1>
        <p className="text-neutral-400 max-w-md">
          Clique pour autoriser le moteur audio. Les navigateurs imposent une interaction utilisateur avant de lancer AudioContext.
        </p>
        <button onClick={unlockAudio} className="rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 px-6 py-3 font-bold">
          ▶ Démarrer la régie
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 max-w-5xl mx-auto space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">RÉGIE <span className="text-amber-400">{session?.name ?? '—'}</span></h1>
          <div className="text-xs text-neutral-400">
            Phase: <span className="text-amber-300 font-semibold">{phase}</span>
            {preloading && <span className="ml-2 text-fuchsia-300">(préchargement…)</span>}
          </div>
        </div>
        <label className="flex items-center gap-3">
          <span className="text-xs text-neutral-400">Master ({(masterGain * 100).toFixed(0)}%)</span>
          <input
            type="range" min={0} max={120} value={masterGain * 100}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              setMasterGain(v);
              engineRef.current.setMasterGain(v);
            }}
            className="w-48"
          />
        </label>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {CATEGORIES.map((cat) => {
          const winnerId = winnerIds.find((wid) => byId.get(wid)?.category === cat.id);
          const stem = winnerId ? byId.get(winnerId) : null;
          const lvl = winnerId ? meterLevels.get(winnerId) ?? 0 : 0;
          return (
            <div key={cat.id} className="rounded-2xl bg-neutral-900 border border-neutral-800 p-4">
              <div className="text-xs uppercase tracking-wider" style={{ color: cat.color }}>
                {cat.icon} {cat.label}
              </div>
              <div className="mt-2 text-sm font-semibold truncate">{stem?.name ?? '—'}</div>
              <div className="mt-4 h-32 flex items-end gap-1">
                {Array.from({ length: 16 }).map((_, i) => {
                  const threshold = (i + 1) / 16;
                  const lit = lvl > threshold * 0.5;
                  return (
                    <span
                      key={i}
                      className="flex-1 rounded-sm transition"
                      style={{
                        height: `${(i + 1) * 6}%`,
                        background: lit ? cat.color : '#262626',
                        opacity: lit ? 1 : 0.4,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
