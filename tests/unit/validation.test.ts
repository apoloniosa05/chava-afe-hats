import { describe, expect, it } from 'vitest';
import { checkoutInputSchema } from '@server/lib/validation';
import { isValidUsStateCode, isValidUsZipCode } from '@server/lib/usGeo';
import { calculateCartSubtotal } from '@/lib/cartCalculations';

describe('U.S. validation & cart math', () => {
  it('validates U.S. state codes and ZIP formats', () => {
    expect(isValidUsStateCode('ca')).toBe(true);
    expect(isValidUsStateCode('PR')).toBe(true);
    expect(isValidUsStateCode('XX')).toBe(false);

    expect(isValidUsZipCode('90210')).toBe(true);
    expect(isValidUsZipCode('66210-1234')).toBe(true);
    expect(isValidUsZipCode('9021')).toBe(false);
    expect(isValidUsZipCode('ABCDE')).toBe(false);
  });

  it('requires policies acceptance and valid US address on guest checkout', () => {
    const valid = checkoutInputSchema.safeParse({
      items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
      email: 'buyer@example.com',
      phone: '555-123-4567',
      shippingAddress: {
        firstName: 'Alex',
        lastName: 'Rivera',
        streetAddress: '742 Evergreen Terrace',
        apartment: '',
        city: 'Los Angeles',
        state: 'ca',
        zipCode: '90001',
        country: 'US',
      },
      billingSameAsShipping: true,
      policiesAccepted: true,
      idempotencyKey: 'idem-12345678',
    });
    expect(valid.success).toBe(true);

    const missingPolicies = checkoutInputSchema.safeParse({
      items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
      email: 'buyer@example.com',
      phone: '555-123-4567',
      shippingAddress: {
        firstName: 'Alex',
        lastName: 'Rivera',
        streetAddress: '742 Evergreen Terrace',
        city: 'Los Angeles',
        state: 'CA',
        zipCode: '90001',
        country: 'US',
      },
      policiesAccepted: false,
      idempotencyKey: 'idem-12345678',
    });
    expect(missingPolicies.success).toBe(false);
  });

  it('computes cart subtotal accurately in integer cents without float drift', () => {
    const summary = calculateCartSubtotal(
      [
        {
          productId: 'p1',
          sku: 'SKU-1',
          name: 'Cap 1',
          brand: 'chava',
          collection: 'CHAVA HATS',
          image: '/a.webp',
          price: 59.99,
          currency: 'USD',
          quantity: 3,
          isDemo: false,
        },
      ],
      'USD'
    );
    expect(summary.subtotalCents).toBe(17997);
    expect(summary.formattedSubtotal).toBe('$179.97');
  });
});
