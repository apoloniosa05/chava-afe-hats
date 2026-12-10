import { requireAdmin } from '../../server/lib/adminAuth.js';
import { writeAuditLog } from '../../server/lib/audit.js';
import { sendTrackedEmail } from '../../server/lib/email.js';
import {
  buildCustomerOrderConfirmedEmail,
  buildOrderCancelledEmail,
  buildOrderProcessingEmail,
  buildRefundProcessedEmail,
  buildTrackingAddedEmail,
  type OrderEmailContext,
} from '../../server/lib/emailTemplates.js';
import { getServerEnv, isShippoConfigured } from '../../server/lib/env.js';
import { errorResponse, jsonResponse, parseJsonBody } from '../../server/lib/http.js';
import { ordersToCsv } from '../../server/lib/orders.js';
import {
  fetchShippoRates,
  hasValidShippoOrigin,
  normalizeShippoConfig,
  purchaseShippoLabel,
  refundShippoTransaction,
} from '../../server/lib/shippo.js';
import { getStripeClient } from '../../server/lib/stripe.js';
import { getSupabaseAdmin } from '../../server/lib/supabase.js';
import {
  adminBuyLabelSchema,
  adminOrderPatchSchema,
  adminRefundLabelSchema,
  adminRefundSchema,
  adminShipmentSchema,
  adminShippoRatesRequestSchema,
} from '../../server/lib/validation.js';

