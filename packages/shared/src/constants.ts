import { StemCategory } from './types.js';

export const CATEGORIES = [
  { id: StemCategory.BASS,   label: 'Bass',   icon: '◉', color: '#FF3366' },
  { id: StemCategory.DRUMS,  label: 'Drums',  icon: '◈', color: '#00E5FF' },
  { id: StemCategory.HIHAT,  label: 'Hi-Hat', icon: '◇', color: '#EEFF41' },
  { id: StemCategory.SYNTH,  label: 'Synth',  icon: '◆', color: '#D500F9' },
  { id: StemCategory.SAMPLE, label: 'Sample', icon: '▣', color: '#FF9100' },
] as const;

export const DEFAULT_BPM = 128;
export const DEFAULT_BARS = 16;
export const DEFAULT_BEATS_PER_BAR = 4;
export const DEFAULT_VOTE_DURATION = 30; // secondes
export const DEFAULT_COUNTDOWN_BEATS = 4;

export const ALLOWED_AUDIO_EXT = ['.wav', '.mp3'] as const;
export const MAX_UPLOAD_SIZE = 50 * 1024 * 1024; // 50 MB

export const SOCKET_EVENTS = {
  VOTE_CAST: 'vote:cast',
  VOTE_UPDATE: 'vote:update',
  PHASE_CHANGE: 'phase:change',
  SESSION_CONFIG: 'session:config',
  STEMS_PRELOAD: 'stems:preload',
  SESSION_JOIN: 'session:join',
  SESSION_LEAVE: 'session:leave',
  SPECTATOR_COUNT: 'spectator:count',
} as const;
