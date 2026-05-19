import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import fs from 'node:fs';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import sessionsRoutes from './routes/sessions.js';
import stemsRoutes from './routes/stems.js';
import { registerSocketHandlers } from './socket/index.js';
import { initOrchestrator } from './socket/phase-orchestrator.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

const app = express();
const httpServer = createServer(app);
const io = new SocketServer(httpServer, {
  cors: { origin: config.corsOrigins, credentials: true },
});

initOrchestrator(io);

app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionsRoutes);
app.use('/api/stems', stemsRoutes);

registerSocketHandlers(io);

httpServer.listen(config.port, () => {
  console.log(`✅ CROWD:MIX API démarrée sur le port ${config.port}`);
  console.log(`📡 Socket.io actif`);
  console.log(`📁 Uploads: ${config.uploadDir}`);
  console.log(`🔓 CORS: ${config.corsOrigins.join(', ')}`);
});
