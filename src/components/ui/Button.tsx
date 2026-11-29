import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  className?: string;
}

type ButtonAsButton = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsLink = BaseProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-primary)] text-[var(--color-text-primary)] border border-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] hover:border-[var(--color-primary-hover)] hover:shadow-[var(--glow-crimson)] active:bg-[var(--color-primary-dark)]',
  secondary:
    'bg-transparent text-[var(--color-text-primary)] border border-[var(--color-metallic)]/40 hover:border-[var(--color-text-primary)] hover:bg-white/[0.06]',
  ghost:
    'bg-transparent text-[var(--color-metallic)] border border-transparent hover:text-[var(--color-text-primary)]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-xs tracking-[0.12em]',
  md: 'px-6 py-3 text-xs sm:text-sm tracking-[0.14em]',
  lg: 'px-7 py-3.5 sm:px-8 sm:py-4 text-xs sm:text-sm tracking-[0.14em]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  const sharedClassName = cn(
    'group inline-flex items-center justify-center gap-2.5 rounded-[2px] font-heading font-semibold uppercase transition-all duration-200 ease-out cursor-pointer select-none',
    variantStyles[variant],
    sizeStyles[size],
    className
  );

  if (typeof props.href === 'string') {
    const { href, ...anchorProps } = props;
    return (
      <a href={href} className={sharedClassName} {...anchorProps}>
        {children}
      </a>
    );
  }

  const buttonProps = props as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={buttonProps.type ?? 'button'} className={sharedClassName} {...buttonProps}>
      {children}
    </button>
  );
}
