import express from 'express';
import { requireAdmin } from '../auth.js';
import { getJobStatus, runJobsNow } from '../jobs.js';
import { route, sendJson, fail, body } from '../http.js';

const JOB_NAMES = ['topups-expire', 'tier-sync', 'cleanup', 'price-watch', 'deal-expiring', 'voucher-expiry', 'tier-warning', 'vip-expiry'];

export function jobsRouter() {
  const router = express.Router();

  router.get('/admin/jobs/status', route(async (req, res) => {
    await requireAdmin(req);
    sendJson(res, getJobStatus());
  }));

  router.post('/admin/jobs/run', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req).catch(() => ({}));
    const requested = data.job === 'all' || data.job === undefined
      ? JOB_NAMES
      : [String(data.job)];
    const results = await runJobsNow(requested);
    if (!Object.keys(results).length) {
      fail('Unknown job. Use one of: all, topups-expire, tier-sync, cleanup.', 422);
    }
    sendJson(res, { results });
  }));

  return router;
}
