import type { ShippingQuoteResult, ShippingRuleRecord } from '../lib/shipping.js';
import type { EnabledShippingZones } from '../lib/usGeo.js';

/**
 * Modular provider contracts prepared for future carrier APIs, payment methods,
 * loyalty/rewards, gift cards, and abandoned-cart recovery without refactoring core flows.
 */
export interface ShippingQuoteParams {
  stateCode: string;
  zipCode?: string;
  itemCount: number;
  subtotalAfterDiscountCents: number;
  freeShippingCouponApplied: boolean;
  enabledZones: EnabledShippingZones;
  rules: ShippingRuleRecord[];
}

export interface ShippingProvider {
  readonly id: string;
  readonly supportsLabelGeneration: boolean;
  quote(params: ShippingQuoteParams): Promise<ShippingQuoteResult>;
}

export interface PaymentProvider {
  readonly id: string;
  createCheckoutSession(params: Record<string, unknown>): Promise<{ url: string; sessionId: string }>;
  refund(params: { paymentIntentId: string; amountCents?: number; reason?: string }): Promise<{ refundId: string }>;
}

export interface LoyaltyHook {
  onOrderPaid(orderId: string, customerEmail: string, totalCents: number): Promise<void>;
}

export interface GiftCardHook {
  validateBalance(code: string): Promise<{ valid: boolean; balanceCents: number }>;
  redeem(code: string, amountCents: number, orderId: string): Promise<void>;
}

export interface AbandonedCartHook {
  recordCheckoutStarted(cartToken: string, email: string): Promise<void>;
  markRecovered(cartToken: string, orderId: string): Promise<void>;
}
