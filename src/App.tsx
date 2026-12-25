import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeftRight, Bookmark, Menu, Moon, Sun, X } from 'lucide-react';
import {
  AllergenCode,
  isComparableRation,
  MAX_COMPARISON_RATIONS,
  RATION_PRODUCTS,
  RationProduct,
} from './data/rations';
import { CartHeaderButton } from './components/MilvitaCartIcon';
import { FlyToCartProvider } from './components/FlyToCartLayer';
import { HeroSlideshow } from './components/HeroSlideshow';
import { MilvitaSystemSection } from './components/MilvitaSystemSection';
import { ProductLinesSection } from './components/ProductLinesSection';
import { RationAssemblySection } from './components/RationAssemblySection';
import { WhyMilvitaSection, KnowledgeSection } from './components/WhyAndKnowledgeSection';
import type { IngredientGlossarySelectionRequest } from './components/IngredientGlossarySection';
import { ProductCard } from './components/ProductCard';
import { ComponentsShowcaseSection } from './components/ComponentsShowcaseSection';
import { InteractiveSystemTools } from './components/InteractiveSystemTools';
import { TestingSection } from './components/TestingSection';
import { NextDropSignup } from './components/NextDropSignup';
import { ShopView } from './components/ShopView';
import { ProductDetailView } from './components/ProductDetailView';
import { DigitalFieldManualView } from './components/DigitalFieldManualView';
import { AboutView, ThemeMode } from './components/AboutView';
import { CartDrawer, CartItem } from './components/CartDrawer';
import { ComparisonToolSidebar } from './components/ComparisonToolSidebar';
import { applyCartSubstitution } from './utils/substitutionEngine';
import { findKitCompatibleProductById } from './utils/kitEnergySuggestions';
import {
  getRationDietType,
  RationDietFilter,
  RationDietFilterValue,
} from './components/RationDietFilter';
import { RevealGridItem, RevealHeading } from './components/Reveal';
import { FAQSection } from './components/FAQSection';
import { applyDocumentSeo } from './utils/seo';
import { useActiveSection } from './hooks/useActiveSection';
import { MyKitView } from './components/MyKitView';
import { BuildYourRationView } from './components/BuildYourRationView';
import {
  AllergenExclusionFilter,
  computeAllergenExclusionCounts,
  formatAllergenList,
  hasExcludedAllergen,
  toggleAllergenSelection,
} from './components/AllergenFilter';

type RouteState =
  | { view: 'home' }
  | { view: 'shop' }
  | { view: 'builder' }
  | { view: 'my-kit' }
  | { view: 'testing' }
  | { view: 'about' }
  | { view: 'product'; slug: string }
  | { view: 'manual'; slug: string };

type LegalTopic = 'privacy' | 'terms' | 'prototype' | null;

const CART_STORAGE_KEY = 'milvita_drop001_cart';
const SAVED_KIT_STORAGE_KEY = 'milvita_saved_kit_ids';
const THEME_STORAGE_KEY = 'milvita_theme_mode';
const SESSION_VIEWED_KEY = 'milvita_session_viewed_slugs';

const NAV_LINES = [
  { label: 'Light', slug: 'milvita-energy-pack', brandLine: 'MILVITA LIGHT 12H' },
  { label: 'Core', slug: 'milvita-24h-ration', brandLine: 'MILVITA CORE 24H' },
  { label: 'Vege', slug: 'milvita-field-kit', brandLine: 'MILVITA VEGE' },
] as const;

const TRACKED_HOME_SECTION_IDS = [
  'milvita-system',
  'product-lines',
  'ration-assembly',
  'why-milvita',
  'featured-products',
  'components-showcase',
  'system-workspace',
  'knowledge-guides',
  'faq-section',
  'next-drop-section',
] as const;

const HOME_NAV_SECTIONS: ReadonlyArray<{
  id: string;
  label: string;
  matchIds: readonly string[];
}> = [
  {
    id: 'milvita-system',
    label: 'System',
    matchIds: ['milvita-system', 'product-lines', 'ration-assembly', 'why-milvita'],
  },
  {
    id: 'featured-products',
    label: 'Racje',
    matchIds: ['featured-products', 'components-showcase'],
  },
  {
    id: 'system-workspace',
    label: 'Narzędzia',
    matchIds: ['system-workspace'],
  },
  {
    id: 'knowledge-guides',
    label: 'Wiedza',
    matchIds: ['knowledge-guides', 'faq-section', 'next-drop-section'],
  },
];

