import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { env } from 'node:process';

function freePort(preferred) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(preferred, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

function start(cmd, args, opts) {
  const child = spawn(cmd, args, { stdio: 'inherit', ...opts });
  child.on('exit', code => {
    if (code !== 0) {
      process.exit(code ?? 1);
    }
  });
  return child;
}

async function main() {
  const phpPort = await freePort(Number(env.API_PORT) || 8080);
  const vitePort = Number(env.PORT) || 5173;

  console.log(`[dev] PHP API  -> http://127.0.0.1:${phpPort}`);
  console.log(`[dev] Vite app -> http://localhost:${vitePort}`);

  // Start the PHP API first so the proxy target exists.
  start('C:\\xampp\\php\\php.exe', ['-S', `127.0.0.1:${phpPort}`, '-t', 'backend/public'], {
    env: { ...env, PHP_PORT: String(phpPort) },
  });

  // Vite reads VITE_API_TARGET from the environment.
  start('npx', ['vite', 'dev'], {
    cwd: 'frontend',
    env: { ...env, VITE_API_TARGET: `http://127.0.0.1:${phpPort}`, PORT: String(vitePort) },
  });
}

main().catch(err => {
  console.error('[dev] failed to start:', err.message);
  process.exit(1);
});