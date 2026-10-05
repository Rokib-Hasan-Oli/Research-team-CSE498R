import cors from 'cors';
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PORT } from './config.js';
import { createStore, seedMembers } from './db/index.js';
import { apiRouter } from './routes/api.js';

const store = await createStore();
await seedMembers(store);

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use('/api', apiRouter(store));

// In production the server also hosts the built React app (client/dist).
const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile('index.html', { root: dist });
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Something went wrong on the server' });
});

app.listen(PORT, () => console.log(`[server] http://localhost:${PORT}  (storage: ${store.kind})`));
