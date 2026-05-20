import { API_URL } from '../lib/api.js';

export interface ScheduleConfig {
  bpm: number;
  totalBars: number;
  beatsPerBar: number;
}

interface PlayingNode {
  source: AudioBufferSourceNode;
  gain: GainNode;
  analyser: AnalyserNode;
  stemId: string;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private playing: PlayingNode[] = [];
  private listeners = new Set<(level: Map<string, number>) => void>();
  private rafId: number | null = null;

  async init(): Promise<void> {
    if (this.ctx) return;
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterGain.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') {
      try { await this.ctx.resume(); } catch {}
    }
  }

  setMasterGain(value: number) {
    if (this.masterGain) this.masterGain.gain.value = Math.max(0, Math.min(1.5, value));
  }

  getMasterGain(): number {
    return this.masterGain?.gain.value ?? 0;
  }

  async preloadStems(stemIds: string[]): Promise<void> {
    if (!this.ctx) await this.init();
    const ctx = this.ctx!;
    await Promise.all(
      stemIds.map(async (id) => {
        if (this.buffers.has(id)) return;
        try {
          const res = await fetch(`${API_URL}/api/stems/${id}/file`);
          if (!res.ok) throw new Error(`fetch ${id} ${res.status}`);
          const arr = await res.arrayBuffer();
          const buf = await ctx.decodeAudioData(arr);
          this.buffers.set(id, buf);
        } catch (err) {
          console.error('preload error for', id, err);
        }
      }),
    );
  }

  /** Joue les stems simultanément, calés au prochain top serveur. */
  play(stemIds: string[], cfg: ScheduleConfig, startAt?: number): void {
    if (!this.ctx || !this.masterGain) return;
    this.stop();
    const ctx = this.ctx;
    const when = startAt ?? ctx.currentTime + 0.05;
    const beatSec = 60 / cfg.bpm;
    const durationSec = beatSec * cfg.beatsPerBar * cfg.totalBars;

    for (const id of stemIds) {
      const buf = this.buffers.get(id);
      if (!buf) continue;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = buf.duration < durationSec;
      const gain = ctx.createGain();
      gain.gain.value = 1;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(gain).connect(analyser).connect(this.masterGain);
      try {
        src.start(when);
        src.stop(when + durationSec);
      } catch (err) {
        console.error('start error', err);
        continue;
      }
      this.playing.push({ source: src, gain, analyser, stemId: id });
    }
    this.startMetering();
  }

  stop() {
    for (const n of this.playing) {
      try { n.source.stop(0); } catch {}
      try { n.source.disconnect(); } catch {}
      try { n.gain.disconnect(); } catch {}
      try { n.analyser.disconnect(); } catch {}
    }
    this.playing = [];
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  onMeter(cb: (levels: Map<string, number>) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private startMetering() {
    const tick = () => {
      const levels = new Map<string, number>();
      for (const n of this.playing) {
        const buf = new Uint8Array(n.analyser.fftSize);
        n.analyser.getByteTimeDomainData(buf);
        // RMS
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i]! - 128) / 128;
          sum += v * v;
        }
        levels.set(n.stemId, Math.sqrt(sum / buf.length));
      }
      for (const cb of this.listeners) cb(levels);
      this.rafId = requestAnimationFrame(tick);
    };
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(tick);
  }

  get currentTime(): number {
    return this.ctx?.currentTime ?? 0;
  }
}
