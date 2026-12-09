export type DiscountType = 'percentage' | 'fixed_amount' | 'free_shipping';

export interface DiscountCodeRecord {
  id: string;
  code: string;
  description: string | null;
  type: DiscountType;
  value: number;
  min_subtotal_cents: number;
  applicable_product_ids: string[] | null;
  max_uses: number | null;
  uses_count: number;
  starts_at: string | null;
  expires_at: string | null;
  active: boolean;
}

export interface DiscountableLineItem {
  productId: string;
  lineTotalCents: number;
}

export interface DiscountEvaluationResult {
  valid: boolean;
  code: string;
  type?: DiscountType;
  discountCents: number;
  freeShipping: boolean;
  description?: string | null;
  reason?: string;
}

export function evaluateDiscountCode(
  record: DiscountCodeRecord | null | undefined,
  rawCode: string,
  items: DiscountableLineItem[],
  now: Date = new Date()
): DiscountEvaluationResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, code: '', discountCents: 0, freeShipping: false };
  }

  if (!record || !record.active) {
    return {
      valid: false,
      code,
      discountCents: 0,
      freeShipping: false,
      reason: 'Promo code is invalid or inactive.',
    };
  }

  if (record.starts_at && new Date(record.starts_at).getTime() > now.getTime()) {
    return {
      valid: false,
      code,
      discountCents: 0,
      freeShipping: false,
      reason: 'This promotion has not started yet.',
    };
  }

  if (record.expires_at && new Date(record.expires_at).getTime() < now.getTime()) {
    return {
      valid: false,
      code,
      discountCents: 0,
      freeShipping: false,
      reason: 'This promo code has expired.',
    };
  }

  if (record.max_uses !== null && record.uses_count >= record.max_uses) {
    return {
      valid: false,
      code,
      discountCents: 0,
      freeShipping: false,
      reason: 'This promo code has reached its maximum usage limit.',
    };
  }

  const totalSubtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  if (totalSubtotalCents < record.min_subtotal_cents) {
    const minDollars = (record.min_subtotal_cents / 100).toFixed(2);
    return {
      valid: false,
      code,
      discountCents: 0,
      freeShipping: false,
      reason: `Minimum order subtotal of $${minDollars} USD is required for this promo code.`,
    };
  }

  const scopedIds =
    record.applicable_product_ids && record.applicable_product_ids.length > 0
      ? new Set(record.applicable_product_ids)
      : null;

  const eligibleSubtotalCents = scopedIds
    ? items
        .filter((i) => scopedIds.has(i.productId))
        .reduce((sum, i) => sum + i.lineTotalCents, 0)
    : totalSubtotalCents;

  if (scopedIds && eligibleSubtotalCents === 0) {
    return {
      valid: false,
      code,
      discountCents: 0,
      freeShipping: false,
      reason: 'This promo code does not apply to the items in your bag.',
    };
  }

  if (record.type === 'free_shipping') {
    return {
      valid: true,
      code: record.code,
      type: record.type,
      discountCents: 0,
      freeShipping: true,
      description: record.description,
    };
  }

  if (record.type === 'percentage') {
    const pct = Math.min(Math.max(record.value, 0), 100);
    const discountCents = Math.round((eligibleSubtotalCents * pct) / 100);
    return {
      valid: true,
      code: record.code,
      type: record.type,
      discountCents: Math.min(discountCents, eligibleSubtotalCents),
      freeShipping: false,
      description: record.description,
    };
  }

  // fixed_amount (value stored in integer cents)
  const discountCents = Math.min(Math.max(record.value, 0), eligibleSubtotalCents);
  return {
    valid: true,
    code: record.code,
    type: record.type,
    discountCents,
    freeShipping: false,
    description: record.description,
  };
}
