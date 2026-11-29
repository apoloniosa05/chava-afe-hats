import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Info } from 'lucide-react';
import { subscribeNewsletter } from '@/services/newsletter';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Newsletter() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setDemoNotice(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setError('Por favor ingresa tu correo electrónico.');
      return;
    }

    if (!EMAIL_REGEX.test(trimmed)) {
      setError('Ingresa un formato de correo electrónico válido.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await subscribeNewsletter(trimmed);
      setDemoNotice(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al validar el correo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="newsletter"
      aria-label="Registro para futuros lanzamientos"
      className="relative border-y border-[var(--color-border)] bg-[var(--color-background-secondary)] py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-4xl rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-10 lg:p-14"
        >
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Editorial Header */}
            <div className="lg:col-span-6">
              <div className="mb-3 flex items-center gap-3">
                <span aria-hidden="true" className="h-[2px] w-6 bg-[var(--color-primary)]" />
                <span className="font-heading text-xs font-semibold tracking-[0.22em] text-[var(--color-metallic)]">
                  NO TE PIERDAS LO QUE VIENE
                </span>
              </div>

              <h2 className="font-display text-[clamp(2rem,4vw,3.15rem)] leading-[0.94] tracking-[-0.015em] text-[var(--color-text-primary)]">
                <span className="block">LO QUE VIENE,</span>
                <span className="mt-1 block text-[var(--color-primary)]">LO LLEVAS PUESTO.</span>
              </h2>

              <p className="mt-3 font-body text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
                “Descubre nuevas colecciones, lanzamientos y novedades de CHAVA HATS × AFE HATS”.
              </p>
            </div>

            {/* Form */}
            <div className="lg:col-span-6">
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                <label htmlFor="newsletter-email" className="sr-only">
                  Correo electrónico
                </label>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    id="newsletter-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="tu@correo.com"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'newsletter-error' : 'newsletter-demo-hint'}
                    className={cn(
                      'min-h-[46px] flex-1 rounded-[2px] border bg-[var(--color-background)] px-4 py-3 font-body text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)]/70 transition-colors focus:outline-none',
                      error
                        ? 'border-[var(--color-primary)]'
                        : 'border-[var(--color-border)] focus:border-[var(--color-primary)]'
                    )}
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={isSubmitting}
                    className="min-h-[46px] shrink-0"
                  >
                    <span>SUSCRIBIRME</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      strokeWidth={2}
                    />
                  </Button>
                </div>

                {error && (
                  <p
                    id="newsletter-error"
                    role="alert"
                    className="font-body text-xs font-medium text-[var(--color-primary-hover)]"
                  >
                    {error}
                  </p>
                )}

                {demoNotice ? (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-3"
                  >
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]"
                      strokeWidth={1.75}
                    />
                    <p className="font-body text-xs leading-relaxed text-[var(--color-metallic)]">
                      {demoNotice}
                    </p>
                  </div>
                ) : (
                  <p
                    id="newsletter-demo-hint"
                    className="font-body text-[11px] text-[var(--color-text-secondary)]"
                  >
                    Función en modo demostración — Próximamente conectada al servicio oficial de
                    lanzamientos.
                  </p>
                )}
              </form>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
