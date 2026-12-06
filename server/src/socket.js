import { Server } from 'socket.io';
import { verifyToken } from './utils/auth.js';
import { prisma } from './prisma.js';
import { config } from './config.js';

let io = null;

export function roomFor(workspaceId) {
  return `workspace:${workspaceId}`;
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: config.clientOrigins, credentials: true },
  });

  // Authenticate every socket with the JWT passed in the handshake.
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace('Bearer ', '');
    if (!token) return next(new Error('Unauthorized'));
    try {
      const payload = verifyToken(token);
      socket.userId = payload.sub;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    // Client asks to join a workspace room; we verify membership first.
    socket.on('workspace:join', async (workspaceId) => {
      try {
        const member = await prisma.workspaceMember.findUnique({
          where: { workspaceId_userId: { workspaceId, userId: socket.userId } },
        });
        if (member) socket.join(roomFor(workspaceId));
      } catch {
        /* ignore */
      }
    });

    socket.on('workspace:leave', (workspaceId) => {
      socket.leave(roomFor(workspaceId));
    });
  });

  return io;
}

// Emit an event to everyone currently viewing a workspace.
export function emitToWorkspace(workspaceId, event, payload) {
  if (!io) return;
  io.to(roomFor(workspaceId)).emit(event, payload);
}
