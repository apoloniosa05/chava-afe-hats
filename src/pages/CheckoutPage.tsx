import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Lock, ShieldCheck, Tag, Truck } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/context/LanguageContext';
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
  const { t } = useLanguage();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState<UsAddressInput>(EMPTY_ADDRESS);
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState<UsAddressInput>(EMPTY_ADDRESS);
  const [customerNotes, setCustomerNotes] = useState('');
  const [policiesAccepted, setPoliciesAccepted] = useState(false);

  const [promoInput, setPromoInput] = useState(discountCode);
  const [selectedRateId, setSelectedRateId] = useState<string | null>(null);
  const [quote, setQuote] = useState<CartQuoteResponse | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [bannerKey, setBannerKey] = useState<'noDb' | 'preLaunch' | 'noStripe' | 'noShipping' | null>(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  useEffect(() => {
    document.title = t.checkout.pageTitle;
  }, [t.checkout.pageTitle]);

  useEffect(() => {
    fetchPublicStoreSettings().then((res) => {
      if (!res.configured) {
        setBannerKey('noDb');
      } else if (!res.settings?.commerce_live_enabled) {
        setBannerKey('preLaunch');
      } else if (!res.stripeConfigured) {
        setBannerKey('noStripe');
      } else if (!res.shippingConfigured) {
        setBannerKey('noShipping');
      } else {
        setBannerKey(null);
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

    const timer = window.setTimeout(() => {
      validateCartQuote({
        items,
        discountCode: discountCode || null,
        state: shippingAddress.state,
        zipCode: shippingAddress.zipCode,
        streetAddress: shippingAddress.streetAddress,
        city: shippingAddress.city,
        selectedShippingRateId: selectedRateId,
      })
        .then((res) => {
          if (!cancelled) {
            setQuote(res);
            if (res.shipping?.selectedRateId && res.shipping.selectedRateId !== selectedRateId) {
              setSelectedRateId(res.shipping.selectedRateId);
            }
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setQuoteError(err instanceof Error ? err.message : 'Unable to calculate order quote.');
          }
        })
        .finally(() => {
          if (!cancelled) setIsQuoting(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    items,
    discountCode,
    shippingAddress.state,
    shippingAddress.zipCode,
    shippingAddress.streetAddress,
    shippingAddress.city,
    selectedRateId,
  ]);

  const handleApplyPromo = () => {
    setDiscountCode(promoInput.trim().toUpperCase());
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!shippingAddress.firstName.trim()) errors.firstName = t.checkout.errors.firstName;
    if (!shippingAddress.lastName.trim()) errors.lastName = t.checkout.errors.lastName;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = t.checkout.errors.email;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      errors.phone = t.checkout.errors.phone;
    }
    if (shippingAddress.streetAddress.trim().length < 3) {
      errors.streetAddress = t.checkout.errors.street;
    }
    if (shippingAddress.city.trim().length < 2) {
      errors.city = t.checkout.errors.city;
    }
    if (!shippingAddress.state) {
      errors.state = t.checkout.errors.state;
    }
    if (!US_ZIP_REGEX.test(shippingAddress.zipCode.trim())) {
      errors.zipCode = t.checkout.errors.zip;
    }
    if (!billingSameAsShipping) {
      if (!billingAddress.firstName.trim()) errors.billingFirstName = t.checkout.errors.billingFirst;
      if (!billingAddress.lastName.trim()) errors.billingLastName = t.checkout.errors.billingLast;
      if (billingAddress.streetAddress.trim().length < 3) {
        errors.billingStreet = t.checkout.errors.billingStreet;
      }
      if (billingAddress.city.trim().length < 2) errors.billingCity = t.checkout.errors.billingCity;
      if (!US_ZIP_REGEX.test(billingAddress.zipCode.trim())) {
        errors.billingZip = t.checkout.errors.billingZip;
      }
    }
    if (!policiesAccepted) {
      errors.policies = t.checkout.errors.policies;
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
        selectedShippingRateId: quote?.shipping?.selectedRateId ?? selectedRateId,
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
        title: t.checkout.blockedTitle,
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

  const storeBanner = bannerKey ? t.checkout.banners[bannerKey] : null;

  return (
    <StorefrontLayout>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-6">
            <div>
              <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
                {t.checkout.eyebrow}
              </span>
              <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
                {t.checkout.title}
              </h1>
            </div>

            <Link
              to="/"
              className="inline-flex items-center gap-2 font-heading text-xs font-medium tracking-[0.14em] text-[var(--color-metallic)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.checkout.backToStore}</span>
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
                {t.checkout.emptyTitle}
              </h2>
              <p className="mt-2 font-body text-sm text-[var(--color-text-secondary)]">
                {t.checkout.emptyDesc}
              </p>
              <div className="mt-6">
                <Button href="/#productos" variant="primary" size="md">
                  {t.checkout.exploreCaps}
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
                      {t.checkout.step1}
                    </h2>
                    <span className="font-body text-xs text-[var(--color-text-secondary)]">
                      {t.checkout.noAccountNeeded} ·{' '}
                      <Link to="/account" className="text-[var(--color-primary-hover)] underline">
                        {t.checkout.signIn}
                      </Link>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="checkout-email" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        {t.checkout.emailLabel}
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.newsletter.placeholder}
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                      {formErrors.email && (
                        <p className="mt-1 text-xs text-[var(--color-primary-hover)]">{formErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="checkout-phone" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        {t.checkout.phoneLabel}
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
                    {t.checkout.step2}
                  </h2>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ship-first-name" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                        {t.checkout.firstNameLabel}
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
                        {t.checkout.lastNameLabel}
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
                        {t.checkout.streetLabel}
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
                        {t.checkout.aptLabel}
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
                        {t.checkout.cityLabel}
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
                        {t.checkout.stateLabel}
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
                        {t.checkout.zipLabel}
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
                        {t.checkout.countryLabel}
                      </label>
                      <input
                        id="ship-country"
                        type="text"
                        readOnly
                        value={t.checkout.countryValue}
                        className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background-secondary)] px-3.5 text-sm text-[var(--color-metallic)]"
                      />
                    </div>
                  </div>

                  {quote?.shipping && (
                    <div className="mt-5 space-y-3">
                      {quote.shipping.eligible &&
                      quote.shipping.availableRates &&
                      quote.shipping.availableRates.length > 0 ? (
                        <div className="space-y-2">
                          <p className="font-heading text-[11px] font-semibold tracking-[0.14em] text-[var(--color-metallic)]">
                            {t.checkout.selectServiceTitle}
                          </p>
                          <div className="space-y-2">
                            {quote.shipping.availableRates.map((rate) => {
                              const isSelected =
                                (quote.shipping?.selectedRateId ?? selectedRateId) === rate.rateId;
                              const isFree = quote.shipping?.freeShippingApplied;
                              return (
                                <label
                                  key={rate.rateId}
                                  className={`flex items-center justify-between gap-3 rounded-[2px] border p-3.5 text-xs transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-text-primary)]'
                                      : 'border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-metallic)] hover:border-[var(--color-metallic)]'
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <input
                                      type="radio"
                                      name="shippo_rate"
                                      checked={isSelected}
                                      onChange={() => setSelectedRateId(rate.rateId)}
                                      className="accent-[var(--color-primary)]"
                                    />
                                    <div>
                                      <p className="font-semibold text-[var(--color-text-primary)]">
                                        {rate.carrier} · {rate.serviceName}
                                      </p>
                                      {rate.estimatedDays !== null && (
                                        <p className="text-[11px] text-[var(--color-text-secondary)]">
                                          {t.checkout.estimatedBusinessDays(rate.estimatedDays)}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <span className="font-semibold text-[var(--color-text-primary)]">
                                    {isFree ? t.checkout.free : formatCents(rate.amountCents)}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`flex items-start gap-3 rounded-[2px] border p-3.5 text-xs ${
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
                                    ? t.checkout.free
                                    : formatCents(quote.shipping.shippingCents ?? 0)}
                                </p>
                                <p className="mt-0.5 text-[var(--color-text-secondary)]">
                                  {t.checkout.prepDays(
                                    quote.shipping.estimatedPrepDays ?? 0,
                                    quote.shipping.estimatedDeliveryText ?? ''
                                  )}
                                </p>
                              </>
                            ) : (
                              <p>{quote.shipping.reason}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Billing Address */}
                <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="mb-4 font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-text-primary)]">
                    {t.checkout.step3}
                  </h2>

                  <label className="flex items-center gap-2.5 text-sm text-[var(--color-metallic)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={billingSameAsShipping}
                      onChange={(e) => setBillingSameAsShipping(e.target.checked)}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span>{t.checkout.sameAsShipping}</span>
                  </label>

                  {!billingSameAsShipping && (
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <input
                          type="text"
                          placeholder={t.checkout.firstNameLabel}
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
                          placeholder={t.checkout.lastNameLabel}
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
                          placeholder={t.checkout.streetLabel}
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
                          placeholder={t.checkout.cityLabel}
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
                      {t.checkout.notesLabel}
                    </label>
                    <textarea
                      id="order-notes"
                      rows={2}
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      placeholder={t.checkout.notesPlaceholder}
                      className="mt-1.5 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Order Summary & Payment */}
              <div className="lg:col-span-5">
                <div className="sticky top-24 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="font-heading text-sm font-semibold tracking-[0.18em] text-[var(--color-text-primary)]">
                    {t.checkout.summaryTitle}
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
                          <p className="text-xs text-[var(--color-metallic)]">
                            {t.checkout.qty}: {item.quantity}
                          </p>
                        </div>
                        <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                          {item.price !== null
                            ? formatCents(
                                Math.round((item.salePrice ?? item.price) * 100) * item.quantity
                              )
                            : t.checkout.tbd}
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
                        placeholder={t.cart.promoPlaceholder}
                        aria-label={t.cart.promoAria}
                        className="h-10 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] pl-9 pr-3 text-xs text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="h-10 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-4 font-heading text-xs tracking-[0.14em] text-[var(--color-text-primary)] hover:border-[var(--color-primary)] cursor-pointer"
                    >
                      {t.cart.apply}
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
                      <span>{t.checkout.subtotal}</span>
                      <span>{formatCents(subtotalCents)}</span>
                    </div>
                    {discountCents > 0 && (
                      <div className="flex justify-between text-[var(--color-primary-hover)]">
                        <span>{t.checkout.discount(quote?.discount.code ?? '')}</span>
                        <span>-{formatCents(discountCents)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[var(--color-metallic)]">
                      <span>{t.checkout.shipping}</span>
                      <span>
                        {isQuoting
                          ? t.checkout.calculating
                          : shippingCents === null
                            ? t.checkout.pendingRules
                            : shippingCents === 0
                              ? t.checkout.free
                              : formatCents(shippingCents)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[var(--color-text-secondary)] text-xs">
                      <span>{t.checkout.salesTax}</span>
                      <span>
                        {quote?.stripeTaxEnabled ? t.checkout.taxStripe : t.checkout.taxVerified}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-base font-semibold text-[var(--color-text-primary)]">
                      <span>{t.checkout.totalBeforeTax}</span>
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
                        {t.checkout.agreePrefix}
                        <Link to="/policies/shipping" className="underline hover:text-white">
                          {t.nav.shippingPolicy}
                        </Link>
                        ,{' '}
                        <Link to="/policies/returns" className="underline hover:text-white">
                          {t.nav.returnsPolicy}
                        </Link>
                        ,{' '}
                        <Link to="/policies/privacy" className="underline hover:text-white">
                          {t.nav.privacyPolicy}
                        </Link>
                        {t.checkout.andWord}
                        <Link to="/policies/terms" className="underline hover:text-white">
                          {t.nav.termsPolicy}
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
                      <span>{isSubmitting ? t.checkout.redirecting : t.checkout.payBtn}</span>
                    </Button>
                  </div>

                  <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[var(--color-text-secondary)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" />
                    <span>{t.checkout.stripeMethods}</span>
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
