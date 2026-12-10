import { validateCartAgainstDatabase } from '../server/lib/cartServer.js';
import { isSupabaseAdminConfigured } from '../server/lib/env.js';
import { errorResponse, jsonResponse, parseJsonBody } from '../server/lib/http.js';
import { cartQuoteInputSchema } from '../server/lib/validation.js';

export async function POST(request: Request): Promise<Response> {
  try {
    if (!isSupabaseAdminConfigured()) {
      return errorResponse(
        'Store backend database is not configured yet.',
        503,
        'BACKEND_NOT_CONFIGURED'
      );
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = cartQuoteInputSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return errorResponse(
        validated.error.issues[0]?.message ?? 'Invalid cart payload',
        400,
        'VALIDATION_ERROR',
        validated.error.issues
      );
    }

    const result = await validateCartAgainstDatabase({
      items: validated.data.items,
      discountCode: validated.data.discountCode,
      stateCode: validated.data.state,
      zipCode: validated.data.zipCode,
      streetAddress: validated.data.streetAddress,
      city: validated.data.city,
      selectedShippingRateId: validated.data.selectedShippingRateId,
    });

    return jsonResponse({
      items: result.items,
      stockIssues: result.stockIssues,
      subtotalCents: result.subtotalCents,
      itemCount: result.itemCount,
      discount: result.discount,
      shipping: result.shipping,
      totalBeforeTaxCents: result.totalBeforeTaxCents,
      stripeTaxEnabled: result.settings.stripe_tax_enabled,
      commerceLiveEnabled: result.settings.commerce_live_enabled,
      enabledZones: result.settings.enabled_zones,
      canCheckout: result.canCheckout,
      checkoutBlockReason: result.checkoutBlockReason,
    });
  } catch (err) {
    console.error('[api/cart] Error validating cart:', err);
    return errorResponse('Unable to validate cart at this time', 500);
  }
}
