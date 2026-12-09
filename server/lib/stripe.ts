import Stripe from 'stripe';
import { getServerEnv } from './env.js';

let stripeClient: Stripe | null = null;
let stripeKeyCached = '';

export function getStripeClient(): Stripe {
  const env = getServerEnv();
  if (!env.stripeSecretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured.');
  }

  if (!stripeClient || stripeKeyCached !== env.stripeSecretKey) {
    stripeClient = new Stripe(env.stripeSecretKey);
    stripeKeyCached = env.stripeSecretKey;
  }

  return stripeClient;
}

export interface StripeCheckoutLineItem {
  name: string;
  description?: string;
  imageUrl?: string | null;
  unitPriceCents: number;
  quantity: number;
  taxCode?: string;
  taxable?: boolean;
}

export interface CreateHostedCheckoutParams {
  orderId: string;
  orderNumber: string;
  lookupToken: string;
  idempotencyKey: string;
  customerEmail: string;
  items: StripeCheckoutLineItem[];
  discountCents: number;
  discountCode?: string | null;
  shippingCents: number;
  shippingLabel: string;
  stripeTaxEnabled: boolean;
  appUrl: string;
}

function toAbsolutePublicImageUrl(src: string | null | undefined, appUrl: string): string[] {
  if (!src) return [];
  if (/^https?:\/\//i.test(src)) return [src];
  if (src.startsWith('/') && /^https:\/\//i.test(appUrl)) {
    return [`${appUrl}${src}`];
  }
  return [];
}

export async function createHostedStripeCheckoutSession(
  params: CreateHostedCheckoutParams
): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();

  let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;
  if (params.discountCents > 0) {
    const coupon = await stripe.coupons.create(
      {
        amount_off: params.discountCents,
        currency: 'usd',
        duration: 'once',
        name: params.discountCode ? `Promo: ${params.discountCode}` : 'Order Discount',
      },
      { idempotencyKey: `coupon_${params.idempotencyKey}` }
    );
    discounts = [{ coupon: coupon.id }];
  }

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = params.items.map((item) => ({
    quantity: item.quantity,
    price_data: {
      currency: 'usd',
      unit_amount: item.unitPriceCents,
      tax_behavior: 'exclusive',
      product_data: {
        name: item.name,
        ...(item.description ? { description: item.description } : {}),
        images: toAbsolutePublicImageUrl(item.imageUrl, params.appUrl),
        ...(params.stripeTaxEnabled && item.taxable !== false && item.taxCode
          ? { tax_code: item.taxCode }
          : {}),
      },
    },
  }));

  const expiresAtUnix = Math.floor(Date.now() / 1000) + 30 * 60;

  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      customer_email: params.customerEmail,
      line_items: lineItems,
      ...(discounts ? { discounts } : {}),
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: {
              amount: params.shippingCents,
              currency: 'usd',
            },
            display_name: params.shippingLabel,
            tax_behavior: 'exclusive',
            ...(params.stripeTaxEnabled ? { tax_code: 'txcd_92010001' } : {}),
          },
        },
      ],
      ...(params.stripeTaxEnabled
        ? {
            automatic_tax: { enabled: true },
          }
        : {}),
      expires_at: expiresAtUnix,
      success_url: `${params.appUrl}/order-confirmation?order=${encodeURIComponent(
        params.orderNumber
      )}&token=${encodeURIComponent(params.lookupToken)}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${params.appUrl}/payment-failed?reason=cancelled&order=${encodeURIComponent(
        params.orderNumber
      )}`,
      metadata: {
        order_id: params.orderId,
        order_number: params.orderNumber,
        lookup_token: params.lookupToken,
      },
      payment_intent_data: {
        metadata: {
          order_id: params.orderId,
          order_number: params.orderNumber,
        },
      },
    },
    { idempotencyKey: `checkout_session_${params.idempotencyKey}` }
  );

  return session;
}

export function constructStripeWebhookEvent(rawBody: string, signature: string): Stripe.Event {
  const env = getServerEnv();
  if (!env.stripeWebhookSecret) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured.');
  }
  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
}
