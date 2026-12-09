import type Stripe from 'stripe';
import { sendTrackedEmail } from '../../server/lib/email.js';
import {
  buildAdminLowStockEmail,
  buildAdminNewOrderEmail,
  buildCustomerOrderConfirmedEmail,
  buildPaymentConfirmedEmail,
  buildRefundProcessedEmail,
  type OrderEmailContext,
} from '../../server/lib/emailTemplates.js';
import { getServerEnv } from '../../server/lib/env.js';
import { errorResponse, jsonResponse } from '../../server/lib/http.js';
import { constructStripeWebhookEvent, getStripeClient } from '../../server/lib/stripe.js';
import { getSupabaseAdmin } from '../../server/lib/supabase.js';

async function loadOrderEmailContext(orderId: string): Promise<OrderEmailContext | null> {
  const env = getServerEnv();
  const supabase = getSupabaseAdmin();

  const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).single();
  if (!order) return null;

  const { data: items } = await supabase.from('order_items').select('*').eq('order_id', orderId);
  const { data: settings } = await supabase
    .from('store_settings')
    .select('store_name, contact_email, logo_url')
    .eq('id', 'default')
    .maybeSingle();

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
  };
}

async function handleCheckoutPaid(session: Stripe.Checkout.Session): Promise<void> {
  const supabase = getSupabaseAdmin();
  const orderId = session.metadata?.order_id;
  if (!orderId) return;

  // Only confirm when Stripe explicitly marks payment_status === 'paid'
  if (session.payment_status !== 'paid') {
    return;
  }

  const { data: orderRow } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (!orderRow) return;

  const wasAlreadyPaid = orderRow.payment_status === 'paid';
  const taxCents = session.total_details?.amount_tax ?? Number(orderRow.tax_cents ?? 0);
  const totalCents = session.amount_total ?? Number(orderRow.total_cents ?? 0);
  const paymentIntentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id ?? null;

  let cardBrand: string | null = null;
  let cardLast4: string | null = null;
  let paymentMethodType: string | null = session.payment_method_types?.[0] ?? 'card';
  let chargeId: string | null = null;
  let stripeFeeCents: number | null = null;

  if (paymentIntentId) {
    try {
      const stripe = getStripeClient();
      const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
        expand: ['latest_charge.balance_transaction'],
      });
      const charge = typeof pi.latest_charge === 'object' ? pi.latest_charge : null;
      if (charge) {
        chargeId = charge.id;
        paymentMethodType = charge.payment_method_details?.type ?? paymentMethodType;
        cardBrand = charge.payment_method_details?.card?.brand ?? null;
        cardLast4 = charge.payment_method_details?.card?.last4 ?? null;
        if (typeof charge.balance_transaction === 'object' && charge.balance_transaction) {
          stripeFeeCents = charge.balance_transaction.fee;
        }
      }
    } catch (err) {
      console.error('[webhook/stripe] Non-fatal error fetching PaymentIntent details:', err);
    }
  }

  // Confirm inventory deduction atomically via PostgreSQL RPC
  const { data: confirmResult, error: confirmErr } = await supabase.rpc('confirm_order_inventory', {
    p_order_id: orderId,
  });

  if (confirmErr) {
    console.error('[webhook/stripe] confirm_order_inventory RPC failed:', confirmErr);
    throw confirmErr;
  }

  await supabase
    .from('orders')
    .update({
      payment_status: 'paid',
      tax_cents: taxCents,
      total_cents: totalCents,
      stripe_payment_intent_id: paymentIntentId,
      ...(stripeFeeCents !== null ? { stripe_fee_cents: stripeFeeCents } : {}),
      paid_at: orderRow.paid_at ?? new Date().toISOString(),
    })
    .eq('id', orderId);

  if (paymentIntentId) {
    await supabase.from('payments').upsert(
      {
        order_id: orderId,
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
        stripe_charge_id: chargeId,
        amount_cents: totalCents,
        currency: 'USD',
        status: 'succeeded',
        payment_method_type: paymentMethodType,
        card_brand: cardBrand,
        card_last4: cardLast4,
        raw_metadata: { session_id: session.id },
      },
      { onConflict: 'stripe_payment_intent_id' }
    );
  }

  if (!wasAlreadyPaid) {
    if (orderRow.discount_code) {
      await supabase.rpc('increment_discount_usage', { p_code: String(orderRow.discount_code) });
    }

    if (orderRow.customer_id) {
      const { data: cust } = await supabase
        .from('customers')
        .select('total_orders, total_spent_cents')
        .eq('id', orderRow.customer_id)
        .maybeSingle();

      if (cust) {
        await supabase
          .from('customers')
          .update({
            total_orders: Number(cust.total_orders ?? 0) + 1,
            total_spent_cents: Number(cust.total_spent_cents ?? 0) + totalCents,
          })
          .eq('id', orderRow.customer_id);
      }
    }
  }

  // Send idempotent transactional emails
  const emailCtx = await loadOrderEmailContext(orderId);
  const { data: settings } = await supabase
    .from('store_settings')
    .select('admin_notification_email, contact_email, notification_preferences')
    .eq('id', 'default')
    .maybeSingle();

  const prefs = (settings?.notification_preferences ?? {}) as Record<string, boolean>;
  const adminEmail = String(
    settings?.admin_notification_email || settings?.contact_email || getServerEnv().storeEmail || ''
  );

  if (emailCtx && prefs.send_customer_confirmation !== false) {
    const confirmTpl = buildCustomerOrderConfirmedEmail(emailCtx);
    await sendTrackedEmail({
      idempotencyKey: `order_confirmed_${orderId}`,
      orderId,
      recipientEmail: emailCtx.customerEmail,
      templateType: 'order_confirmed',
      subject: confirmTpl.subject,
      html: confirmTpl.html,
    });

    const receiptTpl = buildPaymentConfirmedEmail(emailCtx);
    await sendTrackedEmail({
      idempotencyKey: `payment_confirmed_${orderId}`,
      orderId,
      recipientEmail: emailCtx.customerEmail,
      templateType: 'payment_confirmed',
      subject: receiptTpl.subject,
      html: receiptTpl.html,
    });
  }

  if (emailCtx && adminEmail && prefs.send_admin_new_order !== false) {
    const adminTpl = buildAdminNewOrderEmail(emailCtx);
    await sendTrackedEmail({
      idempotencyKey: `admin_new_order_${orderId}`,
      orderId,
      recipientEmail: adminEmail,
      templateType: 'admin_new_order',
      subject: adminTpl.subject,
      html: adminTpl.html,
    });
  }

  const alerts = (confirmResult?.low_stock_alerts ?? []) as Array<{
    sku: string;
    name: string;
    remaining: number;
    threshold: number;
  }>;

  if (alerts.length > 0 && adminEmail && prefs.send_low_stock_alerts !== false) {
    const env = getServerEnv();
    const lowTpl = buildAdminLowStockEmail({
      storeName: emailCtx?.storeName ?? env.storeName,
      storeEmail: emailCtx?.storeEmail ?? env.storeEmail,
      appUrl: env.appUrl,
      alerts,
    });
    await sendTrackedEmail({
      idempotencyKey: `admin_low_stock_${orderId}`,
      orderId,
      recipientEmail: adminEmail,
      templateType: 'admin_low_stock',
      subject: lowTpl.subject,
      html: lowTpl.html,
    });
  }
}

