import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import { ALLOWED_AUDIO_EXT, MAX_UPLOAD_SIZE } from '@crowdmix/shared';
import { db, schema } from '../db/index.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { computePeaks, detectBpm, getDuration, trimAudio } from '../lib/audio.js';

const router = Router();

// Multer évalue destination/filename AVANT le parsing complet de req.body
// → on upload toujours dans _tmp puis on déplace dans le handler après validation.
const TMP_DIR = path.join(config.uploadDir, '_tmp');
fs.mkdirSync(TMP_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, TMP_DIR),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^A-Za-z0-9_.-]/g, '_');
    cb(null, `${Date.now()}_${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_AUDIO_EXT.includes(ext as (typeof ALLOWED_AUDIO_EXT)[number])) cb(null, true);
    else cb(new Error('Format audio non supporté. .wav et .mp3 uniquement.'));
  },
});

const uploadSchema = z.object({
  sessionId: z.string().uuid(),
  category: z.enum(['bass', 'drums', 'hihat', 'synth', 'sample']),
  name: z.string().min(1).max(255).optional(),
});

// POST /api/stems/upload — multipart: file + sessionId + category [+ name]
router.post('/upload', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Fichier manquant' });
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { sessionId, category, name } = parsed.data;

  // Move tmp upload into its final session/category folder
  const finalDir = path.join(config.uploadDir, sessionId, category);
  fs.mkdirSync(finalDir, { recursive: true });
  const finalPath = path.join(finalDir, req.file.filename);
  try {
    fs.renameSync(req.file.path, finalPath);
  } catch (err) {
    fs.unlink(req.file.path, () => {});
    return res.status(500).json({ error: `Move failed: ${(err as Error).message}` });
  }

  // Probe duration + BPM (best-effort)
  const [duration, bpm] = await Promise.all([
    getDuration(finalPath),
    detectBpm(finalPath),
  ]);

  const [row] = await db
    .insert(schema.stems)
    .values({
      sessionId,
      category,
      name: name ?? req.file.originalname,
      filename: req.file.filename,
      filepath: finalPath,
      duration,
      bpm,
    })
    .returning();
  res.status(201).json({ stem: row, detectedBpm: bpm });
});

// GET /api/stems/:sessionId — list
router.get('/:sessionId', async (req, res) => {
  const rows = await db
    .select()
    .from(schema.stems)
    .where(eq(schema.stems.sessionId, req.params.sessionId));
  res.json(rows);
});

// GET /api/stems/:id/file — stream audio
router.get('/:id/file', async (req, res) => {
  const [row] = await db
    .select()
    .from(schema.stems)
    .where(eq(schema.stems.id, String(req.params.id)));
  if (!row) return res.status(404).json({ error: 'Stem introuvable' });
  res.sendFile(path.resolve(row.filepath));
});

// GET /api/stems/:id/waveform — peaks JSON
router.get('/:id/waveform', async (req, res) => {
  const [row] = await db
    .select()
    .from(schema.stems)
    .where(eq(schema.stems.id, String(req.params.id)));
  if (!row) return res.status(404).json({ error: 'Stem introuvable' });
  try {
    const peaks = await computePeaks(row.filepath, 1000);
    res.json({ peaks, duration: row.duration });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

const trimSchema = z.object({
  startMs: z.number().int().min(0),
  endMs: z.number().int().min(1),
});

// POST /api/stems/:id/trim — cut server-side via ffmpeg
router.post('/:id/trim', requireAuth, async (req, res) => {
  const parsed = trimSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { startMs, endMs } = parsed.data;
  if (endMs <= startMs) return res.status(400).json({ error: 'endMs doit être > startMs' });

  const [row] = await db
    .select()
    .from(schema.stems)
    .where(eq(schema.stems.id, String(req.params.id)));
  if (!row) return res.status(404).json({ error: 'Stem introuvable' });

  try {
    const out = await trimAudio(row.filepath, startMs, endMs);
    // Replace original (delete old file)
    fs.unlink(row.filepath, () => {});
    const newDuration = await getDuration(out);
    const [updated] = await db
      .update(schema.stems)
      .set({
        filepath: out,
        filename: path.basename(out),
        duration: newDuration,
      })
      .where(eq(schema.stems.id, row.id))
      .returning();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// PATCH /api/stems/:id — update name or position (for drag-reorder)
const patchSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  position: z.number().int().min(0).optional(),
});
router.patch('/:id', requireAuth, async (req, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [row] = await db
    .update(schema.stems)
    .set(parsed.data)
    .where(eq(schema.stems.id, String(req.params.id)))
    .returning();
  if (!row) return res.status(404).json({ error: 'Stem introuvable' });
  res.json(row);
});

// DELETE /api/stems/:id
router.delete('/:id', requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(schema.stems)
    .where(eq(schema.stems.id, String(req.params.id)));
  if (!row) return res.status(404).json({ error: 'Stem introuvable' });
  fs.unlink(row.filepath, () => {});
  await db.delete(schema.stems).where(eq(schema.stems.id, row.id));
  res.json({ ok: true });
});

// GET /api/stems — by category & session (helper for admin)
router.get('/', async (req, res) => {
  const { sessionId, category } = req.query as {
    sessionId?: string;
    category?: string;
  };
  if (!sessionId) return res.status(400).json({ error: 'sessionId requis' });
  const where = category
    ? and(
        eq(schema.stems.sessionId, sessionId),
        eq(schema.stems.category, category as any),
      )
    : eq(schema.stems.sessionId, sessionId);
  const rows = await db.select().from(schema.stems).where(where);
  res.json(rows);
});

export default router;
