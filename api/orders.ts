import { sendTrackedEmail } from '../server/lib/email.js';
import {
  buildNewsletterWelcomeEmail,
  type FeaturedEmailProduct,
} from '../server/lib/emailTemplates.js';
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
      const normalizedEmail = parsed.data.email.toLowerCase();
      const language = parsed.data.language;

      const { data: existingSub } = await supabase
        .from('newsletter_subscribers')
        .select('id')
        .eq('email', normalizedEmail)
        .maybeSingle();

      const alreadySubscribed = Boolean(existingSub?.id);

      const { error } = await supabase.from('newsletter_subscribers').upsert(
        {
          email: normalizedEmail,
          source: parsed.data.source,
        },
        { onConflict: 'email' }
      );
      if (error) {
        console.error('[api/orders] Newsletter error:', error);
        return errorResponse('Unable to subscribe right now', 500);
      }

      const [{ count: totalSubscribers }, { data: settingsRow }, { data: featuredRows }] =
        await Promise.all([
          supabase.from('newsletter_subscribers').select('id', { count: 'exact', head: true }),
          supabase
            .from('store_settings')
            .select('store_name, contact_email')
            .eq('id', 'default')
            .maybeSingle(),
          supabase
            .from('products')
            .select('name, sku, price, price_cents, sale_price_cents, slug, product_images(src, view, sort_order)')
            .eq('status', 'active')
            .eq('published', true)
            .order('featured', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(3),
        ]);

      let welcomeEmailSent = false;
      const env = getServerEnv();
      if (!alreadySubscribed && env.resendApiKey && env.storeEmail) {
        const featuredProducts: FeaturedEmailProduct[] = (featuredRows ?? []).map((row) => {
          const r = row as Record<string, unknown>;
          const imgs = (r.product_images as Array<{ src?: string; view?: string; sort_order?: number }>) ?? [];
          const sortedImgs = [...imgs].sort((a, b) => {
            if (a.view === 'front' && b.view !== 'front') return -1;
            if (a.view !== 'front' && b.view === 'front') return 1;
            return Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);
          });
          const priceCents =
            typeof r.price_cents === 'number'
              ? r.price_cents
              : Math.round(Number(r.price ?? 0) * 100);
          const salePriceCents =
            typeof r.sale_price_cents === 'number' ? r.sale_price_cents : null;

          return {
            name: String(r.name ?? ''),
            sku: String(r.sku ?? ''),
            priceCents,
            salePriceCents,
            imageUrl: sortedImgs[0]?.src ?? null,
            slug: typeof r.slug === 'string' ? r.slug : undefined,
          };
        });

        try {
          const tpl = buildNewsletterWelcomeEmail({
            storeName: String(settingsRow?.store_name || env.storeName || 'CHAVA HATS × AFE HATS'),
            storeEmail: String(env.storeEmail || settingsRow?.contact_email || ''),
            appUrl: env.appUrl,
            recipientEmail: normalizedEmail,
            language,
            memberNumber: totalSubscribers ?? null,
            featuredProducts,
          });

          const emailRes = await sendTrackedEmail({
            idempotencyKey: `newsletter_welcome_${normalizedEmail}`,
            recipientEmail: normalizedEmail,
            templateType: 'newsletter_welcome',
            subject: tpl.subject,
            html: tpl.html,
          });
          welcomeEmailSent = emailRes.sent;
        } catch (emailErr) {
          console.error('[api/orders] Newsletter welcome email error:', emailErr);
        }
      }

      const memberNumber = totalSubscribers ?? null;
      const message = alreadySubscribed
        ? language === 'es'
          ? 'Ya estás registrado en el VIP Drop Club de CHAVA HATS × AFE HATS.'
          : 'You are already confirmed in the CHAVA HATS × AFE HATS VIP Drop Club.'
        : welcomeEmailSent
          ? language === 'es'
            ? '¡Bienvenido al VIP Drop Club! Revisa tu bandeja de entrada — te enviamos tu pase VIP.'
            : 'Welcome to the VIP Drop Club! Check your inbox — we just sent your VIP pass.'
          : language === 'es'
            ? 'Suscripción confirmada para los próximos lanzamientos de CHAVA HATS × AFE HATS.'
            : 'You are subscribed to CHAVA HATS × AFE HATS drop alerts.';

      return jsonResponse({
        mode: 'live',
        alreadySubscribed,
        welcomeEmailSent,
        memberNumber,
        message,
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
