export enum StemCategory {
  BASS = 'bass',
  DRUMS = 'drums',
  HIHAT = 'hihat',
  SYNTH = 'synth',
  SAMPLE = 'sample',
}

export enum VotePhase {
  WAITING = 'waiting',
  VOTING = 'voting',
  COUNTDOWN = 'countdown',
  PLAYING = 'playing',
}

export interface SessionConfig {
  id: string;
  name: string;
  bpm: number;
  totalBars: number;
  beatsPerBar: number;
  voteDuration: number;
  currentPhase: VotePhase;
  createdAt: string;
}

export interface Stem {
  id: string;
  sessionId: string;
  category: StemCategory;
  name: string;
  filename: string;
  filepath: string;
  duration: number | null;
  bpm?: number | null;
  createdAt: string;
}

export interface VoteResult {
  stemId: string;
  category: StemCategory;
  votes: number;
  percentage: number;
}

export interface Round {
  id: string;
  sessionId: string;
  roundNumber: number;
  phase: VotePhase;
  startedAt: string;
  endedAt: string | null;
}

// ─── Socket.io payloads ───────────────────────────────────────────
export interface VoteCastPayload {
  sessionId: string;
  visitorId: string;
  category: StemCategory;
  stemId: string;
}

export interface VoteUpdatePayload {
  sessionId: string;
  round: number;
  results: VoteResult[];
}

export interface PhaseChangePayload {
  sessionId: string;
  phase: VotePhase;
  round: number;
  endsAt?: string;
  winningStemIds?: string[];
  countdownBeats?: number;
}

export interface SessionConfigPayload {
  sessionId: string;
  bpm: number;
  totalBars: number;
  beatsPerBar: number;
  voteDuration: number;
}

export interface SpectatorCountPayload {
  sessionId: string;
  count: number;
}

export interface StemsPreloadPayload {
  sessionId: string;
  stemIds: string[];
}
