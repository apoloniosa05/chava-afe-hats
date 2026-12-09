import { motion } from 'motion/react';
import { ASSETS } from '@/config/assets';
import { useLanguage } from '@/context/LanguageContext';
import { Container } from '@/components/ui/Container';

export function ProductDetails() {
  const { t } = useLanguage();

  return (
    <section
      id="detalles"
      aria-label={t.details.sectionAria}
      className="relative overflow-hidden border-y border-[var(--color-border)] bg-[var(--color-background)]"
    >
      {/* Panoramic Macro Showcase */}
      <motion.div
        initial={{ opacity: 0, scale: 1.02 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 'some' }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="relative aspect-[16/10] w-full sm:aspect-[16/9] lg:max-h-[760px]"
      >
        <img
          src={ASSETS.banners.productDetails}
          alt={t.details.imageAlt}
          width={1672}
          height={941}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center"
        />

        {/* Bottom Scrim Only Where Copy Sits — Embroidery Remains Fully Exposed */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-[linear-gradient(to_top,#080808_8%,rgba(8,8,8,0.82)_48%,transparent_100%)]"
        />

        {/* Editorial Caption */}
        <div className="absolute inset-x-0 bottom-0 z-10 pb-6 sm:pb-10 lg:pb-14">
          <Container>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"
            >
              <div>
                <div className="mb-2 flex items-center gap-3">
                  <span aria-hidden="true" className="h-[2px] w-6 bg-[var(--color-primary)]" />
                  <span className="font-heading text-[11px] font-semibold tracking-[0.22em] text-[var(--color-metallic)] sm:text-xs">
                    CHAVA HATS × AFE HATS
                  </span>
                </div>
                <h2 className="font-display text-[clamp(2rem,4.5vw,3.75rem)] leading-[0.94] tracking-[-0.015em] text-[var(--color-text-primary)]">
                  {t.details.titleStart}{' '}
                  <span className="text-[var(--color-primary)]">{t.details.titleAccent}</span>
                </h2>
              </div>

              <p className="font-body text-sm text-[var(--color-text-primary)]/85 sm:text-base lg:pb-1">
                {t.details.quote}
              </p>
            </motion.div>
          </Container>
        </div>
      </motion.div>
    </section>
  );
}
