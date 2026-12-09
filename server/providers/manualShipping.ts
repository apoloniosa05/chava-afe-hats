import { calculateManualShipping } from '../lib/shipping.js';
import type { ShippingProvider, ShippingQuoteParams } from './types.js';

/**
 * Current production shipping provider: evaluates owner-configured manual shipping rules
 * without calling external carrier APIs or generating carrier labels.
 */
export class ManualShippingProvider implements ShippingProvider {
  readonly id = 'manual';
  readonly supportsLabelGeneration = false;

  async quote(params: ShippingQuoteParams) {
    return calculateManualShipping({
      stateCode: params.stateCode,
      itemCount: params.itemCount,
      subtotalAfterDiscountCents: params.subtotalAfterDiscountCents,
      freeShippingCouponApplied: params.freeShippingCouponApplied,
      enabledZones: params.enabledZones,
      rules: params.rules,
    });
  }
}

export const manualShippingProvider = new ManualShippingProvider();
