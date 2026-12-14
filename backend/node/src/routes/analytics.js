import express from 'express';
import { orderRepo } from '../models/index.js';
import { requireAdmin } from '../auth.js';
import { route, sendJson, toInt } from '../http.js';

export function analyticsRouter() {
  const router = express.Router();

  router.get('/admin/analytics', route(async (req, res) => {
    await requireAdmin(req);

    const days = Math.min(60, Math.max(1, toInt(req.query.days ?? 14)));
    const [revenueByDay, ordersByStatus, topProducts, totals] = await Promise.all([
      orderRepo.revenueByDay(days),
      orderRepo.ordersByStatus(),
      orderRepo.topProducts(5),
      orderRepo.totals(),
    ]);

    sendJson(res, { revenueByDay, ordersByStatus, topProducts, totals, days });
  }));

  return router;
}
