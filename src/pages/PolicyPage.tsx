import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { useLanguage } from '@/context/LanguageContext';
import { fetchPublicStoreSettings } from '@/services/checkout';
import type { PublicPolicySection, PublicStoreSettings } from '@/types/ecommerce';

type PolicyKey = 'shipping' | 'returns' | 'privacy' | 'terms' | 'faq';

export function PolicyPage({ forcedKey }: { forcedKey?: PolicyKey }) {
  const { slug } = useParams();
  const { t } = useLanguage();
  const key = (forcedKey || slug || 'shipping') as PolicyKey;
  const safeKey: PolicyKey = key in t.policies.defaults ? key : 'shipping';

  const [settings, setSettings] = useState<PublicStoreSettings | null>(null);

  useEffect(() => {
    fetchPublicStoreSettings().then((res) => {
      if (res.settings) setSettings(res.settings);
    });
  }, []);

  const dbSection = settings?.policies?.[safeKey];
  const fallback = t.policies.defaults[safeKey] as {
    title: string;
    body?: string;
    items?: ReadonlyArray<{ question: string; answer: string }>;
  };

  // Show owner-approved DB text when approved; otherwise localized draft template
  const section: PublicPolicySection =
    dbSection && dbSection.approved_by_owner
      ? dbSection
      : {
          title: fallback.title,
          body: fallback.body,
          items: fallback.items ? [...fallback.items] : undefined,
          approved_by_owner: Boolean(dbSection?.approved_by_owner),
        };

  useEffect(() => {
    document.title = `${section.title} — CHAVA HATS × AFE HATS`;
  }, [section.title]);

  return (
    <StorefrontLayout>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container className="max-w-3xl">
          <div className="mb-8 border-b border-[var(--color-border)] pb-6">
            <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
              {t.policies.eyebrow}
            </span>
            <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
              {section.title}
            </h1>
          </div>

          {!section.approved_by_owner && (
            <div className="mb-6 flex items-start gap-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-metallic)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
              <span>{t.policies.draftNotice}</span>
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
