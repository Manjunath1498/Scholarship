import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db/database.js';
import { seedIfEmpty } from './db/seed.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createUploader } from './middleware/upload.js';
import { createAuthRouter } from './routes/auth.js';
import { createScholarshipsRouter } from './routes/scholarships.js';
import { createApplicationsRouter } from './routes/applications.js';
import { createReviewsRouter } from './routes/reviews.js';
import { createDisbursementsRouter } from './routes/disbursements.js';
import { createAdminRouter } from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp({ dbPath, autoSeed = true } = {}) {
  const db = createDatabase(dbPath);
  if (autoSeed) {
    seedIfEmpty(db);
  }

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  const { attachUser, requireAuth, requireRole } = createAuthMiddleware(db);
  const upload = createUploader();
  app.use(attachUser);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ScholarFlow SSMS', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRouter(db, { requireAuth }));
  app.use('/api/scholarships', createScholarshipsRouter(db, { requireRole }));
  app.use('/api/applications', createApplicationsRouter(db, { requireAuth, requireRole, upload }));
  app.use('/api/reviews', createReviewsRouter(db, { requireRole }));
  app.use('/api/disbursements', createDisbursementsRouter(db, { requireAuth, requireRole }));
  app.use('/api/admin', createAdminRouter(db, { requireRole }));

  // Serve built frontend in production if present
  const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[SSMS Error]', err);
    res.status(500).json({ error: err.message || 'Internal server error.' });
  });

  return { app, db };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  const port = Number(process.env.PORT || 4000);
  const { app } = createApp();
  app.listen(port, () => {
    console.log(`ScholarFlow SSMS server listening on http://localhost:${port}`);
  });
}
