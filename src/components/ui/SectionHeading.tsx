import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  accentWord?: string;
  description?: string;
  align?: 'left' | 'center';
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  accentWord,
  description,
  align = 'left',
  className,
}: SectionHeadingProps) {
  const isCentered = align === 'center';

  return (
    <div className={cn(isCentered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl', className)}>
      <div
        className={cn(
          'mb-3 flex items-center gap-3',
          isCentered ? 'justify-center' : 'justify-start'
        )}
      >
        <span aria-hidden="true" className="h-[2px] w-6 bg-[var(--color-primary)]" />
        <span className="font-heading text-xs font-semibold tracking-[0.22em] text-[var(--color-metallic)]">
          {eyebrow}
        </span>
      </div>

      <h2 className="font-display text-[clamp(2.2rem,4.6vw,3.5rem)] leading-[0.95] tracking-[-0.015em] text-[var(--color-text-primary)]">
        {title}{' '}
        {accentWord && <span className="text-[var(--color-primary)]">{accentWord}</span>}
      </h2>

      {description && (
        <p className="mt-3 font-body text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
          {description}
        </p>
      )}
    </div>
  );
}
