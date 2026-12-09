import { ArrowUp } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { SITE_CONFIG, type NavItem } from '@/config/site';
import { Container } from '@/components/ui/Container';
import { LogoLockup } from '@/components/ui/Logo';

interface FooterProps {
  onSelectNav?: (item: NavItem) => void;
}

export function Footer({ onSelectNav }: FooterProps) {
  const currentYear = new Date().getFullYear();
  const activeSupport = SITE_CONFIG.supportLinks.filter((link) => Boolean(link.href));
  const activeSocials = SITE_CONFIG.socialLinks.filter((link) => Boolean(link.href));
  const activeLegal = SITE_CONFIG.legalLinks.filter((link) => Boolean(link.href));
  const location = useLocation();
  const navigate = useNavigate();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHashNav = (item: NavItem, e: React.MouseEvent<HTMLAnchorElement>) => {
    onSelectNav?.(item);
    if (item.href.startsWith('/#')) {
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
    <footer className="bg-[var(--color-background)] pt-16 pb-10 sm:pt-20">
      <Container>
        {/* Top Row: Brand Identity + Navigation Columns */}
        <div className="grid grid-cols-1 gap-10 border-b border-[var(--color-border)] pb-12 md:grid-cols-12 md:gap-8">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <Link
              to="/"
              className="group inline-flex items-center"
              aria-label="CHAVA HATS × AFE HATS — Ir al inicio"
            >
              <LogoLockup size="md" />
            </Link>

            <p className="mt-5 font-display text-2xl leading-tight tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
              DOS MARCAS, DOS AMIGOS,{' '}
              <span className="text-[var(--color-primary)]">UNA FAMILIA.</span>
            </p>

            <p className="mt-3 max-w-sm font-body text-xs leading-relaxed text-[var(--color-text-secondary)] sm:text-sm">
              {SITE_CONFIG.description}
            </p>
          </div>

          {/* Navigation Column */}
          <div className="md:col-span-3 md:col-start-6">
            <h3 className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-metallic)]">
              NAVEGACIÓN
            </h3>
            <ul className="mt-4 space-y-2.5">
              {SITE_CONFIG.footerNavigation.map((item) => (
                <li key={item.label}>
                  {item.href.startsWith('/#') ? (
                    <a
                      href={item.href}
                      onClick={(e) => handleHashNav(item, e)}
                      className="font-body text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      to={item.href}
                      onClick={() => onSelectNav?.(item)}
                      className="font-body text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Support & Social Columns */}
          <div className="flex flex-col justify-between gap-6 md:col-span-4 md:items-end">
            {activeSupport.length > 0 && (
              <div className="w-full md:text-right">
                <h3 className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-metallic)]">
                  CUSTOMER CARE
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {activeSupport.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.href ?? '/'}
                        className="font-body text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeSocials.length > 0 && (
              <div className="w-full md:text-right">
                <h3 className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-metallic)]">
                  REDES SOCIALES
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {activeSocials.map((item) => (
                    <li key={item.label}>
                      <a
                        href={item.href ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-body text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Volver al inicio de la página"
              className="group inline-flex w-fit items-center gap-2.5 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 font-heading text-xs font-medium tracking-[0.16em] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] cursor-pointer"
            >
              <span>VOLVER ARRIBA</span>
              <ArrowUp
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5"
                strokeWidth={1.85}
              />
            </button>
          </div>
        </div>

        {/* Bottom Legal & Copyright Row */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 text-xs text-[var(--color-text-secondary)] sm:flex-row sm:items-center">
          <p>
            © {currentYear} {SITE_CONFIG.name}. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-5">
            {activeLegal.map((item) => (
              <Link
                key={item.label}
                to={item.href ?? '/'}
                className="transition-colors hover:text-[var(--color-text-primary)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </footer>
  );
}
