import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env';
import { RENEWED_TOKEN_HEADER } from './middleware/auth';
import authRoutes from './routes/auth';
import mentorRoutes from './routes/mentor';
import taskRoutes from './routes/tasks';
import notificationRoutes from './routes/notifications';
import uploadRoutes from './routes/uploads';
import pushRoutes from './routes/push';
import internalRoutes from './routes/internal';
import { errorHandler, notFoundHandler } from './utils/http';

// shortcut: sayğaclar proses yaddaşındadır, hər server nüsxəsinin öz limiti olur; bir neçə nüsxədə Redis/Mongo store-a keçin
const limiter = (limit: number, message: string) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message },
    skip: () => env.isTest,
  });

export const createApp = () => {
  const app = express();

  app.set('trust proxy', env.trustProxy);
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigins, exposedHeaders: ['X-Archived-Count', RENEWED_TOKEN_HEADER] }));
  app.use(express.json({ limit: '50kb' }));

  // Brute-force qorunması: giriş/qeydiyyat/kod daxil etmə üçün sərt limit
  const authLimiter = limiter(20, 'Çox sayda cəhd edildi. 15 dəqiqə sonra yenidən yoxlayın.');
  app.use(['/api/auth/login', '/api/auth/register', '/api/auth/join-mentor', '/api/auth/change-password', '/api/auth/reset-password'], authLimiter);
  app.use('/api', limiter(600, 'Çox sayda sorğu göndərildi. Bir az sonra yenidən yoxlayın.'));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'ƏlaçıHub API' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/mentor', mentorRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/push', pushRoutes);
  app.use('/api/internal', internalRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
