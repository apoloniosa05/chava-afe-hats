import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Lock, ShieldCheck, Tag, Truck } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { formatCents } from '@/lib/formatCurrency';
import { US_STATES, US_ZIP_REGEX } from '@/lib/usStates';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import {
  createCheckoutSession,
  fetchPublicStoreSettings,
  validateCartQuote,
} from '@/services/checkout';
import type { CartQuoteResponse, UsAddressInput } from '@/types/ecommerce';

const EMPTY_ADDRESS: UsAddressInput = {
  firstName: '',
  lastName: '',
  streetAddress: '',
  apartment: '',
  city: '',
  state: 'CA',
  zipCode: '',
  country: 'US',
};

export function CheckoutPage() {
  const { items, discountCode, setDiscountCode, subtotal } = useCart();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState<UsAddressInput>(EMPTY_ADDRESS);
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState<UsAddressInput>(EMPTY_ADDRESS);
  const [customerNotes, setCustomerNotes] = useState('');
  const [policiesAccepted, setPoliciesAccepted] = useState(false);

  const [promoInput, setPromoInput] = useState(discountCode);
  const [quote, setQuote] = useState<CartQuoteResponse | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [storeBanner, setStoreBanner] = useState<string | null>(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  useEffect(() => {
    document.title = 'Checkout — CHAVA HATS × AFE HATS';
    fetchPublicStoreSettings().then((res) => {
      if (!res.configured) {
        setStoreBanner(
          'Backend database is not configured yet. Configure Supabase and Stripe environment variables to process live orders.'
        );
      } else if (!res.settings?.commerce_live_enabled) {
        setStoreBanner(
          'Store checkout is currently in pre-launch mode. Enable live commerce in the Admin Panel once inventory, shipping rates, tax registrations, and policies are verified.'
        );
      } else if (!res.stripeConfigured) {
        setStoreBanner('Stripe payment keys are not configured on the server.');
      } else if (!res.shippingConfigured) {
        setStoreBanner(
          'No manual shipping rates have been configured by the owner yet. Add at least one active shipping rule in Admin → Shipping.'
        );
      } else {
        setStoreBanner(null);
      }
    });
  }, []);

  useEffect(() => {
    if (items.length === 0) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    setIsQuoting(true);
    setQuoteError(null);

    validateCartQuote({
      items,
      discountCode: discountCode || null,
      state: shippingAddress.state,
      zipCode: shippingAddress.zipCode,
    })
      .then((res) => {
        if (!cancelled) setQuote(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setQuoteError(err instanceof Error ? err.message : 'Unable to calculate order quote.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsQuoting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [items, discountCode, shippingAddress.state, shippingAddress.zipCode]);

  const handleApplyPromo = () => {
    setDiscountCode(promoInput.trim().toUpperCase());
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!shippingAddress.firstName.trim()) errors.firstName = 'First name is required.';
    if (!shippingAddress.lastName.trim()) errors.lastName = 'Last name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (phone.replace(/\D/g, '').length < 7) {
      errors.phone = 'Enter a valid U.S. phone number.';
    }
    if (shippingAddress.streetAddress.trim().length < 3) {
      errors.streetAddress = 'Street address is required.';
    }
    if (shippingAddress.city.trim().length < 2) {
      errors.city = 'City is required.';
    }
    if (!shippingAddress.state) {
      errors.state = 'State is required.';
    }
    if (!US_ZIP_REGEX.test(shippingAddress.zipCode.trim())) {
      errors.zipCode = 'Enter a valid U.S. ZIP code (12345 or 12345-6789).';
    }
    if (!billingSameAsShipping) {
      if (!billingAddress.firstName.trim()) errors.billingFirstName = 'Billing first name is required.';
      if (!billingAddress.lastName.trim()) errors.billingLastName = 'Billing last name is required.';
      if (billingAddress.streetAddress.trim().length < 3) {
        errors.billingStreet = 'Billing street address is required.';
      }
      if (billingAddress.city.trim().length < 2) errors.billingCity = 'Billing city is required.';
      if (!US_ZIP_REGEX.test(billingAddress.zipCode.trim())) {
        errors.billingZip = 'Enter a valid billing ZIP code.';
      }
    }
    if (!policiesAccepted) {
      errors.policies = 'You must accept the store policies before proceeding to payment.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      let accessToken: string | null = null;
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        accessToken = data.session?.access_token ?? null;
      }

      const session = await createCheckoutSession({
        items,
        email: email.trim(),
        phone: phone.trim(),
        shippingAddress: {
          ...shippingAddress,
          country: 'US',
        },
        billingSameAsShipping,
        billingAddress: billingSameAsShipping ? null : { ...billingAddress, country: 'US' },
        discountCode: discountCode || null,
        policiesAccepted,
        customerNotes,
        idempotencyKey,
        accessToken,
      });

      if (session.checkoutUrl) {
        window.location.href = session.checkoutUrl;
        return;
      }

      throw new Error('Stripe Checkout URL was not returned.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start payment session.';
      showToast({
        type: 'warning',
        title: 'CHECKOUT BLOCKED',
        description: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const subtotalCents = quote?.subtotalCents ?? subtotal.subtotalCents ?? 0;
  const discountCents = quote?.discount.valid ? quote.discount.discountCents : 0;
  const shippingCents =
    quote?.shipping?.eligible && quote.shipping.shippingCents !== null
      ? quote.shipping.shippingCents
      : null;
  const estimatedTotalCents = useMemo(() => {
    return Math.max(0, subtotalCents - discountCents) + (shippingCents ?? 0);
  }, [subtotalCents, discountCents, shippingCents]);

  return (
    <StorefrontLayout>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-6">
            <div>
              <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
                U.S. GUEST CHECKOUT · USD
              </span>
              <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
                SECURE CHECKOUT.
              </h1>
            </div>

            <Link
              to="/"
              className="inline-flex items-center gap-2 font-heading text-xs font-medium tracking-[0.14em] text-[var(--color-metallic)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>BACK TO STORE</span>
            </Link>
          </div>

          {storeBanner && (
            <div className="mb-8 flex items-start gap-3 rounded-[2px] border border-[var(--color-primary)]/60 bg-[var(--color-surface)] p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
              <div className="text-sm text-[var(--color-metallic)]">{storeBanner}</div>
            </div>
          )}

          {items.length === 0 ? (
            <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
              <h2 className="font-display text-3xl text-[var(--color-text-primary)]">
                YOUR BAG IS EMPTY.
              </h2>
              <p className="mt-2 font-body text-sm text-[var(--color-text-secondary)]">
                Add caps to your bag before checking out.
              </p>
              <div className="mt-6">
                <Button href="/#productos" variant="primary" size="md">
                  EXPLORE CAPS
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10"
            >
              {/* Left Column: Customer & US Address */}
              <div className="space-y-8 lg:col-span-7">
                {/* Contact */}
                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div className="mb-5 flex items-center justify-between gap-2">
                    <h2 className="font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-text-primary)]">
                      1. CONTACT INFORMATION
                    </h2>
                    <span className="font-body text-xs text-[var(--color-text-secondary)]">
                      No account required ·{' '}
                      <Link to="/account" className="text-[var(--color-primary-hover)] underline">
                        Sign in
                      </Link>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="checkout-email" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        EMAIL ADDRESS *
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.email && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="checkout-phone" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        PHONE NUMBER *
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(555) 123-4567"
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.phone && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.phone}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Shipping Address */}
                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="mb-5 font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-text-primary)]">
                    2. U.S. SHIPPING ADDRESS
                  </h2>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ship-first-name" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        FIRST NAME *
                      </label>
                      <input
                        id="ship-first-name"
                        type="text"
                        required
                        value={shippingAddress.firstName}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, firstName: e.target.value }))
                        }
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.firstName && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.firstName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="ship-last-name" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        LAST NAME *
                      </label>
                      <input
                        id="ship-last-name"
                        type="text"
                        required
                        value={shippingAddress.lastName}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, lastName: e.target.value }))
                        }
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.lastName && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.lastName}</p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="ship-street" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        STREET ADDRESS *
                      </label>
                      <input
                        id="ship-street"
                        type="text"
                        required
                        value={shippingAddress.streetAddress}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, streetAddress: e.target.value }))
                        }
                        placeholder="123 Main St"
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.streetAddress && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">
                          {formErrors.streetAddress}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="ship-apt" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        APARTMENT, SUITE, OR UNIT (OPTIONAL)
                      </label>
                      <input
                        id="ship-apt"
                        type="text"
                        value={shippingAddress.apartment}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, apartment: e.target.value }))
                        }
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="ship-city" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        CITY *
                      </label>
                      <input
                        id="ship-city"
                        type="text"
                        required
                        value={shippingAddress.city}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, city: e.target.value }))
                        }
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.city && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.city}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="ship-state" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        STATE / TERRITORY *
                      </label>
                      <select
                        id="ship-state"
                        value={shippingAddress.state}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, state: e.target.value }))
                        }
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      >
                        {US_STATES.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.name} ({s.code})
                          </option>
                        ))}
                      </select>
                      {formErrors.state && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.state}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="ship-zip" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        ZIP CODE *
                      </label>
                      <input
                        id="ship-zip"
                        type="text"
                        required
                        value={shippingAddress.zipCode}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, zipCode: e.target.value }))
                        }
                        placeholder="90210"
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.zipCode && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.zipCode}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="ship-country" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        COUNTRY
                      </label>
                      <input
                        id="ship-country"
                        type="text"
                        readOnly
                        value="United States"
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)] px-3.5 text-sm text-[var(--color-metallic)]"
                      />
                    </div>
                  </div>

                  {/* Shipping calculation feedback */}
                  {quote?.shipping && (
                    <div
                      className={`mt-5 flex items-start gap-3 rounded-[2px] border p-3.5 text-xs ${
                        quote.shipping.eligible
                          ? 'border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-metallic)]'
                          : 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-text-primary)]'
                      }`}
                    >
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                      <div>
                        {quote.shipping.eligible ? (
                          <>
                            <p className="font-semibold text-[var(--color-text-primary)]">
                              {quote.shipping.ruleName} —{' '}
                              {quote.shipping.shippingCents === 0
                                ? 'FREE'
                                : formatCents(quote.shipping.shippingCents ?? 0)}
                            </p>
                            <p className="mt-0.5 text-[var(--color-text-secondary)]">
                              Estimated prep: {quote.shipping.estimatedPrepDays} business day(s) ·{' '}
                              {quote.shipping.estimatedDeliveryText}
                            </p>
                          </>
                        ) : (
                          <p>{quote.shipping.reason}</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Billing Address */}
                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="mb-4 font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-text-primary)]">
                    3. BILLING ADDRESS
                  </h2>

                  <label className="flex items-center gap-2.5 text-sm text-[var(--color-metallic)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={billingSameAsShipping}
                      onChange={(e) => setBillingSameAsShipping(e.target.checked)}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span>Same as shipping address</span>
                  </label>

                  {!billingSameAsShipping && (
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <input
                          type="text"
                          placeholder="First Name *"
                          value={billingAddress.firstName}
                          onChange={(e) =>
                            setBillingAddress((prev) => ({ ...prev, firstName: e.target.value }))
                          }
                          className="h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                        />
                        {formErrors.billingFirstName && (
                          <p className="mt-1 text-xs text-[var(--color-primary-hover)]">
                            {formErrors.billingFirstName}
                          </p>
                        )}
                      </div>
                      <div>
                        <input
                          type="text"
                          placeholder="Last Name *"
                          value={billingAddress.lastName}
                          onChange={(e) =>
                            setBillingAddress((prev) => ({ ...prev, lastName: e.target.value }))
                          }
                          className="h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                        />
                        {formErrors.billingLastName && (
                          <p className="mt-1 text-xs text-[var(--color-primary-hover)]">
                            {formErrors.billingLastName}
                          </p>
                        )}
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          placeholder="Billing Street Address *"
                          value={billingAddress.streetAddress}
                          onChange={(e) =>
                            setBillingAddress((prev) => ({ ...prev, streetAddress: e.target.value }))
                          }
                          className="h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                        />
                        {formErrors.billingStreet && (
                          <p className="mt-1 text-xs text-[var(--color-primary-hover)]">
                            {formErrors.billingStreet}
                          </p>
                        )}
                      </div>
                      <div>
                        <input
                          type="text"
                          placeholder="City *"
                          value={billingAddress.city}
                          onChange={(e) =>
                            setBillingAddress((prev) => ({ ...prev, city: e.target.value }))
                          }
                          className="h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                        />
                        {formErrors.billingCity && (
                          <p className="mt-1 text-xs text-[var(--color-primary-hover)]">
                            {formErrors.billingCity}
                          </p>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={billingAddress.state}
                          onChange={(e) =>
                            setBillingAddress((prev) => ({ ...prev, state: e.target.value }))
                          }
                          className="h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-2 text-sm"
                        >
                          {US_STATES.map((s) => (
                            <option key={s.code} value={s.code}>
                              {s.code}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="ZIP *"
                          value={billingAddress.zipCode}
                          onChange={(e) =>
                            setBillingAddress((prev) => ({ ...prev, zipCode: e.target.value }))
                          }
                          className="h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  <div className="mt-5">
                    <label htmlFor="order-notes" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                      DELIVERY NOTES (OPTIONAL)
                    </label>
                    <textarea
                      id="order-notes"
                      rows={2}
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      placeholder="Gate code, delivery instructions..."
                      className="mt-1.5 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Order Summary & Payment */}
              <div className="lg:col-span-5">
                <div className="sticky top-24 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-text-primary)]">
                    ORDER SUMMARY
                  </h2>

                  <ul className="mt-4 divide-y divide-[var(--color-border)]">
                    {items.map((item) => (
                      <li key={`${item.productId}-${item.variantId ?? 'base'}`} className="flex gap-3 py-3.5">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-16 w-14 shrink-0 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-lg text-[var(--color-text-primary)]">
                            {item.name}
                          </p>
                          {item.variantLabel && (
                            <p className="text-xs text-[var(--color-text-secondary)]">
                              {item.variantLabel}
                            </p>
                          )}
                          <p className="text-xs text-[var(--color-metallic)]">Qty: {item.quantity}</p>
                        </div>
                        <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                          {item.price !== null
                            ? formatCents(
                                Math.round((item.salePrice ?? item.price) * 100) * item.quantity
                              )
                            : 'TBD'}
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Promo Code */}
                  <div className="mt-4 flex gap-2 border-t border-[var(--color-border)] pt-4">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-secondary)]" />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="Promo code"
                        aria-label="Promo code"
                        className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] pl-9 pr-3 text-xs text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-4 font-heading text-xs tracking-[0.14em] text-[var(--color-text-primary)] hover:border-[var(--color-primary)] cursor-pointer"
                    >
                      APPLY
                    </button>
                  </div>
                  {quote?.discount.reason && (
                    <p className="mt-1.5 text-xs text-[var(--color-primary-hover)]">
                      {quote.discount.reason}
                    </p>
                  )}

                  {quote?.stockIssues && quote.stockIssues.length > 0 && (
                    <div className="mt-3 rounded-[2px] border border-[var(--color-primary)] bg-[var(--color-primary)]/10 p-3 text-xs text-[var(--color-text-primary)]">
                      {quote.stockIssues.map((issue, i) => (
                        <p key={i}>{issue.message}</p>
                      ))}
                    </div>
                  )}

                  {quoteError && (
                    <p className="mt-3 text-xs text-[var(--color-text-secondary)]">{quoteError}</p>
                  )}

                  {/* Totals */}
                  <div className="mt-5 space-y-2 border-t border-[var(--color-border)] pt-4 text-sm">
                    <div className="flex justify-between text-[var(--color-metallic)]">
                      <span>Subtotal</span>
                      <span>{formatCents(subtotalCents)}</span>
                    </div>
                    {discountCents > 0 && (
                      <div className="flex justify-between text-[var(--color-primary-hover)]">
                        <span>Discount ({quote?.discount.code})</span>
                        <span>-{formatCents(discountCents)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[var(--color-metallic)]">
                      <span>Shipping</span>
                      <span>
                        {isQuoting
                          ? 'Calculating...'
                          : shippingCents === null
                            ? 'Pending rules'
                            : shippingCents === 0
                              ? 'FREE'
                              : formatCents(shippingCents)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[var(--color-text-secondary)] text-xs">
                      <span>Sales Tax (U.S.)</span>
                      <span>
                        {quote?.stripeTaxEnabled
                          ? 'Calculated by Stripe Tax at payment'
                          : 'Verified at payment'}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-base font-semibold text-[var(--color-text-primary)]">
                      <span>Total (before tax)</span>
                      <span>{formatCents(estimatedTotalCents)}</span>
                    </div>
                  </div>

                  {/* Policies Acceptance */}
                  <div className="mt-5 border-t border-[var(--color-border)] pt-4">
                    <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--color-metallic)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={policiesAccepted}
                        onChange={(e) => setPoliciesAccepted(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                      />
                      <span>
                        I agree to the{' '}
                        <Link to="/policies/shipping" className="underline hover:text-white">
                          Shipping Policy
                        </Link>
                        ,{' '}
                        <Link to="/policies/returns" className="underline hover:text-white">
                          Return &amp; Refund Policy
                        </Link>
                        ,{' '}
                        <Link to="/policies/privacy" className="underline hover:text-white">
                          Privacy Policy
                        </Link>
                        , and{' '}
                        <Link to="/policies/terms" className="underline hover:text-white">
                          Terms &amp; Conditions
                        </Link>
                        .
                      </span>
                    </label>
                    {formErrors.policies && (
                      <p className="mt-1.5 text-xs text-[var(--color-primary-hover)]">
                        {formErrors.policies}
                      </p>
                    )}
                  </div>

                  <div className="mt-5">
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={isSubmitting || (quote !== null && !quote.canCheckout)}
                      className="w-full disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Lock className="h-4 w-4" />
                      <span>{isSubmitting ? 'REDIRECTING TO STRIPE...' : 'PAY SECURELY WITH STRIPE'}</span>
                    </Button>
                  </div>

                  <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[var(--color-text-secondary)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" />
                    <span>Visa · Mastercard · Amex · Discover · Apple Pay · Google Pay · Link</span>
                  </div>
                </div>
              </div>
            </form>
          )}
        </Container>
      </section>
    </StorefrontLayout>
  );
}
