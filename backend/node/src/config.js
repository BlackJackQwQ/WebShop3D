import path from 'node:path';
import { fileURLToPath } from 'node:url';

// backend/ directory — the PHP API and the uploads folder live here too.
export const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function port(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: port(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME || 'webshop3d',
    user: process.env.DB_USER || 'root',
    // PHP honours an explicitly empty DB_PASS; mirror that behaviour.
    pass: process.env.DB_PASS !== undefined ? process.env.DB_PASS : '',
  },

  session: {
    name: process.env.SESSION_NAME || 'webshop3d_session',
    secret: process.env.SESSION_SECRET || 'dev-only-change-me',
    // PHP sessions expire on browser close; a bounded server TTL is needed
    // for the DB-backed store. "Remember me" uses 30 days as before.
    ttlSeconds: port(process.env.SESSION_TTL_SECONDS, 86400),
    rememberSeconds: 60 * 60 * 24 * 30,
  },

  server: {
    host: process.env.HOST || '127.0.0.1',
    port: port(process.env.PORT, 3000),
  },

  uploadDir: process.env.UPLOAD_DIR || path.join(backendDir, 'public', 'uploads', 'products'),
  uploadMaxBytes: 5 * 1024 * 1024,

  allowedOrigins: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://webshop3d.io.vn',
    ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean) : []),
  ],
};

if (process.env.NODE_ENV === 'production' && config.session.secret === 'dev-only-change-me') {
  console.warn('[security] SESSION_SECRET is using the default dev value in production!');
}
