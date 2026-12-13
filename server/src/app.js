import express from 'express';
import cors from 'cors';
import decisionRoutes from './routes/decisionRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/decisions', decisionRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
