import {
  isUsStateShippingEnabled,
  type EnabledShippingZones,
  type UsZoneType,
} from './usGeo.js';
import type { ShippoRateOption } from './shippo.js';

export type ShippingRuleType =
  | 'flat_rate'
  | 'free'
  | 'free_over_subtotal'
  | 'per_item'
  | 'tiered_quantity';

export type ShippingRuleZone = UsZoneType | 'custom_states';

export interface ShippingRuleRecord {
  id: string;
  name: string;
  description: string | null;
  rule_type: ShippingRuleType;
  base_rate_cents: number;
  per_item_rate_cents: number;
  free_threshold_cents: number | null;
  min_quantity: number;
  max_quantity: number | null;
  zone_type: ShippingRuleZone;
  states: string[];
  estimated_prep_days: number;
  estimated_delivery_text: string;
  priority: number;
  active: boolean;
}

export interface ShippingCalculationInput {
  stateCode: string;
  itemCount: number;
  subtotalAfterDiscountCents: number;
  freeShippingCouponApplied: boolean;
  enabledZones: EnabledShippingZones;
  rules: ShippingRuleRecord[];
}

export interface ShippingQuoteResult {
  configured: boolean;
  eligible: boolean;
  provider?: 'manual' | 'shippo';
  ruleId: string | null;
  ruleName: string | null;
  shippingCents: number | null;
  originalShippingCents: number | null;
  freeShippingApplied: boolean;
  estimatedPrepDays: number | null;
  estimatedDeliveryText: string | null;
  zone: UsZoneType | null;
  selectedRateId?: string | null;
  shipmentId?: string | null;
  carrierName?: string | null;
  serviceName?: string | null;
  availableRates?: ShippoRateOption[];
  reason?: string;
}

function ruleMatchesLocation(
  rule: ShippingRuleRecord,
  stateCode: string,
  zone: UsZoneType
): boolean {
  if (!rule.active) return false;
  const upperState = stateCode.trim().toUpperCase();
  const ruleStates = (rule.states ?? []).map((s) => s.trim().toUpperCase());

  if (rule.zone_type === 'custom_states') {
    return ruleStates.includes(upperState);
  }

  if (rule.zone_type !== zone) {
    return false;
  }

  if (ruleStates.length > 0 && !ruleStates.includes(upperState)) {
    return false;
  }

  return true;
}

function ruleMatchesQuantity(rule: ShippingRuleRecord, itemCount: number): boolean {
  if (itemCount < rule.min_quantity) return false;
  if (rule.max_quantity !== null && itemCount > rule.max_quantity) return false;
  return true;
}

function computeRuleRateCents(
  rule: ShippingRuleRecord,
  itemCount: number,
  subtotalAfterDiscountCents: number
): number {
  switch (rule.rule_type) {
    case 'free':
      return 0;
    case 'flat_rate':
      return Math.max(0, rule.base_rate_cents);
    case 'free_over_subtotal':
      if (
        rule.free_threshold_cents !== null &&
        subtotalAfterDiscountCents >= rule.free_threshold_cents
      ) {
        return 0;
      }
      return Math.max(0, rule.base_rate_cents);
    case 'per_item':
      return Math.max(0, rule.base_rate_cents + rule.per_item_rate_cents * itemCount);
    case 'tiered_quantity':
      return Math.max(0, rule.base_rate_cents);
  }
}

export function calculateManualShipping(input: ShippingCalculationInput): ShippingQuoteResult {
  const activeRules = input.rules.filter((r) => r.active);
  if (activeRules.length === 0) {
    return {
      configured: false,
      eligible: false,
      ruleId: null,
      ruleName: null,
      shippingCents: null,
      originalShippingCents: null,
      freeShippingApplied: false,
      estimatedPrepDays: null,
      estimatedDeliveryText: null,
      zone: null,
      reason: 'Shipping rates have not been configured by the store owner yet.',
    };
  }

  const zoneCheck = isUsStateShippingEnabled(input.stateCode, input.enabledZones);
  if (!zoneCheck.enabled || !zoneCheck.zone) {
    return {
      configured: true,
      eligible: false,
      ruleId: null,
      ruleName: null,
      shippingCents: null,
      originalShippingCents: null,
      freeShippingApplied: false,
      estimatedPrepDays: null,
      estimatedDeliveryText: null,
      zone: zoneCheck.zone,
      reason: zoneCheck.reason,
    };
  }

  const matchingRules = activeRules
    .filter(
      (rule) =>
        ruleMatchesLocation(rule, input.stateCode, zoneCheck.zone!) &&
        ruleMatchesQuantity(rule, input.itemCount)
    )
    .sort((a, b) => {
      // Prefer custom_states overrides first, then lower priority number, then lower rate
      if (a.zone_type !== b.zone_type) {
        if (a.zone_type === 'custom_states') return -1;
        if (b.zone_type === 'custom_states') return 1;
      }
      if (a.priority !== b.priority) return a.priority - b.priority;
      return (
        computeRuleRateCents(a, input.itemCount, input.subtotalAfterDiscountCents) -
        computeRuleRateCents(b, input.itemCount, input.subtotalAfterDiscountCents)
      );
    });

  const selected = matchingRules[0];
  if (!selected) {
    return {
      configured: true,
      eligible: false,
      ruleId: null,
      ruleName: null,
      shippingCents: null,
      originalShippingCents: null,
      freeShippingApplied: false,
      estimatedPrepDays: null,
      estimatedDeliveryText: null,
      zone: zoneCheck.zone,
      reason: `No manual shipping rule covers ${input.stateCode.toUpperCase()} for ${input.itemCount} item(s).`,
    };
  }

  const originalShippingCents = computeRuleRateCents(
    selected,
    input.itemCount,
    input.subtotalAfterDiscountCents
  );
  const shippingCents = input.freeShippingCouponApplied ? 0 : originalShippingCents;

  return {
    configured: true,
    eligible: true,
    ruleId: selected.id,
    ruleName: selected.name,
    shippingCents,
    originalShippingCents,
    freeShippingApplied: shippingCents === 0,
    estimatedPrepDays: selected.estimated_prep_days,
    estimatedDeliveryText: selected.estimated_delivery_text,
    zone: zoneCheck.zone,
  };
}
