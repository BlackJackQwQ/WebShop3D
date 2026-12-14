import path from 'node:path';
import { fileURLToPath } from 'node:url';

// backend/ directory — the PHP API and the uploads folder live here too.
export const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function port(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function intEnv(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: port(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME || 'webshop3d',
    user: process.env.DB_USER || 'root',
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

  // Google Identity Services. When unset, /api/auth/google fails closed with
  // 503 instead of trusting a client-supplied email address.
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
  },

  // Transactional email via Resend. Without RESEND_API_KEY the mailer runs in
  // dev mode (logs instead of sending) so local verification flows still work.
  email: {
    resendApiKey: process.env.RESEND_API_KEY || '',
    mailFrom: process.env.MAIL_FROM || 'WebShop3D <onboarding@resend.dev>',
    appUrl: process.env.APP_URL || 'https://webshop3d.io.vn',
  },
  isProduction: process.env.NODE_ENV === 'production',

  // Application-level throttling. Counters live in this Node process; Nginx or
  // fail2ban can add a network-level layer later. All limits are overridable so
  // staging/CI can be looser without touching code.
  rateLimit: {
    enabled: process.env.RATE_LIMIT_DISABLED !== '1',
    login: {
      windowMs: intEnv(process.env.RATE_LIMIT_LOGIN_WINDOW_MS, 15 * 60 * 1000),
      ipMax: intEnv(process.env.RATE_LIMIT_LOGIN_IP_MAX, 30),
      accountMax: intEnv(process.env.RATE_LIMIT_LOGIN_ACCOUNT_MAX, 10),
    },
    register: {
      windowMs: intEnv(process.env.RATE_LIMIT_REGISTER_WINDOW_MS, 60 * 60 * 1000),
      max: intEnv(process.env.RATE_LIMIT_REGISTER_MAX, 10),
    },
    google: {
      windowMs: intEnv(process.env.RATE_LIMIT_GOOGLE_WINDOW_MS, 15 * 60 * 1000),
      max: intEnv(process.env.RATE_LIMIT_GOOGLE_MAX, 30),
    },
    account: {
      windowMs: intEnv(process.env.RATE_LIMIT_ACCOUNT_WINDOW_MS, 15 * 60 * 1000),
      max: intEnv(process.env.RATE_LIMIT_ACCOUNT_MAX, 10),
    },
    newsletter: {
      windowMs: intEnv(process.env.RATE_LIMIT_NEWSLETTER_WINDOW_MS, 60 * 60 * 1000),
      max: intEnv(process.env.RATE_LIMIT_NEWSLETTER_MAX, 10),
    },
  },

  allowedOrigins: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://webshop3d.io.vn',
    'https://www.webshop3d.io.vn',
    ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean) : []),
  ],
};

if (process.env.NODE_ENV === 'production' && config.session.secret === 'dev-only-change-me') {
  console.warn('[security] SESSION_SECRET is using the default dev value in production!');
}

if (process.env.NODE_ENV === 'production' && !config.rateLimit.enabled) {
  console.warn('[security] RATE_LIMIT_DISABLED=1 is set in production; login throttling is off!');
}

if (process.env.NODE_ENV === 'production' && config.google.clientId === '') {
  console.warn('[security] GOOGLE_CLIENT_ID is not set; /api/auth/google will reject sign-ins.');
}
