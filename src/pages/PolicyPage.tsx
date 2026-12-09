import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { fetchPublicStoreSettings } from '@/services/checkout';
import type { PublicPolicySection, PublicStoreSettings } from '@/types/ecommerce';

type PolicyKey = 'shipping' | 'returns' | 'privacy' | 'terms' | 'faq';

const DEFAULT_FALLBACK: Record<PolicyKey, PublicPolicySection> = {
  shipping: {
    title: 'Shipping Policy',
    body: 'Orders are prepared and shipped manually within the United States by CHAVA HATS × AFE HATS. Exact shipping rates and covered states/territories are configured by the store owner and displayed at checkout before payment.',
    approved_by_owner: false,
  },
  returns: {
    title: 'Return & Refund Policy',
    body: 'Return and refund eligibility terms are pending final approval by the store owner. Please contact customer support with your order number for assistance.',
    approved_by_owner: false,
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'We collect only the customer contact, shipping, and order details necessary to fulfill orders, process USD payments securely via Stripe, and send order notifications. Sensitive card data is never stored on our servers.',
    approved_by_owner: false,
  },
  terms: {
    title: 'Terms & Conditions',
    body: 'By placing an order, you confirm that your U.S. shipping address and contact details are accurate and agree to review final totals prior to payment via Stripe.',
    approved_by_owner: false,
  },
  faq: {
    title: 'Frequently Asked Questions',
    items: [
      {
        question: 'Do I need an account to order?',
        answer: 'No. Guest checkout is supported for all purchases.',
      },
      {
        question: 'How are shipping rates calculated?',
        answer:
          'Shipping costs are calculated at checkout according to your U.S. delivery state/zone and the store owner’s configured rules.',
      },
      {
        question: 'How do I track my order?',
        answer:
          'Once your package ships and tracking is registered, you receive an email and can view live status on the Track Your Order page.',
      },
    ],
    approved_by_owner: false,
  },
};

export function PolicyPage({ forcedKey }: { forcedKey?: PolicyKey }) {
  const { slug } = useParams();
  const key = (forcedKey || slug || 'shipping') as PolicyKey;
  const safeKey: PolicyKey = key in DEFAULT_FALLBACK ? key : 'shipping';

  const [settings, setSettings] = useState<PublicStoreSettings | null>(null);

  useEffect(() => {
    fetchPublicStoreSettings().then((res) => {
      if (res.settings) setSettings(res.settings);
    });
  }, []);

  const section = settings?.policies?.[safeKey] ?? DEFAULT_FALLBACK[safeKey];

  useEffect(() => {
    document.title = `${section.title} — CHAVA HATS × AFE HATS`;
  }, [section.title]);

  return (
    <StorefrontLayout>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container className="max-w-3xl">
          <div className="mb-8 border-b border-[var(--color-border)] pb-6">
            <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
              STORE INFORMATION
            </span>
            <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
              {section.title}
            </h1>
          </div>

          {!section.approved_by_owner && (
            <div className="mb-6 flex items-start gap-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-metallic)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
              <span>
                Draft policy template — pending final review and approval by the store owner in Admin → Settings.
              </span>
            </div>
          )}

          <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
            {section.items && section.items.length > 0 ? (
              <div className="divide-y divide-[var(--color-border)]">
                {section.items.map((item, idx) => (
                  <div key={idx} className="py-5 first:pt-0 last:pb-0">
                    <h2 className="font-heading text-base font-semibold tracking-[0.06em] text-[var(--color-text-primary)]">
                      {item.question}
                    </h2>
                    <p className="mt-2 font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
                      {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="whitespace-pre-line font-body text-sm leading-relaxed text-[var(--color-metallic)]">
                {section.body}
              </div>
            )}
          </div>
        </Container>
      </section>
    </StorefrontLayout>
  );
}
