// Reset one member's password to DEFAULT_PASSWORD.
// Usage (from the project root):  npm run reset-password -- m2
import bcrypt from 'bcryptjs';
import { createStore } from '../src/db/index.js';
import { DEFAULT_PASSWORD } from '../src/members.js';

const id = (process.argv[2] || '').trim().toLowerCase();
if (!id) {
  console.error('Usage: npm run reset-password -- <login id>');
  process.exit(1);
}

const store = await createStore();
const user = await store.users.get(id);
if (!user) {
  console.error(`No account with ID "${id}"`);
  await store.close();
  process.exit(1);
}
await store.users.update(id, {
  passwordHash: await bcrypt.hash(DEFAULT_PASSWORD, 10),
  mustChangePassword: true,
  passwordVersion: (user.passwordVersion || 0) + 1,
});
console.log(`Password for "${id}" reset to the default. They will be asked to change it after logging in.`);
await store.close();
