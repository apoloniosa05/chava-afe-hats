import { describe, expect, it } from 'vitest';
import { calculateManualShipping, type ShippingRuleRecord } from '@server/lib/shipping';

const baseZones = {
  contiguous_us: true,
  alaska: false,
  hawaii: false,
  us_territories: false,
};

const flatRule: ShippingRuleRecord = {
  id: 'r-flat',
  name: 'Standard US Ground',
  description: null,
  rule_type: 'flat_rate',
  base_rate_cents: 895,
  per_item_rate_cents: 0,
  free_threshold_cents: null,
  min_quantity: 1,
  max_quantity: null,
  zone_type: 'contiguous_us',
  states: [],
  estimated_prep_days: 2,
  estimated_delivery_text: '3–7 business days',
  priority: 10,
  active: true,
};

const freeOverRule: ShippingRuleRecord = {
  ...flatRule,
  id: 'r-free-over',
  name: 'Free Over $100',
  rule_type: 'free_over_subtotal',
  base_rate_cents: 995,
  free_threshold_cents: 10000,
  priority: 5,
};

describe('calculateManualShipping', () => {
  it('blocks checkout when no manual shipping rules are configured', () => {
    const res = calculateManualShipping({
      stateCode: 'CA',
      itemCount: 1,
      subtotalAfterDiscountCents: 6000,
      freeShippingCouponApplied: false,
      enabledZones: baseZones,
      rules: [],
    });

    expect(res.configured).toBe(false);
    expect(res.eligible).toBe(false);
    expect(res.shippingCents).toBeNull();
  });

  it('calculates flat rate for contiguous US', () => {
    const res = calculateManualShipping({
      stateCode: 'KS',
      itemCount: 2,
      subtotalAfterDiscountCents: 12000,
      freeShippingCouponApplied: false,
      enabledZones: baseZones,
      rules: [flatRule],
    });

    expect(res.configured).toBe(true);
    expect(res.eligible).toBe(true);
    expect(res.shippingCents).toBe(895);
  });

  it('applies free shipping over subtotal threshold', () => {
    const below = calculateManualShipping({
      stateCode: 'TX',
      itemCount: 1,
      subtotalAfterDiscountCents: 6000,
      freeShippingCouponApplied: false,
      enabledZones: baseZones,
      rules: [freeOverRule],
    });
    expect(below.shippingCents).toBe(995);

    const above = calculateManualShipping({
      stateCode: 'TX',
      itemCount: 2,
      subtotalAfterDiscountCents: 10000,
      freeShippingCouponApplied: false,
      enabledZones: baseZones,
      rules: [freeOverRule],
    });
    expect(above.shippingCents).toBe(0);
    expect(above.freeShippingApplied).toBe(true);
  });

  it('enforces Alaska, Hawaii, and US Territories zone toggles independently', () => {
    const akDisabled = calculateManualShipping({
      stateCode: 'AK',
      itemCount: 1,
      subtotalAfterDiscountCents: 6000,
      freeShippingCouponApplied: false,
      enabledZones: baseZones,
      rules: [flatRule],
    });
    expect(akDisabled.eligible).toBe(false);

    const akRule: ShippingRuleRecord = {
      ...flatRule,
      id: 'r-ak',
      name: 'Alaska Express',
      base_rate_cents: 1995,
      zone_type: 'alaska',
    };
    const akEnabled = calculateManualShipping({
      stateCode: 'AK',
      itemCount: 1,
      subtotalAfterDiscountCents: 6000,
      freeShippingCouponApplied: false,
      enabledZones: { ...baseZones, alaska: true },
      rules: [flatRule, akRule],
    });
    expect(akEnabled.eligible).toBe(true);
    expect(akEnabled.shippingCents).toBe(1995);
  });

  it('supports per-item rate and free shipping coupon override', () => {
    const perItemRule: ShippingRuleRecord = {
      ...flatRule,
      id: 'r-per-item',
      rule_type: 'per_item',
      base_rate_cents: 500,
      per_item_rate_cents: 250,
    };

    const quote = calculateManualShipping({
      stateCode: 'CA',
      itemCount: 3,
      subtotalAfterDiscountCents: 18000,
      freeShippingCouponApplied: false,
      enabledZones: baseZones,
      rules: [perItemRule],
    });
    expect(quote.shippingCents).toBe(1250);

    const couponQuote = calculateManualShipping({
      stateCode: 'CA',
      itemCount: 3,
      subtotalAfterDiscountCents: 18000,
      freeShippingCouponApplied: true,
      enabledZones: baseZones,
      rules: [perItemRule],
    });
    expect(couponQuote.shippingCents).toBe(0);
    expect(couponQuote.originalShippingCents).toBe(1250);
  });
});
