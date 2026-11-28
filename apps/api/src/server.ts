import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import path from 'path';

import { env } from './config/env';
import { connectDatabase } from './config/database';
import { initStorageDirectories, STORAGE_DIRS } from './config/storage';
import { initSocketIO } from './sockets/socketHandler';
import { errorHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiter';

import { authRoutes } from './routes/authRoutes';
import { projectRoutes } from './routes/projectRoutes';
import { videoRoutes } from './routes/videoRoutes';
import { clipRoutes } from './routes/clipRoutes';
import { transcriptRoutes } from './routes/transcriptRoutes';
import { billingRoutes } from './routes/billingRoutes';
import { adminRoutes } from './routes/adminRoutes';
import { instagramRoutes } from './routes/instagramRoutes';
import { autopilotRoutes } from './routes/autopilotRoutes';
import { InstagramService } from './services/instagramService';
import { AutopilotService } from './services/autopilotService';

export async function createServer() {
  const app = express();
  const server = http.createServer(app);

  // Initialize Socket.IO
  initSocketIO(server, env.WEB_URL);

  // Security & Utility Middlewares
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));
  const allowedOrigins = [
    ...env.WEB_URL.split(',').map((s) => s.trim()).filter(Boolean),
    'http://localhost:3100',
    'http://localhost:3000',
  ];

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));
  app.use(cookieParser());

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // Rate Limiting
  app.use('/api/', apiRateLimiter);

  // Static media streaming with Range support for video players
  app.use(
    '/storage',
    express.static(path.resolve(process.cwd(), env.STORAGE_LOCAL_PATH), {
      acceptRanges: true,
      maxAge: '1d',
    })
  );

  // Health check
  const healthHandler = (_req: express.Request, res: express.Response) => {
    res.json({
      status: 'healthy',
      service: 'clipforge-api',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  };
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  // Mount API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/videos', videoRoutes);
  app.use('/api/clips', clipRoutes);
  app.use('/api/transcripts', transcriptRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/instagram', instagramRoutes);
  app.use('/api/autopilot', autopilotRoutes);

  // Central Error Handler
  app.use(errorHandler);

  return { app, server };
}

async function start() {
  initStorageDirectories();
  await connectDatabase();
  await InstagramService.syncFromDatabase();
  await AutopilotService.syncFromDatabase();

  const { server } = await createServer();

  server.listen(env.PORT, () => {
    console.log(`[ClipForge API] Server listening on http://localhost:${env.PORT}`);
    console.log(`[ClipForge API] Storage accessible at http://localhost:${env.PORT}/storage`);
    InstagramService.startScheduler();
    AutopilotService.startDaemon();
  });
}

if (process.env.NODE_ENV !== 'test') {
  start();
}

