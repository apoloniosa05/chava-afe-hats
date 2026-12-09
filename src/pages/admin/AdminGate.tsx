import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import { adminFetch } from '@/services/admin';
import { useLanguage } from '@/context/LanguageContext';
import { ADMIN_TRANSLATIONS } from '@/i18n/adminTranslations';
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
  const { language, setLanguage } = useLanguage();
  const at = ADMIN_TRANSLATIONS[language];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AdminAuthState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = at.gate.pageTitle;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, [at.gate.pageTitle]);

  const languageToggle = (
    <div
      role="group"
      aria-label={at.shell.languageAria}
      className="inline-flex items-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5"
    >
      {(['en', 'es'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={language === lang}
          onClick={() => setLanguage(lang)}
          className={`rounded-[1px] px-2 py-1 font-heading text-[10px] font-semibold tracking-[0.12em] cursor-pointer ${
            language === lang
              ? 'bg-[var(--color-primary)] text-white'
              : 'text-[var(--color-metallic)] hover:text-white'
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );

  const verifyAdminSession = useCallback(
    async (showExpiredError = false) => {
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
        const msg = err instanceof Error ? err.message : at.gate.accessDenied;
        if (showExpiredError || !msg.includes('expired')) setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [supabase, at.gate.accessDenied]
  );

  useEffect(() => {
    verifyAdminSession(false);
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
      await verifyAdminSession(true);
      await adminFetch('/api/admin/auth', { method: 'POST', body: JSON.stringify({}) }).catch(
        () => {}
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : at.gate.signInFailed);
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
      if (chalErr || !challenge) throw chalErr ?? new Error(at.gate.mfaChallengeFailed);

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: mfaCode.trim(),
      });
      if (verifyErr) throw verifyErr;

      setMfaCode('');
      await verifyAdminSession(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : at.gate.invalidMfaCode);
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
          <div className="flex items-center justify-between gap-2">
            <Lock className="h-8 w-8 text-[var(--color-primary)]" />
            {languageToggle}
          </div>
          <h1 className="mt-4 font-display text-3xl">{at.gate.notConfiguredTitle}</h1>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            {at.gate.notConfiguredBody}
          </p>
          <Link
            to="/"
            className="mt-6 inline-block font-heading text-xs tracking-[0.16em] text-[var(--color-primary-hover)] underline"
          >
            {at.gate.returnStorefront}
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[var(--color-background)] text-[var(--color-metallic)]">
        <span className="font-heading text-xs tracking-[0.2em]">{at.gate.verifying}</span>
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
          <div className="flex items-center justify-between gap-2">
            <ShieldCheck className="h-8 w-8 text-[var(--color-primary)]" />
            {languageToggle}
          </div>
          <h1 className="mt-4 font-display text-3xl">{at.gate.mfaTitle}</h1>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            {at.gate.mfaSubtitle}
          </p>

          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value)}
            placeholder={at.gate.mfaPlaceholder}
            className="mt-5 h-12 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-center font-mono text-lg tracking-[0.3em]"
          />

          {error && <p className="mt-3 text-xs text-[var(--color-primary-hover)]">{error}</p>}

          <div className="mt-5 flex gap-3">
            <Button type="submit" variant="primary" size="md" className="flex-1">
              {at.gate.verifyCode}
            </Button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label={at.gate.signOutAria}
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
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-[var(--color-primary)]" />
              <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
                {at.gate.privateBadge}
              </span>
            </div>
            {languageToggle}
          </div>
          <h1 className="mt-2 font-display text-4xl">{at.gate.title}</h1>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            {at.gate.subtitle}
          </p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                {at.gate.emailLabel}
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
                {at.gate.passwordLabel}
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
              {at.gate.signInButton}
            </Button>
            <div className="text-center">
              <Link to="/" className="text-xs text-[var(--color-text-secondary)] hover:text-white">
                {at.gate.backToStorefront}
              </Link>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return <>{children(authState, () => verifyAdminSession(false), handleSignOut)}</>;
}
