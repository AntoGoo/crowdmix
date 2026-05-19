import type { Server } from 'socket.io';
import type { Request } from 'express';
import { eq } from 'drizzle-orm';
import {
  SOCKET_EVENTS,
  StemCategory,
  VotePhase,
  type PhaseChangePayload,
  type StemsPreloadPayload,
} from '@crowdmix/shared';
import { db, schema } from '../db/index.js';
import { config } from '../config.js';
import { getWinningStemIds, resetSession } from './vote-tally.js';

interface ActiveSession {
  timeout?: NodeJS.Timeout;
  round: number;
}

export class PhaseOrchestrator {
  private active = new Map<string /* sessionId */, ActiveSession>();
  constructor(private readonly io: Server) {}

  /** Lance une session en VOTING (round suivant). */
  async startVote(sessionId: string): Promise<PhaseChangePayload> {
    const [session] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, sessionId));
    if (!session) throw new Error('Session introuvable');

    // Stop any pending phase for this session
    const prev = this.active.get(sessionId);
    if (prev?.timeout) clearTimeout(prev.timeout);

    const round = session.currentRound + 1;
    resetSession(sessionId);
    await db
      .update(schema.sessions)
      .set({ currentPhase: 'voting', currentRound: round })
      .where(eq(schema.sessions.id, sessionId));

    const [roundRow] = await db
      .insert(schema.rounds)
      .values({ sessionId, roundNumber: round, phase: 'voting' })
      .returning();

    const endsAt = new Date(Date.now() + session.voteDuration * 1000).toISOString();
    const payload: PhaseChangePayload = {
      sessionId,
      phase: VotePhase.VOTING,
      round,
      endsAt,
    };
    this.emit(payload);

    const state: ActiveSession = { round };
    state.timeout = setTimeout(
      () => void this.endVote(sessionId, roundRow!.id),
      session.voteDuration * 1000,
    );
    this.active.set(sessionId, state);
    return payload;
  }

  /** Fin du vote → COUNTDOWN puis PLAYING. */
  private async endVote(sessionId: string, roundId: string) {
    const winners = getWinningStemIds(sessionId);
    const winningStemIds: string[] = [];
    for (const id of winners.values()) if (id) winningStemIds.push(id);

    // Préchargement par le client `output`
    const preloadPayload: StemsPreloadPayload = { sessionId, stemIds: winningStemIds };
    this.io.to(`session:${sessionId}`).emit(SOCKET_EVENTS.STEMS_PRELOAD, preloadPayload);

    const [session] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, sessionId));
    if (!session) return;
    const beatMs = (60 * 1000) / session.bpm;
    const countdownBeats = config.countdownBeats;
    const countdownMs = beatMs * countdownBeats;

    await db
      .update(schema.sessions)
      .set({ currentPhase: 'countdown' })
      .where(eq(schema.sessions.id, sessionId));
    await db
      .update(schema.rounds)
      .set({ phase: 'countdown' })
      .where(eq(schema.rounds.id, roundId));

    const state = this.active.get(sessionId)!;
    const countdownPayload: PhaseChangePayload = {
      sessionId,
      phase: VotePhase.COUNTDOWN,
      round: state.round,
      endsAt: new Date(Date.now() + countdownMs).toISOString(),
      winningStemIds,
      countdownBeats,
    };
    this.emit(countdownPayload);

    state.timeout = setTimeout(async () => {
      await db
        .update(schema.sessions)
        .set({ currentPhase: 'playing' })
        .where(eq(schema.sessions.id, sessionId));
      await db
        .update(schema.rounds)
        .set({ phase: 'playing' })
        .where(eq(schema.rounds.id, roundId));

      const playingMs = beatMs * session.beatsPerBar * session.totalBars;
      const playPayload: PhaseChangePayload = {
        sessionId,
        phase: VotePhase.PLAYING,
        round: state.round,
        endsAt: new Date(Date.now() + playingMs).toISOString(),
        winningStemIds,
      };
      this.emit(playPayload);

      state.timeout = setTimeout(async () => {
        await db
          .update(schema.rounds)
          .set({ phase: 'voting', endedAt: new Date() })
          .where(eq(schema.rounds.id, roundId));
        // Loop : relance un VOTING
        void this.startVote(sessionId).catch((err) =>
          console.error('startVote loop error:', err),
        );
      }, playingMs);
    }, countdownMs);
  }

  async stop(sessionId: string) {
    const s = this.active.get(sessionId);
    if (s?.timeout) clearTimeout(s.timeout);
    this.active.delete(sessionId);
    resetSession(sessionId);
    await db
      .update(schema.sessions)
      .set({ currentPhase: 'waiting' })
      .where(eq(schema.sessions.id, sessionId));
    this.emit({
      sessionId,
      phase: VotePhase.WAITING,
      round: 0,
    });
  }

  private emit(payload: PhaseChangePayload) {
    this.io.to(`session:${payload.sessionId}`).emit(SOCKET_EVENTS.PHASE_CHANGE, payload);
  }
}

let _orchestrator: PhaseOrchestrator | null = null;

export function initOrchestrator(io: Server) {
  _orchestrator = new PhaseOrchestrator(io);
  return _orchestrator;
}

export function getOrchestrator(_req?: Request): PhaseOrchestrator | null {
  return _orchestrator;
}