function parseHashRoute(): RouteState {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw || raw === '/') return { view: 'home' };
  if (raw === '/sklep') return { view: 'shop' };
  if (raw === '/buduj-racje' || raw === '/build-ration') return { view: 'builder' };
  if (raw === '/my-kit' || raw === '/moj-zestaw') return { view: 'my-kit' };
  if (raw === '/testy') return { view: 'testing' };
  if (raw === '/o-marce') return { view: 'about' };
  if (raw.startsWith('/produkt/')) {
    const slug = raw.replace('/produkt/', '').trim();
    const exists = RATION_PRODUCTS.some((p) => p.slug === slug);
    if (exists) return { view: 'product', slug };
  }
  if (raw.startsWith('/instrukcja/')) {
    const slug = raw.replace('/instrukcja/', '').trim();
    const exists = RATION_PRODUCTS.some((p) => p.slug === slug);
    if (exists) return { view: 'manual', slug };
  }
  return { view: 'home' };
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const [route, setRoute] = useState<RouteState>(() => parseHashRoute());
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as {
        productId: string;
        quantity: number;
        customProduct?: RationProduct;
      }[];
      return parsed
        .map((entry) => {
          const product =
            entry.customProduct && entry.productId.startsWith('custom-byor-')
              ? entry.customProduct
              : findKitCompatibleProductById(entry.productId);
          return product ? { product, quantity: Math.max(1, entry.quantity) } : null;
        })
        .filter((x): x is CartItem => x !== null);
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>(['prod-energy', 'prod-24h']);
  const [savedKitIds, setSavedKitIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(SAVED_KIT_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (id): id is string =>
          typeof id === 'string' && Boolean(findKitCompatibleProductById(id))
      );
    } catch {
      return [];
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalTopic>(null);
  const [homeDietFilter, setHomeDietFilter] = useState<RationDietFilterValue>('all');
  const [excludedAllergens, setExcludedAllergens] = useState<AllergenCode[]>([]);
  const [glossaryRequest, setGlossaryRequest] =
    useState<IngredientGlossarySelectionRequest | null>(null);
  const [sessionViewedSlugs, setSessionViewedSlugs] = useState<string[]>(() => {
    try {
      const saved = window.sessionStorage.getItem(SESSION_VIEWED_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'blackout' ? 'blackout' : 'day';
    } catch {
      return 'day';
    }
  });

  useEffect(() => {
    if (route.view !== 'product' && route.view !== 'manual') return;
    setSessionViewedSlugs((prev) => {
      const next = [route.slug, ...prev.filter((s) => s !== route.slug)].slice(0, 5);
      try {
        window.sessionStorage.setItem(SESSION_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [route]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'blackout');
    const themeMeta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', themeMode === 'blackout' ? '#171816' : '#F1EEE5');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore storage errors
    }
  }, [themeMode]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      setMobileMenuOpen(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const syncScroll = () => setIsHeaderScrolled(window.scrollY > 12);
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    try {
      const compact = cart.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
        ...(item.product.id.startsWith('custom-byor-')
          ? { customProduct: item.product }
          : {}),
      }));
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KIT_STORAGE_KEY, JSON.stringify(savedKitIds));
    } catch {
      // Ignore storage errors
    }
  }, [savedKitIds]);

  const navigateTo = (next: RouteState, scrollToTop = true) => {
    let hash = '#/';
    if (next.view === 'shop') hash = '#/sklep';
    if (next.view === 'builder') hash = '#/buduj-racje';
    if (next.view === 'my-kit') hash = '#/my-kit';
    if (next.view === 'testing') hash = '#/testy';
    if (next.view === 'about') hash = '#/o-marce';
    if (next.view === 'product') hash = `#/produkt/${next.slug}`;
    if (next.view === 'manual') hash = `#/instrukcja/${next.slug}`;

    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(next);
    }
    setMobileMenuOpen(false);
    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  };

  const scrollWithHeaderOffset = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    const headerOffset = 68;
    const targetTop = Math.max(
      0,
      el.getBoundingClientRect().top + window.scrollY - headerOffset
    );
    window.scrollTo({
      top: targetTop,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const scrollToHomeSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (route.view !== 'home') {
      navigateTo({ view: 'home' }, false);
      window.setTimeout(() => {
        scrollWithHeaderOffset(sectionId);
      }, 90);
      return;
    }
    scrollWithHeaderOffset(sectionId);
  };

  useEffect(() => {
    if (route.view !== 'home' || !glossaryRequest) return;
    const timer = window.setTimeout(() => {
      scrollWithHeaderOffset('ingredient-glossary');
    }, 90);
    return () => window.clearTimeout(timer);
  }, [route.view, glossaryRequest]);

  const handleInspectIngredient = (payload: {
    componentId?: string;
    componentName: string;
    productId?: string;
  }) => {
    setGlossaryRequest({
      ...payload,
      nonce: Date.now(),
    });
    setMobileMenuOpen(false);
    if (route.view !== 'home') {
      navigateTo({ view: 'home' }, false);
    } else {
      scrollWithHeaderOffset('ingredient-glossary');
    }
  };

  const handleAddToCart = (product: RationProduct, quantity = 1) => {
    const existingItem = cart.find((item) => item.product.id === product.id);
    const projectedQuantity = (existingItem?.quantity ?? 0) + quantity;
    const triggersStockCheck =
      product.stockQuantity <= 0 || projectedQuantity > product.stockQuantity;

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity }];
    });

    if (triggersStockCheck) {
      setIsCartOpen(true);
    }
  };

  const handleAddKitToCart = (entries: { product: RationProduct; quantity: number }[]) => {
    if (entries.length === 0) return;
    setCart((prev) => {
      const next = [...prev];
      for (const entry of entries) {
        const idx = next.findIndex((item) => item.product.id === entry.product.id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + entry.quantity,
          };
        } else {
          next.push({ product: entry.product, quantity: entry.quantity });
        }
      }
      return next;
    });
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveItem(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleReplaceCartItem = (
    originalProductId: string,
    replacementProduct: RationProduct,
    quantity: number
  ) => {
    setCart((prev) =>
      applyCartSubstitution(prev, originalProductId, replacementProduct, quantity)
    );
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleToggleCompare = (productId: string) => {
    if (!isComparableRation(productId)) return;
    setCompareIds((prev) => {
      const sanitized = prev.filter((id) => isComparableRation(id));
      if (sanitized.includes(productId)) {
        return sanitized.filter((id) => id !== productId);
      }
      if (sanitized.length >= MAX_COMPARISON_RATIONS) {
        return sanitized;
      }
      return [...sanitized, productId];
    });
  };

  const handleToggleSaveToKit = (productId: string) => {
    if (!findKitCompatibleProductById(productId)) return;
    setSavedKitIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleAddProductToKit = (productId: string) => {
    if (!findKitCompatibleProductById(productId)) return;
    setSavedKitIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
  };

  const handleSwapProductInKit = (fromProductId: string, toProductId: string) => {
    if (!findKitCompatibleProductById(toProductId)) return;
    setSavedKitIds((prev) => {
      const withoutFrom = prev.filter((id) => id !== fromProductId);
      return withoutFrom.includes(toProductId) ? withoutFrom : [...withoutFrom, toProductId];
    });
  };

  const handleClearSavedKit = () => {
    setSavedKitIds([]);
  };

  const savedKitProducts = savedKitIds
    .map((id) => findKitCompatibleProductById(id))
    .filter((p): p is RationProduct => p !== undefined);

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const selectedProduct =
    route.view === 'product' || route.view === 'manual'
      ? RATION_PRODUCTS.find((p) => p.slug === route.slug) || RATION_PRODUCTS[0]
      : null;

  const activeRawSectionId = useActiveSection({
    sectionIds: TRACKED_HOME_SECTION_IDS,
    enabled: route.view === 'home',
  });

  const activeHomeNavId =
    route.view === 'home' && activeRawSectionId
      ? (HOME_NAV_SECTIONS.find((item) => item.matchIds.includes(activeRawSectionId))?.id ?? null)
      : null;

  useEffect(() => {
    applyDocumentSeo(
      route,
      selectedProduct,
      route.view === 'home' ? activeRawSectionId : null
    );
  }, [route, selectedProduct, activeRawSectionId]);

  return (
    <FlyToCartProvider>
      <div className="min-h-screen flex flex-col bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] transition-colors duration-200 overflow-x-clip">
      {/* Persistent Sticky Header (desktop + mobile) */}
      <header
        className={`sticky top-0 z-40 print:hidden border-b backdrop-blur-md transition-all duration-200 ${
          isHeaderScrolled
            ? 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/98 dark:bg-[#171816]/98 shadow-sm'
            : 'border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/95 dark:bg-[#171816]/95'
        }`}
      >
        <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-2 sm:gap-4 px-4 sm:px-6">
          {/* Left: MILVITA Brand Logo (always returns to Home & top) */}
          <button
            type="button"
            onClick={() => navigateTo({ view: 'home' })}
            aria-label="MILVITA — Przejdź do strony głównej"
            title="Przejdź do strony głównej"
            className="inline-flex items-center whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity cursor-pointer py-1"
          >
            <img
              src="/assets/aistudio/MILVITA_Pionowy_Na_ciemne_2f4bd3a1.png"
              alt="MILVITA"
              className="h-10 sm:h-12 w-auto object-contain select-none invert hue-rotate-180 dark:invert-0 dark:hue-rotate-0"
            />
          </button>

          {/* Center: Home Section Tracker + Primary Product Lines + My Kit */}
          <nav
            aria-label="Nawigacja główna"
            className="hidden md:flex items-center gap-2.5 lg:gap-4 xl:gap-5 text-[12px] lg:text-[13px] font-medium text-[#77776F] dark:text-[#A3A39B]"
          >
            {HOME_NAV_SECTIONS.map((section) => {
              const isSectionActive = activeHomeNavId === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToHomeSection(section.id)}
                  aria-current={isSectionActive ? 'location' : undefined}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#242522] dark:hover:text-[#F1EEE5] ${
                    isSectionActive
                      ? 'text-[#242522] dark:text-[#F1EEE5] font-semibold'
                      : ''
                  }`}
                >
                  {section.label}
                  {isSectionActive && (
                    <motion.span
                      layoutId="header-active-indicator"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 36 }
                      }
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#242522] dark:bg-[#F1EEE5]"
                    />
                  )}
                </button>
              );
            })}

            <span
              className="hidden lg:inline-block h-3.5 w-px bg-[#242522]/15 dark:bg-[#F1EEE5]/15 shrink-0"
              aria-hidden="true"
            />

            <div className="hidden lg:flex items-center gap-3.5 xl:gap-4">
              {NAV_LINES.map((item) => {
                const isActive =
                  route.view === 'product' && selectedProduct?.brandLine === item.brandLine;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => navigateTo({ view: 'product', slug: item.slug })}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#242522] dark:hover:text-[#F1EEE5] ${
                      isActive
                        ? 'text-[#242522] dark:text-[#F1EEE5] font-semibold'
                        : ''
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="header-active-indicator"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 36 }
                        }
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#242522] dark:bg-[#F1EEE5]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <span
              className="h-3.5 w-px bg-[#242522]/15 dark:bg-[#F1EEE5]/15 shrink-0"
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => navigateTo({ view: 'builder' })}
              aria-current={route.view === 'builder' ? 'page' : undefined}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#242522] dark:hover:text-[#F1EEE5] ${
                route.view === 'builder'
                  ? 'text-[#242522] dark:text-[#F1EEE5] font-semibold'
                  : ''
              }`}
            >
              <span>Buduj rację</span>
              {route.view === 'builder' && (
                <motion.span
                  layoutId="header-active-indicator"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 36 }
                  }
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#242522] dark:bg-[#F1EEE5]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateTo({ view: 'my-kit' })}
              aria-current={route.view === 'my-kit' ? 'page' : undefined}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#242522] dark:hover:text-[#F1EEE5] ${
                route.view === 'my-kit'
                  ? 'text-[#242522] dark:text-[#F1EEE5] font-semibold'
                  : ''
              }`}
            >
              <span>My Kit</span>
              <span className="ml-1 tabular-nums text-[11px] opacity-75">
                ({savedKitProducts.length})
              </span>
              {route.view === 'my-kit' && (
                <motion.span
                  layoutId="header-active-indicator"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 36 }
                  }
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#242522] dark:bg-[#F1EEE5]"
                />
              )}
            </button>
          </nav>

          {/* Right: Theme Toggle, Comparison Tool (sm+), Cart & Mobile Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setThemeMode((prev) => (prev === 'day' ? 'blackout' : 'day'))
              }
              aria-label={
                themeMode === 'day'
                  ? 'Przełącz na tryb nocny (Blackout)'
                  : 'Przełącz na tryb dzienny (Day)'
              }
              title={themeMode === 'day' ? 'Tryb nocny (Blackout)' : 'Tryb dzienny (Day)'}
              className="hidden sm:flex h-[36px] w-[36px] items-center justify-center border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-transparent text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors shrink-0"
            >
              {themeMode === 'day' ? (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsCompareOpen(true)}
              aria-label={`Otwórz porównywarkę racji (${compareIds.length} z ${MAX_COMPARISON_RATIONS} racji)`}
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-transparent px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Porównaj</span>
              <span className="tabular-nums">({compareIds.length}/{MAX_COMPARISON_RATIONS})</span>
            </button>

            <CartHeaderButton
              count={totalCartItems}
              cartTarget="primary"
              onClick={() => setIsCartOpen(true)}
            />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Zamknij menu' : 'Otwórz menu'}
              aria-expanded={mobileMenuOpen}
              className="flex md:hidden h-10 w-10 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 text-[#242522] dark:text-[#F1EEE5]"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {route.view === 'home' && (
          <>
            {/* 1. HERO — Trzy naprzemienne slajdy */}
            <HeroSlideshow
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
              onScrollToSection={scrollToHomeSection}
            />

            {/* Katalog głównych kart produktowych */}
            <section
              id="featured-products"
              aria-labelledby="featured-products-heading"
              className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5] dark:bg-[#171816] py-20 sm:py-24 transition-colors duration-200"
            >
              <div className="mx-auto max-w-6xl px-5 sm:px-6">
                <RevealHeading>
                  <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 md:flex-row md:items-end md:justify-between">
                    <div>
                      <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                        Kolekcja produktów · DROP 001
                      </p>
                      <h2
                        id="featured-products-heading"
                        className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]"
                      >
                        Racje i moduły gotowe do wyjścia w teren
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
                      <button
                        type="button"
                        onClick={() => setIsCompareOpen(true)}
                        className="inline-flex min-h-[40px] items-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0 tabular-nums"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        Porównywarka ({compareIds.length}/{MAX_COMPARISON_RATIONS})
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo({ view: 'shop' })}
                        className="min-h-[40px] px-5 py-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 text-xs font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
                      >
                        Otwórz pełny katalog sklepu
                      </button>
                    </div>
                  </div>
                </RevealHeading>

                {(() => {
                  const homeAllergenFiltered = RATION_PRODUCTS.filter(
                    (p) => !hasExcludedAllergen(p.allergens, excludedAllergens)
                  );
                  const homeDietFiltered = RATION_PRODUCTS.filter(
                    (p) => homeDietFilter === 'all' || getRationDietType(p) === homeDietFilter
                  );
                  const homeVisibleProducts = homeAllergenFiltered.filter(
                    (p) => homeDietFilter === 'all' || getRationDietType(p) === homeDietFilter
                  );
                  const homeAllergenCounts = computeAllergenExclusionCounts(
                    homeDietFiltered,
                    (p) => p.allergens,
                    excludedAllergens
                  );

                  return (
                    <>
                      <div className="mt-6 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <RationDietFilter
                            value={homeDietFilter}
                            onChange={setHomeDietFilter}
                            counts={{
                              all: homeAllergenFiltered.length,
                              meatBased: homeAllergenFiltered.filter(
                                (p) => getRationDietType(p) === 'meat-based'
                              ).length,
                              plantBased: homeAllergenFiltered.filter(
                                (p) => getRationDietType(p) === 'plant-based'
                              ).length,
                            }}
                          />
                          <span className="text-xs text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                            Wyświetlono: {homeVisibleProducts.length} z {RATION_PRODUCTS.length}{' '}
                            pozycji
                          </span>
                        </div>
                        <AllergenExclusionFilter
                          excludedAllergens={excludedAllergens}
                          onToggle={(code) =>
                            setExcludedAllergens((prev) => toggleAllergenSelection(prev, code))
                          }
                          onClear={() => setExcludedAllergens([])}
                          counts={homeAllergenCounts}
                          compact
                          ariaLabel="Wyklucz alergeny z kolekcji DROP 001"
                        />
                      </div>

                      {homeVisibleProducts.length > 0 ? (
                        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                          {homeVisibleProducts.map((product, index) => (
                            <RevealGridItem key={product.id} index={index}>
                              <ProductCard
                                product={product}
                                index={index}
                                onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
                                onAddToCart={(prod) => handleAddToCart(prod, 1)}
                                onInspectIngredient={handleInspectIngredient}
                                isCompared={compareIds.includes(product.id)}
                                canAddCompare={compareIds.length < MAX_COMPARISON_RATIONS}
                                onToggleCompare={
                                  isComparableRation(product.id) ? handleToggleCompare : undefined
                                }
                                isSavedToKit={savedKitIds.includes(product.id)}
                                onToggleSaveToKit={handleToggleSaveToKit}
                              />
                            </RevealGridItem>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-8 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-8 text-center">
                          <p className="type-display-card text-[#242522] dark:text-[#F1EEE5]">
                            Brak gotowych racji spełniających wybrane filtry.
                          </p>
                          {excludedAllergens.length > 0 && (
                            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                              Gotowe pakiety DROP 001 nie spełniają jednoczesnego wykluczenia:{' '}
                              <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                {formatAllergenList(excludedAllergens)}
                              </strong>
                              . Skomponuj własną rację ze składników bez tych alergenów.
                            </p>
                          )}
                          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setHomeDietFilter('all');
                                setExcludedAllergens([]);
                              }}
                              className="min-h-[40px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                            >
                              Resetuj filtry
                            </button>
                            <button
                              type="button"
                              onClick={() => navigateTo({ view: 'builder' })}
                              className="min-h-[40px] bg-[#242522] dark:bg-[#F1EEE5] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
                            >
                              Skomponuj rację bez tych alergenów
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}

                <p className="mt-6 text-xs text-[#77776F] dark:text-[#A3A39B]">
                  Informacja o wizualizacjach: zdjęcia opakowań prezentowane w kolekcji DROP 001 to wizualizacje koncepcyjne systemu MILVITA, a parametry odżywcze obliczono z receptur projektowych.
                </p>
              </div>
            </section>

            {/* 2. MILVITA SYSTEM */}
            <MilvitaSystemSection
              onExploreShop={() => navigateTo({ view: 'shop' })}
              onJumpToTools={() => scrollToHomeSection('system-workspace')}
            />

            {/* 3. LINIE PRODUKTÓW (LIGHT 12H / CORE 24H / VEGE) */}
            <ProductLinesSection
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
            />

            {/* 3B. ANIMACJA RATION ASSEMBLY */}
            <RationAssemblySection
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
            />

            {/* 4. DLACZEGO MILVITA */}
            <WhyMilvitaSection />

            {/* 5. POZNAJ KOMPONENTY */}
            <ComponentsShowcaseSection
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
              onInspectIngredient={handleInspectIngredient}
            />

            {/* 6. JAK DZIAŁA SYSTEM (FINDER / COMPARISON / KIT / MANUAL) */}
            <InteractiveSystemTools
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
              onAddToCart={(prod, qty) => handleAddToCart(prod, qty ?? 1)}
              onAddKitToCart={handleAddKitToCart}
              onOpenBuilder={() => navigateTo({ view: 'builder' })}
              comparedIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onSetCompareIds={(ids) =>
                setCompareIds(
                  ids.filter((id) => isComparableRation(id)).slice(0, MAX_COMPARISON_RATIONS)
                )
              }
              onOpenCompareDrawer={() => setIsCompareOpen(true)}
            />

            {/* 7. WIEDZA I PORADNIKI + FAQ */}
            <KnowledgeSection
              onOpenFullTesting={() => navigateTo({ view: 'testing' })}
              onOpenProduct={(slug) => navigateTo({ view: 'product', slug })}
              glossaryRequest={glossaryRequest}
            />
            <FAQSection />

            {/* 8. NEWSLETTER + FOOTER BELOW */}
            <NextDropSignup />
          </>
        )}

        {route.view === 'shop' && (
          <>
            <ShopView
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
              onAddToCart={(prod) => handleAddToCart(prod, 1)}
              onInspectIngredient={handleInspectIngredient}
              onOpenBuilder={() => navigateTo({ view: 'builder' })}
              dietFilter={homeDietFilter}
              onDietFilterChange={setHomeDietFilter}
              excludedAllergens={excludedAllergens}
              onExcludedAllergensChange={setExcludedAllergens}
              comparedIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onOpenCompare={() => setIsCompareOpen(true)}
              savedKitIds={savedKitIds}
              onToggleSaveToKit={handleToggleSaveToKit}
            />
            <NextDropSignup />
          </>
        )}

        {route.view === 'builder' && (
          <>
            <BuildYourRationView
              onBackHome={() => navigateTo({ view: 'home' })}
              onExploreShop={() => navigateTo({ view: 'shop' })}
              onAddCustomRationToCart={(prod, qty) => {
                handleAddToCart(prod, qty);
              }}
              onOpenCart={() => setIsCartOpen(true)}
              dietFilter={homeDietFilter}
              onDietFilterChange={setHomeDietFilter}
              excludedAllergens={excludedAllergens}
              onExcludedAllergensChange={setExcludedAllergens}
            />
            <NextDropSignup />
          </>
        )}

        {route.view === 'my-kit' && (
          <>
            <MyKitView
              savedProducts={savedKitProducts}
              comparedIds={compareIds}
              dietFilter={homeDietFilter}
              onDietFilterChange={setHomeDietFilter}
              onBackHome={() => navigateTo({ view: 'home' })}
              onExploreShop={() => navigateTo({ view: 'shop' })}
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
              onAddToCart={(prod) => handleAddToCart(prod, 1)}
              onInspectIngredient={handleInspectIngredient}
              onAddKitToCart={handleAddKitToCart}
              onToggleSaveToKit={handleToggleSaveToKit}
              onAddProductToKit={handleAddProductToKit}
              onSwapProductInKit={handleSwapProductInKit}
              onClearKit={handleClearSavedKit}
              onToggleCompare={handleToggleCompare}
            />
            <NextDropSignup />
          </>
        )}

        {route.view === 'product' && selectedProduct && (
          <>
            <ProductDetailView
              product={selectedProduct}
              onBackHome={() => navigateTo({ view: 'home' })}
              onBackToShop={() => navigateTo({ view: 'shop' })}
              onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
              onOpenManual={(slug) => navigateTo({ view: 'manual', slug })}
              onAddToCart={(prod, qty) => {
                handleAddToCart(prod, qty);
                setIsCartOpen(true);
              }}
              onInspectIngredient={handleInspectIngredient}
              isCompared={compareIds.includes(selectedProduct.id)}
              comparedCount={compareIds.length}
              onToggleCompare={handleToggleCompare}
              onOpenCompare={() => setIsCompareOpen(true)}
              isSavedToKit={savedKitIds.includes(selectedProduct.id)}
              onToggleSaveToKit={handleToggleSaveToKit}
              onOpenMyKit={() => navigateTo({ view: 'my-kit' })}
            />
            <NextDropSignup />
          </>
        )}

        {route.view === 'manual' && selectedProduct && (
          <>
            <DigitalFieldManualView
              product={selectedProduct}
              onBackToProduct={(slug) => navigateTo({ view: 'product', slug })}
              onBackToShop={() => navigateTo({ view: 'shop' })}
            />
            <NextDropSignup />
          </>
        )}

        {route.view === 'testing' && (
          <>
            <div className="border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816] py-12 sm:py-16 transition-colors duration-200">
              <div className="mx-auto max-w-6xl px-5 sm:px-6">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  DOKUMENTACJA TERENOWA MILVITA
                </p>
                <h1 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                  Testy receptury, próby opakowań i raporty z terenu
                </h1>
              </div>
            </div>
            <TestingSection />
            <NextDropSignup />
          </>
        )}

        {route.view === 'about' && (
          <>
            <AboutView
              themeMode={themeMode}
              onChangeTheme={setThemeMode}
              onGoToShop={() => navigateTo({ view: 'shop' })}
              onGoToTesting={() => navigateTo({ view: 'testing' })}
            />
            <NextDropSignup />
          </>
        )}
      </main>

      {/* Complete Editorial Footer */}
      <footer className="border-t border-[#F1EEE5]/12 bg-[#171816] text-[#F1EEE5]/80">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-4">
              <div className="inline-flex items-center">
                <img
                  src="/assets/aistudio/MILVITA_Pionowy_Na_ciemne_2f4bd3a1.png"
                  alt="MILVITA"
                  className="h-14 sm:h-16 w-auto object-contain select-none"
                />
              </div>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#A3A39B]">
                System żywienia terenowego i survivalowego projektowany w duchu przejrzystego składu, niskiej masy i niezawodności w trudnych warunkach.
              </p>
              <div className="mt-4 text-xs text-[#F1EEE5]/80 space-y-1">
                <div>Kontakt: kontakt@milvita.pl</div>
                <div>Pracownia DROP 001 · Warszawa / Beskidy</div>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-xs">
              <div className="font-semibold uppercase tracking-wider text-[#FFFFFF]">
                Nawigacja
              </div>
              {HOME_NAV_SECTIONS.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToHomeSection(section.id)}
                  className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
                >
                  {section.label}
                </button>
              ))}
              <div className="pt-2 border-t border-[#F1EEE5]/10 space-y-2">
                {NAV_LINES.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => navigateTo({ view: 'product', slug: item.slug })}
                    className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
                  >
                    {item.brandLine.replace('MILVITA ', '')}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <div className="font-semibold uppercase tracking-wider text-[#FFFFFF]">
                System MILVITA
              </div>
              <button
                type="button"
                onClick={() => navigateTo({ view: 'shop' })}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                Pełny katalog (Sklep)
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ view: 'builder' })}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                Buduj własną rację (12H–48H)
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ view: 'my-kit' })}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                My Kit ({savedKitProducts.length})
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ view: 'about' })}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                O MILVITA
              </button>
              <button
                type="button"
                onClick={() => scrollToHomeSection('knowledge-guides')}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                Wiedza i poradniki
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ view: 'testing' })}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                Testy terenowe
              </button>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <div className="font-semibold uppercase tracking-wider text-[#FFFFFF]">
                Informacje i Kanały
              </div>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                Polityka prywatności
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                Warunki zamówień DROP 001
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('prototype')}
                className="block text-left text-[#A3A39B] hover:text-[#FFFFFF] transition-colors"
              >
                Oznaczenie materiałów koncepcyjnych
              </button>
              <div className="pt-2 border-t border-[#F1EEE5]/10 text-[#A3A39B] space-y-1">
                <div>Instagram · @milvita.provisions</div>
                <div>Journal · fieldnotes.milvita.pl</div>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-[#F1EEE5]/12 pt-6 text-[11px] text-[#A3A39B] sm:flex-row sm:items-center sm:justify-between">
            <span>© 2026 MILVITA · Modern Outdoor &amp; Survival Nutrition</span>
            <span>Wizualizacje opakowań oraz parametry DROP 001 mają charakter projektowy.</span>
          </div>
        </div>

        {/* Floating Compact Icon-Only Day / Blackout Theme Switcher (desktop & tablet; mobile switches in menu drawer) */}
        <div
          role="group"
          aria-label="Przełącznik motywu: Day lub Blackout"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 print:hidden hidden sm:inline-flex items-center gap-0.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF]/95 dark:bg-[#1F211E]/95 p-0.5 shadow-sm backdrop-blur-md transition-colors duration-200"
        >
          <button
            type="button"
            onClick={() => setThemeMode('day')}
            aria-pressed={themeMode === 'day'}
            aria-label="Tryb dzienny (Day)"
            title="Day"
            className={`flex h-7 w-7 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] ${
              themeMode === 'day'
                ? 'bg-[#242522] text-[#F1EEE5]'
                : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setThemeMode('blackout')}
            aria-pressed={themeMode === 'blackout'}
            aria-label="Tryb nocny (Blackout)"
            title="Blackout"
            className={`flex h-7 w-7 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] ${
              themeMode === 'blackout'
                ? 'bg-[#F1EEE5] text-[#171816]'
                : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
            }`}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </footer>

      {/* Accessible Legal & Prototype Info Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Informacje prawne i projektowe MILVITA"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171816]/75 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-lg border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-6 text-[#242522] dark:text-[#F1EEE5]">
            <div className="flex items-center justify-between border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
              <h3 className="font-condensed text-xl font-medium">
                {legalModal === 'privacy'
                  ? 'Polityka prywatności'
                  : legalModal === 'terms'
                    ? 'Warunki zamówień DROP 001'
                    : 'Materiały koncepcyjne i wyliczenia'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Zamknij okno"
                className="p-1.5 hover:opacity-70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
              {legalModal === 'privacy' && (
                <p>
                  Adresy e-mail podane w formularzu powiadomień newsletterowych oraz dane przekazywane w formularzu Shopify Checkout są wykorzystywane wyłącznie do obsługi powiadomień o dostępności partii premierowej DROP 001 i realizacji rezerwacji.
                </p>
              )}
              {legalModal === 'terms' && (
                <p>
                  Koszyk sklepu integruje się bezpośrednio z bramką API /api/shopify/checkout. Zamówienia powyżej 250 PLN objęte są bezpłatną wysyłką na terenie Polski (Paczkomat InPost lub kurier).
                </p>
              )}
              {legalModal === 'prototype' && (
                <p>
                  Zdjęcia opakowań w sklepie to spójne wizualizacje koncepcyjne systemu MILVITA (LIGHT 12H, CORE 24H, VEGE). Wartości energetyczne obliczono z gramatury składników według współczynników Atwatera przed ostatecznymi badaniami akredytowanego laboratorium.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="mt-6 min-h-[42px] w-full bg-[#242522] dark:bg-[#F1EEE5] text-xs font-semibold uppercase tracking-[0.12em] text-[#F1EEE5] dark:text-[#171816]"
            >
              Zamknij
            </button>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer (slides from right with blurred backdrop) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-[#171816]/65 backdrop-blur-sm md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobilne menu nawigacyjne MILVITA"
          >
            <motion.nav
              aria-label="Nawigacja mobilna"
              initial={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
              }
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-xs flex-col justify-between border-l border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5]"
            >
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5">
                  <div className="flex items-center gap-3">
                    <img
                      src="/assets/aistudio/MILVITA_Pionowy_Na_ciemne_2f4bd3a1.png"
                      alt="MILVITA"
                      className="h-10 w-auto object-contain select-none invert hue-rotate-180 dark:invert-0 dark:hue-rotate-0"
                    />
                    <span className="text-[10px] uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                      Menu
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Zamknij menu"
                    className="flex h-10 w-10 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4">
                  <div className="mb-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
                    <button
                      type="button"
                      onClick={() => navigateTo({ view: 'home' })}
                      aria-current={route.view === 'home' ? 'page' : undefined}
                      className={`flex w-full items-center justify-between py-2 text-left text-sm transition-colors ${
                        route.view === 'home'
                          ? 'font-semibold text-[#242522] dark:text-[#F1EEE5]'
                          : 'font-medium text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                      }`}
                    >
                      <span>Strona główna (Start)</span>
                      <span className="type-mono-spec text-[10px] uppercase tracking-wider opacity-75">
                        HOME
                      </span>
                    </button>
                  </div>

                  <div className="mb-5">
                    <p className="pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                      Sekcje strony głównej
                    </p>
                    <div className="space-y-0.5">
                      {HOME_NAV_SECTIONS.map((section) => {
                        const isSectionActive = activeHomeNavId === section.id;
                        return (
                          <button
                            key={section.id}
                            type="button"
                            onClick={() => scrollToHomeSection(section.id)}
                            aria-current={isSectionActive ? 'location' : undefined}
                            className={`flex w-full items-center justify-between py-2 text-left text-sm transition-colors ${
                              isSectionActive
                                ? 'border-l-2 border-[#242522] dark:border-[#F1EEE5] pl-2.5 font-semibold text-[#242522] dark:text-[#F1EEE5]'
                                : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                            }`}
                          >
                            <span>{section.label}</span>
                            {isSectionActive && (
                              <span className="type-mono-spec text-[10px] uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                                Aktywna
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                    Linie produktów
                  </p>
                  <div className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10">
                    {NAV_LINES.map((item) => {
                      const isActive =
                        route.view === 'product' && selectedProduct?.brandLine === item.brandLine;
                      return (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => navigateTo({ view: 'product', slug: item.slug })}
                          className={`flex w-full items-center justify-between py-3.5 text-left transition-colors ${
                            isActive
                              ? 'font-semibold text-[#242522] dark:text-[#F1EEE5]'
                              : 'font-medium text-[#242522]/85 dark:text-[#F1EEE5]/85 hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                          }`}
                        >
                          <span className="text-base">{item.label}</span>
                          <span className="type-mono-spec text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                            {item.brandLine}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4 space-y-1">
                    <p className="pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                      System i katalog
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateTo({ view: 'shop' })}
                      className="block w-full py-2 text-left text-sm text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                    >
                      Pełny katalog (Sklep)
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo({ view: 'builder' })}
                      className={`flex w-full items-center justify-between py-2 text-left text-sm transition-colors ${
                        route.view === 'builder'
                          ? 'font-semibold text-[#242522] dark:text-[#F1EEE5]'
                          : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                      }`}
                    >
                      <span>Buduj własną rację</span>
                      <span className="type-mono-spec text-[10px] uppercase tracking-wider">
                        BYOR
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo({ view: 'my-kit' })}
                      className={`flex w-full items-center justify-between py-2 text-left text-sm transition-colors ${
                        route.view === 'my-kit'
                          ? 'font-semibold text-[#242522] dark:text-[#F1EEE5]'
                          : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                      }`}
                    >
                      <span>My Kit</span>
                      <span className="type-mono-spec text-[11px] tabular-nums">
                        ({savedKitProducts.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo({ view: 'testing' })}
                      className="block w-full py-2 text-left text-sm text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                    >
                      Testy terenowe
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo({ view: 'about' })}
                      className="block w-full py-2 text-left text-sm text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                    >
                      O MILVITA
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 p-5 space-y-2.5">
                <div
                  role="group"
                  aria-label="Motyw kolorystyczny: Day lub Blackout"
                  className="grid grid-cols-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25"
                >
                  <button
                    type="button"
                    onClick={() => setThemeMode('day')}
                    aria-pressed={themeMode === 'day'}
                    className={`flex min-h-[38px] items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                      themeMode === 'day'
                        ? 'bg-[#242522] text-[#F1EEE5]'
                        : 'bg-transparent text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Day</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setThemeMode('blackout')}
                    aria-pressed={themeMode === 'blackout'}
                    className={`flex min-h-[38px] items-center justify-center gap-1.5 border-l border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                      themeMode === 'blackout'
                        ? 'bg-[#F1EEE5] text-[#171816]'
                        : 'bg-transparent text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Blackout</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo({ view: 'my-kit' })}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${savedKitProducts.length > 0 ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">My Kit ({savedKitProducts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIsCompareOpen(true);
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="tabular-nums">
                    Porównywarka racji ({compareIds.length}/{MAX_COMPARISON_RATIONS})
                  </span>
                </button>
                <CartHeaderButton
                  count={totalCartItems}
                  cartTarget="mobile"
                  fullWidth
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIsCartOpen(true);
                  }}
                />
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Comparison Tool Sidebar */}
      <ComparisonToolSidebar
        isOpen={isCompareOpen}
        selectedIds={compareIds}
        onClose={() => setIsCompareOpen(false)}
        onToggleRation={handleToggleCompare}
        onSetSelectedIds={(ids) =>
          setCompareIds(ids.filter((id) => isComparableRation(id)).slice(0, MAX_COMPARISON_RATIONS))
        }
        onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
        onAddToCart={(prod, qty) => {
          handleAddToCart(prod, qty ?? 1);
          setIsCompareOpen(false);
          setIsCartOpen(true);
        }}
      />

      {/* Shopify Cart & Checkout Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onReplaceItem={handleReplaceCartItem}
        onClearCart={handleClearCart}
        onAddToCart={(prod, qty) => handleAddToCart(prod, qty ?? 1)}
        onAddKitToCart={handleAddKitToCart}
        onSelectProduct={(slug) => navigateTo({ view: 'product', slug })}
        onExploreShop={() => navigateTo({ view: 'shop' })}
        sessionViewedSlugs={sessionViewedSlugs}
        sessionDietPreference={homeDietFilter}
      />
    </div>
    </FlyToCartProvider>
  );
}
