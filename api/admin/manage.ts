import { requireAdmin } from '../../server/lib/adminAuth.js';
import { writeAuditLog } from '../../server/lib/audit.js';
import { sendTrackedEmail } from '../../server/lib/email.js';
import {
  buildDropBroadcastEmail,
  buildTestPreviewEmail,
  type FeaturedEmailProduct,
} from '../../server/lib/emailTemplates.js';
import { getServerEnv, getShippoMode } from '../../server/lib/env.js';
import { errorResponse, jsonResponse, parseJsonBody } from '../../server/lib/http.js';
import { normalizeShippoConfig } from '../../server/lib/shippo.js';
import { getSupabaseAdmin } from '../../server/lib/supabase.js';
import {
  adminDiscountSchema,
  adminDropBroadcastSchema,
  adminShippingRuleSchema,
  adminShippoConfigSchema,
} from '../../server/lib/validation.js';

function mapDbProductToEmailItem(row: Record<string, unknown>): FeaturedEmailProduct & { id: string } {
  const imgs =
    (row.product_images as Array<{ src?: string; view?: string; sort_order?: number }> | undefined) ?? [];
  const sortedImgs = [...imgs].sort((a, b) => {
    if (a.view === 'front' && b.view !== 'front') return -1;
    if (a.view !== 'front' && b.view === 'front') return 1;
    return Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);
  });
  const priceCents =
    typeof row.price_cents === 'number'
      ? row.price_cents
      : Math.round(Number(row.price ?? 0) * 100);
  const salePriceCents =
    typeof row.sale_price_cents === 'number' ? row.sale_price_cents : null;

  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    sku: String(row.sku ?? ''),
    priceCents,
    salePriceCents,
    imageUrl: sortedImgs[0]?.src ?? null,
    slug: typeof row.slug === 'string' ? row.slug : undefined,
  };
}

