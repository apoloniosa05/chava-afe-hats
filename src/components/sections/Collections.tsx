import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { COLLECTIONS } from '@/data/collections';
import { useLanguage } from '@/context/LanguageContext';
import type { BrandId, Collection } from '@/types/product';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { LogoLockup } from '@/components/ui/Logo';

interface CollectionsProps {
  onSelectCollection: (brand: BrandId) => void;
}

interface CollectionCardProps {
  collection: Collection;
  variant: 'featured' | 'portrait';
  index: number;
  onSelect: (brand: BrandId) => void;
}

function CollectionCard({ collection, variant, index, onSelect }: CollectionCardProps) {
  const { t } = useLanguage();
  const isFeatured = variant === 'featured';
  const tagline = t.collections.taglines[collection.id] ?? collection.tagline;

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.5, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="group relative overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] transition-colors duration-300 hover:border-[var(--color-primary)]/60"
    >
      <button
        type="button"
        onClick={() => onSelect(collection.id)}
        aria-label={t.collections.exploreAria(collection.name)}
        className="relative block w-full text-left cursor-pointer focus-visible:outline-none"
      >
        <div
          className={
            isFeatured
              ? 'relative aspect-[16/10] w-full overflow-hidden sm:aspect-[16/9]'
              : 'relative aspect-[4/5] w-full overflow-hidden'
          }
        >
          <img
            src={collection.image}
            alt={collection.name}
            width={isFeatured ? 1672 : 1122}
            height={isFeatured ? 941 : 1402}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />

          {/* Cinematic Bottom-Left Scrim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#080808_4%,rgba(8,8,8,0.72)_34%,rgba(8,8,8,0.18)_65%,transparent_100%)]"
          />

          {/* Top-Left Brand Emblem */}
          <div className="absolute left-5 top-5 z-10 sm:left-7 sm:top-7">
            {isFeatured ? (
              <LogoLockup size="sm" />
            ) : (
              collection.logo && (
                <img
                  src={collection.logo}
                  alt=""
                  aria-hidden="true"
                  width={1254}
                  height={1254}
                  className="h-10 w-10 object-contain sm:h-12 sm:w-12"
                />
              )
            )}
          </div>

          {/* Editorial Content Overlay */}
          <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-7 lg:p-9">
            <div className="max-w-lg">
              <span className="font-heading text-[11px] font-medium tracking-[0.22em] text-[var(--color-primary)]">
                {isFeatured ? t.collections.collabBadge : t.collections.collectionBadge}
              </span>
              <h3 className="mt-1 font-display text-3xl leading-[0.95] tracking-tight text-[var(--color-text-primary)] sm:text-4xl lg:text-5xl">
                {collection.name}
              </h3>
              <p className="mt-2 font-body text-xs leading-relaxed text-[var(--color-text-primary)]/80 sm:text-sm">
                {tagline}
              </p>
            </div>

            <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-[2px] border border-[var(--color-metallic)]/45 bg-[var(--color-background)]/80 px-4 py-2.5 font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-text-primary)] backdrop-blur-sm transition-all duration-200 group-hover:border-[var(--color-primary)] group-hover:bg-[var(--color-primary)]">
              <span>{t.collections.explore}</span>
              <ArrowUpRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={1.85}
              />
            </span>
          </div>
        </div>
      </button>
    </motion.article>
  );
}

export function Collections({ onSelectCollection }: CollectionsProps) {
  const { t } = useLanguage();
  const collaboration = COLLECTIONS.find((c) => c.id === 'collaboration');
  const individualCollections = COLLECTIONS.filter((c) => c.id !== 'collaboration');

  return (
    <section
      id="colecciones"
      aria-label={t.collections.sectionAria}
      className="relative border-y border-[var(--color-border)] bg-[var(--color-background-secondary)] py-16 sm:py-20 lg:py-28"
    >
      <Container>
        <div className="mb-10 flex flex-col justify-between gap-4 sm:mb-12 md:flex-row md:items-end">
          <SectionHeading
            eyebrow={t.collections.eyebrow}
            title={t.collections.title}
            accentWord={t.collections.accentWord}
          />
          <p className="max-w-sm font-body text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {t.collections.subtitle}
          </p>
        </div>

        {/* Asymmetric Editorial 1 + 2 Grid */}
        <div className="space-y-6 lg:space-y-8">
          {collaboration && (
            <CollectionCard
              collection={collaboration}
              variant="featured"
              index={0}
              onSelect={onSelectCollection}
            />
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
            {individualCollections.map((collection, idx) => (
              <CollectionCard
                key={collection.id}
                collection={collection}
                variant="portrait"
                index={idx + 1}
                onSelect={onSelectCollection}
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
