import { useRef, useState } from 'react';
import { api, API_URL } from '../lib/api.js';
import type { Stem } from '@crowdmix/shared';

interface Props {
  stem: Stem;
  color: string;
  onChanged: () => void;
}

export function StemCard({ stem, color, onChanged }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);

  function toggle() {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      void a.play();
      setPlaying(true);
    } else {
      a.pause();
      setPlaying(false);
    }
  }

  async function remove() {
    if (!confirm(`Supprimer "${stem.name}" ?`)) return;
    setBusy(true);
    try {
      await api(`/api/stems/${stem.id}`, { method: 'DELETE' });
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="rounded-xl border border-neutral-800 bg-neutral-900 p-3 flex items-center gap-3"
      style={{ borderLeft: `4px solid ${color}` }}
    >
      <button
        onClick={toggle}
        className="w-9 h-9 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center"
        aria-label="Play"
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{stem.name}</div>
        <div className="text-xs text-neutral-500 flex gap-3 mt-0.5">
          {stem.duration != null && <span>{stem.duration.toFixed(1)}s</span>}
          {stem.bpm != null && (
            <span className="px-1.5 py-0.5 rounded bg-neutral-800 text-fuchsia-300">{Math.round(stem.bpm)} BPM</span>
          )}
        </div>
      </div>
      <button
        onClick={remove}
        disabled={busy}
        className="text-red-400 hover:text-red-300 text-sm px-2"
        aria-label="Delete"
      >
        ✕
      </button>
      <audio ref={audioRef} src={`${API_URL}/api/stems/${stem.id}/file`} onEnded={() => setPlaying(false)} preload="none" />
    </div>
  );
}
