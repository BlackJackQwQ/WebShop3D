/**
 * Auto-discount pricing. Mirrored in frontend/src/orders/pricing.js —
 * keep both implementations in sync.
 *
 * Rules: { type: 'percent' | 'amount', scope_type: 'all' | 'category' | 'product',
 *          scope_value: string | null, value: number, min_subtotal: number }
 * Lines: { productId, category, quantity, lineTotal }
 */
const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function ruleMatches(rule, line) {
  if (rule.scope_type === 'all') return true;
  if (rule.scope_type === 'category') return String(line.category ?? '') === String(rule.scope_value ?? '');
  if (rule.scope_type === 'product') return Number(line.productId) === Number(rule.scope_value);
  return false;
}

export function computeDiscount(lines, rules = []) {
  const subtotal = round2(lines.reduce((sum, line) => sum + Number(line.lineTotal || 0), 0));
  if (subtotal <= 0 || !rules.length) return 0;

  let discount = 0;

  for (const rule of rules) {
    const value = Number(rule.value || 0);
    if (!(value > 0)) continue;
    if (Number(rule.min_subtotal || 0) > subtotal) continue;

    if (rule.type === 'percent') {
      const rate = Math.min(value, 90) / 100;
      const base = lines
        .filter((line) => ruleMatches(rule, line))
        .reduce((sum, line) => sum + Number(line.lineTotal || 0), 0);
      discount += base * rate;
    } else if (rule.type === 'amount') {
      discount += value;
    }
  }

  return round2(Math.min(discount, subtotal));
}
