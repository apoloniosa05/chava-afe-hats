import { SITE_CONFIG } from '@/config/site';
import type { CartItem } from '@/types/cart';
import type {
  CartQuoteResponse,
  GuestOrderDetails,
  PublicStoreSettings,
  UsAddressInput,
} from '@/types/ecommerce';

export interface CheckoutInitResult {
  available: boolean;
  message: string;
}

export function initiateCheckout(items: CartItem[]): CheckoutInitResult {
  if (items.length === 0) {
    return {
      available: false,
      message: 'Your shopping bag is empty.',
    };
  }

  if (!SITE_CONFIG.commerce.checkoutEnabled) {
    return {
      available: false,
      message: 'Checkout is currently unavailable.',
    };
  }

  return {
    available: true,
    message: 'Proceeding to checkout.',
  };
}

export async function fetchPublicStoreSettings(): Promise<{
  configured: boolean;
  stripeConfigured: boolean;
  stripeMode?: 'test' | 'live' | 'unconfigured';
  shippingConfigured: boolean;
  settings: PublicStoreSettings | null;
}> {
  try {
    const res = await fetch('/api/catalog?include=settings');
    if (!res.ok) {
      return {
        configured: false,
        stripeConfigured: false,
        shippingConfigured: false,
        settings: null,
      };
    }
    return (await res.json()) as {
      configured: boolean;
      stripeConfigured: boolean;
      stripeMode?: 'test' | 'live' | 'unconfigured';
      shippingConfigured: boolean;
      settings: PublicStoreSettings | null;
    };
  } catch {
    return {
      configured: false,
      stripeConfigured: false,
      shippingConfigured: false,
      settings: null,
    };
  }
}

export async function validateCartQuote(params: {
  items: CartItem[];
  discountCode?: string | null;
  state?: string | null;
  zipCode?: string | null;
  streetAddress?: string | null;
  city?: string | null;
  selectedShippingRateId?: string | null;
}): Promise<CartQuoteResponse> {
  const payload = {
    items: params.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId ?? null,
      quantity: item.quantity,
    })),
    discountCode: params.discountCode?.trim() || null,
    state: params.state?.trim() || null,
    zipCode: params.zipCode?.trim() || null,
    streetAddress: params.streetAddress?.trim() || null,
    city: params.city?.trim() || null,
    selectedShippingRateId: params.selectedShippingRateId?.trim() || null,
  };

  const res = await fetch('/api/cart', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as CartQuoteResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to validate cart with server.');
  }
  return data;
}

export interface CreateCheckoutPayload {
  items: CartItem[];
  email: string;
  phone: string;
  shippingAddress: UsAddressInput;
  billingSameAsShipping: boolean;
  billingAddress?: UsAddressInput | null;
  discountCode?: string | null;
  policiesAccepted: boolean;
  customerNotes?: string;
  idempotencyKey: string;
  selectedShippingRateId?: string | null;
  accessToken?: string | null;
}

export async function createCheckoutSession(payload: CreateCheckoutPayload): Promise<{
  checkoutUrl?: string;
  sessionId: string;
  orderNumber: string;
  publicToken: string;
}> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (payload.accessToken) {
    headers.Authorization = `Bearer ${payload.accessToken}`;
  }

  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      items: payload.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId ?? null,
        quantity: i.quantity,
      })),
      email: payload.email,
      phone: payload.phone,
      shippingAddress: payload.shippingAddress,
      billingSameAsShipping: payload.billingSameAsShipping,
      billingAddress: payload.billingAddress ?? null,
      discountCode: payload.discountCode?.trim() || null,
      policiesAccepted: payload.policiesAccepted,
      customerNotes: payload.customerNotes ?? '',
      idempotencyKey: payload.idempotencyKey,
      selectedShippingRateId: payload.selectedShippingRateId ?? null,
    }),
  });

  const data = (await res.json()) as {
    checkoutUrl?: string;
    sessionId?: string;
    orderNumber?: string;
    publicToken?: string;
    error?: string;
  };
  if (!res.ok || !data.orderNumber) {
    throw new Error(data.error || 'Unable to start Stripe Checkout.');
  }

  return {
    checkoutUrl: data.checkoutUrl,
    sessionId: data.sessionId ?? '',
    orderNumber: data.orderNumber,
    publicToken: data.publicToken ?? '',
  };
}

export async function lookupGuestOrder(params: {
  orderNumber?: string;
  token?: string;
  email?: string;
  sessionId?: string;
}): Promise<GuestOrderDetails> {
  const search = new URLSearchParams();
  if (params.orderNumber) search.set('order', params.orderNumber);
  if (params.token) search.set('token', params.token);
  if (params.email) search.set('email', params.email);
  if (params.sessionId) search.set('session_id', params.sessionId);

  const res = await fetch(`/api/orders?${search.toString()}`);
  const data = (await res.json()) as { order?: GuestOrderDetails; error?: string };
  if (!res.ok || !data.order) {
    throw new Error(data.error || 'Order not found.');
  }
  return data.order;
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  orderNumber?: string;
  subject: string;
  message: string;
}): Promise<string> {
  const res = await fetch('/api/orders?action=contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to send your message.');
  }
  return data.message || 'Message sent.';
}
