import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  validateCartAgainstDatabase: vi.fn(),
  getStripeMode: vi.fn(),
  isSupabaseAdminConfigured: vi.fn(),
  createHostedStripeCheckoutSession: vi.fn(),
  constructStripeWebhookEvent: vi.fn(),
  getStripeClient: vi.fn(),
  sendTrackedEmail: vi.fn(),
  requireAdmin: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@server/lib/cartServer', () => ({
  validateCartAgainstDatabase: mocks.validateCartAgainstDatabase,
}));

vi.mock('@server/lib/env', () => ({
  getServerEnv: () => ({
    appUrl: 'https://chavaafehats.test',
    supabaseUrl: 'https://proj.supabase.co',
    supabaseAnonKey: 'anon',
    supabaseServiceRoleKey: 'service-role',
    stripeSecretKey: 'sk_test_mock',
    stripeWebhookSecret: 'whsec_mock',
    resendApiKey: 're_mock',
    storeName: 'CHAVA HATS × AFE HATS',
    storeEmail: 'orders@chavaafehats.test',
    cronSecret: 'cron-secret',
    commerceMode: 'live',
  }),
  getStripeMode: mocks.getStripeMode,
  isSupabaseAdminConfigured: mocks.isSupabaseAdminConfigured,
}));

vi.mock('@server/lib/stripe', () => ({
  createHostedStripeCheckoutSession: mocks.createHostedStripeCheckoutSession,
  constructStripeWebhookEvent: mocks.constructStripeWebhookEvent,
  getStripeClient: mocks.getStripeClient,
}));

vi.mock('@server/lib/email', () => ({
  sendTrackedEmail: mocks.sendTrackedEmail,
}));

