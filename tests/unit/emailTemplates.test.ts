import { describe, expect, it } from 'vitest';
import {
  buildAdminNewOrderEmail,
  buildCustomerOrderConfirmedEmail,
  buildDropBroadcastEmail,
  buildNewsletterWelcomeEmail,
  buildTestPreviewEmail,
  buildTrackingAddedEmail,
  type OrderEmailContext,
} from '../../server/lib/emailTemplates';

function makeContext(overrides: Partial<OrderEmailContext> = {}): OrderEmailContext {
  return {
    storeName: 'CHAVA HATS × AFE HATS',
    storeEmail: 'orders@afehats.com',
    appUrl: 'https://www.afehats.com',
    orderNumber: 'AFE-2026-0001',
    lookupToken: 'tok_secret_123',
    customerFirstName: 'Carlos',
    customerLastName: 'Mendoza',
    customerEmail: 'carlos@example.com',
    shippingAddress: {
      firstName: 'Carlos',
      lastName: 'Mendoza',
      streetAddress: '3812 24th Ave',
      city: 'Sacramento',
      state: 'CA',
      zipCode: '95820',
      country: 'US',
    },
    subtotalCents: 6000,
    discountCents: 0,
    shippingCents: 700,
    taxCents: 525,
    totalCents: 7225,
    items: [
      {
        productName: 'AFE Signature Cap',
        variantName: 'Black / Gold',
        sku: 'AFE-001',
        quantity: 1,
        unitPriceCents: 6000,
        lineTotalCents: 6000,
        imageUrl: '/images/products/gorra-1.jpg',
      },
    ],
    ...overrides,
  };
}

describe('branded email templates', () => {
  it('renders custom banner, social links, USD total, escapes XSS, and avoids /track-order', () => {
    const ctx = makeContext({
      customerFirstName: '<script>alert(1)</script>',
    });
    const res = buildCustomerOrderConfirmedEmail(ctx);

    expect(res.subject).toContain('AFE-2026-0001');
    expect(res.html).toContain('https://www.afehats.com/images/banners/email-thank-you-banner.jpg');
    expect(res.html).toContain('https://www.instagram.com/afe.hats');
    expect(res.html).toContain('https://www.tiktok.com/@afe.hats');
    expect(res.html).toContain('https://www.facebook.com/share/1A88T3nR6t/');
    expect(res.html).toContain('$72.25');
    expect(res.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.html).not.toContain('<script>');
    expect(res.html).not.toContain('/track-order');
  });

  it('includes carrier tracking details and direct carrier URL on shipped email', () => {
    const ctx = makeContext({
      tracking: {
        carrierName: 'USPS Ground Advantage',
        trackingNumber: '9400111899223344556677',
        trackingUrl: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223344556677',
        estimatedDeliveryDate: 'Dec 15, 2026',
      },
    });
    const res = buildTrackingAddedEmail(ctx);

    expect(res.subject).toContain('AFE-2026-0001');
    expect(res.html).toContain('USPS Ground Advantage');
    expect(res.html).toContain('9400111899223344556677');
    expect(res.html).toContain('https://tools.usps.com/go/TrackConfirmAction');
    expect(res.html).toContain('3. Shipped');
  });

  it('builds test preview email with official banner and sample cap', () => {
    const res = buildTestPreviewEmail({
      storeName: 'CHAVA HATS × AFE HATS',
      storeEmail: 'orders@afehats.com',
      appUrl: 'https://www.afehats.com',
      recipientEmail: 'afehats01@gmail.com',
      sampleProduct: {
        name: 'AFE Corona Cap',
        sku: 'AFE-COR-01',
        priceCents: 6500,
        imageUrl: '/images/products/gorra-2.jpg',
      },
    });

    expect(res.subject).toContain('[Resend Test]');
    expect(res.html).toContain('email-thank-you-banner.jpg');
    expect(res.html).toContain('AFE Corona Cap');
    expect(res.html).toContain('$65.00');
  });

  it('points admin new order alert directly to /admin without consumer banner', () => {
    const res = buildAdminNewOrderEmail(makeContext());

    expect(res.subject).toContain('[New Order] AFE-2026-0001');
    expect(res.html).toContain('https://www.afehats.com/admin');
    expect(res.html).not.toContain('email-thank-you-banner.jpg');
  });

  it('builds VIP Drop Club welcome email in EN and ES with VIP banner, member number, and featured caps', () => {
    const en = buildNewsletterWelcomeEmail({
      storeName: 'CHAVA HATS × AFE HATS',
      storeEmail: 'orders@afehats.com',
      appUrl: 'https://www.afehats.com',
      recipientEmail: 'vip@example.com',
      language: 'en',
      memberNumber: 12,
      featuredProducts: [
        {
          name: 'AFE Classic Cap',
          sku: 'AFE-001',
          priceCents: 6000,
          imageUrl: '/images/products/afe-001/front.webp',
        },
      ],
    });

    expect(en.subject).toContain('#0012');
    expect(en.html).toContain('email-vip-drop-banner.jpg');
    expect(en.html).toContain('MEMBER #0012');
    expect(en.html).toContain('AFE Classic Cap');
    expect(en.html).toContain('$60.00');

    const es = buildNewsletterWelcomeEmail({
      storeName: 'CHAVA HATS × AFE HATS',
      storeEmail: 'orders@afehats.com',
      appUrl: 'https://www.afehats.com',
      recipientEmail: 'socio@example.com',
      language: 'es',
      memberNumber: 5,
    });

    expect(es.subject).toContain('Bienvenido al VIP Drop Club (#0005)');
    expect(es.html).toContain('MIEMBRO #0005');
    expect(es.html).toContain('VER CATÁLOGO OFICIAL');
  });

  it('builds Drop Broadcast email with escaped message, promo ticket, and featured caps', () => {
    const res = buildDropBroadcastEmail({
      storeName: 'CHAVA HATS × AFE HATS',
      storeEmail: 'orders@afehats.com',
      appUrl: 'https://www.afehats.com',
      subject: 'DROP 02 LIVE',
      headline: 'NIGHT EDITION CAPS',
      message: 'Line one\nLine two <script>bad()</script>',
      ctaLabel: 'CLAIM NOW',
      ctaUrl: 'https://www.afehats.com/#catalog',
      promoCode: { code: 'VIP20', description: '20% off first 24 hours' },
      featuredProducts: [
        {
          name: 'CHAVA Stealth Cap',
          sku: 'CHAVA-001',
          priceCents: 6500,
          salePriceCents: 5500,
          imageUrl: '/images/products/chava-001/front.webp',
        },
      ],
    });

    expect(res.subject).toBe('DROP 02 LIVE');
    expect(res.html).toContain('email-vip-drop-banner.jpg');
    expect(res.html).toContain('Line one<br/>Line two &lt;script&gt;bad()&lt;/script&gt;');
    expect(res.html).toContain('VIP20');
    expect(res.html).toContain('CHAVA Stealth Cap');
    expect(res.html).toContain('$55.00');
    expect(res.html).not.toContain('<script>');
  });
});
