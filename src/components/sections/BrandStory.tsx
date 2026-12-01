import { motion } from 'motion/react';
import { ASSETS } from '@/config/assets';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';

export function BrandStory() {
  return (
    <section
      id="historia"
      aria-label="Historia de las marcas"
      className="relative overflow-hidden bg-[var(--color-background)] py-20 sm:py-24 lg:py-32"
    >
      {/* Subtle Ambient Cobalt Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(30,94,255,0.12)_0%,rgba(15,61,153,0.05)_45%,transparent_72%)]"
      />

      <Container className="relative z-10">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left: Editorial Typography & Manifesto */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <SectionHeading
              eyebrow="LA HISTORIA DETRÁS"
              title="MÁS QUE"
              accentWord="DOS MARCAS."
            />

            <p className="mt-6 max-w-xl font-body text-base leading-relaxed text-[var(--color-text-primary)]/85 sm:text-lg">
              “Dos identidades diferentes, una pasión compartida. CHAVA HATS y AFE HATS se unen para
              representar algo más que el estilo: la autenticidad, la amistad y la libertad de ser
              uno mismo”.
            </p>

            {/* Protagonist Statement */}
            <div className="mt-8 border-l-2 border-[var(--color-primary)] pl-5 sm:mt-10 sm:pl-6">
              <p className="font-display text-3xl leading-[0.95] tracking-[-0.015em] text-[var(--color-text-primary)] sm:text-4xl">
                <span className="block">DOS MARCAS.</span>
                <span className="block">DOS AMIGOS.</span>
                <span className="block text-[var(--color-primary)]">UNA FAMILIA.</span>
              </p>
            </div>
          </motion.div>

          {/* Right: Dual Premium Emblem Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative flex flex-col items-center justify-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-6 py-12 sm:px-10 sm:py-16">
              {/* Subtle Radial Cobalt Aura Behind Logos */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(30,94,255,0.10)_0%,rgba(8,8,8,0)_58%)]"
              />

              <div className="relative z-10 flex items-center justify-center gap-5 sm:gap-9">
                <div className="flex flex-col items-center">
                  <img
                    src={ASSETS.logos.chava}
                    alt="Emblema oficial CHAVA HATS"
                    width={1254}
                    height={1254}
                    loading="lazy"
                    decoding="async"
                    className="h-28 w-28 object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)] sm:h-36 sm:w-36 md:h-40 md:w-40"
                  />
                  <span className="mt-4 font-heading text-xs font-medium tracking-[0.22em] text-[var(--color-metallic)]">
                    CHAVA HATS
                  </span>
                </div>

                <span
                  aria-hidden="true"
                  className="font-display text-3xl text-[var(--color-primary)] sm:text-4xl"
                >
                  ×
                </span>

                <div className="flex flex-col items-center">
                  <img
                    src={ASSETS.logos.afe}
                    alt="Emblema oficial AFE HATS"
                    width={1254}
                    height={1254}
                    loading="lazy"
                    decoding="async"
                    className="h-28 w-28 object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)] sm:h-36 sm:w-36 md:h-40 md:w-40"
                  />
                  <span className="mt-4 font-heading text-xs font-medium tracking-[0.22em] text-[var(--color-metallic)]">
                    AFE HATS
                  </span>
                </div>
              </div>

              {/* Architectural Corner Hairlines */}
              <span
                aria-hidden="true"
                className="absolute left-3 top-3 h-3 w-3 border-l border-t border-[var(--color-primary)]/60"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-3 right-3 h-3 w-3 border-b border-r border-[var(--color-primary)]/60"
              />
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
