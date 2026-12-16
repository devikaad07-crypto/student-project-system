import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { env, isSupabaseConfigured } from './config/env.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import adminRoutes from './routes/adminRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import documentRoutes from './routes/documentRoutes.ts';
import facultyRoutes from './routes/facultyRoutes.ts';
import notificationRoutes from './routes/notificationRoutes.ts';
import projectRoutes from './routes/projectRoutes.ts';
import taskRoutes from './routes/taskRoutes.ts';
import teamRoutes from './routes/teamRoutes.ts';

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set(
    [env.CLIENT_URL, env.APP_URL, 'http://localhost:3000', 'http://127.0.0.1:3000']
      .filter(Boolean)
      .map((origin) => origin.replace(/\/$/, ''))
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, '');
        if (allowedOrigins.has(normalized)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      supabaseConfigured: isSupabaseConfigured(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/teams', teamRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/faculty', facultyRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
