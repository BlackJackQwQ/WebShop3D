import express from 'express';
import { config } from './config.js';
import { ensureTables, closePool } from './db.js';
import { corsMiddleware, errorMiddleware, setAllowedOrigins, fail, route } from './http.js';
import { sessionMiddleware, pruneExpiredSessions } from './session.js';
import { csrfMiddleware } from './csrf.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { productsRouter } from './routes/products.js';
import { productsAdminRouter } from './routes/products-admin.js';
import { categoriesRouter } from './routes/categories.js';
import { accountsRouter } from './routes/accounts.js';
import { newsletterRouter } from './routes/newsletter.js';
import { ordersRouter } from './routes/orders.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
setAllowedOrigins(config.allowedOrigins);

app.use(corsMiddleware);

// PHP's front controller stripped the /api prefix before matching routes.
app.use((req, _res, next) => {
  if (req.url === '/api' || req.url.startsWith('/api?')) {
    req.url = `/${req.url.slice(4)}`;
  } else if (req.url.startsWith('/api/')) {
    req.url = req.url.slice(4);
  }
  next();
});

app.use(sessionMiddleware);
app.use(csrfMiddleware);

// JSON bodies are parsed per-handler by body() so the exact PHP behaviour
// ("Request body must be valid JSON.") is preserved.
app.use(healthRouter());
app.use(authRouter());
app.use(productsRouter());
app.use(productsAdminRouter());
app.use(categoriesRouter());
app.use(accountsRouter());
app.use(newsletterRouter());
app.use(ordersRouter());

app.use(route(async (req) => {
  fail(`Not found: ${req.method} ${req.path}`, 404);
}));
app.use(errorMiddleware);

async function start() {
  await ensureTables();
  await pruneExpiredSessions();

  const server = app.listen(config.server.port, config.server.host, () => {
    console.log(`[api] node listening on http://${config.server.host}:${config.server.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`[api] received ${signal}, shutting down`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('[api] failed to start:', error?.stack || error);
  process.exit(1);
});
