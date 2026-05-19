import { Router } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import QRCode from 'qrcode';
import {
  DEFAULT_BPM,
  DEFAULT_BARS,
  DEFAULT_BEATS_PER_BAR,
  DEFAULT_VOTE_DURATION,
} from '@crowdmix/shared';
import { db, schema } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { getOrchestrator } from '../socket/phase-orchestrator.js';

const router = Router();

const createSessionSchema = z.object({
  name: z.string().min(1).max(255),
  bpm: z.number().int().min(40).max(240).default(DEFAULT_BPM),
  totalBars: z.number().int().min(1).max(128).default(DEFAULT_BARS),
  beatsPerBar: z.number().int().min(2).max(8).default(DEFAULT_BEATS_PER_BAR),
  voteDuration: z.number().int().min(3).max(120).default(DEFAULT_VOTE_DURATION),
});

const updateSessionSchema = createSessionSchema.partial();

// GET /api/sessions (public)
router.get('/', async (_req, res) => {
  const rows = await db.select().from(schema.sessions);
  res.json(rows);
});

// GET /api/sessions/:id (public)
router.get('/:id', async (req, res) => {
  const [row] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.id, String(req.params.id)));
  if (!row) return res.status(404).json({ error: 'Session introuvable' });
  res.json(row);
});

// POST /api/sessions (auth)
router.post('/', requireAuth, async (req, res) => {
  const parsed = createSessionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [row] = await db.insert(schema.sessions).values(parsed.data).returning();
  res.status(201).json(row);
});

// PATCH /api/sessions/:id (auth)
router.patch('/:id', requireAuth, async (req, res) => {
  const parsed = updateSessionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [row] = await db
    .update(schema.sessions)
    .set(parsed.data)
    .where(eq(schema.sessions.id, String(req.params.id)))
    .returning();
  if (!row) return res.status(404).json({ error: 'Session introuvable' });
  res.json(row);
});

// DELETE /api/sessions/:id (auth)
router.delete('/:id', requireAuth, async (req, res) => {
  await db.delete(schema.sessions).where(eq(schema.sessions.id, String(req.params.id)));
  res.json({ ok: true });
});

// POST /api/sessions/:id/start-vote (auth) — kick off VOTING phase via orchestrator
router.post('/:id/start-vote', requireAuth, async (req, res) => {
  const orchestrator = getOrchestrator(req);
  if (!orchestrator) return res.status(500).json({ error: 'Orchestrator non initialisé' });
  try {
    const phase = await orchestrator.startVote(String(req.params.id));
    res.json({ ok: true, phase });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// POST /api/sessions/:id/stop (auth)
router.post('/:id/stop', requireAuth, async (req, res) => {
  const orchestrator = getOrchestrator(req);
  if (!orchestrator) return res.status(500).json({ error: 'Orchestrator non initialisé' });
  await orchestrator.stop(String(req.params.id));
  res.json({ ok: true });
});

// GET /api/sessions/:id/qrcode — PNG du QR code public spectateur
router.get('/:id/qrcode', async (req, res) => {
  const baseUrl = (req.query.baseUrl as string) ?? '';
  if (!baseUrl) return res.status(400).json({ error: 'baseUrl requis (URL frontend spectator)' });
  const url = `${baseUrl.replace(/\/$/, '')}/session/${req.params.id}`;
  res.setHeader('Content-Type', 'image/png');
  await QRCode.toFileStream(res, url, { width: 600, margin: 2 });
});

export default router;
