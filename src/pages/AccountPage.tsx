import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, MapPin, Package, User as UserIcon } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/context/ToastContext';
import { formatCents } from '@/lib/formatCurrency';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import type { GuestOrderDetails } from '@/types/ecommerce';

type AuthMode = 'signin' | 'signup' | 'forgot';

export function AccountPage() {
  const supabase = getSupabaseBrowserClient();
  const { showToast } = useToast();

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<GuestOrderDetails[]>([]);
  const [addresses, setAddresses] = useState<Array<Record<string, unknown>>>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'My Account — CHAVA HATS × AFE HATS';
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSessionToken(data.session?.access_token ?? null);
      setUserEmail(data.session?.user?.email ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSessionToken(nextSession?.access_token ?? null);
      setUserEmail(nextSession?.user?.email ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!sessionToken) return;
    fetch('/api/orders?mine=1', {
      headers: { Authorization: `Bearer ${sessionToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setOrders(data.orders ?? []);
          setAddresses(data.addresses ?? []);
        }
      })
      .catch(() => {});
  }, [sessionToken]);

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setMessage(null);

    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/account`,
        });
        if (error) throw error;
        setMessage('Password reset instructions sent to your email.');
        return;
      }

      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setMessage('Account created. Check your email to confirm your address.');
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      showToast({ type: 'success', title: 'SIGNED IN', description: 'Welcome back.' });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Authentication error.');
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setOrders([]);
    setAddresses([]);
  };

  return (
    <StorefrontLayout>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container className="max-w-4xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-6">
            <div>
              <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
                CUSTOMER ACCOUNT (OPTIONAL)
              </span>
              <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
                MY ACCOUNT.
              </h1>
            </div>

            {sessionToken && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 rounded-[2px] border border-[var(--color-border)] px-4 py-2 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)] hover:border-[var(--color-primary)] hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>SIGN OUT</span>
              </button>
            )}
          </div>

          {!supabase ? (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-sm text-[var(--color-text-secondary)]">
              Customer accounts require Supabase public environment variables (`VITE_SUPABASE_URL` &amp; `VITE_SUPABASE_PUBLISHABLE_KEY`). Guest checkout and{' '}
              <Link to="/track-order" className="text-[var(--color-primary-hover)] underline">
                Track Your Order
              </Link>{' '}
              do not require an account.
            </div>
          ) : loading ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Loading...</p>
          ) : !sessionToken ? (
            <div className="mx-auto max-w-md rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
              <div className="mb-6 flex gap-2 border-b border-[var(--color-border)] pb-4">
                {(['signin', 'signup', 'forgot'] as AuthMode[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab);
                      setMessage(null);
                    }}
                    className={`rounded-[2px] px-3 py-1.5 font-heading text-xs tracking-[0.14em] cursor-pointer ${
                      mode === tab
                        ? 'bg-[var(--color-primary)] text-white'
                        : 'text-[var(--color-metallic)] hover:text-white'
                    }`}
                  >
                    {tab === 'signin' ? 'SIGN IN' : tab === 'signup' ? 'REGISTER' : 'RESET'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleAuth} className="space-y-4">
                <div>
                  <label htmlFor="acc-email" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                    EMAIL ADDRESS
                  </label>
                  <input
                    id="acc-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <label htmlFor="acc-password" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                      PASSWORD
                    </label>
                    <input
                      id="acc-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                    />
                  </div>
                )}

                {message && <p className="text-xs text-[var(--color-primary-hover)]">{message}</p>}

                <Button type="submit" variant="primary" size="md" className="w-full">
                  {mode === 'signin'
                    ? 'SIGN IN'
                    : mode === 'signup'
                      ? 'CREATE ACCOUNT'
                      : 'SEND RESET LINK'}
                </Button>
              </form>

              <p className="mt-5 border-t border-[var(--color-border)] pt-4 text-center text-xs text-[var(--color-text-secondary)]">
                Shopping as a guest?{' '}
                <Link to="/track-order" className="text-[var(--color-primary-hover)] underline">
                  Track your order here
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="flex items-center gap-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <UserIcon className="h-5 w-5 text-[var(--color-primary)]" />
                <span className="text-sm text-[var(--color-text-primary)]">
                  Signed in as <strong>{userEmail}</strong>
                </span>
              </div>

              <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <h2 className="mb-4 flex items-center gap-2 font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
                  <Package className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>ORDER HISTORY</span>
                </h2>

                {orders.length === 0 ? (
                  <p className="text-sm text-[var(--color-text-secondary)]">No orders linked to this account yet.</p>
                ) : (
                  <div className="space-y-3">
                    {orders.map((o) => (
                      <div
                        key={o.orderNumber}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[var(--color-text-primary)]">{o.orderNumber}</p>
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            {new Date(o.createdAt).toLocaleDateString('en-US')} · {o.orderStatus.toUpperCase()} · {o.paymentStatus.toUpperCase()}
                          </p>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-semibold">{formatCents(o.totalCents)}</span>
                          <Link
                            to={`/track-order?order=${encodeURIComponent(o.orderNumber)}`}
                            className="font-heading text-xs tracking-[0.14em] text-[var(--color-primary-hover)] underline"
                          >
                            DETAILS
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <h2 className="mb-4 flex items-center gap-2 font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
                  <MapPin className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>SAVED U.S. ADDRESSES</span>
                </h2>
                {addresses.length === 0 ? (
                  <p className="text-sm text-[var(--color-text-secondary)]">No saved addresses yet.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {addresses.map((a) => (
                      <div
                        key={String(a.id)}
                        className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs leading-relaxed text-[var(--color-metallic)]"
                      >
                        <p className="font-semibold text-[var(--color-text-primary)]">
                          {String(a.first_name)} {String(a.last_name)}
                        </p>
                        <p>{String(a.street_address)}</p>
                        <p>
                          {String(a.city)}, {String(a.state)} {String(a.zip_code)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Container>
      </section>
    </StorefrontLayout>
  );
}
