import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { useToast } from '@/context/ToastContext';
import { formatCents } from '@/lib/formatCurrency';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import { Button } from '@/components/ui/Button';

interface TaxReport {
  stripeTaxEnabled: boolean;
  taxRegistrations: Array<{ state: string; registrationId?: string; active: boolean }>;
  totalTaxCollectedCents: number;
  byState: Array<{
    state: string;
    orders: number;
    taxCents: number;
    taxableSalesCents: number;
  }>;
}

export function SettingsTab({ hasMfaEnrolled }: { hasMfaEnrolled: boolean }) {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [taxReport, setTaxReport] = useState<TaxReport | null>(null);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [newRegState, setNewRegState] = useState('CA');
  const [newRegId, setNewRegId] = useState('');

  // MFA enrollment
  const [enrollQr, setEnrollQr] = useState<string | null>(null);
  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null);
  const [enrollCode, setEnrollCode] = useState('');

  const loadAll = useCallback(async () => {
    const [setRes, taxRes, auditRes] = await Promise.all([
      adminFetch<{ settings: Record<string, unknown> }>('/api/admin/manage?resource=settings'),
      adminFetch<TaxReport>('/api/admin/manage?resource=tax'),
      adminFetch<{ auditLogs: Array<Record<string, unknown>> }>('/api/admin/manage?resource=audit'),
    ]);
    setSettings(setRes.settings);
    setTaxReport(taxRes);
    setAuditLogs(auditRes.auditLogs);
  }, []);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    await adminFetch('/api/admin/manage?resource=settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
    showToast({ type: 'success', title: 'SETTINGS SAVED' });
    await loadAll();
  };

  const handleAddTaxReg = async () => {
    if (!settings) return;
    const current = (settings.tax_registrations as TaxReport['taxRegistrations']) ?? [];
    const updated = [
      ...current.filter((r) => r.state !== newRegState),
      { state: newRegState, registrationId: newRegId, active: true },
    ];
    await adminFetch('/api/admin/manage?resource=settings', {
      method: 'PATCH',
      body: JSON.stringify({ tax_registrations: updated }),
    });
    setNewRegId('');
    showToast({ type: 'success', title: 'TAX REGISTRATION UPDATED' });
    await loadAll();
  };

  const handleStartMfaEnroll = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' });
    if (error || !data) {
      showToast({
        type: 'warning',
        title: 'MFA ERROR',
        description: error?.message ?? 'Unable to enroll TOTP',
      });
      return;
    }
    setEnrollFactorId(data.id);
    setEnrollQr(data.totp.qr_code);
  };

  const handleVerifyMfaEnroll = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !enrollFactorId) return;
    const { data: chal, error: chalErr } = await supabase.auth.mfa.challenge({
      factorId: enrollFactorId,
    });
    if (chalErr || !chal) return;
    const { error } = await supabase.auth.mfa.verify({
      factorId: enrollFactorId,
      challengeId: chal.id,
      code: enrollCode.trim(),
    });
    if (error) {
      showToast({ type: 'warning', title: 'INVALID CODE', description: error.message });
      return;
    }
    setEnrollQr(null);
    setEnrollCode('');
    showToast({ type: 'success', title: 'MFA ENABLED' });
  };

  if (!settings) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading settings...</p>;
  }

  const policies = (settings.policies ?? {}) as Record<
    string,
    { title: string; body?: string; approved_by_owner: boolean }
  >;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-3xl text-[var(--color-text-primary)]">
          STORE SETTINGS, TAX &amp; POLICIES.
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Manage branding, live sales switch, Stripe Tax registrations, policies, MFA, and audit logs.
        </p>
      </div>

      {/* General & Live Toggle */}
      <form
        onSubmit={handleSaveSettings}
        className="space-y-5 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
              STORE NAME
            </label>
            <input
              type="text"
              value={String(settings.store_name ?? '')}
              onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
              CUSTOMER CONTACT EMAIL
            </label>
            <input
              type="email"
              value={String(settings.contact_email ?? '')}
              onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
              ADMIN NOTIFICATION EMAIL
            </label>
            <input
              type="email"
              value={String(settings.admin_notification_email ?? '')}
              onChange={(e) =>
                setSettings({ ...settings, admin_notification_email: e.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
              LOGO URL
            </label>
            <input
              type="text"
              value={String(settings.logo_url ?? '')}
              onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 border-t border-[var(--color-border)] pt-4 text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.commerce_live_enabled)}
              onChange={(e) =>
                setSettings({ ...settings, commerce_live_enabled: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            <span>Enable Live Checkout (only turn on after verifying Stripe, stock, shipping, tax &amp; policies)</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.stripe_tax_enabled)}
              onChange={(e) => setSettings({ ...settings, stripe_tax_enabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            <span>Enable Stripe Tax (automatic U.S. sales tax by registered nexus)</span>
          </label>
        </div>

        {/* Editable Policies */}
        <div className="space-y-4 border-t border-[var(--color-border)] pt-4">
          <h3 className="font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
            EDITABLE STORE POLICIES (REQUIRE OWNER APPROVAL)
          </h3>
          {(['shipping', 'returns', 'privacy', 'terms'] as const).map((key) => {
            const p = policies[key];
            if (!p) return null;
            return (
              <div
                key={key}
                className="space-y-2 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-heading text-xs font-semibold tracking-[0.14em]">
                    {p.title}
                  </span>
                  <label className="flex items-center gap-2 text-xs text-[var(--color-metallic)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(p.approved_by_owner)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          policies: {
                            ...policies,
                            [key]: { ...p, approved_by_owner: e.target.checked },
                          },
                        })
                      }
                      className="accent-[var(--color-primary)]"
                    />
                    <span>Approved by Owner</span>
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={p.body ?? ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      policies: {
                        ...policies,
                        [key]: { ...p, body: e.target.value },
                      },
                    })
                  }
                  className="w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs"
                />
              </div>
            );
          })}
        </div>

        <Button type="submit" variant="primary" size="md">
          SAVE ALL SETTINGS
        </Button>
      </form>

      {/* Stripe Tax Nexus & Reporting */}
      {taxReport && (
        <div className="space-y-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h3 className="font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
            U.S. SALES TAX REGISTRATIONS &amp; COLLECTED TAX REPORT (TOTAL:{' '}
            {formatCents(taxReport.totalTaxCollectedCents)})
          </h3>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              maxLength={2}
              value={newRegState}
              onChange={(e) => setNewRegState(e.target.value.toUpperCase())}
              placeholder="State (e.g. CA)"
              className="h-9 w-24 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-xs"
            />
            <input
              type="text"
              value={newRegId}
              onChange={(e) => setNewRegId(e.target.value)}
              placeholder="State Tax Permit / Registration ID"
              className="h-9 flex-1 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-xs"
            />
            <Button type="button" variant="secondary" size="sm" onClick={handleAddTaxReg}>
              ADD REGISTRATION
            </Button>
          </div>

          {taxReport.taxRegistrations.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs">
              {taxReport.taxRegistrations.map((r) => (
                <span
                  key={r.state}
                  className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1"
                >
                  {r.state}: {r.registrationId || 'Registered'}
                </span>
              ))}
            </div>
          )}

          {taxReport.byState.length > 0 && (
            <ul className="divide-y divide-[var(--color-border)] text-xs">
              {taxReport.byState.map((row) => (
                <li key={row.state} className="flex justify-between py-2">
                  <span>
                    {row.state} · {row.orders} order(s) · Taxable: {formatCents(row.taxableSalesCents)}
                  </span>
                  <span className="font-semibold">{formatCents(row.taxCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Admin MFA */}
      <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[var(--color-primary)]" />
            <div>
              <h3 className="font-heading text-xs font-semibold tracking-[0.16em]">
                ADMIN MULTI-FACTOR AUTHENTICATION (TOTP)
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {hasMfaEnrolled
                  ? 'TOTP Authenticator is active on your admin account.'
                  : 'Enroll an authenticator app (1Password, Google Authenticator, Authy) to protect admin actions.'}
              </p>
            </div>
          </div>

          {!hasMfaEnrolled && !enrollQr && (
            <Button type="button" variant="secondary" size="sm" onClick={handleStartMfaEnroll}>
              ENABLE MFA
            </Button>
          )}
        </div>

        {enrollQr && (
          <form onSubmit={handleVerifyMfaEnroll} className="mt-4 flex flex-wrap items-center gap-4">
            <img src={enrollQr} alt="Scan TOTP QR Code" className="h-32 w-32 bg-white p-2" />
            <div className="space-y-2">
              <input
                type="text"
                inputMode="numeric"
                value={enrollCode}
                onChange={(e) => setEnrollCode(e.target.value)}
                placeholder="6-digit code"
                className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
              <Button type="submit" variant="primary" size="sm">
                VERIFY &amp; ACTIVATE
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Audit Log */}
      <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <h3 className="mb-3 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
          RECENT ADMIN AUDIT LOGS
        </h3>
        <div className="max-h-64 overflow-y-auto divide-y divide-[var(--color-border)] text-xs">
          {auditLogs.map((log) => (
            <div key={String(log.id)} className="flex justify-between gap-4 py-2">
              <span>
                <strong>{String(log.action)}</strong> · {String(log.resource_type)} ·{' '}
                {String(log.actor_email ?? 'system')}
              </span>
              <span className="text-[var(--color-text-secondary)]">
                {new Date(String(log.created_at)).toLocaleString('en-US')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
