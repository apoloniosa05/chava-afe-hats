export interface EmailOrderItem {
  productName: string;
  variantName?: string | null;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  imageUrl?: string | null;
}

export interface FeaturedEmailProduct {
  name: string;
  sku: string;
  priceCents: number;
  salePriceCents?: number | null;
  imageUrl?: string | null;
  slug?: string;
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

const OFFICIAL_SOCIAL_LINKS = [
  {
    label: 'Instagram @afe.hats',
    href: 'https://www.instagram.com/afe.hats?dmpr=NXE4bWQ0bWFjOXh5&utm_source=qr',
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/share/1A88T3nR6t/?mibextid=wwXIfr',
  },
  {
    label: 'TikTok @afe.hats',
    href: 'https://www.tiktok.com/@afe.hats?_r=1&_t=ZP-9C6OR2QRkTP',
  },
] as const;

type OrderLifecycleStep = 'confirmed' | 'processing' | 'shipped';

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
  const base = appUrl.replace(/\/+$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function renderProgressSteps(step: OrderLifecycleStep): string {
  const activeRank = step === 'confirmed' ? 1 : step === 'processing' ? 2 : 3;
  const stages = [
    { rank: 1, title: '1. Confirmed', subtitle: 'Confirmado' },
    { rank: 2, title: '2. Preparing', subtitle: 'Preparando' },
    { rank: 3, title: '3. Shipped', subtitle: 'Enviado' },
  ];

  const cells = stages
    .map((stage) => {
      const done = stage.rank <= activeRank;
      const borderColor = done ? '#1E5EFF' : '#292929';
      const titleColor = done ? '#F1EEE8' : '#737373';
      const subColor = done ? '#1E5EFF' : '#525252';
      return `<td width="33.33%" style="padding:10px 6px;border-top:2px solid ${borderColor};text-align:center;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${titleColor};">${stage.title}</div>
        <div style="font-size:10px;color:${subColor};margin-top:2px;">${stage.subtitle}</div>
      </td>`;
    })
    .join('');

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;background-color:#101010;border:1px solid #292929;border-radius:2px;">
    <tr>${cells}</tr>
  </table>`;
}

function renderLayout(params: {
  storeName: string;
  storeEmail: string;
  appUrl: string;
  logoUrl?: string;
  bannerPath?: string;
  eyebrow: string;
  heading: string;
  intro: string;
  bodyHtml: string;
  showBanner?: boolean;
  step?: OrderLifecycleStep | null;
}): string {
  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const bannerSrc = resolveImg(
    params.bannerPath || '/images/banners/email-thank-you-banner.jpg',
    baseUrl
  );
  const logoSrc = resolveImg(params.logoUrl || '/images/logos/logo-afe-premium.png', baseUrl);
  const showBanner = params.showBanner !== false;

  const bannerBlock = showBanner
    ? `<tr>
        <td style="padding:0;background-color:#080808;border-bottom:1px solid #292929;">
          <img src="${escapeHtml(bannerSrc)}" alt="Gracias por comprar en AFE HATS x CHAVA HATS" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
        </td>
      </tr>`
    : '';

  const socialHtml = OFFICIAL_SOCIAL_LINKS.map(
    (s) =>
      `<a href="${escapeHtml(s.href)}" style="display:inline-block;margin:0 8px 6px 0;padding:6px 12px;border:1px solid #292929;background-color:#151515;color:#F1EEE8;text-decoration:none;font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase;border-radius:2px;">${escapeHtml(s.label)}</a>`
  ).join('');

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#080808;color:#F1EEE8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#080808;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#151515;border:1px solid #292929;border-top:4px solid #1E5EFF;border-radius:2px;">
          <tr>
            <td style="padding:18px 28px;border-bottom:1px solid #292929;background-color:#101010;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="padding-right:10px;vertical-align:middle;">
                          <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(params.storeName)}" height="30" style="display:block;height:30px;width:auto;" />
                        </td>
                        <td style="vertical-align:middle;font-size:13px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#F1EEE8;">
                          AFE HATS <span style="color:#1E5EFF;">×</span> CHAVA HATS
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align:middle;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#1E5EFF;font-weight:700;">
                    ${escapeHtml(params.eyebrow)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${bannerBlock}
          <tr>
            <td style="padding:30px 28px;">
              ${params.step ? renderProgressSteps(params.step) : ''}
              <h1 style="margin:0 0 10px;font-size:24px;line-height:1.18;letter-spacing:-0.01em;color:#F1EEE8;text-transform:uppercase;">
                ${escapeHtml(params.heading)}
              </h1>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.65;color:#C0C0C0;">
                ${escapeHtml(params.intro)}
              </p>
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;border-top:1px solid #292929;background-color:#101010;font-size:12px;color:#A5A5A5;line-height:1.65;">
              <div style="font-size:13px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#F1EEE8;margin-bottom:4px;">
                ${escapeHtml(params.storeName)}
              </div>
              <div style="margin-bottom:14px;color:#A5A5A5;">
                Two brands, two friends, one family · Dos marcas, dos amigos, una familia
              </div>
              <div style="margin-bottom:14px;">
                ${socialHtml}
              </div>
              <div style="font-size:11px;color:#8E8E8E;">
                ${params.storeEmail ? `Support / Soporte: <a href="mailto:${escapeHtml(params.storeEmail)}" style="color:#1E5EFF;text-decoration:none;">${escapeHtml(params.storeEmail)}</a> · ` : ''}
                <a href="${escapeHtml(baseUrl)}" style="color:#C0C0C0;text-decoration:none;">www.afehats.com</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderOrderItemsAndTotals(
  ctx: OrderEmailContext,
  options?: { ctaUrl?: string; ctaLabel?: string }
): string {
  const baseUrl = ctx.appUrl.replace(/\/+$/, '');
  const ctaUrl = options?.ctaUrl || ctx.tracking?.trackingUrl || baseUrl;
  const ctaLabel =
    options?.ctaLabel ||
    (ctx.tracking?.trackingUrl
      ? 'TRACK YOUR PACKAGE / RASTREAR ENVÍO'
      : 'VISIT AFE HATS / VER TIENDA');

  const rowsHtml = ctx.items
    .map((item) => {
      const img = resolveImg(item.imageUrl, baseUrl);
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
    <div style="margin-bottom:22px;padding:16px;background-color:#101010;border:1px solid #292929;border-radius:2px;">
      <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#A5A5A5;">Order Number / Número de Pedido</div>
      <div style="font-size:18px;font-weight:700;color:#F1EEE8;margin-top:4px;">${escapeHtml(ctx.orderNumber)}</div>
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
      ${rowsHtml}
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:22px;font-size:13px;color:#C0C0C0;">
      <tr><td style="padding:4px 0;">Subtotal</td><td align="right">${usd(ctx.subtotalCents)}</td></tr>
      ${ctx.discountCents > 0 ? `<tr><td style="padding:4px 0;color:#1E5EFF;">Discount</td><td align="right" style="color:#1E5EFF;">-${usd(ctx.discountCents)}</td></tr>` : ''}
      <tr><td style="padding:4px 0;">Shipping / Envío</td><td align="right">${ctx.shippingCents === 0 ? 'FREE' : usd(ctx.shippingCents)}</td></tr>
      <tr><td style="padding:4px 0;">Sales Tax</td><td align="right">${usd(ctx.taxCents)}</td></tr>
      <tr>
        <td style="padding:12px 0 0;border-top:1px solid #292929;font-size:15px;font-weight:700;color:#F1EEE8;">Total Paid</td>
        <td align="right" style="padding:12px 0 0;border-top:1px solid #292929;font-size:15px;font-weight:700;color:#F1EEE8;">${usd(ctx.totalCents)}</td>
      </tr>
    </table>

    <div style="margin-bottom:24px;padding:16px;background-color:#101010;border:1px solid #292929;border-radius:2px;font-size:13px;line-height:1.6;color:#C0C0C0;">
      <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#A5A5A5;margin-bottom:6px;">Shipping Address / Dirección de Envío</div>
      ${escapeHtml(addr.firstName)} ${escapeHtml(addr.lastName)}<br/>
      ${escapeHtml(addr.streetAddress)}${addr.apartment ? `, ${escapeHtml(addr.apartment)}` : ''}<br/>
      ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} ${escapeHtml(addr.zipCode)}<br/>
      United States
    </div>

    <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:13px 24px;background-color:#1E5EFF;color:#F1EEE8;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;border-radius:2px;">
      ${escapeHtml(ctaLabel)}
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
      heading: `Gracias por tu compra, ${ctx.customerFirstName}.`,
      intro:
        'Thank you for shopping at AFE HATS × CHAVA HATS. Your order is confirmed and our team will prepare your cap and send tracking details as soon as it ships. / Tu pedido ha sido confirmado; pronto recibirás tu guía de rastreo.',
      bodyHtml: renderOrderItemsAndTotals(ctx),
      showBanner: true,
      step: 'confirmed',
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
      heading: 'Payment Received / Pago Verificado.',
      intro: `We verified your USD payment of ${usd(ctx.totalCents)} via Stripe for order ${ctx.orderNumber}.`,
      bodyHtml: renderOrderItemsAndTotals(ctx),
      showBanner: true,
      step: 'confirmed',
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
      intro: `Order ${ctx.orderNumber} is currently being inspected and packed. You will receive another email as soon as your Shippo tracking number is ready.`,
      bodyHtml: renderOrderItemsAndTotals(ctx),
      showBanner: true,
      step: 'processing',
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
        <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#1E5EFF;font-weight:700;margin-bottom:8px;">Shipment Tracking Details / Guía de Rastreo</div>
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
      heading: 'On the Way / En Camino.',
      intro: `Great news, ${ctx.customerFirstName}. Your order ${ctx.orderNumber} has shipped and is on its way to you.`,
      bodyHtml: `${trackingBlock}${renderOrderItemsAndTotals(ctx)}`,
      showBanner: true,
      step: 'shipped',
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
      showBanner: false,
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
      showBanner: false,
    }),
  };
}

export function buildAdminNewOrderEmail(ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  const adminUrl = `${ctx.appUrl.replace(/\/+$/, '')}/admin`;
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
      bodyHtml: renderOrderItemsAndTotals(ctx, {
        ctaUrl: adminUrl,
        ctaLabel: 'OPEN ADMIN PANEL / ABRIR PANEL ADMIN',
      }),
      showBanner: false,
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
      intro:
        'The following cap SKUs reached or fell below their configured low-stock threshold after a confirmed purchase:',
      bodyHtml: `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;font-size:13px;">${rows}</table>
      <a href="${escapeHtml(params.appUrl.replace(/\/+$/, ''))}/admin" style="display:inline-block;padding:12px 22px;background-color:#1E5EFF;color:#F1EEE8;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;border-radius:2px;">Review Inventory in Admin</a>`,
      showBanner: false,
    }),
  };
}

export function buildTestPreviewEmail(params: {
  storeName: string;
  storeEmail: string;
  appUrl: string;
  recipientEmail: string;
  sampleProduct?: {
    name: string;
    sku: string;
    priceCents: number;
    imageUrl?: string | null;
  };
}): { subject: string; html: string } {
  const product = params.sampleProduct ?? {
    name: 'AFE HATS — Signature Edition Cap',
    sku: 'AFE-SIG-001',
    priceCents: 6000,
    imageUrl: '/images/products/afe-001/front.webp',
  };

  const sampleCtx: OrderEmailContext = {
    storeName: params.storeName,
    storeEmail: params.storeEmail,
    appUrl: params.appUrl,
    orderNumber: 'AFE-TEST-1001',
    lookupToken: 'preview',
    customerFirstName: 'Cliente',
    customerLastName: 'AFE',
    customerEmail: params.recipientEmail,
    shippingAddress: {
      firstName: 'AFE HATS',
      lastName: 'Preview',
      streetAddress: '3812 24th Ave',
      city: 'Sacramento',
      state: 'CA',
      zipCode: '95820',
      country: 'US',
    },
    subtotalCents: product.priceCents,
    discountCents: 0,
    shippingCents: 700,
    taxCents: 0,
    totalCents: product.priceCents + 700,
    items: [
      {
        productName: product.name,
        variantName: 'Default / One Size',
        sku: product.sku,
        quantity: 1,
        unitPriceCents: product.priceCents,
        lineTotalCents: product.priceCents,
        imageUrl: product.imageUrl,
      },
    ],
  };

  return {
    subject: `[Resend Test] ${params.storeName} — Gracias por tu compra`,
    html: renderLayout({
      storeName: params.storeName,
      storeEmail: params.storeEmail,
      appUrl: params.appUrl,
      eyebrow: 'Resend Test Preview',
      heading: 'Resend Connected / Correo Activo.',
      intro: `This is a live preview of your branded order confirmation email sent from ${params.storeEmail || 'Resend'}. Every customer purchase on www.afehats.com automatically uses this exact layout and banner.`,
      bodyHtml: renderOrderItemsAndTotals(sampleCtx),
      showBanner: true,
      step: 'confirmed',
    }),
  };
}

function renderFeaturedProductsBlock(
  products: FeaturedEmailProduct[] | undefined,
  appUrl: string,
  sectionTitle: string
): string {
  if (!products || products.length === 0) return '';
  const baseUrl = appUrl.replace(/\/+$/, '');

  const rows = products
    .slice(0, 6)
    .map((prod) => {
      const img = resolveImg(prod.imageUrl, baseUrl);
      const effectiveCents =
        typeof prod.salePriceCents === 'number' && prod.salePriceCents < prod.priceCents
          ? prod.salePriceCents
          : prod.priceCents;
      const compareHtml =
        typeof prod.salePriceCents === 'number' && prod.salePriceCents < prod.priceCents
          ? `<span style="font-size:11px;color:#737373;text-decoration:line-through;margin-right:6px;">${usd(prod.priceCents)}</span>`
          : '';

      return `<tr>
        <td style="padding:12px 0;border-bottom:1px solid #292929;vertical-align:middle;width:68px;">
          ${img ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(prod.name)}" width="58" height="58" style="display:block;width:58px;height:58px;object-fit:cover;border:1px solid #292929;border-radius:2px;background:#080808;" />` : ''}
        </td>
        <td style="padding:12px 12px;border-bottom:1px solid #292929;vertical-align:middle;">
          <div style="font-size:14px;font-weight:700;color:#F1EEE8;">${escapeHtml(prod.name)}</div>
          <div style="font-size:11px;color:#A5A5A5;margin-top:2px;">SKU: ${escapeHtml(prod.sku)}</div>
        </td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid #292929;vertical-align:middle;font-size:14px;font-weight:700;color:#F1EEE8;">
          ${compareHtml}${usd(effectiveCents)}
        </td>
      </tr>`;
    })
    .join('');

  return `
    <div style="margin-bottom:24px;">
      <div style="font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#1E5EFF;font-weight:700;margin-bottom:8px;">
        ${escapeHtml(sectionTitle)}
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        ${rows}
      </table>
    </div>
  `;
}

function sanitizeSafeUrl(rawUrl: string | undefined, fallbackUrl: string): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return fallbackUrl;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) {
    return `${fallbackUrl.replace(/\/+$/, '')}${trimmed}`;
  }
  return fallbackUrl;
}

export function buildNewsletterWelcomeEmail(params: {
  storeName: string;
  storeEmail: string;
  appUrl: string;
  recipientEmail: string;
  language: 'en' | 'es';
  memberNumber?: number | null;
  featuredProducts?: FeaturedEmailProduct[];
}): { subject: string; html: string } {
  const isEs = params.language === 'es';
  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const formattedMember =
    typeof params.memberNumber === 'number' && params.memberNumber > 0
      ? `#${String(params.memberNumber).padStart(4, '0')}`
      : 'VIP';

  const passHtml = `
    <div style="margin-bottom:22px;padding:18px;background-color:#101010;border:1px solid #1E5EFF;border-radius:2px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#1E5EFF;font-weight:700;">
              ${isEs ? 'PASE OFICIAL VIP DROP CLUB' : 'OFFICIAL VIP DROP CLUB PASS'}
            </div>
            <div style="font-size:20px;font-weight:700;color:#F1EEE8;margin-top:4px;letter-spacing:0.8px;">
              ${isEs ? `MIEMBRO ${escapeHtml(formattedMember)}` : `MEMBER ${escapeHtml(formattedMember)}`}
            </div>
            <div style="font-size:12px;color:#A5A5A5;margin-top:4px;">
              ${escapeHtml(params.recipientEmail)}
            </div>
          </td>
          <td align="right" style="vertical-align:top;">
            <span style="display:inline-block;padding:5px 10px;border:1px solid #1E5EFF;background-color:#0f3d99;color:#F1EEE8;font-size:10px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;border-radius:2px;">
              ${isEs ? 'ACTIVO' : 'CONFIRMED'}
            </span>
          </td>
        </tr>
      </table>
    </div>
  `;

  const benefitsHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;background-color:#101010;border:1px solid #292929;border-radius:2px;">
      <tr>
        <td width="33.33%" style="padding:14px 10px;border-right:1px solid #292929;text-align:center;vertical-align:top;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#1E5EFF;">01</div>
          <div style="font-size:12px;font-weight:700;color:#F1EEE8;margin-top:4px;">${isEs ? 'Acceso Anticipado' : 'Early Access'}</div>
          <div style="font-size:11px;color:#A5A5A5;margin-top:2px;">${isEs ? 'Antes que el público' : 'Before public drops'}</div>
        </td>
        <td width="33.33%" style="padding:14px 10px;border-right:1px solid #292929;text-align:center;vertical-align:top;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#1E5EFF;">02</div>
          <div style="font-size:12px;font-weight:700;color:#F1EEE8;margin-top:4px;">${isEs ? 'Ediciones Limitadas' : 'Limited Drops'}</div>
          <div style="font-size:11px;color:#A5A5A5;margin-top:2px;">${isEs ? 'Stock exclusivo USA' : 'Exclusive US stock'}</div>
        </td>
        <td width="33.33%" style="padding:14px 10px;text-align:center;vertical-align:top;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#1E5EFF;">03</div>
          <div style="font-size:12px;font-weight:700;color:#F1EEE8;margin-top:4px;">${isEs ? 'Beneficios Privados' : 'Private Perks'}</div>
          <div style="font-size:11px;color:#A5A5A5;margin-top:2px;">${isEs ? 'Códigos y lanzamientos' : 'VIP codes & alerts'}</div>
        </td>
      </tr>
    </table>
  `;

  const showcaseHtml = renderFeaturedProductsBlock(
    params.featuredProducts,
    baseUrl,
    isEs ? 'PIEZAS DESTACADAS EN TIENDA' : 'FEATURED IN THE VAULT'
  );

  const ctaHtml = `
    <a href="${escapeHtml(baseUrl)}/#catalog" style="display:inline-block;padding:13px 24px;background-color:#1E5EFF;color:#F1EEE8;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;border-radius:2px;">
      ${isEs ? 'VER CATÁLOGO OFICIAL →' : 'EXPLORE COLLECTION →'}
    </a>
  `;

  return {
    subject: isEs
      ? `Bienvenido al VIP Drop Club (${formattedMember}) | ${params.storeName}`
      : `Welcome to the VIP Drop Club (${formattedMember}) | ${params.storeName}`,
    html: renderLayout({
      storeName: params.storeName,
      storeEmail: params.storeEmail,
      appUrl: baseUrl,
      bannerPath: '/images/banners/email-vip-drop-banner.jpg',
      eyebrow: isEs ? 'BIENVENIDA VIP' : 'VIP DROP CLUB',
      heading: isEs ? 'YA ERES PARTE DEL DROP CLUB.' : "YOU'RE IN THE DROP CLUB.",
      intro: isEs
        ? 'Tu lugar quedó confirmado en el VIP Drop Club de CHAVA HATS × AFE HATS. Recibirás acceso anticipado a nuevas colecciones, restocks limitados y lanzamientos exclusivos directamente en tu correo.'
        : "Your spot in the CHAVA HATS × AFE HATS VIP Drop Club is locked in. You'll be first in line for limited releases, capsule restocks, and private member alerts.",
      bodyHtml: `${passHtml}${benefitsHtml}${showcaseHtml}${ctaHtml}`,
      showBanner: true,
    }),
  };
}

export function buildDropBroadcastEmail(params: {
  storeName: string;
  storeEmail: string;
  appUrl: string;
  subject: string;
  headline: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  promoCode?: { code: string; description?: string | null } | null;
  featuredProducts?: FeaturedEmailProduct[];
}): { subject: string; html: string } {
  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const ctaHref = sanitizeSafeUrl(params.ctaUrl, `${baseUrl}/#catalog`);
  const ctaText = (params.ctaLabel || 'SHOP THE DROP').trim() || 'SHOP THE DROP';
  const formattedMessage = escapeHtml(params.message).replace(/\r?\n/g, '<br/>');

  const messageBlock = `
    <div style="margin-bottom:24px;padding:20px;background-color:#101010;border:1px solid #292929;border-radius:2px;font-size:14px;line-height:1.7;color:#F1EEE8;">
      ${formattedMessage}
    </div>
  `;

  const promoBlock = params.promoCode?.code
    ? `<div style="margin-bottom:24px;padding:18px;background-color:#101010;border:1px dashed #1E5EFF;border-radius:2px;text-align:center;">
        <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#1E5EFF;font-weight:700;">
          VIP PROMO CODE / CÓDIGO EXCLUSIVO
        </div>
        <div style="font-size:24px;font-weight:700;letter-spacing:3px;color:#F1EEE8;margin-top:6px;">
          ${escapeHtml(params.promoCode.code)}
        </div>
        ${
          params.promoCode.description
            ? `<div style="font-size:12px;color:#C0C0C0;margin-top:4px;">${escapeHtml(params.promoCode.description)}</div>`
            : ''
        }
      </div>`
    : '';

  const productsBlock = renderFeaturedProductsBlock(
    params.featuredProducts,
    baseUrl,
    'DROP LINEUP / GORRAS DESTACADAS'
  );

  const ctaHtml = `
    <a href="${escapeHtml(ctaHref)}" style="display:inline-block;padding:14px 26px;background-color:#1E5EFF;color:#F1EEE8;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;border-radius:2px;">
      ${escapeHtml(ctaText)} →
    </a>
  `;

  return {
    subject: params.subject,
    html: renderLayout({
      storeName: params.storeName,
      storeEmail: params.storeEmail,
      appUrl: baseUrl,
      bannerPath: '/images/banners/email-vip-drop-banner.jpg',
      eyebrow: 'OFFICIAL DROP ALERT',
      heading: params.headline,
      intro: 'CHAVA HATS × AFE HATS — VIP Drop Club Exclusive Release.',
      bodyHtml: `${messageBlock}${promoBlock}${productsBlock}${ctaHtml}`,
      showBanner: true,
    }),
  };
}
