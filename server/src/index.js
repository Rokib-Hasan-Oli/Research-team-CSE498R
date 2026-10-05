// Long-running Node server: `npm run dev` and `npm start` (PC, Render, Railway, a VPS …).
// On Vercel, api/index.js is used instead.
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { PORT } from './config.js';

let app, store;
try {
  ({ app, store } = await createApp());
} catch (err) {
  console.error(`[server] ${err.message}`);
  process.exit(1);
}

// In production the server also hosts the built React app (client/dist).
const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile('index.html', { root: dist });
  });
}

app.listen(PORT, () => console.log(`[server] http://localhost:${PORT}  (storage: ${store.kind})`));
