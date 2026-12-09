import { getClientIp, getUserAgent } from './http.js';
import { getSupabaseAdmin } from './supabase.js';

export async function writeAuditLog(params: {
  request?: Request;
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  changes?: Record<string, unknown>;
}): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('audit_logs').insert({
      actor_user_id: params.actorUserId ?? null,
      actor_email: params.actorEmail ?? null,
      action: params.action,
      resource_type: params.resourceType,
      resource_id: params.resourceId ?? null,
      changes: params.changes ?? {},
      ip_address: params.request ? getClientIp(params.request) : null,
      user_agent: params.request ? getUserAgent(params.request) : null,
    });
  } catch (err) {
    console.error('[audit] Failed to write audit log:', err);
  }
}
