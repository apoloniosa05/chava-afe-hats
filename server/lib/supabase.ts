import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { getServerEnv } from './env.js';

let adminClient: SupabaseClient | null = null;
let adminClientUrl = '';
let adminClientKey = '';

export function getSupabaseAdmin(): SupabaseClient {
  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error('Supabase server credentials (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are not configured.');
  }

  if (
    !adminClient ||
    adminClientUrl !== env.supabaseUrl ||
    adminClientKey !== env.supabaseServiceRoleKey
  ) {
    adminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    adminClientUrl = env.supabaseUrl;
    adminClientKey = env.supabaseServiceRoleKey;
  }

  return adminClient;
}

export async function verifySupabaseAccessToken(
  token: string
): Promise<{ user: User; aal: 'aal1' | 'aal2' } | null> {
  const trimmed = token.trim();
  if (!trimmed) return null;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.getUser(trimmed);
  if (error || !data.user) return null;

  let aal: 'aal1' | 'aal2' = 'aal1';
  try {
    const parts = trimmed.split('.');
    if (parts.length === 3 && parts[1]) {
      const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
      const payload = JSON.parse(payloadJson) as { aal?: string };
      if (payload.aal === 'aal2') {
        aal = 'aal2';
      }
    }
  } catch {
    // Keep aal1 default if JWT claims cannot be decoded
  }

  return { user: data.user, aal };
}

export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() ?? null;
}
