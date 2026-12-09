import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';

export function PaymentFailedPage() {
  const [params] = useSearchParams();
  const reason = params.get('reason');
  const orderNumber = params.get('order');

  useEffect(() => {
    document.title = 'Payment Not Completed — CHAVA HATS × AFE HATS';
  }, []);

  const isCancelled = reason === 'cancelled';

  return (
    <StorefrontLayout>
      <section className="py-16 sm:py-24">
        <Container className="max-w-xl">
          <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center sm:p-12">
            <AlertCircle className="mx-auto h-12 w-12 text-[var(--color-primary)]" />
            <span className="mt-4 block font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-metallic)]">
              {isCancelled ? 'CHECKOUT CANCELLED' : 'PAYMENT FAILED'}
            </span>
            <h1 className="mt-2 font-display text-4xl text-[var(--color-text-primary)]">
              {isCancelled ? 'PAYMENT CANCELLED.' : 'PAYMENT COULD NOT BE PROCESSED.'}
            </h1>
            <p className="mt-3 font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {isCancelled
                ? 'Your Stripe Checkout session was cancelled. No charge was made, and your items remain in your bag.'
                : 'Your card or payment method was declined or could not be authorized. Your bag is preserved so you can try again.'}
            </p>
            {orderNumber && (
              <p className="mt-3 font-heading text-xs tracking-[0.14em] text-[var(--color-metallic)]">
                REFERENCE: {orderNumber}
              </p>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button href="/checkout" variant="primary" size="md">
                RETURN TO CHECKOUT
              </Button>
              <Button href="/contact" variant="secondary" size="md">
                CONTACT SUPPORT
              </Button>
            </div>
          </div>
        </Container>
      </section>
    </StorefrontLayout>
  );
}
