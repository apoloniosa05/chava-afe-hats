import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { SITE_CONFIG } from '@/config/site';
import { useLanguage } from '@/context/LanguageContext';
import { Container } from '@/components/ui/Container';
import { LogoLockup } from '@/components/ui/Logo';

export function Community() {
  const { t } = useLanguage();
  const activeSocials = SITE_CONFIG.socialLinks.filter((link) => Boolean(link.href));

  return (
    <section
      id="comunidad"
      aria-label={t.community.sectionAria}
      className="relative overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-background)] py-20 sm:py-24 lg:py-32"
    >
      {/* Subtle Horizontal Watermark Typography */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none overflow-hidden text-center"
      >
        <span className="font-display text-[clamp(4.5rem,16vw,13rem)] leading-none tracking-[-0.03em] text-white/[0.025]">
          {t.community.watermark}
        </span>
      </div>

      <Container className="relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto flex max-w-3xl flex-col items-center text-center"
        >
          <LogoLockup size="lg" />

          <div className="mt-8 flex items-center gap-3">
            <span aria-hidden="true" className="h-[2px] w-6 bg-[var(--color-primary)]" />
            <span className="font-heading text-xs font-semibold tracking-[0.22em] text-[var(--color-metallic)]">
              {t.community.eyebrow}
            </span>
            <span aria-hidden="true" className="h-[2px] w-6 bg-[var(--color-primary)]" />
          </div>

          <h2 className="mt-4 font-display text-[clamp(2.3rem,5vw,4rem)] leading-[0.95] tracking-[-0.015em] text-[var(--color-text-primary)]">
            {t.community.titleStart}{' '}
            <span className="text-[var(--color-primary)]">{t.community.titleAccent}</span>
          </h2>

          <p className="mt-4 max-w-xl font-body text-base leading-relaxed text-[var(--color-text-primary)]/85 sm:text-lg">
            {t.community.quote}
          </p>

          {/* Configurable Social Channels — Hidden until official URLs exist */}
          {activeSocials.length > 0 ? (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {activeSocials.map((social) => (
                <a
                  key={social.label}
                  href={social.href ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 font-heading text-xs font-medium tracking-[0.16em] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                >
                  <span>{social.label}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-8 inline-flex items-center gap-3 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-5 py-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" aria-hidden="true" />
              <span className="font-heading text-[11px] font-medium tracking-[0.2em] text-[var(--color-metallic)]">
                {t.community.pill}
              </span>
            </div>
          )}
        </motion.div>
      </Container>
    </section>
  );
}
