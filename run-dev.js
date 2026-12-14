import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { env, platform, execPath } from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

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

function phpBinary() {
  if (env.PHP_BIN) return env.PHP_BIN;

  if (platform === 'win32') {
    const xampp = 'C:\\xampp\\php\\php.exe';
    if (existsSync(xampp)) return xampp;
  }

  // Fall back to PHP on PATH (Linux, macOS, or a custom Windows install).
  return 'php';
}

function start(cmd, args, opts) {
  const child = spawn(cmd, args, { stdio: 'inherit', ...opts });
  child.on('error', error => {
    console.error(`[dev] failed to start ${cmd}: ${error.message}`);
    process.exit(1);
  });
  child.on('exit', code => {
    if (code !== 0) {
      process.exit(code ?? 1);
    }
  });
  return child;
}

async function main() {
  // Node.js exercises the server-side scripting layer; PHP stays the default
  // so the existing XAMPP workflow keeps working.
  const useNode = env.DEV_API === 'node' || process.argv.includes('--node');
  const apiPort = await freePort(Number(env.API_PORT) || (useNode ? 3000 : 8080));
  const vitePort = Number(env.PORT) || 5173;
  const apiTarget = `http://127.0.0.1:${apiPort}`;

  console.log(`[dev] API backend -> ${useNode ? 'Node.js (backend/node)' : 'PHP (backend/public)'}`);
  console.log(`[dev] API URL     -> ${apiTarget}`);
  console.log(`[dev] Vite app    -> http://localhost:${vitePort}`);

  if (useNode) {
    start(execPath, [path.join(ROOT, 'backend', 'node', 'src', 'server.js')], {
      cwd: ROOT,
      env: {
        ...env,
        HOST: '127.0.0.1',
        PORT: String(apiPort),
      },
    });
  } else {
    start(phpBinary(), ['-S', `127.0.0.1:${apiPort}`, '-t', 'backend/public'], {
      cwd: ROOT,
      env: { ...env, PHP_PORT: String(apiPort) },
    });
  }

  const viteBin = path.join(ROOT, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(viteBin)) {
    console.error('[dev] Vite is not installed. Run "npm install" inside frontend first.');
    process.exit(1);
  }

  start(execPath, [viteBin, 'dev', '--port', String(vitePort)], {
    cwd: path.join(ROOT, 'frontend'),
    env: { ...env, VITE_API_TARGET: apiTarget },
  });
}

main().catch(err => {
  console.error('[dev] failed to start:', err.message);
  process.exit(1);
});
