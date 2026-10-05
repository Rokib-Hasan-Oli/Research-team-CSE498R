// Vercel serverless function: every /api/* request is sent here (see vercel.json).
// The Express app and its MongoDB connection are created once per warm instance and reused.
import { createApp } from '../server/src/app.js';

let ready = null;

export default async function handler(req, res) {
  ready ||= createApp();
  try {
    const { app } = await ready;
    return app(req, res);
  } catch (err) {
    ready = null; // try again on the next request (e.g. after fixing an environment variable)
    console.error(err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: `Server setup problem: ${err.message}` }));
  }
}