async function getDashboardPayload() {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startOfWeek = new Date(startOfDay.getTime() - 6 * 86400_000);
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const thirtyDaysAgo = new Date(startOfDay.getTime() - 29 * 86400_000);

  const [{ data: orders }, { data: products }, { data: inventory }] = await Promise.all([
    supabase
      .from('orders')
      .select(
        'id, order_number, payment_status, order_status, total_cents, refunded_cents, shipping_cents, actual_shipping_cost_cents, stripe_fee_cents, tax_cents, created_at, order_items(product_id, sku, product_name, quantity, line_total_cents, unit_cost_cents)'
      )
      .order('created_at', { ascending: false }),
    supabase.from('products').select('id, sku, name, status, stock, low_stock_threshold'),
    supabase
      .from('inventory')
      .select('product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold'),
  ]);

  let dailySalesCents = 0;
  let weeklySalesCents = 0;
  let monthlySalesCents = 0;
  let annualSalesCents = 0;
  let grossRevenueCents = 0;
  let totalRefundsCents = 0;
  let totalShippingChargedCents = 0;
  let totalActualShippingCents = 0;
  let paidOrderCount = 0;
  let pendingOrders = 0;
  let shippedOrders = 0;
  let totalUnitsSold = 0;
  let profitAccumulatedCents = 0;
  let hasProfitInputs = true;

  const dailySeriesMap = new Map<string, number>();
  for (let i = 0; i < 30; i++) {
    const d = new Date(thirtyDaysAgo.getTime() + i * 86400_000);
    dailySeriesMap.set(d.toISOString().slice(0, 10), 0);
  }

  const productSalesMap = new Map<
    string,
    { sku: string; name: string; units: number; revenueCents: number }
  >();

  for (const order of orders ?? []) {
    const isPaid = ['paid', 'partially_refunded', 'refunded'].includes(String(order.payment_status));
    if (
      isPaid &&
      ['confirmed', 'processing', 'ready_to_ship'].includes(String(order.order_status))
    ) {
      pendingOrders++;
    }
    if (['shipped', 'delivered'].includes(String(order.order_status))) {
      shippedOrders++;
    }
    if (!isPaid) continue;

    paidOrderCount++;
    const createdAt = new Date(String(order.created_at));
    const total = Number(order.total_cents ?? 0);
    const refunded = Number(order.refunded_cents ?? 0);
    const netOrderCents = Math.max(0, total - refunded);

    grossRevenueCents += total;
    totalRefundsCents += refunded;
    totalShippingChargedCents += Number(order.shipping_cents ?? 0);
    if (typeof order.actual_shipping_cost_cents === 'number') {
      totalActualShippingCents += order.actual_shipping_cost_cents;
    }

    if (createdAt >= startOfDay) dailySalesCents += netOrderCents;
    if (createdAt >= startOfWeek) weeklySalesCents += netOrderCents;
    if (createdAt >= startOfMonth) monthlySalesCents += netOrderCents;
    if (createdAt >= startOfYear) annualSalesCents += netOrderCents;

    const dateKey = createdAt.toISOString().slice(0, 10);
    if (dailySeriesMap.has(dateKey)) {
      dailySeriesMap.set(dateKey, (dailySeriesMap.get(dateKey) ?? 0) + netOrderCents);
    }

    const items = (order.order_items as Array<Record<string, unknown>>) ?? [];
    let orderCostCents = 0;
    for (const item of items) {
      const qty = Number(item.quantity ?? 0);
      totalUnitsSold += qty;
      const key = String(item.sku ?? item.product_name);
      const prev = productSalesMap.get(key) ?? {
        sku: String(item.sku ?? ''),
        name: String(item.product_name ?? ''),
        units: 0,
        revenueCents: 0,
      };
      prev.units += qty;
      prev.revenueCents += Number(item.line_total_cents ?? 0);
      productSalesMap.set(key, prev);

      if (typeof item.unit_cost_cents === 'number') {
        orderCostCents += item.unit_cost_cents * qty;
      } else {
        hasProfitInputs = false;
      }
    }

    if (
      typeof order.actual_shipping_cost_cents !== 'number' ||
      typeof order.stripe_fee_cents !== 'number'
    ) {
      hasProfitInputs = false;
    } else if (hasProfitInputs) {
      profitAccumulatedCents +=
        netOrderCents -
        Number(order.tax_cents ?? 0) -
        orderCostCents -
        order.actual_shipping_cost_cents -
        order.stripe_fee_cents;
    }
  }

  const productLookup = new Map((products ?? []).map((p) => [String(p.id), p]));
  const outOfStockProducts = (products ?? []).filter(
    (p) => p.status === 'out_of_stock' || Number(p.stock ?? 0) <= 0
  );

  const lowStockItems = (inventory ?? [])
    .filter((inv) => {
      const avail = Math.max(Number(inv.quantity_on_hand) - Number(inv.quantity_reserved), 0);
      return avail > 0 && avail <= Number(inv.low_stock_threshold ?? 3);
    })
    .map((inv) => {
      const prod = productLookup.get(String(inv.product_id));
      return {
        productId: inv.product_id,
        variantId: inv.variant_id,
        sku: prod?.sku ?? '',
        name: prod?.name ?? '',
        available: Math.max(Number(inv.quantity_on_hand) - Number(inv.quantity_reserved), 0),
        threshold: Number(inv.low_stock_threshold ?? 3),
      };
    });

  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.units - a.units)
    .slice(0, 8);

  return {
    metrics: {
      dailySalesCents,
      weeklySalesCents,
      monthlySalesCents,
      annualSalesCents,
      grossRevenueCents,
      totalRefundsCents,
      totalOrders: (orders ?? []).length,
      paidOrderCount,
      pendingOrders,
      shippedOrders,
      totalUnitsSold,
      averageOrderValueCents: paidOrderCount > 0 ? Math.round(grossRevenueCents / paidOrderCount) : 0,
      totalShippingChargedCents,
      totalActualShippingCents,
      estimatedProfitCents: paidOrderCount > 0 && hasProfitInputs ? profitAccumulatedCents : null,
      outOfStockCount: outOfStockProducts.length,
      lowStockCount: lowStockItems.length,
    },
    dailySeries: Array.from(dailySeriesMap.entries()).map(([date, cents]) => ({ date, cents })),
    topProducts,
    outOfStockProducts,
    lowStockItems,
  };
}

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const resource = url.searchParams.get('resource') ?? 'dashboard';
    const allowedRoles =
      resource === 'dashboard' || resource === 'customers' || resource === 'shipping'
        ? (['owner', 'admin', 'fulfillment'] as const)
        : (['owner', 'admin'] as const);

    const auth = await requireAdmin(request, [...allowedRoles]);
    if (!auth.ok) return auth.response;

    const supabase = getSupabaseAdmin();

    switch (resource) {
      case 'dashboard': {
        const dashboard = await getDashboardPayload();
        return jsonResponse(dashboard);
      }

      case 'customers': {
        const q = (url.searchParams.get('q') ?? '').trim().replace(/[%(),*]/g, '');
        let query = supabase
          .from('customers')
          .select('*, customer_addresses(*)')
          .order('created_at', { ascending: false })
          .limit(200);
        if (q) {
          query = query.or(
            `email.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%`
          );
        }
        const [{ data: customers, error }, { data: subscribers }, { data: productRows }, { data: discountRows }] =
          await Promise.all([
            query,
            supabase
              .from('newsletter_subscribers')
              .select('id, email, source, created_at')
              .order('created_at', { ascending: false })
              .limit(500),
            supabase
              .from('products')
              .select('id, name, sku, price, price_cents, sale_price_cents, slug, product_images(src, view, sort_order)')
              .eq('status', 'active')
              .order('featured', { ascending: false })
              .order('created_at', { ascending: false })
              .limit(50),
            supabase
              .from('discount_codes')
              .select('id, code, description, type, value')
              .eq('active', true)
              .order('created_at', { ascending: false })
              .limit(30),
          ]);
        if (error) return errorResponse('Failed to load customers', 500);

        const customerId = url.searchParams.get('customerId');
        let orders: unknown[] = [];
        if (customerId) {
          const { data: ordRows } = await supabase
            .from('orders')
            .select('id, order_number, payment_status, order_status, total_cents, created_at')
            .eq('customer_id', customerId)
            .order('created_at', { ascending: false });
          orders = ordRows ?? [];
        }
        return jsonResponse({
          customers: customers ?? [],
          orders,
          subscribers: subscribers ?? [],
          activeProducts: (productRows ?? []).map((p) =>
            mapDbProductToEmailItem(p as Record<string, unknown>)
          ),
          activeDiscounts: discountRows ?? [],
        });
      }

      case 'discounts': {
        const { data, error } = await supabase
          .from('discount_codes')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) return errorResponse('Failed to load discount codes', 500);
        return jsonResponse({ discounts: data ?? [] });
      }

      case 'shipping': {
        const [{ data: rules, error }, { data: settings }] = await Promise.all([
          supabase.from('shipping_rules').select('*').order('priority', { ascending: true }),
          supabase.from('store_settings').select('*').eq('id', 'default').single(),
        ]);
        if (error) return errorResponse('Failed to load shipping rules', 500);
        const s = (settings ?? {}) as Record<string, unknown>;
        return jsonResponse({
          rules: rules ?? [],
          enabledZones: s.enabled_zones ?? {},
          shippingMode: s.shipping_mode === 'shippo' ? 'shippo' : 'manual',
          shippoConfig: normalizeShippoConfig(s.shippo_config),
          shippoMode: getShippoMode(),
        });
      }

      case 'settings': {
        const { data, error } = await supabase
          .from('store_settings')
          .select('*')
          .eq('id', 'default')
          .single();
        if (error) return errorResponse('Failed to load store settings', 500);
        const env = getServerEnv();
        return jsonResponse({
          settings: data,
          emailStatus: {
            configured: Boolean(env.resendApiKey && env.storeEmail),
            hasApiKey: Boolean(env.resendApiKey),
            fromEmail: env.storeEmail || null,
            storeName: env.storeName,
          },
        });
      }

      case 'tax': {
        const [{ data: settings }, { data: orders }] = await Promise.all([
          supabase
            .from('store_settings')
            .select('stripe_tax_enabled, tax_registrations, default_tax_code')
            .eq('id', 'default')
            .single(),
          supabase
            .from('orders')
            .select('order_number, shipping_address, tax_cents, subtotal_cents, total_cents, paid_at')
            .in('payment_status', ['paid', 'partially_refunded', 'refunded'])
            .order('paid_at', { ascending: false })
            .limit(500),
        ]);

        const byState = new Map<string, { state: string; orders: number; taxCents: number; taxableSalesCents: number }>();
        let totalTaxCollectedCents = 0;

        for (const o of orders ?? []) {
          const addr = (o.shipping_address ?? {}) as Record<string, unknown>;
          const state = String(addr.state ?? 'UNKNOWN');
          const taxCents = Number(o.tax_cents ?? 0);
          totalTaxCollectedCents += taxCents;
          const prev = byState.get(state) ?? { state, orders: 0, taxCents: 0, taxableSalesCents: 0 };
          prev.orders += 1;
          prev.taxCents += taxCents;
          prev.taxableSalesCents += Number(o.subtotal_cents ?? 0);
          byState.set(state, prev);
        }

        return jsonResponse({
          stripeTaxEnabled: Boolean(settings?.stripe_tax_enabled),
          taxRegistrations: settings?.tax_registrations ?? [],
          defaultTaxCode: settings?.default_tax_code ?? 'txcd_99999999',
          totalTaxCollectedCents,
          byState: Array.from(byState.values()).sort((a, b) => b.taxCents - a.taxCents),
        });
      }

      case 'audit': {
        const [{ data: auditLogs }, { data: webhookEvents }, { data: emailLogs }, { data: contactMessages }] =
          await Promise.all([
            supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
            supabase.from('webhook_events').select('*').order('processed_at', { ascending: false }).limit(50),
            supabase.from('email_logs').select('*').order('last_attempt_at', { ascending: false }).limit(80),
            supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(50),
          ]);
        return jsonResponse({
          auditLogs: auditLogs ?? [],
          webhookEvents: webhookEvents ?? [],
          emailLogs: emailLogs ?? [],
          contactMessages: contactMessages ?? [],
        });
      }

      default:
        return errorResponse('Unknown resource', 400);
    }
  } catch (err) {
    console.error('[api/admin/manage] GET unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin']);
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const resource = url.searchParams.get('resource');
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;
    const supabase = getSupabaseAdmin();

    if (resource === 'discounts') {
      const parsed = adminDiscountSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid discount payload', 400);
      }
      const d = parsed.data;
      const payload = {
        code: d.code,
        description: d.description ?? null,
        type: d.type,
        value: d.value,
        min_subtotal_cents: d.minSubtotalCents,
        applicable_product_ids: d.applicableProductIds ?? null,
        max_uses: d.maxUses ?? null,
        starts_at: d.startsAt || null,
        expires_at: d.expiresAt || null,
        active: d.active,
      };
      const query = d.id
        ? supabase.from('discount_codes').update(payload).eq('id', d.id).select('*').single()
        : supabase.from('discount_codes').insert(payload).select('*').single();

      const { data, error } = await query;
      if (error) return errorResponse(error.message, 400);

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: d.id ? 'discount_updated' : 'discount_created',
        resourceType: 'discount_codes',
        resourceId: String(data.id),
        changes: payload,
      });

      return jsonResponse({ discount: data }, d.id ? 200 : 201);
    }

    if (resource === 'shipping') {
      const parsed = adminShippingRuleSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid shipping rule payload', 400);
      }
      const s = parsed.data;
      const payload = {
        name: s.name,
        description: s.description ?? null,
        rule_type: s.ruleType,
        base_rate_cents: s.baseRateCents,
        per_item_rate_cents: s.perItemRateCents,
        free_threshold_cents: s.freeThresholdCents ?? null,
        min_quantity: s.minQuantity,
        max_quantity: s.maxQuantity ?? null,
        zone_type: s.zoneType,
        states: s.states,
        estimated_prep_days: s.estimatedPrepDays,
        estimated_delivery_text: s.estimatedDeliveryText,
        priority: s.priority,
        active: s.active,
      };
      const query = s.id
        ? supabase.from('shipping_rules').update(payload).eq('id', s.id).select('*').single()
        : supabase.from('shipping_rules').insert(payload).select('*').single();

      const { data, error } = await query;
      if (error) return errorResponse(error.message, 400);

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: s.id ? 'shipping_rule_updated' : 'shipping_rule_created',
        resourceType: 'shipping_rules',
        resourceId: String(data.id),
        changes: payload,
      });

      return jsonResponse({ rule: data }, s.id ? 200 : 201);
    }

    if (resource === 'test-email') {
      const body = (parsedBody.data ?? {}) as { toEmail?: string };
      const toEmail = String(body.toEmail || auth.admin.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
        return errorResponse('Enter a valid recipient email address.', 400);
      }

      const env = getServerEnv();
      const [{ data: settingsRow }, { data: productRows }] = await Promise.all([
        supabase.from('store_settings').select('store_name, contact_email').eq('id', 'default').single(),
        supabase
          .from('products')
          .select('id, name, sku, price, price_cents, sale_price_cents, product_images(src, view, sort_order)')
          .eq('status', 'active')
          .order('featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(1),
      ]);

      const mappedFirst = productRows?.[0]
        ? mapDbProductToEmailItem(productRows[0] as Record<string, unknown>)
        : undefined;

      const tpl = buildTestPreviewEmail({
        storeName: String(settingsRow?.store_name || env.storeName || 'CHAVA HATS × AFE HATS'),
        storeEmail: String(env.storeEmail || settingsRow?.contact_email || ''),
        appUrl: env.appUrl,
        recipientEmail: toEmail,
        sampleProduct: mappedFirst
          ? {
              name: mappedFirst.name,
              sku: mappedFirst.sku || 'AFE-001',
              priceCents: mappedFirst.priceCents || 6000,
              imageUrl: mappedFirst.imageUrl ?? null,
            }
          : undefined,
      });

      const result = await sendTrackedEmail({
        idempotencyKey: `admin_test_email_${Date.now()}`,
        recipientEmail: toEmail,
        templateType: 'order_confirmed',
        subject: tpl.subject,
        html: tpl.html,
      });

      if (!result.sent) {
        return errorResponse(result.error || 'Failed to send test email via Resend.', 400);
      }

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'test_email_sent',
        resourceType: 'email_logs',
        resourceId: result.providerMessageId || toEmail,
        changes: { toEmail, fromEmail: env.storeEmail },
      });

      return jsonResponse({
        sent: true,
        toEmail,
        fromEmail: env.storeEmail,
        providerMessageId: result.providerMessageId ?? null,
      });
    }

    if (resource === 'drop-broadcast') {
      const parsed = adminDropBroadcastSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid drop broadcast payload', 400);
      }

      const env = getServerEnv();
      if (!env.resendApiKey || !env.storeEmail) {
        return errorResponse(
          'Configure RESEND_API_KEY and STORE_EMAIL in Vercel before sending drop alerts.',
          400
        );
      }

      const input = parsed.data;
      const [{ data: settingsRow }, { data: selectedProducts }, { data: promoRow }] =
        await Promise.all([
          supabase.from('store_settings').select('store_name, contact_email').eq('id', 'default').single(),
          input.productIds.length > 0
            ? supabase
                .from('products')
                .select('id, name, sku, price, price_cents, sale_price_cents, slug, product_images(src, view, sort_order)')
                .in('id', input.productIds)
            : Promise.resolve({ data: [] as Record<string, unknown>[] }),
          input.promoCode
            ? supabase
                .from('discount_codes')
                .select('code, description')
                .eq('code', input.promoCode.toUpperCase())
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

      const featuredProducts: FeaturedEmailProduct[] = (selectedProducts ?? []).map((p) =>
        mapDbProductToEmailItem(p as Record<string, unknown>)
      );

      const tpl = buildDropBroadcastEmail({
        storeName: String(settingsRow?.store_name || env.storeName || 'CHAVA HATS × AFE HATS'),
        storeEmail: String(env.storeEmail || settingsRow?.contact_email || ''),
        appUrl: env.appUrl,
        subject: input.subject,
        headline: input.headline,
        message: input.message,
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        promoCode: input.promoCode
          ? {
              code: promoRow?.code ?? input.promoCode.toUpperCase(),
              description: promoRow?.description ?? null,
            }
          : null,
        featuredProducts,
      });

      if (input.testOnlyEmail) {
        const previewEmail = input.testOnlyEmail.toLowerCase();
        const res = await sendTrackedEmail({
          idempotencyKey: `drop_preview_${Date.now()}_${previewEmail}`,
          recipientEmail: previewEmail,
          templateType: 'drop_broadcast',
          subject: `[Preview] ${tpl.subject}`,
          html: tpl.html,
        });
        if (!res.sent) {
          return errorResponse(res.error || 'Failed to send drop preview via Resend.', 400);
        }
        return jsonResponse({
          testOnly: true,
          sentCount: 1,
          failedCount: 0,
          totalRecipients: 1,
        });
      }

      const { data: subscriberRows, error: subErr } = await supabase
        .from('newsletter_subscribers')
        .select('email')
        .order('created_at', { ascending: false });

      if (subErr) {
        return errorResponse('Failed to load Drop Club subscribers.', 500);
      }

      const recipients = (subscriberRows ?? [])
        .map((r) => String(r.email ?? '').trim().toLowerCase())
        .filter(Boolean);

      if (recipients.length === 0) {
        return errorResponse('No VIP Drop Club subscribers found yet.', 400);
      }

      const campaignId = Date.now().toString(36);
      let sentCount = 0;
      let failedCount = 0;
      const batchSize = 5;

      for (let i = 0; i < recipients.length; i += batchSize) {
        const batch = recipients.slice(i, i + batchSize);
        const results = await Promise.all(
          batch.map((email) =>
            sendTrackedEmail({
              idempotencyKey: `drop_${campaignId}_${email}`,
              recipientEmail: email,
              templateType: 'drop_broadcast',
              subject: tpl.subject,
              html: tpl.html,
            })
          )
        );
        for (const r of results) {
          if (r.sent) sentCount += 1;
          else failedCount += 1;
        }
      }

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'drop_broadcast_sent',
        resourceType: 'newsletter_subscribers',
        resourceId: campaignId,
        changes: {
          subject: input.subject,
          promoCode: input.promoCode ?? null,
          productCount: featuredProducts.length,
          sentCount,
          failedCount,
        },
      });

      return jsonResponse({
        testOnly: false,
        sentCount,
        failedCount,
        totalRecipients: recipients.length,
      });
    }

    return errorResponse('Unsupported POST resource', 400);
  } catch (err) {
    console.error('[api/admin/manage] POST unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin']);
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const resource = url.searchParams.get('resource');
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;
    const supabase = getSupabaseAdmin();
    const body = parsedBody.data as Record<string, unknown>;

    if (resource === 'shipping-config') {
      const parsed = adminShippoConfigSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid Shippo configuration', 400);
      }
      const { data, error } = await supabase
        .from('store_settings')
        .update({
          shipping_mode: parsed.data.shipping_mode,
          shippo_config: parsed.data.shippo_config,
        })
        .eq('id', 'default')
        .select('*')
        .single();

      if (error) return errorResponse(error.message, 400);

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'shippo_config_updated',
        resourceType: 'store_settings',
        resourceId: 'default',
        changes: parsed.data,
      });

      return jsonResponse({ settings: data });
    }

    if (resource === 'settings' || resource === 'shipping-zones') {
      const allowed: Record<string, unknown> = {};
      if (typeof body.store_name === 'string') allowed.store_name = body.store_name.trim();
      if (typeof body.logo_url === 'string') allowed.logo_url = body.logo_url.trim();
      if (typeof body.contact_email === 'string') allowed.contact_email = body.contact_email.trim();
      if (typeof body.support_phone === 'string') allowed.support_phone = body.support_phone.trim();
      if (typeof body.business_address === 'string') allowed.business_address = body.business_address.trim();
      if (typeof body.commerce_live_enabled === 'boolean') {
        allowed.commerce_live_enabled = body.commerce_live_enabled;
      }
      if (body.enabled_zones && typeof body.enabled_zones === 'object') {
        allowed.enabled_zones = body.enabled_zones;
      }
      if (typeof body.stripe_tax_enabled === 'boolean') {
        allowed.stripe_tax_enabled = body.stripe_tax_enabled;
      }
      if (Array.isArray(body.tax_registrations)) {
        allowed.tax_registrations = body.tax_registrations;
      }
      if (typeof body.default_tax_code === 'string') {
        allowed.default_tax_code = body.default_tax_code.trim();
      }
      if (typeof body.low_stock_alert_threshold === 'number') {
        allowed.low_stock_alert_threshold = Math.max(0, Math.round(body.low_stock_alert_threshold));
      }
      if (typeof body.admin_notification_email === 'string') {
        allowed.admin_notification_email = body.admin_notification_email.trim();
      }
      if (body.notification_preferences && typeof body.notification_preferences === 'object') {
        allowed.notification_preferences = body.notification_preferences;
      }
      if (body.policies && typeof body.policies === 'object') {
        allowed.policies = body.policies;
      }

      const { data, error } = await supabase
        .from('store_settings')
        .update(allowed)
        .eq('id', 'default')
        .select('*')
        .single();

      if (error) return errorResponse(error.message, 400);

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'store_settings_updated',
        resourceType: 'store_settings',
        resourceId: 'default',
        changes: allowed,
      });

      return jsonResponse({ settings: data });
    }

    if (resource === 'contact-message' && typeof body.id === 'string' && typeof body.status === 'string') {
      const { data, error } = await supabase
        .from('contact_messages')
        .update({ status: body.status })
        .eq('id', body.id)
        .select('*')
        .single();
      if (error) return errorResponse(error.message, 400);
      return jsonResponse({ message: data });
    }

    return errorResponse('Unsupported PATCH resource', 400);
  } catch (err) {
    console.error('[api/admin/manage] PATCH unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin']);
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const resource = url.searchParams.get('resource');
    const id = url.searchParams.get('id');
    if (!id) return errorResponse('id is required', 400);

    const supabase = getSupabaseAdmin();
    const table =
      resource === 'discounts'
        ? 'discount_codes'
        : resource === 'shipping'
          ? 'shipping_rules'
          : resource === 'subscriber'
            ? 'newsletter_subscribers'
            : null;

    if (!table) return errorResponse('Unsupported DELETE resource', 400);

    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) return errorResponse(error.message, 400);

    await writeAuditLog({
      request,
      actorUserId: auth.admin.authUserId,
      actorEmail: auth.admin.email,
      action: `${resource}_deleted`,
      resourceType: table,
      resourceId: id,
    });

    return jsonResponse({ deleted: true, id });
  } catch (err) {
    console.error('[api/admin/manage] DELETE unexpected:', err);
    return errorResponse('Server error', 500);
  }
}
