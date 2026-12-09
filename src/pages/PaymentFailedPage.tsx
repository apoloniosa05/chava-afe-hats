import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/context/LanguageContext';

export function PaymentFailedPage() {
  const [params] = useSearchParams();
  const reason = params.get('reason');
  const orderNumber = params.get('order');
  const { t } = useLanguage();

  useEffect(() => {
    document.title = t.paymentFailed.pageTitle;
  }, [t.paymentFailed.pageTitle]);

  const isCancelled = reason === 'cancelled';

  return (
    <StorefrontLayout>
      <section className="py-16 sm:py-24">
        <Container className="max-w-xl">
          <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center sm:p-12">
            <AlertCircle className="mx-auto h-12 w-12 text-[var(--color-primary)]" />
            <span className="mt-4 block font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-metallic)]">
              {isCancelled ? t.paymentFailed.cancelledBadge : t.paymentFailed.failedBadge}
            </span>
            <h1 className="mt-2 font-display text-4xl text-[var(--color-text-primary)]">
              {isCancelled ? t.paymentFailed.cancelledTitle : t.paymentFailed.failedTitle}
            </h1>
            <p className="mt-3 font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {isCancelled ? t.paymentFailed.cancelledDesc : t.paymentFailed.failedDesc}
            </p>
            {orderNumber && (
              <p className="mt-3 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)]">
                {t.paymentFailed.reference}: {orderNumber}
              </p>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button href="/checkout" variant="primary" size="md">
                {t.paymentFailed.retryBtn}
              </Button>
              <Button href="/contact" variant="secondary" size="md">
                {t.paymentFailed.supportBtn}
              </Button>
            </div>
          </div>
        </Container>
      </section>
    </StorefrontLayout>
  );
}
