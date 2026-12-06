import http from 'http';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { errorHandler } from './utils/http.js';
import { initSocket } from './socket.js';

import authRoutes from './routes/auth.js';
import workspaceRoutes from './routes/workspaces.js';
import taskRoutes from './routes/tasks.js';

const app = express();

app.use(cors({ origin: config.clientOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/tasks', taskRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

const server = http.createServer(app);
initSocket(server);

server.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`API + WebSocket server listening on http://localhost:${config.port}`);
});
