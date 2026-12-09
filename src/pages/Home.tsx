import { useCallback, useState } from 'react';
import type { NavItem } from '@/config/site';
import type { BrandId, Product } from '@/types/product';
import { useCart } from '@/hooks/useCart';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Hero } from '@/components/sections/Hero';
import { BrandMarquee } from '@/components/sections/BrandMarquee';
import { FeaturedProducts } from '@/components/sections/FeaturedProducts';
import { Collections } from '@/components/sections/Collections';
import { BrandStory } from '@/components/sections/BrandStory';
import { ProductDetails } from '@/components/sections/ProductDetails';
import { Lifestyle } from '@/components/sections/Lifestyle';
import { Community } from '@/components/sections/Community';
import { Newsletter } from '@/components/sections/Newsletter';
import { ProductQuickView } from '@/components/ecommerce/ProductQuickView';
import { CartDrawer } from '@/components/ecommerce/CartDrawer';
import { SearchDialog } from '@/components/ecommerce/SearchDialog';
import { StructuredData } from '@/components/seo/StructuredData';
import type { BrandFilter } from '@/components/ecommerce/ProductFilters';

export function Home() {
  const [activeFilter, setActiveFilter] = useState<BrandFilter>('all');
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const { openCart, closeCart } = useCart();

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

  const handleOpenQuickView = useCallback(
    (product: Product) => {
      closeCart();
      setIsSearchOpen(false);
      setQuickViewProduct(product);
    },
    [closeCart]
  );

  const handleSelectNav = useCallback((item: NavItem) => {
    if (item.filterBrand) {
      setActiveFilter(item.filterBrand);
    }
  }, []);

  const handleScrollToProducts = useCallback((brand?: BrandId) => {
    if (brand) {
      setActiveFilter(brand);
    }
    const target = document.getElementById('productos');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <div className="min-h-svh bg-[var(--color-background)] text-[var(--color-text-primary)]">
      <StructuredData />
      <AnnouncementBar />
      <Header
        onOpenCart={handleOpenCart}
        onOpenSearch={handleOpenSearch}
        onSelectNav={handleSelectNav}
      />
      <main id="main-content">
        <Hero />
        <BrandMarquee />
        <FeaturedProducts
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          onQuickView={handleOpenQuickView}
        />
        <Collections onSelectCollection={(brand) => handleScrollToProducts(brand)} />
        <BrandStory />
        <ProductDetails />
        <Lifestyle />
        <Community />
        <Newsletter />
      </main>
      <Footer onSelectNav={handleSelectNav} />
      <ProductQuickView product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
      <CartDrawer onExploreProducts={() => handleScrollToProducts()} />
      <SearchDialog
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectProduct={handleOpenQuickView}
        onSelectBrandShortcut={(brand) => handleScrollToProducts(brand)}
      />
    </div>
  );
}
