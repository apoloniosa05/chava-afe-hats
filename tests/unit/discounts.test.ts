import { describe, expect, it } from 'vitest';
import { evaluateDiscountCode, type DiscountCodeRecord } from '@server/lib/discounts';

const baseRecord: DiscountCodeRecord = {
  id: 'd-1',
  code: 'FAMILY15',
  description: '15% Off',
  type: 'percentage',
  value: 15,
  min_subtotal_cents: 0,
  applicable_product_ids: null,
  max_uses: null,
  uses_count: 0,
  starts_at: null,
  expires_at: null,
  active: true,
};

const items = [
  { productId: 'p1', lineTotalCents: 6000 },
  { productId: 'p2', lineTotalCents: 4000 },
];

describe('evaluateDiscountCode', () => {
  it('computes percentage discounts in integer cents', () => {
    const res = evaluateDiscountCode(baseRecord, 'family15', items);
    expect(res.valid).toBe(true);
    expect(res.discountCents).toBe(1500);
  });

  it('caps fixed_amount discounts to eligible subtotal', () => {
    const fixed: DiscountCodeRecord = {
      ...baseRecord,
      type: 'fixed_amount',
      value: 15000,
    };
    const res = evaluateDiscountCode(fixed, 'FAMILY15', items);
    expect(res.valid).toBe(true);
    expect(res.discountCents).toBe(10000);
  });

  it('enforces minimum subtotal, max uses, and expiration dates', () => {
    const minSub = evaluateDiscountCode(
      { ...baseRecord, min_subtotal_cents: 15000 },
      'FAMILY15',
      items
    );
    expect(minSub.valid).toBe(false);

    const maxed = evaluateDiscountCode(
      { ...baseRecord, max_uses: 5, uses_count: 5 },
      'FAMILY15',
      items
    );
    expect(maxed.valid).toBe(false);

    const expired = evaluateDiscountCode(
      { ...baseRecord, expires_at: '2020-01-01T00:00:00Z' },
      'FAMILY15',
      items,
      new Date('2026-01-01T00:00:00Z')
    );
    expect(expired.valid).toBe(false);
  });

  it('restricts discount to scoped product IDs when configured', () => {
    const scoped: DiscountCodeRecord = {
      ...baseRecord,
      applicable_product_ids: ['p1'],
    };
    const res = evaluateDiscountCode(scoped, 'FAMILY15', items);
    expect(res.valid).toBe(true);
    expect(res.discountCents).toBe(900); // 15% of 6000 only

    const nonMatching = evaluateDiscountCode(scoped, 'FAMILY15', [
      { productId: 'p3', lineTotalCents: 5000 },
    ]);
    expect(nonMatching.valid).toBe(false);
  });

  it('supports free_shipping coupon type', () => {
    const freeShip: DiscountCodeRecord = {
      ...baseRecord,
      type: 'free_shipping',
      value: 0,
    };
    const res = evaluateDiscountCode(freeShip, 'FAMILY15', items);
    expect(res.valid).toBe(true);
    expect(res.freeShipping).toBe(true);
    expect(res.discountCents).toBe(0);
  });
});
