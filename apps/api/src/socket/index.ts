import type { Server, Socket } from 'socket.io';
import { eq, and } from 'drizzle-orm';
import {
  SOCKET_EVENTS,
  type SpectatorCountPayload,
  type VoteCastPayload,
  type VoteUpdatePayload,
} from '@crowdmix/shared';
import { db, schema } from '../db/index.js';
import { castVote, getResults } from './vote-tally.js';

export function registerSocketHandlers(io: Server) {
  io.on('connection', (socket) => {
    let joinedSession: string | null = null;

    socket.on(SOCKET_EVENTS.SESSION_JOIN, (sessionId: string) => {
      if (typeof sessionId !== 'string') return;
      if (joinedSession) socket.leave(`session:${joinedSession}`);
      socket.join(`session:${sessionId}`);
      joinedSession = sessionId;
      broadcastSpectatorCount(io, sessionId);
    });

    socket.on(SOCKET_EVENTS.SESSION_LEAVE, (sessionId: string) => {
      socket.leave(`session:${sessionId}`);
      if (joinedSession === sessionId) joinedSession = null;
      broadcastSpectatorCount(io, sessionId);
    });

    socket.on(SOCKET_EVENTS.VOTE_CAST, async (payload: VoteCastPayload) => {
      try {
        if (!payload?.sessionId || !payload?.visitorId || !payload?.category || !payload?.stemId) return;

        // Active round
        const [session] = await db
          .select()
          .from(schema.sessions)
          .where(eq(schema.sessions.id, payload.sessionId));
        if (!session || session.currentPhase !== 'voting') return;

        const [round] = await db
          .select()
          .from(schema.rounds)
          .where(
            and(
              eq(schema.rounds.sessionId, payload.sessionId),
              eq(schema.rounds.roundNumber, session.currentRound),
            ),
          );
        if (!round) return;

        // Persist (idempotent via unique index — caller may resend after switching)
        // 1. Delete existing vote for same visitor/round/category
        await db
          .delete(schema.votes)
          .where(
            and(
              eq(schema.votes.roundId, round.id),
              eq(schema.votes.visitorId, payload.visitorId),
              eq(schema.votes.category, payload.category as any),
            ),
          );
        // 2. Insert new
        await db.insert(schema.votes).values({
          sessionId: payload.sessionId,
          roundId: round.id,
          visitorId: payload.visitorId,
          stemId: payload.stemId,
          category: payload.category as any,
        });

        // 3. In-memory tally + broadcast
        castVote(payload.sessionId, payload.visitorId, payload.category, payload.stemId);
        const update: VoteUpdatePayload = {
          sessionId: payload.sessionId,
          round: session.currentRound,
          results: getResults(payload.sessionId),
        };
        io.to(`session:${payload.sessionId}`).emit(SOCKET_EVENTS.VOTE_UPDATE, update);
      } catch (err) {
        console.error('[socket] vote:cast error:', err);
      }
    });

    socket.on('disconnect', () => {
      if (joinedSession) broadcastSpectatorCount(io, joinedSession);
    });
  });
}

function broadcastSpectatorCount(io: Server, sessionId: string) {
  const room = io.sockets.adapter.rooms.get(`session:${sessionId}`);
  const count = room?.size ?? 0;
  const payload: SpectatorCountPayload = { sessionId, count };
  io.to(`session:${sessionId}`).emit(SOCKET_EVENTS.SPECTATOR_COUNT, payload);
}
