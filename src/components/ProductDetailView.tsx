import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  Maximize2,
  Minus,
  Plus,
  Printer,
  ShieldAlert,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  COMPARABLE_RATIONS,
  computeRationNutrition,
  isComparableRation,
  MAX_COMPARISON_RATIONS,
  RationComponent,
  RationProduct,
} from '../data/rations';
import { getEditorialProductMedia } from '../data/editorialMedia';
import { MacroPieChart } from './MacroPieChart';
import { NutritionRadarChart } from './NutritionRadarChart';
import { NutritionServingScope } from '../utils/nutritionMetrics';
import { RationPrintLabel } from './RationPrintLabel';
import { RationQrManualCard } from './RationQrManualCard';
import { RationReviews } from './RationReviews';
import { RevealHeading } from './Reveal';
import { BreadcrumbNavigation } from './BreadcrumbNavigation';
import { RationShareButton } from './RationShareButton';
import { EnergyDensityMreGauge } from './EnergyDensityMreGauge';
import { useFlyToCart } from './FlyToCartLayer';
import { NutritionHighlights } from './NutritionHighlights';
import { PriceTrendChart } from './PriceTrendChart';
import {
  LightboxGalleryItem,
  ProductGalleryLightbox,
} from './ProductGalleryLightbox';

export interface ProductDetailViewProps {
  product: RationProduct;
  onBackHome?: () => void;
  onBackToShop: () => void;
  onSelectProduct: (slug: string) => void;
  onOpenManual: (slug: string) => void;
  onAddToCart: (product: RationProduct, quantity: number) => void;
  onInspectIngredient?: (payload: {
    componentId?: string;
    componentName: string;
    productId?: string;
  }) => void;
  isCompared?: boolean;
  comparedCount?: number;
  onToggleCompare?: (productId: string) => void;
  onOpenCompare?: () => void;
  isSavedToKit?: boolean;
  onToggleSaveToKit?: (productId: string) => void;
  onOpenMyKit?: () => void;
}

type GalleryFrameKey = 'pack' | 'label' | 'contents' | 'meal';

