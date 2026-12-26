import React, { useState, useMemo, useEffect } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { InstagramSection } from './components/InstagramSection';
import { TrustAndFooter } from './components/TrustAndFooter';
import { RealTimeOrderToast } from './components/RealTimeOrderToast';
import { AdminPinModal } from './components/AdminPinModal';
import { AdminLayout } from './components/admin/AdminLayout';
import { CatalogFilterHub } from './components/CatalogFilterHub';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { ProductCategory, ProductSize, DEFAULT_CATEGORIES } from './types';
import { cleanTextField } from './utils/storeConfig';
import { Search, ShoppingBag, Check, X, ArrowRight } from 'lucide-react';

const CatalogView: React.FC = () => {
  const {
    products,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    settings,
    isAdminAuthenticated,
    setCurrentView
  } = useStore();

  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [onlyPromos, setOnlyPromos] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);

  const storeName = cleanTextField(settings.storeName) || 'Counter';
  const nicheDescription =
    cleanTextField(settings.nicheDescription) || 'Loja e catálogo versátil multissegmento';
  const catalogSubtitle =
    cleanTextField(settings.catalogSubtitle) ||
    'Explore produtos físicos e digitais disponíveis, confira detalhes em tempo real e monte seu pedido com praticidade.';

  // Dynamic categories from settings
  const categories: { id: ProductCategory | 'Todos'; label: string }[] = useMemo(() => {
    const list: { id: ProductCategory | 'Todos'; label: string }[] = [
      { id: 'Todos', label: 'Todos os Produtos' }
    ];

    const source =
      settings.categories && settings.categories.length > 0
        ? settings.categories
        : DEFAULT_CATEGORIES;

    source.forEach((cat) => {
      if (!list.some((item) => item.id === cat)) {
        list.push({ id: cat, label: cat });
      }
    });

    // Also include any categories present in loaded products
    products.forEach((p) => {
      if (p.category && !list.some((item) => item.id === p.category)) {
        list.push({ id: p.category, label: p.category });
      }
    });

    return list;
  }, [settings.categories, products]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      Todos: products.length
    };
    products.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [products]);

  const handleResetFilters = () => {
    setSelectedCategory('Todos');
    setSearchQuery('');
    setMaxPrice(null);
    setSelectedSize(null);
    setOnlyPromos(false);
    setSortBy('featured');
  };

  // Filtering and sorting logic
  const filteredProducts = useMemo(() => {
    return products
      .filter((product) => {
        const matchesCategory =
          selectedCategory === 'Todos' || product.category === selectedCategory;

        const matchesSearch =
          !searchQuery.trim() ||
          product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          product.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          product.fabric?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          product.colors.some((c) => c.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesPromo = !onlyPromos || product.isPromo;

        const effectivePrice =
          product.isPromo && product.promoPrice ? product.promoPrice : product.salePrice;
        const matchesMaxPrice = maxPrice === null || effectivePrice <= maxPrice;

        const matchesSize =
          selectedSize === null ||
          product.sizes.some((s) => s.size === selectedSize && s.quantity > 0);

        return (
          matchesCategory &&
          matchesSearch &&
          matchesPromo &&
          matchesMaxPrice &&
          matchesSize
        );
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') {
          const priceA = a.isPromo && a.promoPrice ? a.promoPrice : a.salePrice;
          const priceB = b.isPromo && b.promoPrice ? b.promoPrice : b.salePrice;
          return priceA - priceB;
        }
        if (sortBy === 'price-desc') {
          const priceA = a.isPromo && a.promoPrice ? a.promoPrice : a.salePrice;
          const priceB = b.isPromo && b.promoPrice ? b.promoPrice : b.salePrice;
          return priceB - priceA;
        }
        // featured default
        return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
      });
  }, [products, selectedCategory, searchQuery, onlyPromos, maxPrice, selectedSize, sortBy]);

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col selection:bg-neutral-900 selection:text-white">
      {/* Header */}
      <Header />

      {/* Hero Welcome Banner */}
      <section className="bg-white border-b border-neutral-200/80 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-2.5">
          <p className="text-xs font-semibold text-neutral-500 tracking-wide">
            {nicheDescription}
          </p>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-neutral-900 tracking-tight leading-tight text-balance">
            {storeName}
          </h1>

          <p className="text-sm sm:text-base text-neutral-600 max-w-2xl mx-auto font-sans leading-relaxed text-balance">
            {catalogSubtitle}
          </p>
        </div>
      </section>

      {/* Main Catalog Explorer Section */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Show Filter Hub whenever there are products */}
        {products.length > 0 && (
          <CatalogFilterHub
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            categoryCounts={categoryCounts}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            maxPrice={maxPrice}
            onMaxPriceChange={setMaxPrice}
            selectedSize={selectedSize}
            onSelectSize={setSelectedSize}
            onlyPromos={onlyPromos}
            onTogglePromos={setOnlyPromos}
            sortBy={sortBy}
            onSortChange={setSortBy}
            totalResults={filteredProducts.length}
            onResetFilters={handleResetFilters}
          />
        )}

        {/* Product Grid or Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 sm:py-20 bg-white rounded-2xl border border-neutral-200/80 p-8">
            <div className="w-12 h-12 rounded-xl bg-neutral-100 text-neutral-500 flex items-center justify-center mx-auto mb-4">
              {products.length === 0 ? (
                <ShoppingBag className="w-6 h-6" />
              ) : (
                <Search className="w-6 h-6" />
              )}
            </div>
            <h2 className="font-bold text-neutral-900 text-lg">
              {products.length === 0
                ? 'Catálogo em preparação'
                : 'Nenhum produto encontrado'}
            </h2>
            <p className="text-sm text-neutral-500 mt-1.5 max-w-md mx-auto leading-relaxed">
              {products.length === 0
                ? `Os produtos oficiais da ${storeName} aparecerão aqui assim que forem publicados.`
                : 'Não encontramos nenhum item correspondente aos filtros selecionados.'}
            </p>
            {products.length > 0 ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 px-5 py-2.5 bg-neutral-900 text-white hover:bg-neutral-800 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Limpar filtros
              </button>
            ) : isAdminAuthenticated ? (
              <button
                type="button"
                onClick={() => setCurrentView('admin')}
                className="mt-5 px-5 py-2.5 bg-neutral-900 text-white hover:bg-neutral-800 rounded-xl text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <span>Cadastrar produtos no painel</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </main>

      {/* Instagram Section (renders ONLY after configured in Admin) */}
      <InstagramSection />

      {/* Dynamic Mini Landing Page & Footer */}
      <TrustAndFooter />
    </div>
  );
};

