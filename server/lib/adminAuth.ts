import { errorResponse } from './http.js';
import { extractBearerToken, getSupabaseAdmin, verifySupabaseAccessToken } from './supabase.js';

export type AdminRole = 'owner' | 'admin' | 'fulfillment';

export interface AdminContext {
  id: string;
  authUserId: string;
  email: string;
  fullName: string;
  role: AdminRole;
  mfaRequired: boolean;
  aal: 'aal1' | 'aal2';
}

export async function requireAdmin(
  request: Request,
  allowedRoles: AdminRole[] = ['owner', 'admin', 'fulfillment'],
  options: { allowAal1ForEnrollmentCheck?: boolean } = {}
): Promise<{ ok: true; admin: AdminContext } | { ok: false; response: Response }> {
  const token = extractBearerToken(request);
  if (!token) {
    return {
      ok: false,
      response: errorResponse('Authentication required', 401, 'UNAUTHORIZED'),
    };
  }

  let verified: Awaited<ReturnType<typeof verifySupabaseAccessToken>> = null;
  try {
    verified = await verifySupabaseAccessToken(token);
  } catch (err) {
    console.error('[adminAuth] Token verification error:', err);
    return {
      ok: false,
      response: errorResponse('Authentication service unavailable', 503, 'AUTH_UNAVAILABLE'),
    };
  }

  if (!verified) {
    return {
      ok: false,
      response: errorResponse('Invalid or expired session', 401, 'INVALID_SESSION'),
    };
  }

  const supabase = getSupabaseAdmin();
  const { data: adminRow, error } = await supabase
    .from('admin_users')
    .select('id, auth_user_id, email, full_name, role, mfa_required, active')
    .eq('auth_user_id', verified.user.id)
    .maybeSingle();

  if (error || !adminRow || !adminRow.active) {
    return {
      ok: false,
      response: errorResponse('Forbidden: admin access denied', 403, 'FORBIDDEN'),
    };
  }

  const role = adminRow.role as AdminRole;
  if (!allowedRoles.includes(role)) {
    return {
      ok: false,
      response: errorResponse('Insufficient role permissions', 403, 'ROLE_FORBIDDEN'),
    };
  }

  // Enforce MFA when required AND the user already has verified TOTP factors enrolled
  if (adminRow.mfa_required && verified.aal !== 'aal2' && !options.allowAal1ForEnrollmentCheck) {
    const { data: factorsData } = await supabase.auth.admin.mfa.listFactors({
      userId: verified.user.id,
    });
    const hasVerifiedFactor = (factorsData?.factors ?? []).some(
      (f) => f.status === 'verified'
    );
    if (hasVerifiedFactor) {
      return {
        ok: false,
        response: errorResponse(
          'Multi-factor authentication verification required',
          403,
          'MFA_REQUIRED'
        ),
      };
    }
  }

  return {
    ok: true,
    admin: {
      id: String(adminRow.id),
      authUserId: String(adminRow.auth_user_id),
      email: String(adminRow.email),
      fullName: String(adminRow.full_name ?? ''),
      role,
      mfaRequired: Boolean(adminRow.mfa_required),
      aal: verified.aal,
    },
  };
}
