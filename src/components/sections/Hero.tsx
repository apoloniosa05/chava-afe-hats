import { motion } from 'motion/react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { ASSETS } from '@/config/assets';
import { SITE_CONFIG } from '@/config/site';
import { useLanguage } from '@/context/LanguageContext';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { SocialIcon } from '@/components/ui/SocialIcons';

export function Hero() {
  const { t } = useLanguage();

  return (
    <section
      id="inicio"
      aria-label={t.hero.sectionAria}
      className="relative flex min-h-[78svh] w-full items-start overflow-hidden bg-[var(--color-background)] sm:min-h-[82svh] md:min-h-[85svh] lg:min-h-[82svh] lg:max-h-[860px] lg:items-center"
    >
      {/* Responsive Art-Directed Photography (No lazy load for LCP) */}
      <picture className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] w-full select-none sm:h-[60%] md:h-[48%] lg:inset-0 lg:h-full">
        <source media="(min-width: 768px)" srcSet={ASSETS.hero.desktop} />
        <img
          src={ASSETS.hero.mobile}
          alt={t.hero.imageAlt}
          width={1916}
          height={821}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="h-full w-full object-cover object-bottom md:object-contain md:object-bottom lg:object-cover lg:object-right"
        />
      </picture>

      {/* Mobile Seamless Top Blend into #080808 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[52%] bg-gradient-to-b from-[#080808] via-[#080808] via-75% to-transparent md:h-[54%] md:via-85% lg:hidden"
      />

      {/* Desktop Left-to-Right Legibility Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(90deg,#080808_0%,rgba(8,8,8,0.88)_34%,rgba(8,8,8,0.35)_56%,transparent_80%)] lg:block"
      />

      {/* Subtle Bottom Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#080808] to-transparent lg:h-20"
      />

      {/* Editorial Content */}
      <Container className="relative z-10 pt-5 pb-8 sm:pt-8 sm:pb-10 lg:py-16">
        <div className="max-w-[350px] sm:max-w-[500px] lg:max-w-[580px]">
          {/* Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mb-2.5 flex items-center gap-3 sm:mb-4"
          >
            <span aria-hidden="true" className="h-[2px] w-6 bg-[var(--color-primary)] sm:w-7" />
            <span className="font-heading text-[11px] font-semibold tracking-[0.22em] text-[var(--color-metallic)] sm:text-[13px]">
              CHAVA HATS × AFE HATS
            </span>
          </motion.div>

          {/* Main Display H1 */}
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-[clamp(2.35rem,8vw,4.85rem)] leading-[0.92] tracking-[-0.02em] text-[var(--color-text-primary)]"
          >
            <span className="block">{t.hero.line1}</span>
            <span className="block">{t.hero.line2}</span>
            <span className="mt-1 block text-[var(--color-primary)] drop-shadow-[0_2px_18px_rgba(30,94,255,0.38)]">
              {t.hero.line3}
            </span>
          </motion.h1>

          {/* Secondary Copy */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="mt-3 max-w-[360px] font-body text-[13px] leading-relaxed text-[var(--color-text-primary)]/85 sm:mt-4 sm:max-w-[440px] sm:text-base lg:mt-5 lg:text-[17px]"
          >
            {t.hero.subtitle}
          </motion.p>

          {/* Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 flex flex-wrap items-center gap-2 sm:mt-6 sm:gap-4 lg:mt-8"
          >
            <Button
              href="#productos"
              variant="primary"
              size="sm"
              className="gap-1.5 px-3.5 py-2.5 text-[11px] tracking-[0.09em] sm:gap-2.5 sm:px-7 sm:py-3.5 sm:text-xs sm:tracking-[0.14em] lg:px-8 lg:py-4 lg:text-sm"
            >
              <span>{t.hero.ctaExplore}</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1 sm:h-4 sm:w-4"
                strokeWidth={2}
              />
            </Button>

            <Button
              href="#historia"
              variant="secondary"
              size="sm"
              className="px-3.5 py-2.5 text-[11px] tracking-[0.09em] sm:px-7 sm:py-3.5 sm:text-xs sm:tracking-[0.14em] lg:px-8 lg:py-4 lg:text-sm"
            >
              <span>{t.hero.ctaStory}</span>
            </Button>
          </motion.div>

          {/* Editorial Social Strip */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 flex flex-wrap items-center gap-2 sm:mt-7 sm:gap-2.5"
          >
            <span className="font-heading text-[10px] font-semibold tracking-[0.2em] text-[var(--color-metallic)] sm:text-[11px]">
              {t.hero.followLabel}
            </span>
            <span aria-hidden="true" className="hidden h-3.5 w-px bg-[var(--color-border)] sm:block" />
            <div className="flex flex-wrap items-center gap-2">
              {SITE_CONFIG.socialLinks.map((social) => (
                <a
                  key={social.platform}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t.hero.socialAria(social.label)}
                  className="group inline-flex items-center gap-2 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)]/75 px-3 py-1.5 backdrop-blur-sm text-[var(--color-metallic)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--color-primary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)]"
                >
                  <SocialIcon
                    platform={social.platform}
                    className="h-3.5 w-3.5 text-[var(--color-text-primary)] transition-colors group-hover:text-[var(--color-primary)] sm:h-4 sm:w-4"
                  />
                  <span className="font-heading text-[10px] font-medium uppercase tracking-[0.15em] sm:text-[11px]">
                    {social.label}
                  </span>
                </a>
              ))}
            </div>
          </motion.div>
        </div>
      </Container>

      {/* Subtle Scroll Indicator (Desktop) */}
      <motion.a
        href="#marquee"
        aria-label={t.hero.scrollAria}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.6 }}
        className="absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 font-heading text-[11px] tracking-[0.22em] text-[var(--color-metallic)]/80 transition-colors hover:text-[var(--color-text-primary)] lg:inline-flex"
      >
        <span>SCROLL</span>
        <ChevronDown className="h-3.5 w-3.5 animate-bounce text-[var(--color-primary)]" />
      </motion.a>
    </section>
  );
}
