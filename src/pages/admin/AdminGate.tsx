import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import { adminFetch } from '@/services/admin';
import { Button } from '@/components/ui/Button';

export interface AdminAuthState {
  admin: {
    id: string;
    authUserId: string;
    email: string;
    fullName: string;
    role: 'owner' | 'admin' | 'fulfillment';
    mfaRequired: boolean;
    aal: 'aal1' | 'aal2';
  };
  stripeMode: 'test' | 'live' | 'unconfigured';
  commerceLiveEnabled: boolean;
  stripeTaxEnabled: boolean;
  hasMfaEnrolled: boolean;
}

export function AdminGate({
  children,
}: {
  children: (state: AdminAuthState, refresh: () => void, signOut: () => void) => ReactNode;
}) {
  const supabase = getSupabaseBrowserClient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AdminAuthState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Admin Portal — CHAVA HATS × AFE HATS';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  const verifyAdminSession = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setAuthState(null);
        setNeedsMfa(false);
        return;
      }

      const res = await adminFetch<AdminAuthState & { needsMfaChallenge?: boolean }>(
        '/api/admin/auth'
      );
      if (res.needsMfaChallenge) {
        const factorsRes = await supabase.auth.mfa.listFactors();
        const totp = factorsRes.data?.totp?.[0];
        setMfaFactorId(totp?.id ?? null);
        setNeedsMfa(true);
        setAuthState(null);
      } else {
        setNeedsMfa(false);
        setAuthState(res);
      }
    } catch (err) {
      setAuthState(null);
      const msg = err instanceof Error ? err.message : 'Admin access denied.';
      if (!msg.includes('expired')) setError(msg);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    verifyAdminSession();
  }, [verifyAdminSession]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setLoading(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) throw signInErr;
      await verifyAdminSession();
      await adminFetch('/api/admin/auth', { method: 'POST', body: JSON.stringify({}) }).catch(
        () => {}
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !mfaFactorId) return;
    setError(null);
    setLoading(true);
    try {
      const { data: challenge, error: chalErr } = await supabase.auth.mfa.challenge({
        factorId: mfaFactorId,
      });
      if (chalErr || !challenge) throw chalErr ?? new Error('MFA challenge failed');

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: mfaCode.trim(),
      });
      if (verifyErr) throw verifyErr;

      setMfaCode('');
      await verifyAdminSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid MFA code.');
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthState(null);
    setNeedsMfa(false);
  };

  if (!supabase) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[var(--color-background)] p-6 text-[var(--color-text-primary)]">
        <div className="max-w-md rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
          <Lock className="h-8 w-8 text-[var(--color-primary)]" />
          <h1 className="mt-4 font-display text-3xl">ADMIN AUTH NOT CONFIGURED</h1>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            Set <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, and{' '}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> to unlock the private admin portal.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block font-heading text-xs tracking-[0.16em] text-[var(--color-primary-hover)] underline"
          >
            RETURN TO STOREFRONT
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[var(--color-background)] text-[var(--color-metallic)]">
        <span className="font-heading text-xs tracking-[0.2em]">VERIFYING ADMIN ACCESS...</span>
      </div>
    );
  }

  if (needsMfa) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[var(--color-background)] p-6 text-[var(--color-text-primary)]">
        <form
          onSubmit={handleVerifyMfa}
          className="w-full max-w-md rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8"
        >
          <ShieldCheck className="h-8 w-8 text-[var(--color-primary)]" />
          <h1 className="mt-4 font-display text-3xl">TWO-FACTOR VERIFICATION</h1>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            Enter the 6-digit code from your authenticator app.
          </p>

          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value)}
            placeholder="000000"
            className="mt-5 h-12 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-center font-mono text-lg tracking-[0.3em]"
          />

          {error && <p className="mt-3 text-xs text-[var(--color-primary-hover)]">{error}</p>}

          <div className="mt-5 flex gap-3">
            <Button type="submit" variant="primary" size="md" className="flex-1">
              VERIFY CODE
            </Button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="rounded-[2px] border border-[var(--color-border)] px-3 text-[var(--color-metallic)] hover:text-white cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (!authState) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[var(--color-background)] p-6 text-[var(--color-text-primary)]">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8"
        >
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-[var(--color-primary)]" />
            <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
              PRIVATE ADMIN ACCESS
            </span>
          </div>
          <h1 className="mt-2 font-display text-4xl">CHAVA × AFE ADMIN</h1>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            Authorized staff only. All admin actions are logged.
          </p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                ADMIN EMAIL
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                PASSWORD
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
              />
            </div>
          </div>

          {error && <p className="mt-3 text-xs text-[var(--color-primary-hover)]">{error}</p>}

          <div className="mt-6 space-y-3">
            <Button type="submit" variant="primary" size="md" className="w-full">
              SIGN IN TO ADMIN
            </Button>
            <div className="text-center">
              <Link to="/" className="text-xs text-[var(--color-text-secondary)] hover:text-white">
                ← Back to Storefront
              </Link>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return <>{children(authState, verifyAdminSession, handleSignOut)}</>;
}
