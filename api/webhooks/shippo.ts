import { getServerEnv, isSupabaseAdminConfigured } from '../../server/lib/env.js';
import { errorResponse, jsonResponse, parseJsonBody } from '../../server/lib/http.js';
import { mapShippoTrackingStatusToOrderStatus } from '../../server/lib/shippo.js';
import { getSupabaseAdmin } from '../../server/lib/supabase.js';

export async function POST(request: Request): Promise<Response> {
  try {
    const env = getServerEnv();
    if (env.shippoWebhookSecret) {
      const url = new URL(request.url);
      const tokenParam = url.searchParams.get('token')?.trim() ?? '';
      const headerToken = request.headers.get('x-shippo-webhook-secret')?.trim() ?? '';
      if (tokenParam !== env.shippoWebhookSecret && headerToken !== env.shippoWebhookSecret) {
        return errorResponse('Unauthorized Shippo webhook token', 401, 'UNAUTHORIZED');
      }
    }

    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ received: true, skipped: 'backend_not_configured' });
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const payload = (parsedBody.data ?? {}) as {
      event?: string;
      test?: boolean;
      data?: {
        carrier?: string;
        tracking_number?: string;
        tracking_status?: {
          status?: string;
          status_details?: string;
          status_date?: string;
        };
      };
    };

    if (payload.event !== 'track_updated' || !payload.data?.tracking_number) {
      return jsonResponse({ received: true, ignored: true });
    }

    const trackingNumber = String(payload.data.tracking_number).trim();
    const rawStatus = payload.data.tracking_status?.status
      ? String(payload.data.tracking_status.status).toUpperCase()
      : 'UNKNOWN';
    const statusDetails = payload.data.tracking_status?.status_details
      ? String(payload.data.tracking_status.status_details)
      : '';
    const statusDate = payload.data.tracking_status?.status_date
      ? String(payload.data.tracking_status.status_date)
      : new Date().toISOString();

    const eventId = `shippo_${trackingNumber}_${rawStatus}_${statusDate}`;
    const supabase = getSupabaseAdmin();

    const { data: existingEvent } = await supabase
      .from('webhook_events')
      .select('id, status')
      .eq('event_id', eventId)
      .maybeSingle();

    if (existingEvent && existingEvent.status === 'processed') {
      return jsonResponse({ received: true, duplicate: true });
    }

    await supabase.from('webhook_events').upsert(
      {
        provider: 'shippo',
        event_id: eventId,
        event_type: payload.event,
        payload: payload.data,
        status: 'processing',
      },
      { onConflict: 'event_id' }
    );

    try {
      const { data: shipmentRows } = await supabase
        .from('shipments')
        .select('id, order_id')
        .eq('tracking_number', trackingNumber);

      if (shipmentRows && shipmentRows.length > 0) {
        for (const s of shipmentRows) {
          await supabase
            .from('shipments')
            .update({
              tracking_status: rawStatus,
              tracking_status_details: statusDetails || null,
              last_tracking_event_at: statusDate,
            })
            .eq('id', s.id);

          const mappedOrderStatus = mapShippoTrackingStatusToOrderStatus(rawStatus);
          if (mappedOrderStatus) {
            const { data: orderRow } = await supabase
              .from('orders')
              .select('id, order_status')
              .eq('id', s.order_id)
              .maybeSingle();

            if (orderRow) {
              const current = String(orderRow.order_status);
              const shouldUpdate =
                (mappedOrderStatus === 'shipped' &&
                  ['confirmed', 'processing', 'ready_to_ship'].includes(current)) ||
                (mappedOrderStatus === 'delivered' &&
                  ['confirmed', 'processing', 'ready_to_ship', 'shipped'].includes(current)) ||
                (mappedOrderStatus === 'returned' && current !== 'returned');

              if (shouldUpdate) {
                await supabase
                  .from('orders')
                  .update({ order_status: mappedOrderStatus })
                  .eq('id', orderRow.id);
              }
            }
          }
        }
      }

      await supabase
        .from('webhook_events')
        .update({ status: 'processed', processed_at: new Date().toISOString() })
        .eq('event_id', eventId);

      return jsonResponse({ received: true });
    } catch (processingErr) {
      console.error('[webhook/shippo] Processing failed:', processingErr);
      await supabase
        .from('webhook_events')
        .update({
          status: 'failed',
          error_message:
            processingErr instanceof Error ? processingErr.message : 'Shippo webhook failure',
        })
        .eq('event_id', eventId);
      return errorResponse('Shippo webhook error', 500);
    }
  } catch (err) {
    console.error('[webhook/shippo] Unexpected error:', err);
    return errorResponse('Server error', 500);
  }
}
