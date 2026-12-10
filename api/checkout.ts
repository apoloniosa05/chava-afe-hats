import { validateCartAgainstDatabase } from '../server/lib/cartServer.js';
import { getServerEnv, isSupabaseAdminConfigured } from '../server/lib/env.js';
import { errorResponse, getClientIp, jsonResponse, parseJsonBody } from '../server/lib/http.js';
import { generateLookupToken, generateOrderNumber } from '../server/lib/orders.js';
import { checkRateLimit } from '../server/lib/rateLimit.js';
import { createHostedStripeCheckoutSession } from '../server/lib/stripe.js';
import { extractBearerToken, getSupabaseAdmin, verifySupabaseAccessToken } from '../server/lib/supabase.js';
import { checkoutInputSchema } from '../server/lib/validation.js';

export async function POST(request: Request): Promise<Response> {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`checkout:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return errorResponse(
        'Too many checkout attempts. Please wait a moment and try again.',
        429,
        'RATE_LIMITED'
      );
    }

    if (!isSupabaseAdminConfigured()) {
      return errorResponse(
        'Store backend database is not configured.',
        503,
        'BACKEND_NOT_CONFIGURED'
      );
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const parsed = checkoutInputSchema.safeParse(parsedBody.data);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message ?? 'Invalid checkout details',
        400,
        'VALIDATION_ERROR',
        parsed.error.issues
      );
    }

    const input = parsed.data;
    const supabase = getSupabaseAdmin();

    // Idempotency check: return existing active checkout session if client retried same key
    const { data: existingOrder } = await supabase
      .from('orders')
      .select('id, order_number, public_lookup_token, payment_status, stripe_checkout_session_id')
      .eq('idempotency_key', input.idempotencyKey)
      .maybeSingle();

    if (existingOrder?.stripe_checkout_session_id) {
      return jsonResponse({
        orderNumber: existingOrder.order_number,
        publicToken: existingOrder.public_lookup_token,
        sessionId: existingOrder.stripe_checkout_session_id,
        duplicate: true,
      });
    }

    if (!input.billingSameAsShipping && !input.billingAddress) {
      return errorResponse('Billing address is required when different from shipping.', 400);
    }

    // Server-side validation of prices, stock, promo codes, US zones, and shipping rules / Shippo
    const cartCheck = await validateCartAgainstDatabase({
      items: input.items,
      discountCode: input.discountCode,
      stateCode: input.shippingAddress.state,
      zipCode: input.shippingAddress.zipCode,
      streetAddress: input.shippingAddress.streetAddress,
      city: input.shippingAddress.city,
      selectedShippingRateId: input.selectedShippingRateId,
    });

    if (!cartCheck.canCheckout) {
      return errorResponse(
        cartCheck.checkoutBlockReason ?? 'Checkout is currently unavailable.',
        409,
        'CHECKOUT_BLOCKED',
        { stockIssues: cartCheck.stockIssues }
      );
    }

    if (!cartCheck.shipping || !cartCheck.shipping.eligible || cartCheck.shipping.shippingCents === null) {
      return errorResponse(
        cartCheck.shipping?.reason ?? 'Manual shipping rules must be configured before checkout.',
        409,
        'SHIPPING_UNAVAILABLE'
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    let authUserId: string | null = null;
    const bearer = extractBearerToken(request);
    if (bearer) {
      const auth = await verifySupabaseAccessToken(bearer);
      if (auth) authUserId = auth.user.id;
    }

    // Upsert customer profile
    const { data: customerRow, error: custErr } = await supabase
      .from('customers')
      .upsert(
        {
          email: normalizedEmail,
          first_name: input.shippingAddress.firstName,
          last_name: input.shippingAddress.lastName,
          phone: input.phone,
          ...(authUserId ? { auth_user_id: authUserId } : {}),
        },
        { onConflict: 'email' }
      )
      .select('id')
      .single();

    if (custErr || !customerRow) {
      console.error('[api/checkout] Customer upsert failed:', custErr);
      return errorResponse('Unable to create customer record', 500);
    }

    const customerId = String(customerRow.id);

    if (authUserId) {
      await supabase.from('customer_addresses').insert({
        customer_id: customerId,
        type: 'shipping',
        first_name: input.shippingAddress.firstName,
        last_name: input.shippingAddress.lastName,
        street_address: input.shippingAddress.streetAddress,
        apartment: input.shippingAddress.apartment || null,
        city: input.shippingAddress.city,
        state: input.shippingAddress.state,
        zip_code: input.shippingAddress.zipCode,
        country: 'US',
        phone: input.phone,
      });
    }

    const orderNumber = generateOrderNumber();
    const lookupToken = generateLookupToken();
    const shippingCents = cartCheck.shipping.shippingCents;
    const discountCents = cartCheck.discount.valid ? cartCheck.discount.discountCents : 0;
    const initialTotalCents = Math.max(0, cartCheck.subtotalCents - discountCents + shippingCents);
    const billingAddress = input.billingSameAsShipping
      ? input.shippingAddress
      : input.billingAddress ?? input.shippingAddress;

    const { data: orderRow, error: orderErr } = await supabase
      .from('orders')
      .insert({
        order_number: orderNumber,
        public_lookup_token: lookupToken,
        idempotency_key: input.idempotencyKey,
        customer_id: customerId,
        customer_email: normalizedEmail,
        customer_first_name: input.shippingAddress.firstName,
        customer_last_name: input.shippingAddress.lastName,
        customer_phone: input.phone,
        shipping_address: input.shippingAddress,
        billing_address: billingAddress,
        payment_status: 'pending',
        order_status: 'confirmed',
        currency: 'USD',
        subtotal_cents: cartCheck.subtotalCents,
        discount_cents: discountCents,
        shipping_cents: shippingCents,
        tax_cents: 0,
        total_cents: initialTotalCents,
        discount_code: cartCheck.discount.valid ? cartCheck.discount.code : null,
        shipping_rule_id: cartCheck.shipping.ruleId,
        shipping_rule_name: cartCheck.shipping.ruleName,
        estimated_prep_days: cartCheck.shipping.estimatedPrepDays,
        estimated_delivery_text: cartCheck.shipping.estimatedDeliveryText,
        ...(cartCheck.shipping.provider === 'shippo'
          ? {
              shipping_provider: 'shippo',
              shippo_rate_id: cartCheck.shipping.selectedRateId ?? null,
              shippo_shipment_id: cartCheck.shipping.shipmentId ?? null,
              selected_carrier: cartCheck.shipping.carrierName ?? null,
              selected_service: cartCheck.shipping.serviceName ?? null,
            }
          : {}),
        customer_notes: input.customerNotes || null,
      })
      .select('id')
      .single();

    if (orderErr || !orderRow) {
      console.error('[api/checkout] Order insert failed:', orderErr);
      return errorResponse('Unable to initialize order', 500);
    }

    const orderId = String(orderRow.id);

    const orderItemsPayload = cartCheck.items.map((item) => ({
      order_id: orderId,
      product_id: item.productId,
      variant_id: item.variantId,
      sku: item.sku,
      product_name: item.productName,
      brand: item.brand,
      model: item.model,
      variant_name: item.variantName,
      color_name: item.colorName,
      image_url: item.imageUrl,
      unit_price_cents: item.unitPriceCents,
      unit_cost_cents: item.unitCostCents,
      quantity: item.quantity,
      line_total_cents: item.lineTotalCents,
      tax_cents: 0,
    }));

    const { error: itemsErr } = await supabase.from('order_items').insert(orderItemsPayload);
    if (itemsErr) {
      console.error('[api/checkout] Order items insert failed:', itemsErr);
      await supabase.from('orders').delete().eq('id', orderId);
      return errorResponse('Unable to create order line items', 500);
    }

    // Atomic inventory reservation (prevents concurrent overselling of the last unit)
    const reservationItems = cartCheck.items.map((item) => ({
      product_id: item.productId,
      variant_id: item.variantId ?? '',
      quantity: item.quantity,
    }));

    const { error: reserveErr } = await supabase.rpc('reserve_inventory_for_order', {
      p_order_id: orderId,
      p_items: reservationItems,
      p_ttl_minutes: 30,
    });

    if (reserveErr) {
      console.error('[api/checkout] Atomic stock reservation failed:', reserveErr);
      await supabase.from('orders').delete().eq('id', orderId);
      const isStockConflict = reserveErr.message.includes('INSUFFICIENT_STOCK');
      return errorResponse(
        isStockConflict
          ? 'One or more caps in your bag just sold out or has insufficient stock.'
          : 'Unable to reserve inventory for checkout.',
        isStockConflict ? 409 : 500,
        isStockConflict ? 'INSUFFICIENT_STOCK' : 'RESERVATION_FAILED'
      );
    }

    const env = getServerEnv();
    try {
      const session = await createHostedStripeCheckoutSession({
        orderId,
        orderNumber,
        lookupToken,
        idempotencyKey: input.idempotencyKey,
        customerEmail: normalizedEmail,
        items: cartCheck.items.map((i) => ({
          name: i.variantName ? `${i.productName} (${i.variantName})` : i.productName,
          description: `SKU: ${i.sku}`,
          imageUrl: i.imageUrl,
          unitPriceCents: i.unitPriceCents,
          quantity: i.quantity,
          taxCode: i.taxCode,
          taxable: i.taxable,
        })),
        discountCents,
        discountCode: cartCheck.discount.valid ? cartCheck.discount.code : null,
        shippingCents,
        shippingLabel: cartCheck.shipping.ruleName ?? 'Standard U.S. Shipping',
        stripeTaxEnabled: cartCheck.settings.stripe_tax_enabled,
        appUrl: env.appUrl,
      });

      await supabase
        .from('orders')
        .update({ stripe_checkout_session_id: session.id })
        .eq('id', orderId);

      await supabase
        .from('inventory_reservations')
        .update({ checkout_session_id: session.id })
        .eq('order_id', orderId);

      return jsonResponse({
        checkoutUrl: session.url,
        sessionId: session.id,
        orderNumber,
        publicToken: lookupToken,
      });
    } catch (stripeErr) {
      console.error('[api/checkout] Stripe Checkout Session creation failed:', stripeErr);
      await supabase.rpc('release_order_reservation', {
        p_order_id: orderId,
        p_new_status: 'released',
      });
      await supabase
        .from('orders')
        .update({ payment_status: 'failed', order_status: 'cancelled' })
        .eq('id', orderId);

      return errorResponse(
        'Unable to initialize Stripe payment session. Your inventory hold has been released.',
        502,
        'STRIPE_SESSION_ERROR'
      );
    }
  } catch (err) {
    console.error('[api/checkout] Unexpected error:', err);
    return errorResponse('Unexpected checkout error', 500);
  }
}
