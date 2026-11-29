import { ASSETS } from '@/config/assets';
import { cn } from '@/lib/utils';

interface LogoLockupProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: 'h-8 w-8 sm:h-9 sm:w-9',
  md: 'h-9 w-9 sm:h-11 sm:w-11',
  lg: 'h-12 w-12 sm:h-14 sm:w-14',
};

export function LogoLockup({ size = 'md', className }: LogoLockupProps) {
  const imgClass = cn(sizeMap[size], 'object-contain select-none transition-transform duration-200');

  return (
    <span className={cn('inline-flex items-center gap-2 sm:gap-2.5', className)}>
      <img
        src={ASSETS.logos.chava}
        alt="CHAVA HATS"
        width={1254}
        height={1254}
        className={cn(imgClass, 'group-hover:scale-[1.03]')}
      />
      <span
        aria-hidden="true"
        className="font-heading text-xs sm:text-sm font-medium tracking-widest text-[var(--color-metallic)]"
      >
        ×
      </span>
      <img
        src={ASSETS.logos.afe}
        alt="AFE HATS"
        width={1254}
        height={1254}
        className={cn(imgClass, 'group-hover:scale-[1.03]')}
      />
    </span>
  );
}
