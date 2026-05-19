import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { config } from '../config.js';
import { db, schema } from './index.js';

const [existing] = await db
  .select()
  .from(schema.admins)
  .where(eq(schema.admins.email, config.adminEmail));

if (existing) {
  console.log(`Admin ${config.adminEmail} already exists.`);
} else {
  const passwordHash = await bcrypt.hash(config.adminPassword, 10);
  await db.insert(schema.admins).values({ email: config.adminEmail, passwordHash });
  console.log(`✅ Admin créé : ${config.adminEmail}`);
}

process.exit(0);
