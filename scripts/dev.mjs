// Starts the API server (port 5000) and the Vite dev server (port 5173) together.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const node = process.execPath;

// The Vite proxy sends /api to port 5000, so the API always runs there in development.
const { PORT: _ignored, ...env } = process.env;

const apps = [
  { name: 'server', color: 35, cwd: `${root}server`, env: { PORT: '5000' }, args: ['--watch-path=src', '--watch-path=../shared', 'src/index.js'] },
  { name: 'client', color: 36, cwd: `${root}client`, env: {}, args: [`${root}node_modules/vite/bin/vite.js`] },
];

const children = apps.map(({ name, color, cwd, args, env: extra }) => {
  const child = spawn(node, args, { cwd, env: { ...env, ...extra, FORCE_COLOR: '1' } });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = '';
    stream.on('data', (chunk) => {
      buf += chunk;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const line of lines) out.write(tag + line + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    console.log(`${tag}exited with code ${code}`);
    stopAll(code ?? 0);
  });
  return child;
});

let stopping = false;
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const c of children) if (c.exitCode === null) c.kill();
  process.exit(code);
}
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
