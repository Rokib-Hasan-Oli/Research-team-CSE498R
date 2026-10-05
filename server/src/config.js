import 'dotenv/config';
import crypto from 'node:crypto';

export const PORT = Number(process.env.PORT) || 5000;
export const MONGODB_URI = (process.env.MONGODB_URI || '').trim();
export const DB_NAME = process.env.DB_NAME || 'research_team_web';
export const LEADER_ID = (process.env.LEADER_ID || '').trim().toLowerCase();
export const IS_PROD = process.env.NODE_ENV === 'production';

function jwtSecret() {
  const s = process.env.JWT_SECRET;
  if (s && s !== 'change-me-to-a-long-random-string') return s;
  // Vercel runs many short-lived copies of the API; they must share one secret (createApp reports this).
  if (process.env.VERCEL) return '';
  if (IS_PROD) {
    console.warn('[config] JWT_SECRET is not set. Using a random secret: everyone is logged out on every restart.');
    return crypto.randomBytes(32).toString('hex');
  }
  return 'dev-only-secret-do-not-deploy';
}
export const JWT_SECRET = jwtSecret();

export const PASSWORD_MIN = 2;
export const PASSWORD_MAX = 10;

export function passwordError(p) {
  if (typeof p !== 'string') return 'Password is required';
  if (p.length < PASSWORD_MIN || p.length > PASSWORD_MAX) {
    return `Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters`;
  }
  return null;
}
