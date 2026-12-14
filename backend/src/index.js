import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import { ensureSchema, isPostgresMode } from './db/pool.js';
import authRoutes from './routes/auth.routes.js';
import syncRoutes from './routes/sync.routes.js';
import ledgerRoutes from './routes/ledger.routes.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: isPostgresMode ? 'postgresql' : 'memory-demo',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api/ledger', ledgerRoutes);

  return app;
}

if (process.argv[1] && process.argv[1].endsWith('index.js')) {
  ensureSchema()
    .then(() => {
      const app = createApp();
      app.listen(config.port, () => {
        console.log(`Bachat Gat API listening on http://localhost:${config.port} (${isPostgresMode ? 'PostgreSQL' : 'In-Memory Empty Store'})`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize database schema:', err);
      process.exit(1);
    });
}
