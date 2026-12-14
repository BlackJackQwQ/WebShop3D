import express from 'express';
import { orderRepo } from '../models/index.js';
import { requireAdmin } from '../auth.js';
import { route, sendJson, toInt } from '../http.js';

function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Fill missing days with zeros so time-series charts are evenly spaced. */
function fillDays(days, rows, fields) {
  const byDay = new Map((rows ?? []).map((row) => [String(row.day), row]));
  const out = [];
  const now = new Date();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = dayKey(date);
    const row = byDay.get(key) ?? {};
    const filled = { day: key };
    for (const field of fields) filled[field] = Number(row[field] || 0);
    out.push(filled);
  }
  return out;
}

export function analyticsRouter() {
  const router = express.Router();

  router.get('/admin/analytics', route(async (req, res) => {
    await requireAdmin(req);

    const days = Math.min(365, Math.max(1, toInt(req.query.days ?? 30)));
    const [revenueRaw, ordersByStatus, topProducts, totals, discountsRaw, salesByCategory, discountRules, voucherStats, recentDiscounts] = await Promise.all([
      orderRepo.revenueByDay(days),
      orderRepo.ordersByStatus(),
      orderRepo.topProducts(5),
      orderRepo.totals(),
      orderRepo.discountsByDay(days),
      orderRepo.salesByCategory(),
      orderRepo.discountRuleStats(),
      orderRepo.voucherTotals(),
      orderRepo.recentDiscountApplications(8),
    ]);

    const revenueByDay = fillDays(days, revenueRaw, ['orders', 'revenue']);
    const discountsByDay = fillDays(days, discountsRaw, ['applications', 'saved']);

    sendJson(res, { revenueByDay, ordersByStatus, topProducts, totals, discountsByDay, salesByCategory, discountRules, voucherStats, recentDiscounts, days });
  }));

  return router;
}
