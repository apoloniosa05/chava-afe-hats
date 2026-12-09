export interface EmailOrderItem {
  productName: string;
  variantName?: string | null;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  imageUrl?: string | null;
}

export interface OrderEmailContext {
  storeName: string;
  storeEmail: string;
  appUrl: string;
  logoUrl?: string;
  orderNumber: string;
  lookupToken: string;
  customerFirstName: string;
  customerLastName: string;
  customerEmail: string;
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
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents?: number;
  items: EmailOrderItem[];
  tracking?: {
    carrierName: string;
    trackingNumber: string;
    trackingUrl?: string | null;
    estimatedDeliveryDate?: string | null;
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function usd(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

function resolveImg(url: string | null | undefined, appUrl: string): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${appUrl}${url.startsWith('/') ? '' : '/'}${url}`;
}

function renderLayout(params: {
  storeName: string;
  storeEmail: string;
  appUrl: string;
  logoUrl?: string;
  eyebrow: string;
  heading: string;
  intro: string;
  bodyHtml: string;
}): string {
  const logoSrc = resolveImg(params.logoUrl || '/images/logos/logo-chava-premium.png', params.appUrl);

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#080808;color:#F1EEE8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#080808;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#151515;border:1px solid #292929;border-radius:2px;">
          <tr>
            <td style="padding:28px 32px;border-bottom:1px solid #292929;background-color:#101010;">
              <table width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(params.storeName)}" height="36" style="display:block;height:36px;width:auto;" />
                  </td>
                  <td align="right" style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#1E5EFF;font-weight:700;">
                    ${escapeHtml(params.eyebrow)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:26px;line-height:1.15;letter-spacing:-0.02em;color:#F1EEE8;text-transform:uppercase;">
                ${escapeHtml(params.heading)}
              </h1>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#C0C0C0;">
                ${escapeHtml(params.intro)}
              </p>
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:22px 32px;border-top:1px solid #292929;background-color:#101010;font-size:12px;color:#A5A5A5;line-height:1.6;">
              <strong style="color:#F1EEE8;">${escapeHtml(params.storeName)}</strong><br/>
              Two brands, two friends, one family.<br/>
              ${params.storeEmail ? `Questions? Contact us at <a href="mailto:${escapeHtml(params.storeEmail)}" style="color:#1E5EFF;text-decoration:none;">${escapeHtml(params.storeEmail)}</a>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderOrderItemsAndTotals(ctx: OrderEmailContext): string {
  const trackUrl = `${ctx.appUrl}/track-order?order=${encodeURIComponent(ctx.orderNumber)}&token=${encodeURIComponent(ctx.lookupToken)}`;

  const rowsHtml = ctx.items
    .map((item) => {
      const img = resolveImg(item.imageUrl, ctx.appUrl);
      return `<tr>
        <td style="padding:12px 0;border-bottom:1px solid #292929;vertical-align:top;width:64px;">
          ${img ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(item.productName)}" width="56" height="70" style="display:block;width:56px;height:70px;object-fit:cover;border:1px solid #292929;border-radius:2px;background:#080808;" />` : ''}
        </td>
        <td style="padding:12px 12px;border-bottom:1px solid #292929;vertical-align:top;">
          <div style="font-size:14px;font-weight:600;color:#F1EEE8;">${escapeHtml(item.productName)}</div>
          ${item.variantName ? `<div style="font-size:12px;color:#A5A5A5;margin-top:2px;">${escapeHtml(item.variantName)}</div>` : ''}
          <div style="font-size:11px;color:#A5A5A5;margin-top:2px;">SKU: ${escapeHtml(item.sku)} · Qty: ${item.quantity}</div>
        </td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid #292929;vertical-align:top;font-size:14px;font-weight:600;color:#F1EEE8;">
          ${usd(item.lineTotalCents)}
        </td>
      </tr>`;
    })
    .join('');

  const addr = ctx.shippingAddress;

  return `
    <div style="margin-bottom:24px;padding:16px;background-color:#101010;border:1px solid #292929;border-radius:2px;">
      <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#A5A5A5;">Order Number</div>
      <div style="font-size:18px;font-weight:700;color:#F1EEE8;margin-top:4px;">${escapeHtml(ctx.orderNumber)}</div>
    </div>

    <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
      ${rowsHtml}
    </table>

    <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;font-size:13px;color:#C0C0C0;">
      <tr><td style="padding:4px 0;">Subtotal</td><td align="right">${usd(ctx.subtotalCents)}</td></tr>
      ${ctx.discountCents > 0 ? `<tr><td style="padding:4px 0;color:#1E5EFF;">Discount</td><td align="right" style="color:#1E5EFF;">-${usd(ctx.discountCents)}</td></tr>` : ''}
      <tr><td style="padding:4px 0;">Shipping</td><td align="right">${ctx.shippingCents === 0 ? 'FREE' : usd(ctx.shippingCents)}</td></tr>
      <tr><td style="padding:4px 0;">Sales Tax</td><td align="right">${usd(ctx.taxCents)}</td></tr>
      <tr>
        <td style="padding:12px 0 0;border-top:1px solid #292929;font-size:15px;font-weight:700;color:#F1EEE8;">Total Paid</td>
        <td align="right" style="padding:12px 0 0;border-top:1px solid #292929;font-size:15px;font-weight:700;color:#F1EEE8;">${usd(ctx.totalCents)}</td>
      </tr>
    </table>

    <div style="margin-bottom:24px;padding:16px;background-color:#101010;border:1px solid #292929;border-radius:2px;font-size:13px;line-height:1.6;color:#C0C0C0;">
      <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#A5A5A5;margin-bottom:6px;">Shipping Address</div>
      ${escapeHtml(addr.firstName)} ${escapeHtml(addr.lastName)}<br/>
      ${escapeHtml(addr.streetAddress)}${addr.apartment ? `, ${escapeHtml(addr.apartment)}` : ''}<br/>
      ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} ${escapeHtml(addr.zipCode)}<br/>
      United States
    </div>

    <a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:13px 24px;background-color:#1E5EFF;color:#F1EEE8;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;border-radius:2px;">
      Track Your Order
    </a>
  `;
}

export function buildCustomerOrderConfirmedEmail(ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  return {
    subject: `Order Confirmed — ${ctx.orderNumber} | ${ctx.storeName}`,
    html: renderLayout({
      storeName: ctx.storeName,
      storeEmail: ctx.storeEmail,
      appUrl: ctx.appUrl,
      logoUrl: ctx.logoUrl,
      eyebrow: 'Order Confirmed',
      heading: `Thank you, ${ctx.customerFirstName}.`,
      intro:
        'Your order has been received and confirmed. Our team will prepare your package and send tracking details as soon as it ships.',
      bodyHtml: renderOrderItemsAndTotals(ctx),
    }),
  };
}

export function buildPaymentConfirmedEmail(ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  return {
    subject: `Payment Receipt — ${ctx.orderNumber} | ${ctx.storeName}`,
    html: renderLayout({
      storeName: ctx.storeName,
      storeEmail: ctx.storeEmail,
      appUrl: ctx.appUrl,
      logoUrl: ctx.logoUrl,
      eyebrow: 'Payment Verified',
      heading: 'Payment Received.',
      intro: `We verified your USD payment of ${usd(ctx.totalCents)} via Stripe for order ${ctx.orderNumber}.`,
      bodyHtml: renderOrderItemsAndTotals(ctx),
    }),
  };
}

export function buildOrderProcessingEmail(ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  return {
    subject: `Order in Preparation — ${ctx.orderNumber} | ${ctx.storeName}`,
    html: renderLayout({
      storeName: ctx.storeName,
      storeEmail: ctx.storeEmail,
      appUrl: ctx.appUrl,
      logoUrl: ctx.logoUrl,
      eyebrow: 'Preparing Shipment',
      heading: 'Your Caps Are Being Prepared.',
      intro: `Order ${ctx.orderNumber} is currently being inspected and packed. You will receive another update once tracking is registered.`,
      bodyHtml: renderOrderItemsAndTotals(ctx),
    }),
  };
}

export function buildTrackingAddedEmail(ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  const tracking = ctx.tracking;
  const trackingBlock = tracking
    ? `<div style="margin-bottom:24px;padding:18px;background-color:#101010;border:1px solid #1E5EFF;border-radius:2px;">
        <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#1E5EFF;font-weight:700;margin-bottom:8px;">Shipment Tracking Details</div>
        <div style="font-size:14px;color:#F1EEE8;margin-bottom:4px;"><strong>Carrier:</strong> ${escapeHtml(tracking.carrierName)}</div>
        <div style="font-size:14px;color:#F1EEE8;margin-bottom:4px;"><strong>Tracking Number:</strong> ${escapeHtml(tracking.trackingNumber)}</div>
        ${tracking.estimatedDeliveryDate ? `<div style="font-size:13px;color:#C0C0C0;margin-bottom:10px;"><strong>Estimated Delivery:</strong> ${escapeHtml(tracking.estimatedDeliveryDate)}</div>` : ''}
        ${tracking.trackingUrl ? `<a href="${escapeHtml(tracking.trackingUrl)}" style="display:inline-block;margin-top:6px;padding:10px 18px;border:1px solid #C0C0C0;color:#F1EEE8;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;border-radius:2px;">Open Carrier Tracking</a>` : ''}
      </div>`
    : '';

  return {
    subject: `Your Order Has Shipped — ${ctx.orderNumber} | ${ctx.storeName}`,
    html: renderLayout({
      storeName: ctx.storeName,
      storeEmail: ctx.storeEmail,
      appUrl: ctx.appUrl,
      logoUrl: ctx.logoUrl,
      eyebrow: 'Order Shipped',
      heading: 'On the Way.',
      intro: `Great news, ${ctx.customerFirstName}. Your order ${ctx.orderNumber} has shipped.`,
      bodyHtml: `${trackingBlock}${renderOrderItemsAndTotals(ctx)}`,
    }),
  };
}

export function buildOrderCancelledEmail(ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  return {
    subject: `Order Cancelled — ${ctx.orderNumber} | ${ctx.storeName}`,
    html: renderLayout({
      storeName: ctx.storeName,
      storeEmail: ctx.storeEmail,
      appUrl: ctx.appUrl,
      logoUrl: ctx.logoUrl,
      eyebrow: 'Order Cancelled',
      heading: 'Order Cancelled.',
      intro: `Order ${ctx.orderNumber} has been cancelled. If a payment was captured, any eligible refund will appear on a separate confirmation.`,
      bodyHtml: renderOrderItemsAndTotals(ctx),
    }),
  };
}

export function buildRefundProcessedEmail(
  ctx: OrderEmailContext,
  refundAmountCents: number
): { subject: string; html: string } {
  return {
    subject: `Refund Processed (${usd(refundAmountCents)}) — ${ctx.orderNumber} | ${ctx.storeName}`,
    html: renderLayout({
      storeName: ctx.storeName,
      storeEmail: ctx.storeEmail,
      appUrl: ctx.appUrl,
      logoUrl: ctx.logoUrl,
      eyebrow: 'Refund Issued',
      heading: 'Refund Processed.',
      intro: `We processed a refund of ${usd(refundAmountCents)} back to your original payment method for order ${ctx.orderNumber}. Please allow 5–10 business days for your bank to post the funds.`,
      bodyHtml: renderOrderItemsAndTotals(ctx),
    }),
  };
}

export function buildAdminNewOrderEmail(ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  const adminUrl = `${ctx.appUrl}/admin`;
  return {
    subject: `[New Order] ${ctx.orderNumber} — ${usd(ctx.totalCents)}`,
    html: renderLayout({
      storeName: ctx.storeName,
      storeEmail: ctx.storeEmail,
      appUrl: ctx.appUrl,
      logoUrl: ctx.logoUrl,
      eyebrow: 'New Sale Alert',
      heading: `New Paid Order: ${ctx.orderNumber}`,
      intro: `Customer ${ctx.customerFirstName} ${ctx.customerLastName} (${ctx.customerEmail}) completed a purchase of ${usd(ctx.totalCents)}.`,
      bodyHtml: `${renderOrderItemsAndTotals(ctx)}<div style="margin-top:16px;"><a href="${escapeHtml(adminUrl)}" style="color:#1E5EFF;font-size:13px;">Open Admin Panel →</a></div>`,
    }),
  };
}

export function buildAdminLowStockEmail(params: {
  storeName: string;
  storeEmail: string;
  appUrl: string;
  alerts: Array<{ sku: string; name: string; remaining: number; threshold: number }>;
}): { subject: string; html: string } {
  const rows = params.alerts
    .map(
      (a) =>
        `<tr>
          <td style="padding:10px;border-bottom:1px solid #292929;color:#F1EEE8;">${escapeHtml(a.name)}</td>
          <td style="padding:10px;border-bottom:1px solid #292929;color:#C0C0C0;">${escapeHtml(a.sku)}</td>
          <td align="right" style="padding:10px;border-bottom:1px solid #292929;color:#1E5EFF;font-weight:700;">${a.remaining} left (threshold ${a.threshold})</td>
        </tr>`
    )
    .join('');

  return {
    subject: `[Low Stock Alert] ${params.alerts.length} item(s) require restock`,
    html: renderLayout({
      storeName: params.storeName,
      storeEmail: params.storeEmail,
      appUrl: params.appUrl,
      eyebrow: 'Inventory Alert',
      heading: 'Low Stock Alert.',
      intro: 'The following cap SKUs reached or fell below their configured low-stock threshold after a confirmed purchase:',
      bodyHtml: `<table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;font-size:13px;">${rows}</table>
      <a href="${escapeHtml(params.appUrl)}/admin" style="display:inline-block;padding:12px 22px;background-color:#1E5EFF;color:#F1EEE8;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;border-radius:2px;">Review Inventory in Admin</a>`,
    }),
  };
}
