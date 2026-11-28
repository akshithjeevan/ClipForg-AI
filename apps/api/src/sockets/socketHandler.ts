import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { JobProgressEvent } from '@clipforge/shared-types';

let io: SocketIOServer | null = null;

export function initSocketIO(server: HttpServer, corsOrigin: string): SocketIOServer {
  io = new SocketIOServer(server, {
    cors: {
      origin: [corsOrigin, 'http://localhost:3000'],
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket: Socket) => {
    // Join project room for targeted live updates
    socket.on('join:project', (projectId: string) => {
      if (projectId) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on('leave:project', (projectId: string) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });

    // Join user room for personal notifications
    socket.on('join:user', (userId: string) => {
      if (userId) {
        socket.join(`user:${userId}`);
      }
    });
  });

  return io;
}

export function emitJobProgress(projectId: string, event: JobProgressEvent): void {
  if (io) {
    io.to(`project:${projectId}`).emit('job:progress', event);
  }
}

export function emitProjectUpdated(projectId: string, data: any): void {
  if (io) {
    io.to(`project:${projectId}`).emit('project:updated', data);
  }
}

