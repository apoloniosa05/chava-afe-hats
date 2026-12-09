import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Menu, Search, ShoppingBag, User } from 'lucide-react';
import { SITE_CONFIG, type NavItem } from '@/config/site';
import { useCart } from '@/hooks/useCart';
import { useLanguage } from '@/context/LanguageContext';
import { Container } from '@/components/ui/Container';
import { LogoLockup } from '@/components/ui/Logo';
import { MobileMenu } from '@/components/layout/MobileMenu';
import { cn } from '@/lib/utils';

interface HeaderProps {
  onOpenCart?: () => void;
  onOpenSearch?: () => void;
  onSelectNav?: (item: NavItem) => void;
}

export function Header({ onOpenCart, onOpenSearch, onSelectNav }: HeaderProps) {
  const { totalItems, openCart } = useCart();
  const { language, setLanguage, t } = useLanguage();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleCartClick = () => {
    if (onOpenCart) {
      onOpenCart();
    } else {
      openCart();
    }
  };

  const handleNavClick = (item: NavItem, event: React.MouseEvent<HTMLAnchorElement>) => {
    onSelectNav?.(item);
    if (item.href.startsWith('/#')) {
      const hashId = item.href.slice(2);
      if (location.pathname === '/') {
        event.preventDefault();
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        event.preventDefault();
        navigate('/');
        window.setTimeout(() => {
          document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    }
  };

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 w-full transition-all duration-300',
          isScrolled
            ? 'border-b border-[var(--color-border)] bg-[var(--color-background)]/95 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.55)]'
            : 'border-b border-transparent bg-[var(--color-background)]/80 backdrop-blur-sm'
        )}
      >
        <Container as="div" className="flex h-16 items-center justify-between gap-2 sm:h-[74px]">
          {/* Brand Lockup */}
          <Link
            to="/"
            className="group inline-flex shrink-0 items-center focus-visible:outline-none"
            aria-label={t.header.homeAria}
          >
            <LogoLockup size="md" />
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label={t.header.mainNavAria} className="hidden lg:block">
            <ul className="flex items-center gap-7 xl:gap-9">
              {SITE_CONFIG.navigation.map((item) => (
                <li key={item.labelKey}>
                  {item.href.startsWith('/#') ? (
                    <a
                      href={item.href}
                      onClick={(e) => handleNavClick(item, e)}
                      className="group relative py-2 font-body text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-metallic)] transition-colors duration-200 hover:text-[var(--color-text-primary)]"
                    >
                      {t.nav[item.labelKey]}
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-0.5 h-[2px] origin-left scale-x-0 bg-[var(--color-primary)] transition-transform duration-200 ease-out group-hover:scale-x-100"
                      />
                    </a>
                  ) : (
                    <Link
                      to={item.href}
                      onClick={() => onSelectNav?.(item)}
                      className="group relative py-2 font-body text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-metallic)] transition-colors duration-200 hover:text-[var(--color-text-primary)]"
                    >
                      {t.nav[item.labelKey]}
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-0.5 h-[2px] origin-left scale-x-0 bg-[var(--color-primary)] transition-transform duration-200 ease-out group-hover:scale-x-100"
                      />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Language Switcher (EN | ES) */}
            <div
              role="group"
              aria-label={t.header.languageAria}
              className="inline-flex items-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5"
            >
              {(['en', 'es'] as const).map((lang) => {
                const active = language === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLanguage(lang)}
                    className={cn(
                      'rounded-[1px] px-2 py-1 font-heading text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer sm:px-2.5 sm:text-[11px]',
                      active
                        ? 'bg-[var(--color-primary)] text-[var(--color-text-primary)]'
                        : 'text-[var(--color-metallic)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {lang.toUpperCase()}
                  </button>
                );
              })}
            </div>

            {onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label={t.header.searchAria}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] text-[var(--color-text-primary)] transition-colors hover:bg-white/[0.06] hover:text-[var(--color-primary)] cursor-pointer sm:h-10 sm:w-10"
              >
                <Search className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px]" strokeWidth={1.65} />
              </button>
            )}

            <Link
              to="/account"
              aria-label={t.header.accountAria}
              className="hidden h-9 w-9 items-center justify-center rounded-[2px] text-[var(--color-text-primary)] transition-colors hover:bg-white/[0.06] hover:text-[var(--color-primary)] sm:inline-flex sm:h-10 sm:w-10"
            >
              <User className="h-[19px] w-[19px]" strokeWidth={1.65} />
            </Link>

            <button
              type="button"
              onClick={handleCartClick}
              aria-label={t.header.cartAria(totalItems)}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[2px] text-[var(--color-text-primary)] transition-colors hover:bg-white/[0.06] hover:text-[var(--color-primary)] cursor-pointer sm:h-10 sm:w-10"
            >
              <ShoppingBag className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px]" strokeWidth={1.65} />
              {totalItems > 0 && (
                <motion.span
                  key={totalItems}
                  initial={{ scale: 0.75, opacity: 0.6 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  aria-hidden="true"
                  className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-semibold leading-none text-[var(--color-text-primary)] sm:right-1 sm:top-1"
                >
                  {totalItems}
                </motion.span>
              )}
            </button>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label={t.header.openMenuAria}
              aria-expanded={isMobileMenuOpen}
              className="ml-0.5 inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--color-border)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] lg:hidden cursor-pointer sm:ml-1 sm:h-10 sm:w-10"
            >
              <Menu className="h-5 w-5" strokeWidth={1.65} />
            </button>
          </div>
        </Container>
      </header>

      <MobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onSelectNav={onSelectNav}
        returnFocusRef={menuButtonRef}
      />
    </>
  );
}