vi.mock('@server/lib/adminAuth', () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock('@server/lib/supabase', () => ({
  getSupabaseAdmin: () => ({
    rpc: mocks.rpc,
    from: mocks.from,
  }),
  extractBearerToken: () => null,
  verifySupabaseAccessToken: async () => null,
}));

import { POST as cartPost } from '../../api/cart';
import { POST as checkoutPost } from '../../api/checkout';
import { POST as webhookPost } from '../../api/webhooks/stripe';
import { GET as ordersGet } from '../../api/orders';
import { GET as adminProductsGet } from '../../api/admin/products';

function makeChain(result: { data?: unknown; error?: unknown } = { data: null, error: null }) {
  const chain: Record<string, unknown> = {
    select: () => chain,
    insert: () => chain,
    update: () => chain,
    upsert: () => chain,
    delete: () => chain,
    eq: () => chain,
    neq: () => chain,
    in: () => chain,
    order: () => chain,
    limit: () => chain,
    maybeSingle: async () => result,
    single: async () => result,
    then: (resolve: (val: unknown) => void) => resolve(result),
  };
  return chain;
}

describe('E-commerce API integration flows (mocked external SDKs)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseAdminConfigured.mockReturnValue(true);
    mocks.getStripeMode.mockReturnValue('test');
  });

  it('POST /api/cart returns authoritative server subtotal, discount, and shipping', async () => {
    mocks.validateCartAgainstDatabase.mockResolvedValue({
      settings: { stripe_tax_enabled: true, commerce_live_enabled: true, enabled_zones: {} },
      items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 2, lineTotalCents: 12000 }],
      stockIssues: [],
      subtotalCents: 12000,
      itemCount: 2,
      discount: { valid: true, code: 'FAM10', discountCents: 1200, freeShipping: false },
      shipping: { configured: true, eligible: true, shippingCents: 895, ruleName: 'Flat US' },
      totalBeforeTaxCents: 11695,
      canCheckout: true,
      checkoutBlockReason: null,
    });

    const req = new Request('http://localhost/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 2 }],
        discountCode: 'FAM10',
        state: 'CA',
      }),
    });

    const res = await cartPost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.subtotalCents).toBe(12000);
    expect(body.totalBeforeTaxCents).toBe(11695);
    expect(body.canCheckout).toBe(true);
  });

  it('POST /api/checkout returns 409 when concurrent purchase exhausts last unit reservation', async () => {
    mocks.validateCartAgainstDatabase.mockResolvedValue({
      settings: { stripe_tax_enabled: false, commerce_live_enabled: true, enabled_zones: { contiguous_us: true } },
      items: [
        {
          productId: '11111111-1111-4111-8111-111111111111',
          variantId: null,
          sku: 'CHAVA-001',
          productName: 'Chalino',
          brand: 'chava',
          model: null,
          variantName: null,
          colorName: null,
          imageUrl: null,
          unitPriceCents: 6000,
          unitCostCents: null,
          quantity: 1,
          lineTotalCents: 6000,
          availableStock: 1,
          taxCode: 'txcd_99999999',
          taxable: true,
        },
      ],
      stockIssues: [],
      subtotalCents: 6000,
      itemCount: 1,
      discount: { valid: false, code: '', discountCents: 0, freeShipping: false },
      shipping: { configured: true, eligible: true, ruleId: 'r1', ruleName: 'Flat', shippingCents: 800, estimatedPrepDays: 2, estimatedDeliveryText: '3-5 days' },
      totalBeforeTaxCents: 6800,
      canCheckout: true,
      checkoutBlockReason: null,
    });

    mocks.from.mockImplementation((table: string) => {
      if (table === 'orders') return makeChain({ data: { id: 'order-1' }, error: null });
      if (table === 'customers') return makeChain({ data: { id: 'cust-1' }, error: null });
      return makeChain({ data: null, error: null });
    });

    // Simulate second concurrent buyer hitting INSUFFICIENT_STOCK in atomic PostgreSQL RPC
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: 'INSUFFICIENT_STOCK:11111111-1111-4111-8111-111111111111:none:0' },
    });

    const req = new Request('http://localhost/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
      body: JSON.stringify({
        items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
        email: 'lastunit@example.com',
        phone: '555-888-9999',
        shippingAddress: {
          firstName: 'Sam',
          lastName: 'Lopez',
          streetAddress: '100 Main St',
          city: 'Wichita',
          state: 'KS',
          zipCode: '67202',
          country: 'US',
        },
        billingSameAsShipping: true,
        policiesAccepted: true,
        idempotencyKey: 'idem-concurrent-test-1',
      }),
    });

    const res = await checkoutPost(req);
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.code).toBe('INSUFFICIENT_STOCK');
  });

  it('POST /api/webhooks/stripe rejects invalid signature and deduplicates processed events', async () => {
    mocks.constructStripeWebhookEvent.mockImplementation(() => {
      throw new Error('Signature verification failed');
    });

    const invalidReq = new Request('http://localhost/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': 'bad_sig' },
      body: '{}',
    });
    const invalidRes = await webhookPost(invalidReq);
    expect(invalidRes.status).toBe(400);

    // Valid duplicate event returns { duplicate: true } without re-confirming
    mocks.constructStripeWebhookEvent.mockReturnValue({
      id: 'evt_dup_1',
      type: 'checkout.session.completed',
      data: { object: {} },
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'webhook_events') {
        return makeChain({ data: { id: 'w1', status: 'processed' }, error: null });
      }
      return makeChain({ data: null, error: null });
    });

    const dupReq = new Request('http://localhost/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': 'valid_sig' },
      body: '{}',
    });
    const dupRes = await webhookPost(dupReq);
    expect(dupRes.status).toBe(200);
    expect(await dupRes.json()).toEqual({ received: true, duplicate: true });
  });

  it('GET /api/orders rejects wrong lookup token without leaking order PII', async () => {
    mocks.from.mockImplementation((table: string) => {
      if (table === 'orders') {
        return makeChain({
          data: {
            id: 'ord-1',
            order_number: 'CAH-2026-ABCD1234',
            public_lookup_token: 'secret-token-xyz',
            customer_email: 'real@example.com',
          },
          error: null,
        });
      }
      return makeChain({ data: [], error: null });
    });

    const badReq = new Request(
      'http://localhost/api/orders?order=CAH-2026-ABCD1234&token=wrong-token'
    );
    const badRes = await ordersGet(badReq);
    expect(badRes.status).toBe(404);
  });

  it('GET /api/admin/products enforces authentication gate', async () => {
    mocks.requireAdmin.mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: 'Authentication required' }), { status: 401 }),
    });

    const res = await adminProductsGet(new Request('http://localhost/api/admin/products'));
    expect(res.status).toBe(401);
  });
});
