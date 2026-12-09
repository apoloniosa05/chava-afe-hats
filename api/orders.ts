import { sendTrackedEmail } from '../server/lib/email.js';
import { getServerEnv, isSupabaseAdminConfigured } from '../server/lib/env.js';
import { errorResponse, getClientIp, jsonResponse, parseJsonBody } from '../server/lib/http.js';
import { sanitizeOrderForGuest } from '../server/lib/orders.js';
import { checkRateLimit } from '../server/lib/rateLimit.js';
import { extractBearerToken, getSupabaseAdmin, verifySupabaseAccessToken } from '../server/lib/supabase.js';
import { contactInputSchema, newsletterInputSchema } from '../server/lib/validation.js';

export async function GET(request: Request): Promise<Response> {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`orders_get:${ip}`, 30, 60_000);
    if (!rate.allowed) {
      return errorResponse('Too many requests. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    if (!isSupabaseAdminConfigured()) {
      return errorResponse('Store database is not configured.', 503, 'BACKEND_NOT_CONFIGURED');
    }

    const url = new URL(request.url);
    const supabase = getSupabaseAdmin();

    // Authenticated customer profile, order history, or saved addresses
    if (url.searchParams.get('mine') === '1') {
      const token = extractBearerToken(request);
      if (!token) {
        return errorResponse('Authentication required', 401, 'UNAUTHORIZED');
      }
      const auth = await verifySupabaseAccessToken(token);
      if (!auth) {
        return errorResponse('Invalid session', 401, 'UNAUTHORIZED');
      }

      const { data: customer } = await supabase
        .from('customers')
        .select('*')
        .eq('auth_user_id', auth.user.id)
        .maybeSingle();

      if (!customer) {
        return jsonResponse({ customer: null, orders: [], addresses: [] });
      }

      const { data: orders } = await supabase
        .from('orders')
        .select('*, order_items(*), shipments(*)')
        .eq('customer_id', customer.id)
        .order('created_at', { ascending: false })
        .limit(50);

      const { data: addresses } = await supabase
        .from('customer_addresses')
        .select('*')
        .eq('customer_id', customer.id)
        .order('created_at', { ascending: false });

      const sanitizedOrders = (orders ?? []).map((o) =>
        sanitizeOrderForGuest(
          o as Record<string, unknown>,
          ((o as Record<string, unknown>).order_items as Record<string, unknown>[]) ?? [],
          ((o as Record<string, unknown>).shipments as Record<string, unknown>[]) ?? []
        )
      );

      return jsonResponse({
        customer: {
          email: customer.email,
          firstName: customer.first_name,
          lastName: customer.last_name,
          phone: customer.phone,
        },
        orders: sanitizedOrders,
        addresses: addresses ?? [],
      });
    }

    // Secure guest order lookup: requires order number + (lookup token OR matching email)
    const orderNumber = url.searchParams.get('order')?.trim().toUpperCase();
    const token = url.searchParams.get('token')?.trim();
    const email = url.searchParams.get('email')?.trim().toLowerCase();
    const sessionId = url.searchParams.get('session_id')?.trim();

    if (!orderNumber && !sessionId) {
      return errorResponse('Order number is required.', 400);
    }
    if (!token && !email) {
      return errorResponse(
        'Provide either your secure tracking token or the email used at checkout.',
        400
      );
    }

    let query = supabase.from('orders').select('*');
    if (orderNumber) {
      query = query.eq('order_number', orderNumber);
    } else if (sessionId) {
      query = query.eq('stripe_checkout_session_id', sessionId);
    }

    const { data: order, error } = await query.maybeSingle();
    if (error || !order) {
      return errorResponse('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    const tokenMatches = Boolean(token && order.public_lookup_token === token);
    const emailMatches = Boolean(email && String(order.customer_email).toLowerCase() === email);

    if (!tokenMatches && !emailMatches) {
      return errorResponse('Order not found or credentials do not match.', 404, 'ORDER_NOT_FOUND');
    }

    const [{ data: items }, { data: shipments }] = await Promise.all([
      supabase.from('order_items').select('*').eq('order_id', order.id),
      supabase
        .from('shipments')
        .select('carrier_name, tracking_number, tracking_url, shipped_at, estimated_delivery_date')
        .eq('order_id', order.id)
        .order('created_at', { ascending: false }),
    ]);

    return jsonResponse({
      order: sanitizeOrderForGuest(
        order as Record<string, unknown>,
        (items ?? []) as Record<string, unknown>[],
        (shipments ?? []) as Record<string, unknown>[]
      ),
    });
  } catch (err) {
    console.error('[api/orders] GET error:', err);
    return errorResponse('Unable to look up order', 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`orders_post:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return errorResponse('Too many requests. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    const url = new URL(request.url);
    const action = url.searchParams.get('action');

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    if (action === 'newsletter') {
      const parsed = newsletterInputSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid email', 400);
      }
      if (!isSupabaseAdminConfigured()) {
        return errorResponse('Newsletter database is not configured.', 503, 'BACKEND_NOT_CONFIGURED');
      }

      const supabase = getSupabaseAdmin();
      const { error } = await supabase.from('newsletter_subscribers').upsert(
        {
          email: parsed.data.email.toLowerCase(),
          source: parsed.data.source,
        },
        { onConflict: 'email' }
      );
      if (error) {
        console.error('[api/orders] Newsletter error:', error);
        return errorResponse('Unable to subscribe right now', 500);
      }

      return jsonResponse({
        mode: 'live',
        message: 'You are subscribed to CHAVA HATS × AFE HATS drop alerts.',
      });
    }

    if (action === 'contact') {
      const parsed = contactInputSchema.safeParse(parsedBody.data);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0]?.message ?? 'Invalid contact submission', 400);
      }
      if (!isSupabaseAdminConfigured()) {
        return errorResponse('Contact backend is not configured.', 503, 'BACKEND_NOT_CONFIGURED');
      }

      const supabase = getSupabaseAdmin();
      const { data: msgRow, error } = await supabase
        .from('contact_messages')
        .insert({
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          order_number: parsed.data.orderNumber || null,
          subject: parsed.data.subject,
          message: parsed.data.message,
        })
        .select('id')
        .single();

      if (error) {
        console.error('[api/orders] Contact insert error:', error);
        return errorResponse('Unable to submit your message right now', 500);
      }

      const env = getServerEnv();
      const { data: settings } = await supabase
        .from('store_settings')
        .select('contact_email, admin_notification_email')
        .eq('id', 'default')
        .maybeSingle();

      const adminRecipient = String(
        settings?.contact_email || settings?.admin_notification_email || env.storeEmail || ''
      );
      if (adminRecipient) {
        await sendTrackedEmail({
          idempotencyKey: `contact_${msgRow.id}`,
          recipientEmail: adminRecipient,
          templateType: 'contact_inquiry',
          subject: `[Contact] ${parsed.data.subject}`,
          replyTo: parsed.data.email,
          html: `<p><strong>From:</strong> ${parsed.data.name} (${parsed.data.email})</p>
            ${parsed.data.orderNumber ? `<p><strong>Order #:</strong> ${parsed.data.orderNumber}</p>` : ''}
            <p>${parsed.data.message.replace(/\n/g, '<br/>')}</p>`,
        });
      }

      return jsonResponse({
        ok: true,
        message: 'Message received. Our team will respond as soon as possible.',
      });
    }

    return errorResponse('Unsupported action', 400);
  } catch (err) {
    console.error('[api/orders] POST error:', err);
    return errorResponse('Server error', 500);
  }
}
