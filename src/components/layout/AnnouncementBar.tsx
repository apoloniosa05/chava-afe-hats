import { SITE_CONFIG } from '@/config/site';

export function AnnouncementBar() {
  if (!SITE_CONFIG.announcement.enabled) return null;

  return (
    <div
      role="region"
      aria-label="Anuncio de colaboración"
      className="relative z-50 flex min-h-[34px] w-full items-center justify-center bg-[var(--color-primary)] px-4 py-1.5 text-center"
    >
      <div className="flex items-center justify-center gap-3 text-[11px] font-medium tracking-[0.2em] text-[var(--color-text-primary)] sm:text-xs font-heading">
        <span aria-hidden="true" className="hidden h-px w-5 bg-[var(--color-text-primary)]/50 sm:block" />
        <span>{SITE_CONFIG.announcement.text}</span>
        <span aria-hidden="true" className="hidden h-px w-5 bg-[var(--color-text-primary)]/50 sm:block" />
      </div>
    </div>
  );
}
