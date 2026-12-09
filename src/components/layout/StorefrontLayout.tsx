import { type ReactNode, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '@/hooks/useCart';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CartDrawer } from '@/components/ecommerce/CartDrawer';
import { SearchDialog } from '@/components/ecommerce/SearchDialog';
import { ProductQuickView } from '@/components/ecommerce/ProductQuickView';
import type { Product } from '@/types/product';

export function StorefrontLayout({ children }: { children: ReactNode }) {
  const { openCart, closeCart } = useCart();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const navigate = useNavigate();

  const handleOpenSearch = useCallback(() => {
    closeCart();
    setQuickViewProduct(null);
    setIsSearchOpen(true);
  }, [closeCart]);

  const handleOpenCart = useCallback(() => {
    setIsSearchOpen(false);
    setQuickViewProduct(null);
    openCart();
  }, [openCart]);

  const handleExploreProducts = useCallback(() => {
    closeCart();
    navigate('/');
    window.setTimeout(() => {
      document.getElementById('productos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }, [closeCart, navigate]);

  return (
    <div className="flex min-h-svh flex-col bg-[var(--color-background)] text-[var(--color-text-primary)]">
      <AnnouncementBar />
      <Header onOpenCart={handleOpenCart} onOpenSearch={handleOpenSearch} />
      <main className="flex-1">{children}</main>
      <Footer />
      <ProductQuickView product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
      <CartDrawer onExploreProducts={handleExploreProducts} />
      <SearchDialog
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectProduct={(p) => {
          setIsSearchOpen(false);
          setQuickViewProduct(p);
        }}
        onSelectBrandShortcut={() => handleExploreProducts()}
      />
    </div>
  );
}
