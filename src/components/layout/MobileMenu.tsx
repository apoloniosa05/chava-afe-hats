import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X, ArrowUpRight } from 'lucide-react';
import { SITE_CONFIG, type NavItem } from '@/config/site';
import { useLanguage } from '@/context/LanguageContext';
import { LogoLockup } from '@/components/ui/Logo';
import { SocialIcon } from '@/components/ui/SocialIcons';

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNav?: (item: NavItem) => void;
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

export function MobileMenu({ isOpen, onClose, onSelectNav, returnFocusRef }: MobileMenuProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    const returnFocusEl = returnFocusRef?.current;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      returnFocusEl?.focus();
    };
  }, [isOpen, onClose, returnFocusRef]);

  const handleLinkClick = (item: NavItem, e?: React.MouseEvent<HTMLAnchorElement>) => {
    onSelectNav?.(item);
    onClose();
    if (item.href.startsWith('/#') && e) {
      e.preventDefault();
      const hashId = item.href.slice(2);
      if (location.pathname === '/') {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        navigate('/');
        window.setTimeout(() => {
          document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.header.mobileNavAria}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Slide-over panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 flex w-full max-w-sm flex-col justify-between border-l border-[var(--color-border)] bg-[var(--color-background-secondary)] p-6 shadow-2xl"
          >
            <div>
              {/* Top header */}
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-5">
                <Link
                  to="/"
                  onClick={() => onClose()}
                  className="group inline-flex items-center"
                  aria-label={t.header.homeAria}
                >
                  <LogoLockup size="sm" />
                </Link>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={onClose}
                  aria-label={t.header.closeMenuAria}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[var(--color-border)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </div>

              {/* Navigation Links */}
              <nav aria-label={t.header.mobileNavAria} className="mt-6">
                <ul className="flex flex-col divide-y divide-[var(--color-border)]/60">
                  {SITE_CONFIG.navigation.map((item, idx) => (
                    <motion.li
                      key={item.labelKey}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: 0.06 + idx * 0.04,
                        duration: 0.28,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {item.href.startsWith('/#') ? (
                        <a
                          href={item.href}
                          onClick={(e) => handleLinkClick(item, e)}
                          className="group flex items-center justify-between py-4 font-display text-3xl tracking-tight text-[var(--color-text-primary)] transition-colors hover:text-[var(--color-primary)]"
                        >
                          <span>{t.nav[item.labelKey]}</span>
                          <ArrowUpRight
                            className="h-5 w-5 text-[var(--color-metallic)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-primary)]"
                            strokeWidth={1.75}
                          />
                        </a>
                      ) : (
                        <Link
                          to={item.href}
                          onClick={() => {
                            onSelectNav?.(item);
                            onClose();
                          }}
                          className="group flex items-center justify-between py-4 font-display text-3xl tracking-tight text-[var(--color-text-primary)] transition-colors hover:text-[var(--color-primary)]"
                        >
                          <span>{t.nav[item.labelKey]}</span>
                          <ArrowUpRight
                            className="h-5 w-5 text-[var(--color-metallic)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-primary)]"
                            strokeWidth={1.75}
                          />
                        </Link>
                      )}
                    </motion.li>
                  ))}
                  <li>
                    <Link
                      to="/account"
                      onClick={() => onClose()}
                      className="group flex items-center justify-between py-4 font-display text-3xl tracking-tight text-[var(--color-text-primary)] transition-colors hover:text-[var(--color-primary)]"
                    >
                      <span>{t.nav.account}</span>
                      <ArrowUpRight
                        className="h-5 w-5 text-[var(--color-metallic)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-primary)]"
                        strokeWidth={1.75}
                      />
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>

            {/* Bottom editorial signature + language */}
            <div className="space-y-4 border-t border-[var(--color-border)] pt-5">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs tracking-[0.16em] text-[var(--color-metallic)]">
                  {t.header.languageAria}
                </span>
                <div className="inline-flex rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5">
                  {(['en', 'es'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLanguage(lang)}
                      className={`px-3 py-1 font-heading text-xs font-semibold cursor-pointer ${
                        language === lang
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'text-[var(--color-metallic)]'
                      }`}
                    >
                      {lang.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-heading text-xs tracking-[0.16em] text-[var(--color-metallic)]">
                  {t.footer.socialHeading}
                </span>
                <div className="flex items-center gap-2">
                  {SITE_CONFIG.socialLinks.map((social) => (
                    <a
                      key={social.platform}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t.hero.socialAria(social.label)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white"
                    >
                      <SocialIcon platform={social.platform} className="h-4 w-4" />
                    </a>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-heading text-xs tracking-[0.2em] text-[var(--color-primary)]">
                  CHAVA HATS × AFE HATS
                </p>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {t.footer.slogan1} {t.footer.slogan2}
                </p>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
