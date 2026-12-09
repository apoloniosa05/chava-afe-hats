import crypto from 'node:crypto';

export function generateOrderNumber(): string {
  const year = new Date().getUTCFullYear();
  const bytes = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `CAH-${year}-${bytes}`;
}

export function generateLookupToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export interface GuestOrderItemView {
  sku: string;
  productName: string;
  brand: string;
  variantName: string | null;
  colorName: string | null;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface GuestShipmentView {
  carrierName: string;
  trackingNumber: string;
  trackingUrl: string | null;
  shippedAt: string | null;
  estimatedDeliveryDate: string | null;
}

export interface GuestOrderView {
  orderNumber: string;
  paymentStatus: string;
  orderStatus: string;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  discountCode: string | null;
  shippingRuleName: string | null;
  estimatedPrepDays: number | null;
  estimatedDeliveryText: string | null;
  shippingAddress: {
    firstName: string;
    lastName: string;
    streetAddress: string;
    apartment?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  customerFirstName: string;
  customerLastName: string;
  paidAt: string | null;
  createdAt: string;
  items: GuestOrderItemView[];
  shipments: GuestShipmentView[];
}

export function sanitizeOrderForGuest(
  order: Record<string, unknown>,
  items: Record<string, unknown>[],
  shipments: Record<string, unknown>[]
): GuestOrderView {
  return {
    orderNumber: String(order.order_number ?? ''),
    paymentStatus: String(order.payment_status ?? 'pending'),
    orderStatus: String(order.order_status ?? 'confirmed'),
    currency: String(order.currency ?? 'USD'),
    subtotalCents: Number(order.subtotal_cents ?? 0),
    discountCents: Number(order.discount_cents ?? 0),
    shippingCents: Number(order.shipping_cents ?? 0),
    taxCents: Number(order.tax_cents ?? 0),
    totalCents: Number(order.total_cents ?? 0),
    refundedCents: Number(order.refunded_cents ?? 0),
    discountCode: order.discount_code ? String(order.discount_code) : null,
    shippingRuleName: order.shipping_rule_name ? String(order.shipping_rule_name) : null,
    estimatedPrepDays:
      typeof order.estimated_prep_days === 'number' ? order.estimated_prep_days : null,
    estimatedDeliveryText: order.estimated_delivery_text
      ? String(order.estimated_delivery_text)
      : null,
    shippingAddress: (order.shipping_address ?? {}) as GuestOrderView['shippingAddress'],
    customerFirstName: String(order.customer_first_name ?? ''),
    customerLastName: String(order.customer_last_name ?? ''),
    paidAt: order.paid_at ? String(order.paid_at) : null,
    createdAt: String(order.created_at ?? ''),
    items: items.map((item) => ({
      sku: String(item.sku ?? ''),
      productName: String(item.product_name ?? ''),
      brand: String(item.brand ?? ''),
      variantName: item.variant_name ? String(item.variant_name) : null,
      colorName: item.color_name ? String(item.color_name) : null,
      imageUrl: item.image_url ? String(item.image_url) : null,
      unitPriceCents: Number(item.unit_price_cents ?? 0),
      quantity: Number(item.quantity ?? 1),
      lineTotalCents: Number(item.line_total_cents ?? 0),
    })),
    shipments: shipments.map((s) => ({
      carrierName: String(s.carrier_name ?? ''),
      trackingNumber: String(s.tracking_number ?? ''),
      trackingUrl: s.tracking_url ? String(s.tracking_url) : null,
      shippedAt: s.shipped_at ? String(s.shipped_at) : null,
      estimatedDeliveryDate: s.estimated_delivery_date ? String(s.estimated_delivery_date) : null,
    })),
  };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ordersToCsv(orders: Record<string, unknown>[]): string {
  const headers = [
    'Order Number',
    'Created At',
    'Customer Name',
    'Email',
    'Phone',
    'Shipping State',
    'Shipping ZIP',
    'Payment Status',
    'Order Status',
    'Subtotal USD',
    'Discount USD',
    'Shipping Charged USD',
    'Actual Shipping Cost USD',
    'Tax USD',
    'Total USD',
    'Refunded USD',
  ];

  const rows = orders.map((o) => {
    const addr = (o.shipping_address ?? {}) as Record<string, unknown>;
    return [
      o.order_number,
      o.created_at,
      `${o.customer_first_name ?? ''} ${o.customer_last_name ?? ''}`.trim(),
      o.customer_email,
      o.customer_phone,
      addr.state ?? '',
      addr.zipCode ?? '',
      o.payment_status,
      o.order_status,
      ((Number(o.subtotal_cents ?? 0)) / 100).toFixed(2),
      ((Number(o.discount_cents ?? 0)) / 100).toFixed(2),
      ((Number(o.shipping_cents ?? 0)) / 100).toFixed(2),
      o.actual_shipping_cost_cents !== null && o.actual_shipping_cost_cents !== undefined
        ? (Number(o.actual_shipping_cost_cents) / 100).toFixed(2)
        : '',
      ((Number(o.tax_cents ?? 0)) / 100).toFixed(2),
      ((Number(o.total_cents ?? 0)) / 100).toFixed(2),
      ((Number(o.refunded_cents ?? 0)) / 100).toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}
