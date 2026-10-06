import cors from 'cors';
import express from 'express';
import { JWT_SECRET } from './config.js';
import { createStore, seedMembers } from './db/index.js';
import { apiRouter } from './routes/api.js';
import { seedBoard } from './routes/research.js';

/**
 * The API as an Express app, without app.listen().
 * Used by the Node server (src/index.js) and by the Vercel function (api/index.js).
 */
export async function createApp() {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET is not set. Add it to the environment variables (any long random text), then redeploy.');
  }
  const store = await createStore();
  await seedMembers(store);
  await seedBoard(store);

  const app = express();
  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', apiRouter(store));
  app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({ error: err.expose ? err.message : 'Something went wrong on the server' });
  });
  return { app, store };
}
