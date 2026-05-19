import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgresql://crowdmix:crowdmix@host.docker.internal:5432/crowdmix',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-secret-change-in-prod',
  adminEmail: process.env.ADMIN_EMAIL ?? 'admin@crowdmix.live',
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin123',
  uploadDir: process.env.UPLOAD_DIR ?? './uploads',
  corsOrigins: (process.env.CORS_ORIGINS ??
    'http://localhost:4173,http://localhost:4174,http://localhost:4175')
    .split(',')
    .map((s) => s.trim()),
  countdownBeats: Number(process.env.COUNTDOWN_BEATS ?? 4),
};
