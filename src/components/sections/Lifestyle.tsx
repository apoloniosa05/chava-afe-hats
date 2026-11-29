import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { ASSETS } from '@/config/assets';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';

export function Lifestyle() {
  return (
    <section
      id="lifestyle"
      aria-label="Estilo urbano y actitud"
      className="relative overflow-hidden bg-[var(--color-background-secondary)] py-16 sm:py-20 lg:py-28"
    >
      <Container>
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Large-Format Uncropped Lifestyle Photography */}
          <motion.div
            initial={{ opacity: 0, scale: 1.03 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] lg:col-span-8"
          >
            <div className="aspect-[16/9] w-full overflow-hidden">
              <img
                src={ASSETS.banners.lifestyle}
                alt="Dos amigos vistiendo hoodies negros, gafas oscuras y gorras CHAVA HATS y AFE HATS en escalones urbanos con iluminación roja"
                width={1672}
                height={941}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </div>
          </motion.div>

          {/* Editorial Copy & Action */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-4"
          >
            <div className="mb-3 flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-6 bg-[var(--color-primary)]" />
              <span className="font-heading text-xs font-semibold tracking-[0.22em] text-[var(--color-metallic)]">
                LIFESTYLE
              </span>
            </div>

            <h2 className="font-display text-[clamp(2.4rem,4.6vw,3.85rem)] leading-[0.92] tracking-[-0.015em] text-[var(--color-text-primary)]">
              <span className="block">TU ESTILO.</span>
              <span className="mt-1 block text-[var(--color-primary)]">TUS REGLAS.</span>
            </h2>

            <p className="mt-4 font-body text-base leading-relaxed text-[var(--color-text-primary)]/85 sm:mt-5 sm:text-lg">
              “Lleva tu identidad a donde vayas”.
            </p>

            <div className="mt-7 sm:mt-8">
              <Button href="#productos" variant="primary" size="lg">
                <span>EXPLORAR COLECCIÓN</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  strokeWidth={2}
                />
              </Button>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