export function ProductDetailView({
  product,
  onBackHome,
  onBackToShop,
  onSelectProduct,
  onOpenManual,
  onAddToCart,
  onInspectIngredient,
  isCompared = false,
  comparedCount = 0,
  onToggleCompare,
  onOpenCompare,
  isSavedToKit = false,
  onToggleSaveToKit,
  onOpenMyKit,
}: ProductDetailViewProps) {
  const [activePhoto, setActivePhoto] = useState<GalleryFrameKey>('pack');
  const [quantity, setQuantity] = useState(1);
  const [componentFilter, setComponentFilter] = useState<string>('Wszystkie');
  const [nutritionScope, setNutritionScope] = useState<NutritionServingScope>('package');
  const [activeChartTab, setActiveChartTab] = useState<'macro' | 'radar' | 'price'>('macro');
  const [added, setAdded] = useState(false);
  const [showPrintLabel, setShowPrintLabel] = useState(false);
  const [hoveredMacro, setHoveredMacro] = useState<'protein' | 'fat' | 'carbs' | null>(null);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const [isHoverZoomed, setIsHoverZoomed] = useState(false);
  const [isZoomLocked, setIsZoomLocked] = useState(false);
  const [hoverDismissed, setHoverDismissed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [lightboxState, setLightboxState] = useState<{
    items: LightboxGalleryItem[];
    index: number;
  } | null>(null);

  const nutrition = computeRationNutrition(product);
  const editorial = getEditorialProductMedia(product.id);
  const detailContainerRef = useRef<HTMLDivElement>(null);
  const zoomStageRef = useRef<HTMLDivElement>(null);
  const addToCartBtnRef = useRef<HTMLButtonElement>(null);
  const { triggerFlyToCart } = useFlyToCart();

  const galleryFrames = useMemo(
    () => [
      {
        key: 'pack' as const,
        indexLabel: '01',
        title: 'Opakowanie',
        subtitle: 'Przód saszetki',
        src: product.outdoorImage,
        alt: product.outdoorAlt,
        isContain: product.imageFit === 'contain',
      },
      {
        key: 'label' as const,
        indexLabel: '02',
        title: 'Etykieta',
        subtitle: 'Skład i tabela',
        src: product.closeupImage,
        alt: product.closeupAlt,
        isContain: (product.closeupFit ?? product.imageFit) === 'contain',
      },
      {
        key: 'contents' as const,
        indexLabel: '03',
        title: 'Zawartość',
        subtitle: 'Składniki w kadrze',
        src: editorial.contentsImage,
        alt: editorial.contentsAlt,
        isContain: false,
      },
      {
        key: 'meal' as const,
        indexLabel: '04',
        title: 'Gotowy posiłek',
        subtitle: 'Podanie w terenie',
        src: editorial.preparedMealImage,
        alt: editorial.preparedMealAlt,
        isContain: false,
      },
    ],
    [product, editorial]
  );

  const activeFrame =
    galleryFrames.find((frame) => frame.key === activePhoto) ?? galleryFrames[0];

  const isZoomActive = isHoverZoomed || isZoomLocked;
  const zoomScale = isZoomActive ? 2.25 : 1;

  const updateZoomOrigin = (clientX: number, clientY: number) => {
    const stage = zoomStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const x = Math.min(96, Math.max(4, Math.round(rawX * 10) / 10));
    const y = Math.min(96, Math.max(4, Math.round(rawY * 10) / 10));
    setZoomOrigin({ x, y });
  };

  const resetZoomAndSelectFrame = (frameKey: GalleryFrameKey, scrollToStage = false) => {
    setActivePhoto(frameKey);
    setIsZoomLocked(false);
    setIsHoverZoomed(false);
    setHoverDismissed(false);
    setZoomOrigin({ x: 50, y: 50 });
    if (scrollToStage && zoomStageRef.current) {
      zoomStageRef.current.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  };

  const openGalleryLightbox = (frameKey: GalleryFrameKey = activePhoto) => {
    const targetIdx = Math.max(
      0,
      galleryFrames.findIndex((frame) => frame.key === frameKey)
    );
    setActivePhoto(frameKey);
    setIsHoverZoomed(false);
    setIsZoomLocked(false);
    setLightboxState({
      items: galleryFrames.map((frame) => ({
        key: frame.key,
        indexLabel: frame.indexLabel,
        title: frame.title,
        subtitle: `${product.name} · ${frame.subtitle}`,
        src: frame.src,
        alt: frame.alt,
      })),
      index: targetIdx,
    });
  };

  const openVisualContentsLightbox = (startIndex: number) => {
    const categoriesMedia = editorial.visualContentsCategories;
    if (!categoriesMedia || categoriesMedia.length === 0) return;
    setLightboxState({
      items: categoriesMedia.map((cat, idx) => ({
        key: cat.id,
        indexLabel: String(idx + 1).padStart(2, '0'),
        title: cat.categoryLabel,
        subtitle: `${product.brandLine} · ${cat.weightHint}`,
        src: cat.image,
        alt: cat.alt,
      })),
      index: startIndex,
    });
  };

  const energyBalanceData = useMemo(
    () => [
      {
        key: 'protein' as const,
        name: 'Białka',
        value: nutrition.proteinPct,
        grams: nutrition.proteinG,
        kcal: nutrition.proteinG * 4,
        color: '#14B8A6',
      },
      {
        key: 'fat' as const,
        name: 'Tłuszcze',
        value: nutrition.fatPct,
        grams: nutrition.fatG,
        kcal: nutrition.fatG * 9,
        color: '#84CC16',
      },
      {
        key: 'carbs' as const,
        name: 'Węglowodany',
        value: nutrition.carbsPct,
        grams: nutrition.carbsG,
        kcal: nutrition.carbsG * 4,
        color: '#DC2626',
      },
    ],
    [nutrition]
  );

  const activeEnergySlice = useMemo(
    () => energyBalanceData.find((item) => item.key === hoveredMacro) ?? null,
    [energyBalanceData, hoveredMacro]
  );

  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = () => setIsDarkMode(root.classList.contains('dark'));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setPrefersReducedMotion(media.matches);
    media.addEventListener('change', syncMotion);

    return () => {
      observer.disconnect();
      media.removeEventListener('change', syncMotion);
    };
  }, []);

  const [liveTotals, setLiveTotals] = useState({
    kcal: nutrition.kcal,
    kj: nutrition.kj,
    proteinG: nutrition.proteinG,
    carbsG: nutrition.carbsG,
    fatG: nutrition.fatG,
    fiberG: nutrition.fiberG,
    proteinPct: nutrition.proteinPct,
    carbsPct: nutrition.carbsPct,
    fatPct: nutrition.fatPct,
    netFoodWeightG: nutrition.netFoodWeightG,
    grossWeightG: nutrition.grossWeightG,
    progress: 1,
  });

  useEffect(() => {
    setComponentFilter('Wszystkie');
    setActivePhoto('pack');
    setHoveredMacro(null);
    setIsHoverZoomed(false);
    setIsZoomLocked(false);
    setHoverDismissed(false);
    setZoomOrigin({ x: 50, y: 50 });
    setLightboxState(null);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setLiveTotals({
        kcal: nutrition.kcal,
        kj: nutrition.kj,
        proteinG: nutrition.proteinG,
        carbsG: nutrition.carbsG,
        fatG: nutrition.fatG,
        fiberG: nutrition.fiberG,
        proteinPct: nutrition.proteinPct,
        carbsPct: nutrition.carbsPct,
        fatPct: nutrition.fatPct,
        netFoodWeightG: nutrition.netFoodWeightG,
        grossWeightG: nutrition.grossWeightG,
        progress: 1,
      });
      return;
    }

    const ctx = gsap.context(() => {
      const counterProxy = {
        kcal: 0,
        kj: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        proteinPct: 0,
        carbsPct: 0,
        fatPct: 0,
        netFoodWeightG: 0,
        grossWeightG: 0,
        progress: 0,
      };

      const tl = gsap.timeline();

      // 1. Live numeric caloric & macronutrient calculation fill
      tl.to(
        counterProxy,
        {
          kcal: nutrition.kcal,
          kj: nutrition.kj,
          proteinG: nutrition.proteinG,
          carbsG: nutrition.carbsG,
          fatG: nutrition.fatG,
          fiberG: nutrition.fiberG,
          proteinPct: nutrition.proteinPct,
          carbsPct: nutrition.carbsPct,
          fatPct: nutrition.fatPct,
          netFoodWeightG: nutrition.netFoodWeightG,
          grossWeightG: nutrition.grossWeightG,
          progress: 1,
          duration: 0.9,
          ease: 'power3.out',
          onUpdate: () => {
            setLiveTotals({
              kcal: Math.round(counterProxy.kcal),
              kj: Math.round(counterProxy.kj),
              proteinG: Math.round(counterProxy.proteinG),
              carbsG: Math.round(counterProxy.carbsG),
              fatG: Math.round(counterProxy.fatG),
              fiberG: Math.round(counterProxy.fiberG),
              proteinPct: Math.round(counterProxy.proteinPct),
              carbsPct: Math.round(counterProxy.carbsPct),
              fatPct: Math.round(counterProxy.fatPct),
              netFoodWeightG: Math.round(counterProxy.netFoodWeightG),
              grossWeightG: Math.round(counterProxy.grossWeightG),
              progress: counterProxy.progress,
            });
          },
        },
        0
      );

      // 2. Sequential macro proportion bar fill
      tl.fromTo(
        '[data-macro-segment]',
        { scaleX: 0 },
        {
          scaleX: 1,
          transformOrigin: 'left center',
          duration: 0.55,
          stagger: 0.08,
          ease: 'power2.out',
        },
        0.05
      );

      // 3. Component breakdown rows staggered entry & proportional energy meter fill
      tl.fromTo(
        '[data-component-row]',
        { opacity: 0, y: 8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.36,
          stagger: 0.04,
          ease: 'power2.out',
        },
        0.1
      );

      tl.fromTo(
        '[data-comp-fill]',
        { scaleX: 0 },
        {
          scaleX: 1,
          transformOrigin: 'left center',
          duration: 0.5,
          stagger: 0.045,
          ease: 'power3.out',
        },
        0.16
      );
    }, detailContainerRef);

    return () => ctx.revert();
  }, [
    product.id,
    nutrition.kcal,
    nutrition.kj,
    nutrition.proteinG,
    nutrition.carbsG,
    nutrition.fatG,
    nutrition.fiberG,
    nutrition.proteinPct,
    nutrition.carbsPct,
    nutrition.fatPct,
    nutrition.netFoodWeightG,
    nutrition.grossWeightG,
  ]);

  const categories = ['Wszystkie', 'Danie główne', 'Przekąska', 'Hydratacja', 'Akcesorium'];

  const COMPONENT_GROUP_DEFS: ReadonlyArray<{
    category: RationComponent['category'];
    heading: string;
    subtitle: string;
  }> = [
    {
      category: 'Danie główne',
      heading: 'DANIA GŁÓWNE',
      subtitle: 'Pełnowartościowe posiłki bazowe',
    },
    {
      category: 'Przekąska',
      heading: 'DODATKI I PRZEKĄSKI',
      subtitle: 'Węglowodany marszowe, białko i tłuszcze',
    },
    {
      category: 'Hydratacja',
      heading: 'NAPOJE',
      subtitle: 'Kawa, herbata i nawodnienie elektrolitowe',
    },
    {
      category: 'Akcesorium',
      heading: 'AKCESORIA',
      subtitle: 'Podgrzewanie, higiena i uzdatnianie wody',
    },
  ];

  const visibleComponents =
    componentFilter === 'Wszystkie'
      ? nutrition.components
      : nutrition.components.filter((c) => c.category === componentFilter);

  const groupedVisibleComponents = COMPONENT_GROUP_DEFS.map((group) => {
    const items = visibleComponents.filter((c) => c.category === group.category);
    const groupWeightG = items.reduce((sum, item) => sum + item.weightG, 0);
    const groupKcal = items.reduce((sum, item) => sum + item.kcal, 0);
    return {
      ...group,
      items,
      groupWeightG,
      groupKcal,
    };
  }).filter((group) => group.items.length > 0);

  const maxComponentKcal = Math.max(1, ...nutrition.components.map((c) => c.kcal));

  const mainDishes = useMemo(
    () => nutrition.components.filter((c) => c.category === 'Danie główne'),
    [nutrition.components]
  );
  const snackItems = useMemo(
    () => nutrition.components.filter((c) => c.category === 'Przekąska'),
    [nutrition.components]
  );
  const hydrationItems = useMemo(
    () => nutrition.components.filter((c) => c.category === 'Hydratacja'),
    [nutrition.components]
  );

  const handleAdd = () => {
    triggerFlyToCart({
      sourceElement: addToCartBtnRef.current,
      accentColor: product.accentColor,
      quantity,
    });
    onAddToCart(product, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };

  const otherRations = COMPARABLE_RATIONS.filter((p) => p.id !== product.id);

  const handleBackHome = () => {
    if (onBackHome) {
      onBackHome();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.hash = '#/';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const unitPricePer100g =
    nutrition.netFoodWeightG > 0
      ? new Intl.NumberFormat('pl-PL', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format((product.pricePln / nutrition.netFoodWeightG) * 100)
      : null;

  return (
    <div
      ref={detailContainerRef}
      className="bg-[#FAF8F3] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] pb-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-5 pt-8 sm:px-6">
        {/* Editorial Breadcrumb & Utility Bar */}
        <div className="flex flex-col gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <BreadcrumbNavigation
            items={[
              { label: 'Start', href: '#/', onClick: handleBackHome },
              { label: 'Katalog', href: '#/sklep', onClick: onBackToShop },
              { label: product.name, isCurrent: true },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B] mr-1">
              <span
                className="inline-block h-2.5 w-2.5 shrink-0"
                style={{ backgroundColor: product.accentColor }}
                aria-hidden="true"
              />
              <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                {product.brandLine}
              </span>
              <span aria-hidden="true">·</span>
              <span className="type-mono-spec">{product.sku}</span>
            </div>
            {onToggleCompare && isComparableRation(product.id) && (
              <button
                type="button"
                onClick={() => {
                  if (!isCompared && comparedCount >= MAX_COMPARISON_RATIONS) {
                    onOpenCompare?.();
                    return;
                  }
                  onToggleCompare(product.id);
                }}
                aria-pressed={isCompared}
                className={`inline-flex min-h-[38px] items-center gap-2 border px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                  isCompared
                    ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                    : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                }`}
              >
                {isCompared ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    W porównaniu
                  </>
                ) : comparedCount >= MAX_COMPARISON_RATIONS ? (
                  <>
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Limit {MAX_COMPARISON_RATIONS}/{MAX_COMPARISON_RATIONS} · Zmień
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Porównaj
                  </>
                )}
              </button>
            )}
            {onOpenCompare && (
              <button
                type="button"
                onClick={onOpenCompare}
                className="inline-flex min-h-[38px] items-center gap-2 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] px-3.5 py-1.5 text-xs font-medium tracking-wide text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                Porównywarka ({comparedCount}/{MAX_COMPARISON_RATIONS})
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPrintLabel(true)}
              className="inline-flex min-h-[38px] items-center gap-2 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] px-3.5 py-1.5 text-xs font-medium tracking-wide text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Etykieta (PDF)
            </button>
            <RationShareButton product={product} nutrition={nutrition} />
          </div>
        </div>

        {/* Main Asymmetric 2-Column Editorial Hero Stage */}
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 lg:items-start">
          {/* Left: Expansive 4-Frame Editorial Gallery + Interactive Zoom */}
          <div className="lg:col-span-7">
            <div
              ref={zoomStageRef}
              onMouseEnter={(e) => {
                setHoverDismissed(false);
                setIsHoverZoomed(true);
                updateZoomOrigin(e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (!hoverDismissed && !isHoverZoomed && !isZoomLocked) {
                  setIsHoverZoomed(true);
                }
                if (!hoverDismissed || isZoomLocked) {
                  updateZoomOrigin(e.clientX, e.clientY);
                }
              }}
              onMouseLeave={() => {
                setIsHoverZoomed(false);
                setHoverDismissed(false);
                if (!isZoomLocked) {
                  setZoomOrigin({ x: 50, y: 50 });
                }
              }}
              onClick={() => openGalleryLightbox(activePhoto)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openGalleryLightbox(activePhoto);
                }
              }}
              aria-label={`Powiększ zdjęcie w Lightbox: ${activeFrame.title}`}
              className={`group relative aspect-[4/3] w-full overflow-hidden select-none border border-[#242522]/12 dark:border-[#F1EEE5]/15 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] ${
                activeFrame.isContain
                  ? 'bg-[#FAF8F3] dark:bg-[#F1EEE5]/95'
                  : 'bg-[#F1EEE5] dark:bg-[#1F211E]'
              }`}
            >
              <img
                src={activeFrame.src}
                alt={activeFrame.alt}
                referrerPolicy="no-referrer"
                draggable={false}
                style={{
                  transform: `scale(${zoomScale})`,
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                }}
                className={`h-full w-full will-change-transform transition-transform ${
                  prefersReducedMotion
                    ? 'duration-0'
                    : 'duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'
                } ${
                  activeFrame.isContain ? 'object-contain p-5 sm:p-8' : 'object-cover'
                }`}
              />
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={isZoomLocked}
                  aria-label={
                    isZoomActive
                      ? 'Wyłącz przybliżenie 2.25x w kadrze'
                      : 'Przybliż detale w kadrze (2.25x)'
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isZoomActive) {
                      setIsZoomLocked(false);
                      setIsHoverZoomed(false);
                      setHoverDismissed(true);
                      setZoomOrigin({ x: 50, y: 50 });
                    } else {
                      setHoverDismissed(false);
                      setZoomOrigin({ x: 50, y: 50 });
                      setIsZoomLocked(true);
                    }
                  }}
                  className={`hidden sm:inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-medium tracking-wide text-[#FAF8F3] backdrop-blur-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF8F3] ${
                    isZoomActive
                      ? 'border-[#FAF8F3]/45 bg-[#171816]/90 opacity-100'
                      : 'border-[#FAF8F3]/25 bg-[#171816]/75 opacity-85 group-hover:border-[#FAF8F3]/45 group-hover:bg-[#171816]/90 group-hover:opacity-100'
                  }`}
                >
                  {isZoomActive ? (
                    <ZoomOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ZoomIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="tabular-nums whitespace-nowrap">
                    {isZoomActive ? '2.25× · Reset' : '2.25×'}
                  </span>
                </button>

                <button
                  type="button"
                  aria-label={`Otwórz powiększone zdjęcie (${activeFrame.title}) w Lightbox`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openGalleryLightbox(activePhoto);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#FAF8F3]/30 bg-[#171816]/80 px-2.5 py-1.5 text-[11px] font-medium tracking-wide text-[#FAF8F3] backdrop-blur-sm transition-colors hover:border-[#FAF8F3] hover:bg-[#171816]/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF8F3]"
                >
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">Powiększ</span>
                </button>
              </div>
            </div>

            {/* 4-Frame Thumbnail Strip: Opakowanie, Etykieta, Zawartość, Gotowy posiłek */}
            <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {galleryFrames.map((frame) => {
                const isSelected = activePhoto === frame.key;
                return (
                  <div
                    key={frame.key}
                    className={`group relative flex flex-col overflow-hidden border text-left transition-colors ${
                      isSelected
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E]'
                        : 'border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#FFFFFF]/70 dark:bg-[#1F211E]/70 opacity-85 hover:opacity-100 hover:border-[#242522]/45 dark:hover:border-[#F1EEE5]/45'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => resetZoomAndSelectFrame(frame.key)}
                      aria-pressed={isSelected}
                      className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
                    >
                      <div
                        className={`aspect-[4/3] w-full overflow-hidden ${
                          frame.isContain
                            ? 'bg-[#FAF8F3] dark:bg-[#F1EEE5]/95'
                            : 'bg-[#F1EEE5] dark:bg-[#171816]'
                        }`}
                      >
                        <img
                          src={frame.src}
                          alt={frame.alt}
                          referrerPolicy="no-referrer"
                          className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
                            frame.isContain ? 'object-contain p-1.5' : 'object-cover'
                          }`}
                        />
                      </div>
                      <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 px-2.5 py-2">
                        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[#242522] dark:text-[#F1EEE5]">
                          <span className="truncate">{frame.title}</span>
                          <span className="type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
                            {frame.indexLabel}
                          </span>
                        </div>
                        <div className="truncate text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                          {frame.subtitle}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openGalleryLightbox(frame.key)}
                      aria-label={`Powiększ kadr ${frame.title} w Lightbox`}
                      className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center border border-[#242522]/15 bg-[#171816]/70 text-[#FAF8F3] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-[#171816]"
                    >
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
              <span>
                Kadr {activeFrame.indexLabel}: {activeFrame.title} — {activeFrame.subtitle}
              </span>
              <span>Wizualizacja koncepcyjna kolekcji {product.dropStatus}</span>
            </div>

            {/* Unique QR Code linking to Ration Digital Field Manual */}
            <div className="mt-6">
              <RationQrManualCard product={product} onOpenManual={onOpenManual} />
            </div>
          </div>

          {/* Right: Editorial Specification & Purchase Sheet */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.75rem)] lg:overflow-y-auto border border-[#242522]/12 dark:border-[#F1EEE5]/14 bg-[#FFFFFF] dark:bg-[#1F211E]">
            <div
              className="h-[3px] w-full"
              style={{ backgroundColor: product.accentColor }}
              aria-hidden="true"
            />
            <div className="p-5 sm:p-8">
              {/* Unboxed Line Identity Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3.5">
                <div className="inline-flex items-center gap-2.5">
                  <span
                    className="inline-block h-3 w-3 shrink-0"
                    style={{ backgroundColor: product.accentColor }}
                    aria-hidden="true"
                  />
                  <span className="font-condensed text-sm font-semibold tracking-[0.14em] uppercase text-[#242522] dark:text-[#F1EEE5]">
                    {editorial.lineCode}
                  </span>
                  <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                    {editorial.lineDescriptor}
                  </span>
                </div>
                <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                  {editorial.dietaryBadge}
                </span>
              </div>

              <h1 className="type-display-section mt-4 text-[#242522] dark:text-[#F1EEE5]">
                {product.name}
              </h1>

              <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-5">
                <div className="flex items-baseline gap-3">
                  <span className="text-2xl sm:text-3xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                    {product.pricePln} PLN
                  </span>
                  {unitPricePer100g && (
                    <span className="text-xs tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                      {unitPricePer100g} PLN / 100 g
                    </span>
                  )}
                </div>
                <span
                  className={`text-xs font-medium tabular-nums ${
                    product.stockQuantity <= 0
                      ? 'text-[#DC2626] dark:text-amber-300'
                      : product.stockQuantity <= 2
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-[#5E5E56] dark:text-[#A3A39B]'
                  }`}
                >
                  {product.stockQuantity <= 0
                    ? 'Brak w magazynie (0 szt.)'
                    : product.stockQuantity <= 2
                      ? `Ostatnie ${product.stockQuantity} szt. w partii`
                      : `Dostępne: ${product.stockQuantity} szt.`}
                </span>
              </div>

              <p className="type-prose mt-5 text-sm sm:text-[15px] leading-relaxed text-[#242522]/90 dark:text-[#F1EEE5]/90">
                {product.summary}
              </p>
              <p className="mt-2.5 text-xs sm:text-[13px] leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                <strong className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                  W trasie:
                </strong>{' '}
                {product.fieldUse}
              </p>

              {/* Nutrition Highlights (3 data-driven cards) */}
              <NutritionHighlights product={product} nutrition={nutrition} />

              {/* Primary Nutrition Summary & Energy Balance Donut */}
              <div className="mt-5 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] p-4 sm:p-5">
                <div className="flex items-baseline justify-between border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-2.5">
                  <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#5E5E56] dark:text-[#A3A39B]">
                    Bilans energii i makroskładniki
                  </span>
                  <span className="type-mono-spec text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                    {liveTotals.kj.toLocaleString('pl-PL')} kJ
                  </span>
                </div>

                {/* Energy Balance Recharts Donut + Macro Breakdown */}
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[140px_1fr] sm:items-center">
                  <div
                    className="relative mx-auto h-[140px] w-[140px] shrink-0"
                    aria-label={`Wykres Energy Balance dla ${product.name}: Białka ${nutrition.proteinPct}%, Tłuszcze ${nutrition.fatPct}%, Węglowodany ${nutrition.carbsPct}%`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          key={product.id}
                          data={energyBalanceData}
                          cx="50%"
                          cy="50%"
                          innerRadius={43}
                          outerRadius={63}
                          paddingAngle={3}
                          startAngle={90}
                          endAngle={-270}
                          dataKey="value"
                          isAnimationActive={!prefersReducedMotion}
                          animationDuration={550}
                          onMouseEnter={(_, idx) => {
                            const slice = energyBalanceData[idx];
                            if (slice) setHoveredMacro(slice.key);
                          }}
                          onMouseLeave={() => setHoveredMacro(null)}
                          onClick={(_, idx) => {
                            const slice = energyBalanceData[idx];
                            if (slice) {
                              setHoveredMacro((prev) =>
                                prev === slice.key ? null : slice.key
                              );
                            }
                          }}
                        >
                          {energyBalanceData.map((entry) => {
                            const isDimmed = hoveredMacro !== null && hoveredMacro !== entry.key;
                            const isHighlighted = hoveredMacro === entry.key;
                            return (
                              <Cell
                                key={entry.key}
                                fill={entry.color}
                                fillOpacity={isDimmed ? 0.35 : 1}
                                stroke={isDarkMode ? '#171816' : '#FAF8F3'}
                                strokeWidth={isHighlighted ? 2.5 : 1.5}
                                className="cursor-pointer transition-opacity duration-150 outline-none"
                              />
                            );
                          })}
                        </Pie>
                        <Tooltip
                          wrapperStyle={{ zIndex: 30 }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const item = payload[0].payload as (typeof energyBalanceData)[number];
                            return (
                              <div className="border border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E] px-2.5 py-2 text-[11px] shadow-md whitespace-nowrap">
                                <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                                  <span
                                    className="inline-block h-2 w-2 shrink-0"
                                    style={{ backgroundColor: item.color }}
                                    aria-hidden="true"
                                  />
                                  <span>{item.name}</span>
                                </div>
                                <div className="mt-1 tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                                  <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                    {item.value}% kcal
                                  </strong>{' '}
                                  ({item.kcal.toLocaleString('pl-PL')} kcal · {item.grams} g)
                                </div>
                              </div>
                            );
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>

                    {/* Donut Center Readout */}
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
                      <span className="text-[9px] uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
                        {activeEnergySlice ? activeEnergySlice.name : 'Energia'}
                      </span>
                      <span className="font-condensed mt-0.5 text-xl font-medium leading-none tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                        {activeEnergySlice
                          ? `${activeEnergySlice.value}%`
                          : liveTotals.kcal.toLocaleString('pl-PL')}
                      </span>
                      <span className="mt-0.5 text-[9px] uppercase tracking-[0.1em] tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                        {activeEnergySlice ? `${activeEnergySlice.grams} g` : 'kcal'}
                      </span>
                    </div>
                  </div>

                  {/* Interactive Macro Legend + Animated Ratio Bars */}
                  <div className="space-y-2.5">
                    {energyBalanceData.map((macro) => {
                      const isActive = hoveredMacro === macro.key;
                      const isDimmed = hoveredMacro !== null && !isActive;
                      return (
                        <div
                          key={macro.key}
                          onMouseEnter={() => setHoveredMacro(macro.key)}
                          onMouseLeave={() => setHoveredMacro(null)}
                          onClick={() =>
                            setHoveredMacro((prev) =>
                              prev === macro.key ? null : macro.key
                            )
                          }
                          className={`cursor-pointer transition-opacity duration-150 ${
                            isDimmed ? 'opacity-45' : 'opacity-100'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#242522] dark:text-[#F1EEE5]">
                              <span
                                className="inline-block h-2 w-2 shrink-0"
                                style={{ backgroundColor: macro.color }}
                                aria-hidden="true"
                              />
                              <span>{macro.name}</span>
                            </span>
                            <span className="text-[#5E5E56] dark:text-[#A3A39B]">
                              <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                {macro.grams} g
                              </strong>{' '}
                              · {macro.value}%
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                            <div
                              data-macro-segment
                              className="h-full"
                              style={{
                                width: `${macro.value}%`,
                                backgroundColor: macro.color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}

                    <div className="flex items-center justify-between pt-1 text-[11px] tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                      <span>Błonnik pokarmowy</span>
                      <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {liveTotals.fiberG} g
                      </span>
                    </div>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3.5 text-xs tabular-nums">
                  <div>
                    <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      Masa netto / Brutto
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {liveTotals.netFoodWeightG} g / {liveTotals.grossWeightG} g
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      Posiłki / Trwałość
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {product.mealsCount > 0 ? `${product.mealsCount} dania · ` : ''}
                      {product.portionsCount} porcji · {product.shelfLifeMonths} mies.
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Quantity & Add to Cart */}
              <div className="mt-6 flex items-center gap-3">
                <div className="flex items-center border border-[#242522]/20 dark:border-[#F1EEE5]/20">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Zmniejsz ilość"
                    className="flex h-11 w-11 items-center justify-center text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Zwiększ ilość"
                    className="flex h-11 w-11 items-center justify-center text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  ref={addToCartBtnRef}
                  type="button"
                  onClick={handleAdd}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 px-3 sm:px-5 py-3 text-center text-xs font-semibold uppercase leading-tight tracking-[0.1em] sm:tracking-[0.12em] transition-opacity whitespace-normal sm:whitespace-nowrap ${
                    added
                      ? 'bg-[#5E5E56] text-[#FFFFFF]'
                      : 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816] hover:opacity-85'
                  }`}
                >
                  {added && <Check className="h-4 w-4 shrink-0" />}
                  {added
                    ? 'Dodano do koszyka'
                    : `Dodaj do koszyka — ${(product.pricePln * quantity).toLocaleString('pl-PL')} PLN`}
                </button>
              </div>

              {onToggleSaveToKit && (
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleSaveToKit(product.id)}
                    aria-pressed={isSavedToKit}
                    className={`flex min-h-[40px] flex-1 items-center justify-center gap-2 border px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] transition-colors ${
                      isSavedToKit
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522]/8 dark:bg-[#F1EEE5]/12 text-[#242522] dark:text-[#F1EEE5]'
                        : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-transparent text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                    }`}
                  >
                    <Bookmark
                      className={`h-3.5 w-3.5 shrink-0 ${isSavedToKit ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isSavedToKit ? 'Zapisano w My Kit' : 'Zapisz w My Kit'}</span>
                  </button>

                  {isSavedToKit && onOpenMyKit && (
                    <button
                      type="button"
                      onClick={onOpenMyKit}
                      className="min-h-[40px] border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
                    >
                      My Kit →
                    </button>
                  )}
                </div>
              )}

              <EnergyDensityMreGauge
                product={product}
                nutrition={nutrition}
                onSelectProduct={onSelectProduct}
              />
            </div>
          </div>
        </div>

        {/* Dedicated Editorial 3-View Triptych: Opakowanie · Zawartość · Gotowy posiłek */}
        <section
          aria-labelledby="three-views-heading"
          className="mt-20 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-16 sm:pt-20"
        >
          <RevealHeading>
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                  {editorial.lineCode} · Trzy ujęcia produktu
                </p>
                <h2
                  id="three-views-heading"
                  className="type-display-section mt-2.5 text-[#242522] dark:text-[#F1EEE5]"
                >
                  Opakowanie, zawartość i&nbsp;gotowy posiłek
                </h2>
              </div>
              <p className="type-prose max-w-md text-sm text-[#5E5E56] dark:text-[#A3A39B] md:text-right">
                {editorial.editorialSubtitle}
              </p>
            </div>
          </RevealHeading>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Frame 01: Opakowanie */}
            <article className="lg:col-span-4 flex flex-col">
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#242522]/12 dark:border-[#F1EEE5]/14 bg-[#F1EEE5] dark:bg-[#1F211E]">
                <img
                  src={editorial.packagingNatureImage}
                  alt={editorial.packagingNatureAlt}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="mt-4 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#242522] dark:text-[#F1EEE5]">
                    <span
                      className="inline-block h-2 w-2 shrink-0"
                      style={{ backgroundColor: product.accentColor }}
                      aria-hidden="true"
                    />
                    <span>01. Opakowanie</span>
                  </span>
                  <span className="tabular-nums">
                    {product.packagingWeightG} g · {product.shelfLifeMonths} mies.
                  </span>
                </div>

                <h3 className="font-condensed mt-2.5 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {editorial.triptych.packaging.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                  {editorial.triptych.packaging.caption}
                </p>

                <button
                  type="button"
                  onClick={() => resetZoomAndSelectFrame('label', true)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:opacity-70 transition-opacity"
                >
                  <span>Pokaż etykietę tył w galerii</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </article>

            {/* Frame 02: Zawartość (Asymmetric vertical offset on desktop) */}
            <article className="lg:col-span-4 lg:mt-10 flex flex-col">
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#242522]/12 dark:border-[#F1EEE5]/14 bg-[#F1EEE5] dark:bg-[#1F211E]">
                <img
                  src={editorial.contentsImage}
                  alt={editorial.contentsAlt}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="mt-4 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#242522] dark:text-[#F1EEE5]">
                    <span
                      className="inline-block h-2 w-2 shrink-0"
                      style={{ backgroundColor: product.accentColor }}
                      aria-hidden="true"
                    />
                    <span>02. Zawartość</span>
                  </span>
                  <span className="tabular-nums">
                    {mainDishes.length} dania · {snackItems.length} przekąski · {hydrationItems.length} napoje
                  </span>
                </div>

                <h3 className="font-condensed mt-2.5 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {editorial.triptych.contents.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                  {editorial.triptych.contents.caption}
                </p>

                <button
                  type="button"
                  onClick={() => resetZoomAndSelectFrame('contents', true)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:opacity-70 transition-opacity"
                >
                  <span>Powiększ zawartość w galerii</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </article>

            {/* Frame 03: Gotowy posiłek */}
            <article className="lg:col-span-4 flex flex-col">
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#242522]/12 dark:border-[#F1EEE5]/14 bg-[#F1EEE5] dark:bg-[#1F211E]">
                <img
                  src={editorial.preparedMealImage}
                  alt={editorial.preparedMealAlt}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="mt-4 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#242522] dark:text-[#F1EEE5]">
                    <span
                      className="inline-block h-2 w-2 shrink-0"
                      style={{ backgroundColor: product.accentColor }}
                      aria-hidden="true"
                    />
                    <span>03. Gotowy posiłek</span>
                  </span>
                  <span className="tabular-nums">Woda: ~{product.waterRequiredMl} ml</span>
                </div>

                <h3 className="font-condensed mt-2.5 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {editorial.triptych.preparedMeal.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                  {editorial.triptych.preparedMeal.caption}
                </p>

                <ul className="mt-3 space-y-1 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                  {mainDishes.map((dish) => (
                    <li key={dish.id} className="flex items-baseline justify-between gap-2 tabular-nums">
                      {onInspectIngredient ? (
                        <button
                          type="button"
                          onClick={() =>
                            onInspectIngredient({
                              componentId: dish.id,
                              componentName: dish.name,
                              productId: product.id,
                            })
                          }
                          className="font-medium text-[#242522] dark:text-[#F1EEE5] truncate text-left underline decoration-[#242522]/30 dark:decoration-[#F1EEE5]/30 underline-offset-2 hover:decoration-[#242522] dark:hover:decoration-[#F1EEE5] transition-colors"
                        >
                          {dish.name}
                        </button>
                      ) : (
                        <span className="font-medium text-[#242522] dark:text-[#F1EEE5] truncate">
                          {dish.name}
                        </span>
                      )}
                      <span className="shrink-0">{dish.weightG} g</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => resetZoomAndSelectFrame('meal', true)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:opacity-70 transition-opacity"
                >
                  <span>Powiększ podanie w galerii</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </article>
          </div>
        </section>

        {/* Visual Presentation: CO ZNAJDUJE SIĘ W ZESTAWIE? (2x2 on mobile) */}
        {editorial.visualContentsCategories && editorial.visualContentsCategories.length > 0 && (
          <section
            aria-labelledby="visual-contents-heading"
            className="mt-16 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-14"
          >
            <RevealHeading>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                    {product.brandLine} · Przegląd zawartości
                  </p>
                  <h2
                    id="visual-contents-heading"
                    className="font-condensed mt-2 text-2xl sm:text-3xl font-medium tracking-tight text-[#242522] dark:text-[#F1EEE5]"
                  >
                    CO ZNAJDUJE SIĘ W ZESTAWIE?
                  </h2>
                </div>
                <p className="text-xs text-[#5E5E56] dark:text-[#A3A39B] max-w-md">
                  Cztery spójne grupy komponentów zapakowane w barierowej saszetce. Kliknij dowolne zdjęcie, aby powiększyć je w Lightboxie.
                </p>
              </div>
            </RevealHeading>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {editorial.visualContentsCategories.map((cat, idx) => (
                <article
                  key={cat.id}
                  className="group flex flex-col overflow-hidden border border-[#242522]/12 dark:border-[#F1EEE5]/14 bg-[#FFFFFF] dark:bg-[#1F211E] transition-colors hover:border-[#242522]/35 dark:hover:border-[#F1EEE5]/35"
                >
                  <button
                    type="button"
                    onClick={() => openVisualContentsLightbox(idx)}
                    aria-label={`Powiększ kategorię ${cat.categoryLabel}`}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1EEE5] dark:bg-[#171816] text-left cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
                  >
                    <img
                      src={cat.image}
                      alt={cat.alt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center border border-[#FAF8F3]/30 bg-[#171816]/75 text-[#FAF8F3] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col justify-between border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 p-3 sm:p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs sm:text-[13px] font-bold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5]">
                          {cat.categoryLabel}
                        </h3>
                        <span
                          className="inline-block h-2 w-2 shrink-0"
                          style={{ backgroundColor: product.accentColor }}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] sm:text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                        {cat.caption}
                      </p>
                    </div>
                    <div className="mt-2.5 border-t border-[#242522]/8 dark:border-[#F1EEE5]/8 pt-2 type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                      {cat.weightHint}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Grouped Analytics Views: Macro Pie · Nutrition Radar · Price Trend */}
        <section
          aria-label="Analityka żywieniowa i kosztowa racji"
          className="mt-16 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-14"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                Analityka produktu · Wykresy
              </p>
              <h2 className="font-condensed mt-2 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]">
                Profil odżywczy i&nbsp;ekonomia kalorii
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Widoki wykresów produktu"
              className="inline-flex flex-wrap gap-1.5 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-1 self-start md:self-auto"
            >
              {(
                [
                  { id: 'macro', label: 'Rozkład makro' },
                  { id: 'radar', label: 'Radar wartości' },
                  { id: 'price', label: 'Trend ceny i kcal/PLN' },
                ] as const
              ).map((tab) => {
                const isActive = activeChartTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveChartTab(tab.id)}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                        : 'text-[#5E5E56] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="-mt-6">
            {activeChartTab === 'macro' && (
              <MacroPieChart
                product={product}
                nutrition={nutrition}
                scope={nutritionScope}
                onScopeChange={setNutritionScope}
              />
            )}
            {activeChartTab === 'radar' && (
              <NutritionRadarChart
                product={product}
                nutrition={nutrition}
                scope={nutritionScope}
                onScopeChange={setNutritionScope}
              />
            )}
            {activeChartTab === 'price' && (
              <PriceTrendChart product={product} nutrition={nutrition} />
            )}
          </div>
        </section>

        {/* Full Contents, Ingredients & Exact Component Calorie Breakdown */}
        <section className="mt-16 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-14">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <RevealHeading>
              <div>
                <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                  Pełna specyfikacja składników
                </p>
                <h2 className="font-condensed mt-2 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]">
                  Składniki, gramatura i bilans kaloryczny każdego elementu
                </h2>
                {onInspectIngredient && (
                  <p className="mt-1.5 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                    Kliknij dowolny składnik poniżej, aby wyświetlić jego wartość odżywczą i funkcję w diecie polowej w słowniku „Wiedza”.
                  </p>
                )}
              </div>
            </RevealHeading>

            {/* Category filter tabs */}
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const count =
                  cat === 'Wszystkie'
                    ? nutrition.components.length
                    : nutrition.components.filter((c) => c.category === cat).length;
                if (count === 0 && cat !== 'Wszystkie') return null;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setComponentFilter(cat)}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-medium uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 ${
                      componentFilter === cat
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                        : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Scannable Hierarchy Cards (< md) */}
          <div className="mt-6 space-y-6 md:hidden">
            {groupedVisibleComponents.map((group) => (
              <div
                key={group.category}
                className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3] dark:bg-[#171816] px-4 py-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
                      {group.heading}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      {group.subtitle}
                    </p>
                  </div>
                  <span className="type-mono-spec text-[11px] font-semibold text-[#242522] dark:text-[#F1EEE5] tabular-nums">
                    {group.groupWeightG} g · {group.groupKcal.toLocaleString('pl-PL')} kcal
                  </span>
                </div>

                <div className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10">
                  {group.items.map((comp) => (
                    <article key={comp.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          {onInspectIngredient ? (
                            <button
                              type="button"
                              onClick={() =>
                                onInspectIngredient({
                                  componentId: comp.id,
                                  componentName: comp.name,
                                  productId: product.id,
                                })
                              }
                              className="group/ing inline-flex items-start gap-1.5 text-left text-sm font-semibold leading-snug text-[#242522] dark:text-[#F1EEE5] underline decoration-[#242522]/30 dark:decoration-[#F1EEE5]/30 underline-offset-3 hover:decoration-[#242522] dark:hover:decoration-[#F1EEE5]"
                            >
                              <span>{comp.name}</span>
                              <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70 group-hover/ing:opacity-100" aria-hidden="true" />
                            </button>
                          ) : (
                            <div className="text-sm font-semibold leading-snug text-[#242522] dark:text-[#F1EEE5]">
                              {comp.name}
                            </div>
                          )}
                          <div className="mt-0.5 type-mono-spec text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                            {comp.portionLabel}
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="type-mono-spec text-xs font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {Math.round(comp.kcal * liveTotals.progress).toLocaleString('pl-PL')} kcal
                          </div>
                          <div className="type-mono-spec text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                            {comp.weightG} g
                          </div>
                        </div>
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                        <span className="font-semibold uppercase text-[10px] text-[#242522]/75 dark:text-[#F1EEE5]/75">
                          Skład:{' '}
                        </span>
                        {comp.ingredients}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#242522]/8 dark:border-[#F1EEE5]/8 pt-2 type-mono-spec text-[11px] text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                        <span>B {comp.proteinG}g · W {comp.carbsG}g · T {comp.fatG}g</span>
                        <span>Błonnik {comp.fiberG}g</span>
                      </div>
                      {onInspectIngredient && (
                        <button
                          type="button"
                          onClick={() =>
                            onInspectIngredient({
                              componentId: comp.id,
                              componentName: comp.name,
                              productId: product.id,
                            })
                          }
                          className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5] hover:opacity-70 transition-opacity"
                        >
                          <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Funkcja w diecie polowej (Wiedza)</span>
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            ))}

            <div className="border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3] dark:bg-[#171816] p-4 text-xs tabular-nums">
              <div className="font-bold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5]">
                Suma całkowita ({product.components.length} pozycji + opakowanie {product.packagingWeightG} g)
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[#5E5E56] dark:text-[#A3A39B]">
                <span>Masa brutto: <strong className="text-[#242522] dark:text-[#F1EEE5]">{liveTotals.grossWeightG} g</strong></span>
                <span>Energia: <strong className="text-[#242522] dark:text-[#F1EEE5]">{liveTotals.kcal.toLocaleString('pl-PL')} kcal</strong></span>
                <span>Białko / Węgle: <strong className="text-[#242522] dark:text-[#F1EEE5]">{liveTotals.proteinG}g / {liveTotals.carbsG}g</strong></span>
                <span>Tłuszcz / Błonnik: <strong className="text-[#242522] dark:text-[#F1EEE5]">{liveTotals.fatG}g / {liveTotals.fiberG}g</strong></span>
              </div>
            </div>
          </div>

          {/* Desktop Grouped Specification Table (md+) */}
          <div className="mt-6 hidden md:block overflow-x-auto border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E]">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#242522] text-[11px] font-semibold uppercase tracking-wider text-[#FAF8F3]">
                  <th className="p-3.5">Komponent i porcja</th>
                  <th className="p-3.5 text-right">Masa</th>
                  <th className="p-3.5 text-right">Białko</th>
                  <th className="p-3.5 text-right">Węgle</th>
                  <th className="p-3.5 text-right">Tłuszcz</th>
                  <th className="p-3.5 text-right">Błonnik</th>
                  <th className="p-3.5 text-right">Energia (kcal / kJ)</th>
                </tr>
              </thead>
              {groupedVisibleComponents.map((group) => (
                <tbody
                  key={group.category}
                  className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 text-sm border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 last:border-b-0"
                >
                  <tr className="bg-[#FAF8F3] dark:bg-[#171816]">
                    <td colSpan={7} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0"
                            style={{ backgroundColor: product.accentColor }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
                            {group.heading}
                          </span>
                          <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                            · {group.subtitle}
                          </span>
                        </div>
                        <span className="type-mono-spec text-xs font-semibold text-[#242522] dark:text-[#F1EEE5] tabular-nums">
                          {group.items.length} poz. · {group.groupWeightG} g ·{' '}
                          {group.groupKcal.toLocaleString('pl-PL')} kcal
                        </span>
                      </div>
                    </td>
                  </tr>
                  {group.items.map((comp) => (
                    <ComponentRow
                      key={comp.id}
                      comp={comp}
                      productId={product.id}
                      maxKcal={maxComponentKcal}
                      accentColor={product.accentColor}
                      fillProgress={liveTotals.progress}
                      onInspectIngredient={onInspectIngredient}
                    />
                  ))}
                </tbody>
              ))}
              <tfoot>
                <tr className="border-t border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3] dark:bg-[#171816] text-xs font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  <td className="p-3.5 uppercase">
                    Suma całkowita racji ({product.components.length} pozycji + opakowanie{' '}
                    {product.packagingWeightG} g)
                  </td>
                  <td className="p-3.5 text-right">{liveTotals.grossWeightG} g brutto</td>
                  <td className="p-3.5 text-right">{liveTotals.proteinG} g</td>
                  <td className="p-3.5 text-right">{liveTotals.carbsG} g</td>
                  <td className="p-3.5 text-right">{liveTotals.fatG} g</td>
                  <td className="p-3.5 text-right">{liveTotals.fiberG} g</td>
                  <td className="p-3.5 text-right">
                    {liveTotals.kcal.toLocaleString('pl-PL')} kcal /{' '}
                    {liveTotals.kj.toLocaleString('pl-PL')} kJ
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Illustrative Prototype Disclaimer */}
          <div className="mt-5 flex items-start gap-3 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#242522] dark:text-[#F1EEE5]" />
            <div>
              <strong className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                Dane ilustracyjne dla koncepcji prototypowej DROP 001:
              </strong>{' '}
              Wartości kaloryczne każdego komponentu zostały wyliczone na podstawie współczynników Atwatera (białko 4 kcal/g, węglowodany 4 kcal/g, tłuszcze 9 kcal/g, przelicznik 1 kcal = 4,184 kJ) i sumują się dokładnie do podanych wartości całkowitych. Dane mają charakter projektowy i nie stanowią certyfikowanego raportu z badań laboratoryjnych.
            </div>
          </div>

          {/* Collapsible Technical Data Verification Note for MILVITA LIGHT 12H */}
          {product.id === 'prod-energy' && (
            <details
              aria-label="Audyt zgodności danych żywieniowych MILVITA LIGHT 12H"
              className="group mt-5 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] text-xs"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 sm:px-5 transition-colors hover:bg-[#FAF8F3] dark:hover:bg-[#171816]/60 [&::-webkit-details-marker]:hidden">
                <div className="flex flex-wrap items-center gap-2 font-semibold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5]">
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0 text-[#B45309] dark:text-[#FBBF24]"
                    aria-hidden="true"
                  />
                  <span>Notatka weryfikacyjna partii DROP 001 · MILVITA LIGHT 12H</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="type-mono-spec text-[10px] font-semibold uppercase text-[#92400E] dark:text-[#FBBF24]">
                    WYMAGA WERYFIKACJI
                  </span>
                  <ChevronDown
                    className="h-4 w-4 text-[#5E5E56] dark:text-[#A3A39B] transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </div>
              </summary>

              <div className="grid grid-cols-1 gap-4 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 p-4 sm:p-5 lg:grid-cols-2">
                <div className="space-y-2 text-[#5E5E56] dark:text-[#A3A39B] leading-relaxed">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pozycje spójne z opisem i etykietą tylną:</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      <strong className="text-[#242522] dark:text-[#F1EEE5]">Energia całkowita:</strong>{' '}
                      2 084 kcal — 100% zgodna między sumą składników (Atwater), opisem i etykietą tylną (przelicznik kJ: tabela 8 719 kJ vs etykieta 8 726 kJ).
                    </li>
                    <li>
                      <strong className="text-[#242522] dark:text-[#F1EEE5]">Dania główne i przekąski:</strong>{' '}
                      wszystkie nazwy oraz gramatury (m.in. kurczak 420 g, owsianka 70 g, tortille 225 g) odpowiadają tylnej etykiecie.
                    </li>
                  </ul>
                </div>

                <div className="space-y-2 text-[#5E5E56] dark:text-[#A3A39B] leading-relaxed">
                  <div className="font-semibold uppercase tracking-[0.06em] text-[#92400E] dark:text-[#FBBF24]">
                    Rozbieżności (dane źródłowe zachowane bez zmian):
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5">
                    <li>
                      <strong className="text-[#242522] dark:text-[#F1EEE5]">
                        Suma węglowodanów [WYMAGA WERYFIKACJI]:
                      </strong>{' '}
                      tabela składników sumuje się do <strong>259 g</strong>, a tylna etykieta podaje <strong>268,8 g</strong> (-9,8 g).
                    </li>
                    <li>
                      <strong className="text-[#242522] dark:text-[#F1EEE5]">
                        Białko i tłuszcz [WYMAGA WERYFIKACJI]:
                      </strong>{' '}
                      tabela podaje <strong>82 g</strong> białka i <strong>80 g</strong> tłuszczu, a etykieta odpowiednio <strong>82,6 g</strong> oraz <strong>79,6 g</strong>.
                    </li>
                    <li>
                      <strong className="text-[#242522] dark:text-[#F1EEE5]">
                        Masa netto ~1,05 kg [WYMAGA WERYFIKACJI]:
                      </strong>{' '}
                      sama żywność z napojami waży <strong>1 008 g</strong> (~1,01 kg); pułap <strong>1 050 g</strong> osiąga dopiero suma żywności z <strong>42 g</strong> akcesoriów wewnętrznych (+ 42 g laminat = 1 092 g brutto).
                    </li>
                    <li>
                      <strong className="text-[#242522] dark:text-[#F1EEE5]">
                        Kolumna „w 100 g” i brakujące pola [WYMAGA WERYFIKACJI]:
                      </strong>{' '}
                      etykieta podaje <strong>174,6 kcal/100 g</strong> (tabela wylicza ~206,7 kcal/100 g przy 1 008 g) oraz makroskładniki dla ok. 524 g; w danych składników brak pól dla <strong>soli (6,7 g)</strong>, <strong>kwasów nasyconych (18,8 g)</strong>, <strong>cukrów (65,1 g)</strong>, wagi <strong>herbaty</strong> oraz rozbieżny jest status alergenu <strong>mleko</strong>.
                    </li>
                  </ul>
                </div>
              </div>
            </details>
          )}
        </section>

        {/* User Reviews & Star Ratings per Ration */}
        <RationReviews product={product} />

        {/* Other rations cross-link */}
        <section className="mt-16 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-10">
          <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
            Pozostałe linie w kolekcji
          </p>
          <div
            className={`mt-4 grid grid-cols-1 gap-4 ${
              otherRations.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
            }`}
          >
            {otherRations.map((other) => {
              const otherNut = computeRationNutrition(other);
              const otherMedia = getEditorialProductMedia(other.id);
              return (
                <button
                  key={other.id}
                  type="button"
                  onClick={() => {
                    onSelectProduct(other.slug);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex items-center gap-4 border border-[#242522]/12 dark:border-[#F1EEE5]/14 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5 text-left transition-colors hover:border-[#242522] dark:hover:border-[#F1EEE5]"
                >
                  <img
                    src={other.outdoorImage}
                    alt={other.outdoorAlt}
                    referrerPolicy="no-referrer"
                    className={`h-16 w-20 shrink-0 ${
                      other.imageFit === 'contain'
                        ? 'bg-[#FAF8F3] dark:bg-[#F1EEE5]/95 object-contain p-1'
                        : 'object-cover'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
                      <span
                        className="inline-block h-2 w-2 shrink-0"
                        style={{ backgroundColor: other.accentColor }}
                        aria-hidden="true"
                      />
                      <span>{otherMedia.lineCode}</span>
                    </div>
                    <div className="font-condensed mt-0.5 text-lg font-medium text-[#242522] dark:text-[#F1EEE5] truncate">
                      {other.name}
                    </div>
                    <div className="text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                      {otherNut.kcal.toLocaleString('pl-PL')} kcal · {other.pricePln} PLN
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {showPrintLabel && (
        <RationPrintLabel
          product={product}
          nutrition={nutrition}
          onClose={() => setShowPrintLabel(false)}
        />
      )}

      <ProductGalleryLightbox
        isOpen={lightboxState !== null}
        items={lightboxState?.items ?? []}
        activeIndex={lightboxState?.index ?? 0}
        onChangeIndex={(nextIndex) =>
          setLightboxState((prev) => (prev ? { ...prev, index: nextIndex } : null))
        }
        onClose={() => setLightboxState(null)}
      />
    </div>
  );
}

function ComponentRow({
  comp,
  productId,
  maxKcal,
  accentColor,
  fillProgress,
  onInspectIngredient,
}: {
  comp: RationComponent & { kcal: number; kj: number };
  productId: string;
  maxKcal: number;
  accentColor: string;
  fillProgress: number;
  onInspectIngredient?: (payload: {
    componentId?: string;
    componentName: string;
    productId?: string;
  }) => void;
}) {
  const animatedKcal = Math.round(comp.kcal * fillProgress);
  const animatedKj = Math.round(comp.kj * fillProgress);
  const energySharePct =
    comp.kcal > 0 ? Math.max(4, Math.round((comp.kcal / maxKcal) * 100)) : 0;

  return (
    <tr
      data-component-row
      className="align-top hover:bg-[#FAF8F3]/75 dark:hover:bg-[#171816]/45"
    >
      <td className="p-3.5 max-w-md">
        <div className="flex flex-wrap items-baseline gap-2">
          {onInspectIngredient ? (
            <button
              type="button"
              onClick={() =>
                onInspectIngredient({
                  componentId: comp.id,
                  componentName: comp.name,
                  productId,
                })
              }
              title={`Otwórz „${comp.name}” w słowniku składników (Wiedza)`}
              className="group/comp inline-flex items-center gap-1.5 text-left font-medium text-[#242522] dark:text-[#F1EEE5] underline decoration-[#242522]/30 dark:decoration-[#F1EEE5]/30 underline-offset-4 hover:decoration-[#242522] dark:hover:decoration-[#F1EEE5] transition-colors"
            >
              <span>{comp.name}</span>
              <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover/comp:opacity-100" aria-hidden="true" />
            </button>
          ) : (
            <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
              {comp.name}
            </span>
          )}
          <span className="type-mono-spec text-[11px] uppercase text-[#5E5E56] dark:text-[#A3A39B]">
            {comp.category} · {comp.portionLabel}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
          <span className="font-semibold uppercase text-[10px] text-[#242522]/75 dark:text-[#F1EEE5]/75">
            Skład:{' '}
          </span>
          {comp.ingredients}
        </p>
        <p className="mt-1 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
          Przygotowanie: {comp.preparation}
        </p>
      </td>
      <td className="p-3.5 text-right type-mono-spec text-xs whitespace-nowrap text-[#242522] dark:text-[#F1EEE5]">
        {comp.weightG} g
      </td>
      <td className="p-3.5 text-right type-mono-spec text-xs whitespace-nowrap text-[#242522] dark:text-[#F1EEE5]">
        {Math.round(comp.proteinG * fillProgress)} g
      </td>
      <td className="p-3.5 text-right type-mono-spec text-xs whitespace-nowrap text-[#242522] dark:text-[#F1EEE5]">
        {Math.round(comp.carbsG * fillProgress)} g
      </td>
      <td className="p-3.5 text-right type-mono-spec text-xs whitespace-nowrap text-[#242522] dark:text-[#F1EEE5]">
        {Math.round(comp.fatG * fillProgress)} g
      </td>
      <td className="p-3.5 text-right type-mono-spec text-xs whitespace-nowrap text-[#242522] dark:text-[#F1EEE5]">
        {Math.round(comp.fiberG * fillProgress)} g
      </td>
      <td className="p-3.5 text-right type-mono-spec text-xs font-semibold whitespace-nowrap text-[#242522] dark:text-[#F1EEE5]">
        <div>{animatedKcal.toLocaleString('pl-PL')} kcal</div>
        <span className="block text-[11px] font-normal text-[#5E5E56] dark:text-[#A3A39B]">
          {animatedKj.toLocaleString('pl-PL')} kJ
        </span>
        {energySharePct > 0 && (
          <div className="mt-1.5 ml-auto h-[3px] w-20 overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
            <div
              data-comp-fill
              className="h-full"
              style={{
                width: `${energySharePct}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        )}
      </td>
    </tr>
  );
}