const CartAddedToast: React.FC = () => {
  const { cartFeedback, dismissCartFeedback, setIsCartOpen, isCartOpen, currentView } = useStore();

  if (!cartFeedback || isCartOpen || currentView === 'admin') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-5 z-40 max-w-sm bg-neutral-900 text-white rounded-2xl px-4 py-3 shadow-xl border border-neutral-800 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200"
    >
      <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
        <Check className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white truncate">
          {cartFeedback.productName}
        </p>
        <p className="text-[11px] text-neutral-400">
          Adicionado à sacola ({cartFeedback.qty}x)
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          dismissCartFeedback();
          setIsCartOpen(true);
        }}
        className="px-3 py-1.5 rounded-lg bg-white text-neutral-900 hover:bg-neutral-100 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        Ver Sacola
      </button>
      <button
        type="button"
        onClick={dismissCartFeedback}
        aria-label="Fechar aviso"
        className="text-neutral-400 hover:text-white p-1 transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { currentView } = useStore();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentView]);

  return (
    <>
      {currentView === 'admin' ? <AdminLayout /> : <CatalogView />}

      {/* Global Drawers, Modals and Floating Controls */}
      <ProductModal />
      <CartDrawer />
      <CartAddedToast />
      <RealTimeOrderToast />
      <AdminPinModal />
      <FloatingWhatsApp />
    </>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}
