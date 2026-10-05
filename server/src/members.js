import './config.js';

// Team accounts. The server creates any account listed here that does not exist yet.
// `id` is the login ID (lowercase). `member` links the account to a workbook role:
//   m1 = Data Lead, m2 = Detection Lead, m3 = OCR Lead, m4 = Integration & Deployment Lead.
// Names can also be changed later by each member on the Account page.
// Existing accounts are never overwritten, so editing this file after the first run only adds new people.

export const MEMBERS = [
  { id: 'm1', name: 'Member 1', member: 'm1' },
  { id: 'm2', name: 'Member 2', member: 'm2' },
  { id: 'm3', name: 'Member 3', member: 'm3' },
  { id: 'm4', name: 'Member 4', member: 'm4' },
];

// First-login password for every new account (2-10 characters).
// Override it with DEFAULT_PASSWORD in server/.env. Members are asked to change it after logging in.
export const DEFAULT_PASSWORD = process.env.DEFAULT_PASSWORD || 'team498r';