async function loadAdminOrderEmailContext(orderId: string): Promise<OrderEmailContext | null> {
  const env = getServerEnv();
  const supabase = getSupabaseAdmin();

  const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).single();
  if (!order) return null;

  const [{ data: items }, { data: shipments }, { data: settings }] = await Promise.all([
    supabase.from('order_items').select('*').eq('order_id', orderId),
    supabase
      .from('shipments')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false })
      .limit(1),
    supabase
      .from('store_settings')
      .select('store_name, contact_email, logo_url')
      .eq('id', 'default')
      .maybeSingle(),
  ]);

  const latestShipment = shipments?.[0];
  return {
    storeName: String(settings?.store_name || env.storeName),
    storeEmail: String(settings?.contact_email || env.storeEmail),
    appUrl: env.appUrl,
    logoUrl: settings?.logo_url ? String(settings.logo_url) : undefined,
    orderNumber: String(order.order_number),
    lookupToken: String(order.public_lookup_token),
    customerFirstName: String(order.customer_first_name),
    customerLastName: String(order.customer_last_name),
    customerEmail: String(order.customer_email),
    shippingAddress: order.shipping_address as OrderEmailContext['shippingAddress'],
    subtotalCents: Number(order.subtotal_cents ?? 0),
    discountCents: Number(order.discount_cents ?? 0),
    shippingCents: Number(order.shipping_cents ?? 0),
    taxCents: Number(order.tax_cents ?? 0),
    totalCents: Number(order.total_cents ?? 0),
    refundedCents: Number(order.refunded_cents ?? 0),
    items: (items ?? []).map((i) => ({
      productName: String(i.product_name),
      variantName: i.variant_name ? String(i.variant_name) : null,
      sku: String(i.sku),
      quantity: Number(i.quantity),
      unitPriceCents: Number(i.unit_price_cents),
      lineTotalCents: Number(i.line_total_cents),
      imageUrl: i.image_url ? String(i.image_url) : null,
    })),
    tracking: latestShipment
      ? {
          carrierName: String(latestShipment.carrier_name),
          trackingNumber: String(latestShipment.tracking_number),
          trackingUrl: latestShipment.tracking_url ? String(latestShipment.tracking_url) : null,
          estimatedDeliveryDate: latestShipment.estimated_delivery_date
            ? String(latestShipment.estimated_delivery_date)
            : null,
        }
      : undefined,
  };
}

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin', 'fulfillment']);
    if (!auth.ok) return auth.response;

    const supabase = getSupabaseAdmin();
    const url = new URL(request.url);
    const orderId = url.searchParams.get('id');

    if (orderId) {
      const [
        { data: order, error },
        { data: items },
        { data: payments },
        { data: refunds },
        { data: shipments },
        { data: emailLogs },
      ] = await Promise.all([
        supabase.from('orders').select('*').eq('id', orderId).single(),
        supabase.from('order_items').select('*').eq('order_id', orderId),
        supabase.from('payments').select('*').eq('order_id', orderId),
        supabase.from('refunds').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
        supabase.from('shipments').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
        supabase.from('email_logs').select('*').eq('order_id', orderId).order('last_attempt_at', { ascending: false }),
      ]);

      if (error || !order) {
        return errorResponse('Order not found', 404);
      }

      return jsonResponse({
        order,
        items: items ?? [],
        payments: payments ?? [],
        refunds: refunds ?? [],
        shipments: shipments ?? [],
        emailLogs: emailLogs ?? [],
      });
    }

    const q = (url.searchParams.get('q') ?? '').trim().replace(/[%(),*]/g, '');
    const orderStatus = url.searchParams.get('orderStatus');
    const paymentStatus = url.searchParams.get('paymentStatus');
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    const format = url.searchParams.get('format');

    let query = supabase
      .from('orders')
      .select('*, order_items(*), shipments(*)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(200);

    if (q) {
      query = query.or(
        `order_number.ilike.%${q}%,customer_email.ilike.%${q}%,customer_first_name.ilike.%${q}%,customer_last_name.ilike.%${q}%`
      );
    }
    if (orderStatus && orderStatus !== 'all') {
      query = query.eq('order_status', orderStatus);
    }
    if (paymentStatus && paymentStatus !== 'all') {
      query = query.eq('payment_status', paymentStatus);
    }
    if (from) {
      query = query.gte('created_at', from);
    }
    if (to) {
      query = query.lte('created_at', to);
    }

    const { data: orders, count, error } = await query;
    if (error) {
      console.error('[api/admin/orders] GET list failed:', error);
      return errorResponse('Failed to load orders', 500);
    }

    if (format === 'csv') {
      const csv = ordersToCsv((orders ?? []) as Record<string, unknown>[]);
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    return jsonResponse({ orders: orders ?? [], total: count ?? (orders?.length ?? 0) });
  } catch (err) {
    console.error('[api/admin/orders] GET unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin', 'fulfillment']);
    if (!auth.ok) return auth.response;

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const parsed = adminOrderPatchSchema.safeParse(parsedBody.data);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid order update', 400);
    }

    const input = parsed.data;
    const supabase = getSupabaseAdmin();

    const { data: currentOrder } = await supabase
      .from('orders')
      .select('id, order_status, payment_status')
      .eq('id', input.orderId)
      .single();

    if (!currentOrder) {
      return errorResponse('Order not found', 404);
    }

    const updateFields: Record<string, unknown> = {};
    if (input.orderStatus) updateFields.order_status = input.orderStatus;
    if (input.internalNotes !== undefined) updateFields.internal_notes = input.internalNotes;
    if (input.actualShippingCostCents !== undefined) {
      updateFields.actual_shipping_cost_cents = input.actualShippingCostCents;
    }

    const { data: updated, error } = await supabase
      .from('orders')
      .update(updateFields)
      .eq('id', input.orderId)
      .select('*')
      .single();

    if (error) {
      return errorResponse(error.message, 400);
    }

    if (input.orderStatus === 'cancelled' && currentOrder.order_status !== 'cancelled') {
      await supabase.rpc('release_order_reservation', {
        p_order_id: input.orderId,
        p_new_status: 'released',
      });
    }

    if (input.sendStatusEmail && input.orderStatus && input.orderStatus !== currentOrder.order_status) {
      const ctx = await loadAdminOrderEmailContext(input.orderId);
      if (ctx) {
        if (input.orderStatus === 'processing') {
          const tpl = buildOrderProcessingEmail(ctx);
          await sendTrackedEmail({
            idempotencyKey: `order_processing_${input.orderId}`,
            orderId: input.orderId,
            recipientEmail: ctx.customerEmail,
            templateType: 'order_processing',
            subject: tpl.subject,
            html: tpl.html,
          });
        } else if (input.orderStatus === 'cancelled') {
          const tpl = buildOrderCancelledEmail(ctx);
          await sendTrackedEmail({
            idempotencyKey: `order_cancelled_${input.orderId}`,
            orderId: input.orderId,
            recipientEmail: ctx.customerEmail,
            templateType: 'order_cancelled',
            subject: tpl.subject,
            html: tpl.html,
          });
        } else if (input.orderStatus === 'shipped' && ctx.tracking) {
          const tpl = buildTrackingAddedEmail(ctx);
          await sendTrackedEmail({
            idempotencyKey: `order_shipped_${input.orderId}_${ctx.tracking.trackingNumber}`,
            orderId: input.orderId,
            recipientEmail: ctx.customerEmail,
            templateType: 'order_shipped',
            subject: tpl.subject,
            html: tpl.html,
          });
        }
      }
    }

    await writeAuditLog({
      request,
      actorUserId: auth.admin.authUserId,
      actorEmail: auth.admin.email,
      action: 'order_updated',
      resourceType: 'orders',
      resourceId: input.orderId,
      changes: updateFields,
    });

    return jsonResponse({ order: updated });
  } catch (err) {
    console.error('[api/admin/orders] PATCH unexpected:', err);
    return errorResponse('Server error', 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const action = url.searchParams.get('action');

    const requiredRoles =
      action === 'refund' || action === 'refund-label'
        ? (['owner', 'admin'] as const)
        : (['owner', 'admin', 'fulfillment'] as const);
    const auth = await requireAdmin(request, [...requiredRoles]);
    if (!auth.ok) return auth.response;

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;
    const supabase = getSupabaseAdmin();

    if (action === 'shipment') {
      const parsed = adminShipmentSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid shipment details', 400);
      }

      const input = parsed.data;
      const shippedAt = input.shippedAt ? new Date(input.shippedAt).toISOString() : new Date().toISOString();

      const { data: shipment, error: shipErr } = await supabase
        .from('shipments')
        .insert({
          order_id: input.orderId,
          carrier_name: input.carrierName,
          tracking_number: input.trackingNumber,
          tracking_url: input.trackingUrl || null,
          shipped_at: shippedAt,
          estimated_delivery_date: input.estimatedDeliveryDate || null,
          actual_shipping_cost_cents: input.actualShippingCostCents ?? null,
          internal_notes: input.internalNotes || null,
          created_by: auth.admin.authUserId,
        })
        .select('*')
        .single();

      if (shipErr || !shipment) {
        return errorResponse(shipErr?.message ?? 'Failed to record shipment', 400);
      }

      const orderUpdates: Record<string, unknown> = {};
      if (input.markAsShipped) orderUpdates.order_status = 'shipped';
      if (input.actualShippingCostCents !== undefined && input.actualShippingCostCents !== null) {
        orderUpdates.actual_shipping_cost_cents = input.actualShippingCostCents;
      }
      if (Object.keys(orderUpdates).length > 0) {
        await supabase.from('orders').update(orderUpdates).eq('id', input.orderId);
      }

      let emailResult: { sent: boolean; error?: string } | null = null;
      if (input.sendNotificationEmail) {
        const ctx = await loadAdminOrderEmailContext(input.orderId);
        if (ctx) {
          const tpl = buildTrackingAddedEmail(ctx);
          emailResult = await sendTrackedEmail({
            idempotencyKey: `tracking_${input.orderId}_${input.trackingNumber}`,
            orderId: input.orderId,
            recipientEmail: ctx.customerEmail,
            templateType: 'tracking_added',
            subject: tpl.subject,
            html: tpl.html,
          });
          if (emailResult.sent) {
            await supabase
              .from('shipments')
              .update({ notification_sent_at: new Date().toISOString() })
              .eq('id', shipment.id);
          }
        }
      }

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'shipment_recorded',
        resourceType: 'shipments',
        resourceId: String(shipment.id),
        changes: {
          orderId: input.orderId,
          carrierName: input.carrierName,
          trackingNumber: input.trackingNumber,
        },
      });

      return jsonResponse({ shipment, emailResult }, 201);
    }

    if (action === 'refund') {
      const parsed = adminRefundSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid refund request', 400);
      }
      const input = parsed.data;

      const { data: order } = await supabase
        .from('orders')
        .select('id, order_number, payment_status, total_cents, refunded_cents, stripe_payment_intent_id')
        .eq('id', input.orderId)
        .single();

      if (!order) {
        return errorResponse('Order not found', 404);
      }
      if (!order.stripe_payment_intent_id) {
        return errorResponse('Order has no Stripe PaymentIntent to refund', 400);
      }

      const maxRefundable = Math.max(
        0,
        Number(order.total_cents ?? 0) - Number(order.refunded_cents ?? 0)
      );
      if (input.amountCents > maxRefundable) {
        return errorResponse(
          `Refund exceeds remaining refundable balance ($${(maxRefundable / 100).toFixed(2)})`,
          400
        );
      }

      const stripe = getStripeClient();
      const refund = await stripe.refunds.create(
        {
          payment_intent: String(order.stripe_payment_intent_id),
          amount: input.amountCents,
          reason: input.reason,
          metadata: {
            order_id: input.orderId,
            order_number: String(order.order_number),
            admin_email: auth.admin.email,
          },
        },
        { idempotencyKey: `admin_refund_${input.orderId}_${input.amountCents}_${Number(order.refunded_cents ?? 0)}` }
      );

      const newRefundedTotal = Number(order.refunded_cents ?? 0) + input.amountCents;
      const newPaymentStatus =
        newRefundedTotal >= Number(order.total_cents) ? 'refunded' : 'partially_refunded';

      await supabase
        .from('orders')
        .update({
          refunded_cents: newRefundedTotal,
          payment_status: newPaymentStatus,
          ...(newPaymentStatus === 'refunded' ? { order_status: 'returned' } : {}),
        })
        .eq('id', input.orderId);

      await supabase.from('refunds').upsert(
        {
          order_id: input.orderId,
          stripe_refund_id: refund.id,
          amount_cents: input.amountCents,
          currency: 'USD',
          reason: input.note || input.reason,
          status: refund.status ?? 'succeeded',
          restock_items: input.restockItems,
          created_by: auth.admin.authUserId,
        },
        { onConflict: 'stripe_refund_id' }
      );

      if (input.restockItems) {
        const { data: orderItems } = await supabase
          .from('order_items')
          .select('product_id, variant_id, quantity')
          .eq('order_id', input.orderId);

        for (const item of orderItems ?? []) {
          if (!item.product_id) continue;
          const { data: inv } = await supabase
            .from('inventory')
            .select('quantity_on_hand')
            .eq('product_id', item.product_id)
            .is('variant_id', item.variant_id ?? null)
            .maybeSingle();

          const currentQty = Number(inv?.quantity_on_hand ?? 0);
          await supabase.rpc('adjust_inventory_manual', {
            p_product_id: item.product_id,
            p_variant_id: item.variant_id ?? null,
            p_new_quantity: currentQty + Number(item.quantity),
            p_reason: 'refund_restock',
            p_note: `Restocked from refund ${refund.id}`,
            p_actor_id: auth.admin.authUserId,
          });
        }
      }

      const ctx = await loadAdminOrderEmailContext(input.orderId);
      if (ctx) {
        const tpl = buildRefundProcessedEmail(ctx, input.amountCents);
        await sendTrackedEmail({
          idempotencyKey: `refund_${refund.id}`,
          orderId: input.orderId,
          recipientEmail: ctx.customerEmail,
          templateType: 'refund_processed',
          subject: tpl.subject,
          html: tpl.html,
        });
      }

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'refund_processed',
        resourceType: 'refunds',
        resourceId: refund.id,
        changes: { orderId: input.orderId, amountCents: input.amountCents, restockItems: input.restockItems },
      });

      return jsonResponse({ refund, paymentStatus: newPaymentStatus, refundedCents: newRefundedTotal });
    }

    if (action === 'resend-email') {
      const body = parsedBody.data as { orderId?: string; templateType?: string };
      if (!body.orderId) {
        return errorResponse('orderId is required', 400);
      }

      const ctx = await loadAdminOrderEmailContext(body.orderId);
      if (!ctx) return errorResponse('Order not found', 404);

      const type = body.templateType === 'tracking_added' ? 'tracking_added' : 'order_confirmed';
      const tpl =
        type === 'tracking_added'
          ? buildTrackingAddedEmail(ctx)
          : buildCustomerOrderConfirmedEmail(ctx);

      const res = await sendTrackedEmail({
        idempotencyKey: `manual_resend_${type}_${body.orderId}_${Date.now()}`,
        orderId: body.orderId,
        recipientEmail: ctx.customerEmail,
        templateType: type,
        subject: tpl.subject,
        html: tpl.html,
      });

      return jsonResponse({ result: res });
    }

    if (action === 'shippo-rates') {
      if (!isShippoConfigured()) {
        return errorResponse('SHIPPO_API_KEY is not configured on the server.', 503);
      }

      const parsed = adminShippoRatesRequestSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid rate request', 400);
      }

      const input = parsed.data;
      const [{ data: order }, { data: settingsRow }] = await Promise.all([
        supabase.from('orders').select('*, order_items(quantity)').eq('id', input.orderId).single(),
        supabase.from('store_settings').select('*').eq('id', 'default').single(),
      ]);

      if (!order) return errorResponse('Order not found', 404);
      const shippoConfig = normalizeShippoConfig((settingsRow as Record<string, unknown> | null)?.shippo_config);
      if (!hasValidShippoOrigin(shippoConfig)) {
        return errorResponse(
          'Configure your Shippo U.S. origin address in Admin → Shipping first.',
          400
        );
      }

      const addr = (order.shipping_address ?? {}) as Record<string, string>;
      const itemsList = (order.order_items as Array<{ quantity?: number }> | undefined) ?? [];
      const itemCount = itemsList.reduce((sum, i) => sum + Number(i.quantity ?? 1), 0) || 1;

      const live = await fetchShippoRates({
        config: shippoConfig,
        destination: {
          name: `${order.customer_first_name} ${order.customer_last_name}`.trim(),
          street1: addr.streetAddress,
          street2: addr.apartment || undefined,
          city: addr.city,
          state: addr.state || 'CA',
          zip: addr.zipCode || '90001',
          phone: order.customer_phone,
          email: order.customer_email,
        },
        itemCount,
        parcelOverride: {
          lengthIn: input.lengthIn,
          widthIn: input.widthIn,
          heightIn: input.heightIn,
          weightOz: input.weightOz,
        },
      });

      return jsonResponse({
        shipmentId: live.shipmentId,
        parcel: live.parcel,
        rates: live.rates,
        selectedRateId: (order.shippo_rate_id as string | null) ?? live.rates[0]?.rateId ?? null,
      });
    }

    if (action === 'buy-label') {
      if (!isShippoConfigured()) {
        return errorResponse('SHIPPO_API_KEY is not configured on the server.', 503);
      }

      const parsed = adminBuyLabelSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid label purchase payload', 400);
      }

      const input = parsed.data;
      const [{ data: order }, { data: settingsRow }] = await Promise.all([
        supabase.from('orders').select('id, order_number').eq('id', input.orderId).single(),
        supabase.from('store_settings').select('*').eq('id', 'default').single(),
      ]);

      if (!order) return errorResponse('Order not found', 404);
      const shippoConfig = normalizeShippoConfig((settingsRow as Record<string, unknown> | null)?.shippo_config);

      const label = await purchaseShippoLabel({
        rateId: input.rateId,
        labelFileType: shippoConfig.label_file_type,
        metadata: `Order ${String(order.order_number)} (${input.orderId})`,
      });

      const costCents = label.amountCents ?? input.amountCents ?? null;
      const carrierLabel = [
        input.carrierName || label.carrier,
        input.serviceName || label.serviceName,
      ]
        .filter(Boolean)
        .join(' ');

      const { data: shipment, error: shipErr } = await supabase
        .from('shipments')
        .insert({
          order_id: input.orderId,
          provider: 'shippo',
          shippo_transaction_id: label.transactionId,
          shippo_rate_id: label.rateId,
          label_url: label.labelUrl,
          tracking_status: label.trackingStatus ?? 'PRE_TRANSIT',
          carrier_name: carrierLabel || 'USPS',
          tracking_number: label.trackingNumber,
          tracking_url: label.trackingUrl,
          shipped_at: new Date().toISOString(),
          actual_shipping_cost_cents: costCents,
          created_by: auth.admin.authUserId,
        })
        .select('*')
        .single();

      if (shipErr || !shipment) {
        return errorResponse(shipErr?.message ?? 'Failed to save Shippo shipment record', 400);
      }

      await supabase
        .from('orders')
        .update({
          order_status: 'shipped',
          ...(costCents !== null ? { actual_shipping_cost_cents: costCents } : {}),
        })
        .eq('id', input.orderId);

      let emailResult: { sent: boolean; error?: string } | null = null;
      if (input.sendNotificationEmail) {
        const ctx = await loadAdminOrderEmailContext(input.orderId);
        if (ctx) {
          const tpl = buildTrackingAddedEmail(ctx);
          emailResult = await sendTrackedEmail({
            idempotencyKey: `tracking_${input.orderId}_${label.trackingNumber}`,
            orderId: input.orderId,
            recipientEmail: ctx.customerEmail,
            templateType: 'tracking_added',
            subject: tpl.subject,
            html: tpl.html,
          });
          if (emailResult.sent) {
            await supabase
              .from('shipments')
              .update({ notification_sent_at: new Date().toISOString() })
              .eq('id', shipment.id);
          }
        }
      }

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'shippo_label_purchased',
        resourceType: 'shipments',
        resourceId: String(shipment.id),
        changes: {
          orderId: input.orderId,
          transactionId: label.transactionId,
          trackingNumber: label.trackingNumber,
          costCents,
        },
      });

      return jsonResponse({ shipment, labelUrl: label.labelUrl, emailResult }, 201);
    }

    if (action === 'refund-label') {
      if (!isShippoConfigured()) {
        return errorResponse('SHIPPO_API_KEY is not configured on the server.', 503);
      }

      const parsed = adminRefundLabelSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid label refund payload', 400);
      }

      const { data: shipment } = await supabase
        .from('shipments')
        .select('id, order_id, shippo_transaction_id')
        .eq('id', parsed.data.shipmentId)
        .single();

      if (!shipment || !shipment.shippo_transaction_id) {
        return errorResponse('Shippo transaction not found for this shipment.', 404);
      }

      const refundRes = await refundShippoTransaction(String(shipment.shippo_transaction_id));

      await supabase
        .from('shipments')
        .update({
          tracking_status: 'REFUNDED',
          tracking_status_details: `Refund ${refundRes.status} (${refundRes.objectId})`,
        })
        .eq('id', shipment.id);

      await writeAuditLog({
        request,
        actorUserId: auth.admin.authUserId,
        actorEmail: auth.admin.email,
        action: 'shippo_label_refunded',
        resourceType: 'shipments',
        resourceId: String(shipment.id),
        changes: refundRes,
      });

      return jsonResponse({ refund: refundRes });
    }

    return errorResponse('Unsupported order action', 400);
  } catch (err) {
    console.error('[api/admin/orders] POST unexpected:', err);
    return errorResponse(err instanceof Error ? err.message : 'Server error', 500);
  }
}
