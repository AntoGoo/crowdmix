import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Champs requis : email, password' });
  }
  const { email, password } = parsed.data;

  const [admin] = await db
    .select()
    .from(schema.admins)
    .where(eq(schema.admins.email, email));
  if (!admin) return res.status(401).json({ error: 'Identifiants invalides' });

  const ok = await bcrypt.compare(password, admin.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Identifiants invalides' });

  const token = signToken({ email, role: 'admin' });
  res.json({ token, user: { email, role: 'admin' } });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
