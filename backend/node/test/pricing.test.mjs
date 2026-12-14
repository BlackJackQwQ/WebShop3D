import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { computeAutoDiscount, computeDiscount } from '../src/discount.js';
import { evaluateDiscountVoucher, evaluateShippingVoucher } from '../src/vouchers.js';

const lines = [
  { productId: 1, category: 'Filament', lineTotal: 20 },
  { productId: 2, category: 'Accessories', lineTotal: 10 },
];

describe('auto discount rework', () => {
  test('amount rule for a missing category pays nothing', () => {
    const rules = [{ id: 9, type: 'amount', scope_type: 'category', scope_value: 'Printers', value: 5, min_subtotal: 0 }];
    assert.equal(computeDiscount(lines, rules), 0);
  });

  test('amount rule is capped at the matching base', () => {
    const rules = [{ id: 9, type: 'amount', scope_type: 'category', scope_value: 'Accessories', value: 50, min_subtotal: 0 }];
    assert.equal(computeDiscount(lines, rules), 10);
  });

  test('percent rule honours max_discount cap and breakdown', () => {
    const rules = [{ id: 3, type: 'percent', scope_type: 'all', scope_value: null, value: 50, min_subtotal: 0, max_discount: 4 }];
    const { total, byRule } = computeAutoDiscount(lines, rules);
    assert.equal(total, 4);
    assert.deepEqual(byRule, [{ ruleId: 3, amount: 4 }]);
  });

  test('stacked discounts never exceed subtotal', () => {
    const rules = [
      { type: 'percent', scope_type: 'all', scope_value: null, value: 90, min_subtotal: 0 },
      { type: 'percent', scope_type: 'all', scope_value: null, value: 90, min_subtotal: 0 },
    ];
    assert.equal(computeDiscount(lines, rules), 30);
  });
});

describe('voucher evaluation', () => {
  test('discount voucher percent with cap applies after auto discounts', () => {
    const voucher = { type: 'discount', kind: 'percent', scope_type: 'all', scope_value: null, value: 20, max_discount: 5, min_spend: 0, is_active: 1 };
    const result = evaluateDiscountVoucher(voucher, lines, { subtotal: 30, remaining: 25 });
    assert.equal(result.error, null);
    assert.equal(result.amount, 5);
  });

  test('discount voucher enforces min spend', () => {
    const voucher = { type: 'discount', kind: 'amount', scope_type: 'all', scope_value: null, value: 5, min_spend: 100, is_active: 1 };
    const result = evaluateDiscountVoucher(voucher, lines, { subtotal: 30, remaining: 30 });
    assert.equal(result.error, 'voucher_min_spend');
  });

  test('shipping voucher free covers fee, amount caps at fee', () => {
    const free = { type: 'shipping', kind: 'free', value: 0, min_spend: 0, is_active: 1 };
    assert.equal(evaluateShippingVoucher(free, { subtotal: 10, shippingFee: 5 }).amount, 5);
    const fixed = { type: 'shipping', kind: 'amount', value: 3, min_spend: 0, is_active: 1 };
    assert.equal(evaluateShippingVoucher(fixed, { subtotal: 10, shippingFee: 5 }).amount, 3);
    assert.equal(evaluateShippingVoucher(free, { subtotal: 60, shippingFee: 0 }).error, 'voucher_free_shipping_already');
  });
});
