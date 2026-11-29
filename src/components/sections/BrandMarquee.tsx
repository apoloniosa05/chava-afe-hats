import { SITE_CONFIG } from '@/config/site';

function MarqueeTrack() {
  return (
    <div className="flex shrink-0 items-center">
      {SITE_CONFIG.marqueeItems.map((item) => (
        <span key={item} className="inline-flex items-center">
          <span className="px-4 font-display text-base tracking-[0.08em] text-[var(--color-text-primary)] sm:px-6 sm:text-lg md:text-xl">
            {item}
          </span>
          <span
            aria-hidden="true"
            className="font-heading text-xs font-semibold text-[var(--color-text-primary)]/60 sm:text-sm"
          >
            ×
          </span>
        </span>
      ))}
    </div>
  );
}

export function BrandMarquee() {
  return (
    <section
      id="marquee"
      aria-label="Identidad de colaboración"
      className="marquee-wrapper relative w-full overflow-hidden border-y border-[var(--color-primary-hover)]/40 bg-[var(--color-primary)] py-2.5 sm:py-3"
    >
      <div className="animate-marquee">
        <MarqueeTrack />
        <div aria-hidden="true" className="flex shrink-0 items-center">
          <MarqueeTrack />
        </div>
      </div>
    </section>
  );
}