async function handleCheckoutFailedOrExpired(
  session: Stripe.Checkout.Session,
  isExpired: boolean
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const orderId = session.metadata?.order_id;
  if (!orderId) return;

  await supabase.rpc('release_order_reservation', {
    p_order_id: orderId,
    p_new_status: isExpired ? 'expired' : 'released',
  });

  await supabase
    .from('orders')
    .update({
      payment_status: 'failed',
      ...(isExpired ? { order_status: 'cancelled' } : {}),
    })
    .eq('id', orderId)
    .neq('payment_status', 'paid');
}

async function handleChargeRefunded(charge: Stripe.Charge): Promise<void> {
  const supabase = getSupabaseAdmin();
  const paymentIntentId =
    typeof charge.payment_intent === 'string'
      ? charge.payment_intent
      : charge.payment_intent?.id ?? null;

  if (!paymentIntentId) return;

  const { data: order } = await supabase
    .from('orders')
    .select('id, total_cents, refunded_cents')
    .eq('stripe_payment_intent_id', paymentIntentId)
    .maybeSingle();

  if (!order) return;

  const refundedCents = charge.amount_refunded ?? 0;
  const newPaymentStatus =
    refundedCents >= Number(order.total_cents) ? 'refunded' : 'partially_refunded';

  await supabase
    .from('orders')
    .update({
      refunded_cents: refundedCents,
      payment_status: newPaymentStatus,
    })
    .eq('id', order.id);

  const latestRefund = charge.refunds?.data?.[0];
  if (latestRefund) {
    await supabase.from('refunds').upsert(
      {
        order_id: order.id,
        stripe_refund_id: latestRefund.id,
        amount_cents: latestRefund.amount,
        currency: 'USD',
        reason: latestRefund.reason ?? 'requested_by_customer',
        status: latestRefund.status ?? 'succeeded',
      },
      { onConflict: 'stripe_refund_id' }
    );

    const ctx = await loadOrderEmailContext(String(order.id));
    if (ctx) {
      const tpl = buildRefundProcessedEmail(ctx, latestRefund.amount);
      await sendTrackedEmail({
        idempotencyKey: `refund_${latestRefund.id}`,
        orderId: String(order.id),
        recipientEmail: ctx.customerEmail,
        templateType: 'refund_processed',
        subject: tpl.subject,
        html: tpl.html,
      });
    }
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const signature = request.headers.get('stripe-signature');
    if (!signature) {
      return errorResponse('Missing stripe-signature header', 400, 'MISSING_SIGNATURE');
    }

    const rawBody = await request.text();
    let event: Stripe.Event;
    try {
      event = constructStripeWebhookEvent(rawBody, signature);
    } catch (err) {
      console.error('[webhook/stripe] Invalid webhook signature:', err);
      return errorResponse('Invalid webhook signature', 400, 'INVALID_SIGNATURE');
    }

    const supabase = getSupabaseAdmin();
    const { data: existingEvent } = await supabase
      .from('webhook_events')
      .select('id, status')
      .eq('event_id', event.id)
      .maybeSingle();

    if (existingEvent && existingEvent.status === 'processed') {
      return jsonResponse({ received: true, duplicate: true });
    }

    await supabase.from('webhook_events').upsert(
      {
        provider: 'stripe',
        event_id: event.id,
        event_type: event.type,
        payload: { id: event.id, type: event.type },
        status: 'processing',
      },
      { onConflict: 'event_id' }
    );

    try {
      switch (event.type) {
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded':
          await handleCheckoutPaid(event.data.object as Stripe.Checkout.Session);
          break;
        case 'checkout.session.expired':
          await handleCheckoutFailedOrExpired(event.data.object as Stripe.Checkout.Session, true);
          break;
        case 'checkout.session.async_payment_failed':
          await handleCheckoutFailedOrExpired(event.data.object as Stripe.Checkout.Session, false);
          break;
        case 'payment_intent.payment_failed': {
          const pi = event.data.object as Stripe.PaymentIntent;
          const orderId = pi.metadata?.order_id;
          if (orderId) {
            await supabase
              .from('orders')
              .update({ payment_status: 'failed' })
              .eq('id', orderId)
              .neq('payment_status', 'paid');
          }
          break;
        }
        case 'charge.refunded':
          await handleChargeRefunded(event.data.object as Stripe.Charge);
          break;
        case 'charge.dispute.created': {
          const dispute = event.data.object as Stripe.Dispute;
          const piId =
            typeof dispute.payment_intent === 'string'
              ? dispute.payment_intent
              : dispute.payment_intent?.id ?? null;
          if (piId) {
            await supabase
              .from('orders')
              .update({ payment_status: 'disputed' })
              .eq('stripe_payment_intent_id', piId);
          }
          break;
        }
        default:
          break;
      }

      await supabase
        .from('webhook_events')
        .update({ status: 'processed', processed_at: new Date().toISOString() })
        .eq('event_id', event.id);

      return jsonResponse({ received: true });
    } catch (processingErr) {
      console.error('[webhook/stripe] Processing failed:', processingErr);
      await supabase
        .from('webhook_events')
        .update({
          status: 'failed',
          error_message:
            processingErr instanceof Error ? processingErr.message : 'Webhook handler failure',
        })
        .eq('event_id', event.id);
      return errorResponse('Webhook processing error', 500);
    }
  } catch (err) {
    console.error('[webhook/stripe] Unexpected error:', err);
    return errorResponse('Webhook server error', 500);
  }
}
