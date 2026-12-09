import { getServerEnv, isSupabaseAdminConfigured } from '../../server/lib/env.js';
import { errorResponse, jsonResponse } from '../../server/lib/http.js';
import { getSupabaseAdmin } from '../../server/lib/supabase.js';

async function handleRelease(request: Request): Promise<Response> {
  try {
    const env = getServerEnv();
    if (env.cronSecret) {
      const auth = request.headers.get('authorization');
      if (auth !== `Bearer ${env.cronSecret}`) {
        return errorResponse('Unauthorized cron invocation', 401, 'UNAUTHORIZED');
      }
    }

    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ ok: true, released: 0, configured: false });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('release_expired_reservations');
    if (error) {
      console.error('[api/cron/release-reservations] RPC error:', error);
      return errorResponse('Failed to release expired reservations', 500);
    }

    return jsonResponse({
      ok: true,
      released: typeof data === 'number' ? data : 0,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[api/cron/release-reservations] Unexpected error:', err);
    return errorResponse('Server error', 500);
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleRelease(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleRelease(request);
}
