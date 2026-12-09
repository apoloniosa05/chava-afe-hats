import { requireAdmin } from '../../server/lib/adminAuth.js';
import { writeAuditLog } from '../../server/lib/audit.js';
import { getServerEnv, getStripeMode } from '../../server/lib/env.js';
import { errorResponse, jsonResponse } from '../../server/lib/http.js';
import { getSupabaseAdmin } from '../../server/lib/supabase.js';

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin', 'fulfillment'], {
      allowAal1ForEnrollmentCheck: true,
    });
    if (!auth.ok) return auth.response;

    const supabase = getSupabaseAdmin();
    const env = getServerEnv();

    const [{ data: settings }, { data: factorsData }] = await Promise.all([
      supabase
        .from('store_settings')
        .select('commerce_live_enabled, stripe_tax_enabled')
        .eq('id', 'default')
        .maybeSingle(),
      supabase.auth.admin.mfa
        .listFactors({ userId: auth.admin.authUserId })
        .catch(() => ({ data: { factors: [] }, error: null })),
    ]);

    const verifiedFactors = (factorsData?.factors ?? []).filter((f) => f.status === 'verified');
    const needsMfaChallenge = auth.admin.mfaRequired && verifiedFactors.length > 0 && auth.admin.aal !== 'aal2';

    return jsonResponse({
      admin: auth.admin,
      needsMfaChallenge,
      hasMfaEnrolled: verifiedFactors.length > 0,
      stripeMode: getStripeMode(env),
      commerceLiveEnabled: Boolean(settings?.commerce_live_enabled),
      stripeTaxEnabled: Boolean(settings?.stripe_tax_enabled),
    });
  } catch (err) {
    console.error('[api/admin/auth] GET error:', err);
    return errorResponse('Admin authentication check failed', 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireAdmin(request, ['owner', 'admin', 'fulfillment']);
    if (!auth.ok) return auth.response;

    const supabase = getSupabaseAdmin();
    await supabase
      .from('admin_users')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', auth.admin.id);

    await writeAuditLog({
      request,
      actorUserId: auth.admin.authUserId,
      actorEmail: auth.admin.email,
      action: 'admin_login',
      resourceType: 'admin_users',
      resourceId: auth.admin.id,
      changes: { aal: auth.admin.aal },
    });

    return jsonResponse({ ok: true });
  } catch (err) {
    console.error('[api/admin/auth] POST error:', err);
    return errorResponse('Unable to record admin login', 500);
  }
}
