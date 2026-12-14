/**
 * Auto-discount pricing. Mirrored in frontend/src/orders/pricing.js —
 * keep both implementations in sync.
 *
 * Auto rules apply to everyone automatically and drive displayed prices:
 *   { id?, type: 'percent' | 'amount', scope_type: 'all' | 'category' | 'product',
 *     scope_value: string | null, value: number, min_subtotal: number,
 *     max_discount?: number | null }
 * Lines: { productId, category, quantity, lineTotal }
 *
 * Amount rules only pay out when at least one cart line matches their scope,
 * and are capped at the matching lines' total (never the whole cart for a
 * category/product rule). Percent rules are capped per rule by max_discount
 * when set; the stacked total never exceeds the subtotal.
 */
const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function ruleMatches(rule, line) {
  if (rule.scope_type === 'all') return true;
  if (rule.scope_type === 'category') return String(line.category ?? '') === String(rule.scope_value ?? '');
  if (rule.scope_type === 'product') return Number(line.productId) === Number(rule.scope_value);
  return false;
}

export function matchingBase(lines, rule) {
  return round2(
    lines
      .filter((line) => ruleMatches(rule, line))
      .reduce((sum, line) => sum + Number(line.lineTotal || 0), 0),
  );
}

/** Returns { total, byRule: [{ ruleId, amount }] } for the given cart lines. */
export function computeAutoDiscount(lines, rules = []) {
  const subtotal = round2(lines.reduce((sum, line) => sum + Number(line.lineTotal || 0), 0));
  if (subtotal <= 0 || !rules.length) return { total: 0, byRule: [] };

  let discount = 0;
  const byRule = [];

  for (const rule of rules) {
    const value = Number(rule.value || 0);
    if (!(value > 0)) continue;
    if (Number(rule.min_subtotal || 0) > subtotal) continue;

    const base = matchingBase(lines, rule);
    if (base <= 0) continue;

    let amount = 0;
    if (rule.type === 'percent') {
      amount = base * (Math.min(value, 90) / 100);
    } else if (rule.type === 'amount') {
      amount = Math.min(value, base);
    } else {
      continue;
    }

    const cap = rule.max_discount === null || rule.max_discount === undefined
      ? null
      : Number(rule.max_discount);
    if (cap !== null && Number.isFinite(cap) && cap > 0) {
      amount = Math.min(amount, cap);
    }

    amount = round2(amount);
    if (amount <= 0) continue;
    discount += amount;
    byRule.push({ ruleId: rule.id === undefined ? null : Number(rule.id), amount });
  }

  return { total: round2(Math.min(discount, subtotal)), byRule };
}

/** Backwards-compatible total-only wrapper. */
export function computeDiscount(lines, rules = []) {
  return computeAutoDiscount(lines, rules).total;
}
