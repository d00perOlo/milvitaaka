import { useState } from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import { ArrowLeftRight, Bookmark, Check } from 'lucide-react';
import {
  computeRationNutrition,
  MAX_COMPARISON_RATIONS,
  RationProduct,
} from '../data/rations';
import { getEditorialProductMedia } from '../data/editorialMedia';
import { formatAllergenList } from './AllergenFilter';
import { EnergyDensityMreGauge } from './EnergyDensityMreGauge';
import { useFlyToCart } from './FlyToCartLayer';
import { NutritionCardBadges } from './NutritionHighlights';

export interface ProductCardProps {
  product: RationProduct;
  index?: number;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct) => void;
  onInspectIngredient?: (payload: {
    componentId?: string;
    componentName: string;
    productId?: string;
  }) => void;
  isCompared?: boolean;
  canAddCompare?: boolean;
  onToggleCompare?: (productId: string) => void;
  isSavedToKit?: boolean;
  onToggleSaveToKit?: (productId: string) => void;
}

type CardPhotoMode = 'pack' | 'contents' | 'label';

const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

const cardContainerVariants: Variants = {
  hidden: {},
  visible: (cardIndex: number = 0) => ({
    transition: {
      delayChildren: Math.min(cardIndex, 5) * 0.04,
      staggerChildren: 0.045,
    },
  }),
};

const slideInUpVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 12,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.38,
      ease: EASE_EDITORIAL,
    },
  },
};

export function ProductCard({
  product,
  index = 0,
  onSelectProduct,
  onAddToCart,
  onInspectIngredient,
  isCompared = false,
  canAddCompare = true,
  onToggleCompare,
  isSavedToKit = false,
  onToggleSaveToKit,
}: ProductCardProps) {
  const [selectedMode, setSelectedMode] = useState<CardPhotoMode>('pack');
  const [isHovered, setIsHovered] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const { triggerFlyToCart } = useFlyToCart();
  const nutrition = computeRationNutrition(product);
  const editorial = getEditorialProductMedia(product.id);

  // Hover subtly previews ingredients/contents photography unless user locked a specific view
  const effectiveMode: CardPhotoMode =
    selectedMode === 'pack' && isHovered ? 'contents' : selectedMode;

  const activePhoto =
    effectiveMode === 'pack'
      ? {
          src: product.outdoorImage,
          alt: product.outdoorAlt,
          isContain: product.imageFit === 'contain',
        }
      : effectiveMode === 'contents'
        ? {
            src: editorial.contentsImage,
            alt: editorial.contentsAlt,
            isContain: false,
          }
        : {
            src: product.closeupImage,
            alt: product.closeupAlt,
            isContain: (product.closeupFit ?? product.imageFit) === 'contain',
          };

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    triggerFlyToCart({
      sourceElement: e.currentTarget,
      accentColor: product.accentColor,
      quantity: 1,
    });
    onAddToCart(product);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1200);
  };

  const itemMotionProps = prefersReducedMotion ? {} : { variants: slideInUpVariants };

  return (
    <motion.article
      custom={index}
      variants={prefersReducedMotion ? undefined : cardContainerVariants}
      initial={prefersReducedMotion ? false : 'hidden'}
      whileInView={prefersReducedMotion ? undefined : 'visible'}
      viewport={{ once: true, amount: 0.12 }}
      className="group flex h-full flex-col border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#242522]/28 dark:hover:border-[#F1EEE5]/28"
    >
      {/* Large Editorial 5:4 Visual Stage */}
      <motion.div
        {...itemMotionProps}
        onClick={() => onSelectProduct(product.slug)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectProduct(product.slug);
          }
        }}
        aria-label={`Otwórz szczegóły produktu ${product.name}`}
        className={`relative aspect-[5/4] w-full overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] ${
          activePhoto.isContain
            ? 'bg-[#FAF8F3] dark:bg-[#F1EEE5]/95'
            : 'bg-[#FAF8F3] dark:bg-[#171816]'
        }`}
      >
        <img
          src={activePhoto.src}
          alt={activePhoto.alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`h-full w-full transition-transform duration-500 ease-out ${
            activePhoto.isContain
              ? 'object-contain p-5 sm:p-6 group-hover:scale-[1.02]'
              : 'object-cover group-hover:scale-[1.03]'
          }`}
        />

        {/* Quiet Top-Left Line Mark */}
        <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 sm:gap-2 border border-[#242522]/12 bg-[#FAF8F3]/95 px-2 sm:px-2.5 py-1 text-[#242522] backdrop-blur-xs">
          <span
            className="inline-block h-2.5 w-2.5 shrink-0"
            style={{ backgroundColor: product.accentColor }}
            aria-hidden="true"
          />
          <span className="font-condensed text-xs font-semibold tracking-[0.12em] uppercase whitespace-nowrap">
            {editorial.lineCode}
          </span>
          <span className="text-[11px] text-[#5E5E56] tabular-nums" aria-hidden="true">
            ·
          </span>
          <span className="type-mono-spec text-[11px] text-[#5E5E56] tabular-nums whitespace-nowrap">
            {product.durationHours}H
          </span>
        </div>

        {/* Save to Kit Action */}
        {onToggleSaveToKit && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSaveToKit(product.id);
            }}
            aria-pressed={isSavedToKit}
            aria-label={
              isSavedToKit
                ? `Usuń ${product.name} z My Kit`
                : `Zapisz ${product.name} w My Kit`
            }
            className={`absolute top-3 right-3 inline-flex min-h-[30px] sm:min-h-[32px] items-center gap-1.5 border px-2 sm:px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors backdrop-blur-xs ${
              isSavedToKit
                ? 'border-[#242522] bg-[#242522] text-[#FAF8F3]'
                : 'border-[#242522]/20 bg-[#FAF8F3]/95 text-[#242522] hover:border-[#242522] hover:bg-[#FFFFFF]'
            }`}
          >
            <Bookmark
              className={`h-3 w-3 shrink-0 ${isSavedToKit ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">{isSavedToKit ? 'W My Kit' : 'Zapisz w My Kit'}</span>
          </button>
        )}

        {/* Calm Editorial Angle Selector */}
        <div
          role="group"
          aria-label={`Widok zdjęcia ${product.name}`}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 right-3 z-10 inline-flex border border-[#242522]/15 bg-[#FAF8F3]/95 backdrop-blur-xs"
        >
          {(
            [
              { id: 'pack', label: 'Pakiet' },
              { id: 'contents', label: 'Składniki' },
              { id: 'label', label: 'Etykieta' },
            ] as const
          ).map((mode, idx) => {
            const isActive = effectiveMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedMode(mode.id);
                }}
                aria-pressed={selectedMode === mode.id}
                className={`min-h-[30px] px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] uppercase transition-colors whitespace-nowrap ${
                  idx > 0 ? 'border-l border-[#242522]/12' : ''
                } ${
                  isActive
                    ? 'bg-[#242522] text-[#FAF8F3]'
                    : 'text-[#5E5E56] hover:text-[#242522]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Subtle Line Color Accent Hairline */}
      <div
        className="h-[2px] w-full shrink-0"
        style={{ backgroundColor: product.accentColor }}
        aria-hidden="true"
      />

      {/* Clean Editorial Body */}
      <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
        <div>
          <motion.div
            {...itemMotionProps}
            className="flex items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]"
          >
            <span className="truncate font-medium">{editorial.lineDescriptor}</span>
            <span className="whitespace-nowrap shrink-0">{editorial.dietaryBadge}</span>
          </motion.div>

          <motion.h3
            {...itemMotionProps}
            className="type-display-card mt-2.5 text-[#242522] dark:text-[#F1EEE5]"
          >
            <button
              type="button"
              onClick={() => onSelectProduct(product.slug)}
              className="text-left hover:opacity-75 transition-opacity focus-visible:outline-none focus-visible:underline"
            >
              {product.name}
            </button>
          </motion.h3>

          <motion.p
            {...itemMotionProps}
            className="mt-2.5 text-sm leading-relaxed text-[#5E5E56] dark:text-[#A3A39B] line-clamp-2"
          >
            {product.summary}
          </motion.p>

          {/* Minimalist Data-Driven Nutrition Highlight Badges */}
          <motion.div {...itemMotionProps}>
            <NutritionCardBadges product={product} nutrition={nutrition} />
          </motion.div>

          {/* Editorial Nutritional Hairline Table */}
          <motion.dl
            {...itemMotionProps}
            className="mt-5 grid grid-cols-3 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 py-3.5 text-xs tabular-nums"
          >
            <div className="pr-2">
              <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">Energia</dt>
              <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {nutrition.kcal.toLocaleString('pl-PL')} kcal
              </dd>
            </div>
            <div className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 px-2.5">
              <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">Masa netto</dt>
              <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {(nutrition.netFoodWeightG / 1000).toFixed(2)} kg
              </dd>
            </div>
            <div className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 pl-2.5">
              <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">Porcje</dt>
              <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {product.portionsCount} szt.
              </dd>
            </div>
          </motion.dl>

          <motion.p
            {...itemMotionProps}
            className="mt-2.5 text-[11px] leading-snug text-[#5E5E56] dark:text-[#A3A39B]"
          >
            <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">Alergeny:</span>{' '}
            {product.allergens.length > 0
              ? formatAllergenList(product.allergens)
              : 'brak zadeklarowanych'}
          </motion.p>

          <motion.div {...itemMotionProps}>
            <EnergyDensityMreGauge product={product} nutrition={nutrition} compact />
          </motion.div>

          {onInspectIngredient && (
            <motion.div
              {...itemMotionProps}
              className="mt-3.5 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3.5"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#5E5E56] dark:text-[#A3A39B]">
                Kluczowe składniki · Słownik Wiedza:
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
                {product.components.slice(0, 4).map((comp, idx) => (
                  <span key={comp.id} className="inline-flex items-center gap-1.5">
                    {idx > 0 && (
                      <span
                        className="text-[#5E5E56]/50 dark:text-[#A3A39B]/50"
                        aria-hidden="true"
                      >
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectIngredient({
                          componentId: comp.id,
                          componentName: comp.name,
                          productId: product.id,
                        });
                      }}
                      className="text-left font-medium text-[#242522] dark:text-[#F1EEE5] underline decoration-[#242522]/30 dark:decoration-[#F1EEE5]/30 underline-offset-3 hover:decoration-[#242522] dark:hover:decoration-[#F1EEE5] transition-colors"
                    >
                      {comp.name}
                    </button>
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </div>

        <div>
          <motion.div
            {...itemMotionProps}
            className="mt-5 flex flex-wrap items-end justify-between gap-2.5 sm:gap-3 pt-1"
          >
            <div className="min-w-0">
              <span className="block text-lg font-semibold tabular-nums leading-tight text-[#242522] dark:text-[#F1EEE5]">
                {product.pricePln} PLN
              </span>
              {nutrition.netFoodWeightG > 0 && (
                <span
                  className="mt-0.5 block text-[11px] tabular-nums text-[#5E5E56] dark:text-[#A3A39B]"
                  aria-label={`Cena jednostkowa: ${((product.pricePln / nutrition.netFoodWeightG) * 100).toFixed(2).replace('.', ',')} złotych za 100 gramów netto`}
                >
                  {new Intl.NumberFormat('pl-PL', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }).format((product.pricePln / nutrition.netFoodWeightG) * 100)}{' '}
                  PLN / 100 g
                </span>
              )}
              <span
                className={`mt-1 block text-[11px] font-medium tabular-nums ${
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
                    ? `Ostatnie ${product.stockQuantity} szt.`
                    : `Dostępne: ${product.stockQuantity} szt.`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onToggleCompare && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCompare(product.id);
                  }}
                  disabled={!isCompared && !canAddCompare}
                  aria-pressed={isCompared}
                  aria-label={
                    !isCompared && !canAddCompare
                      ? `Limit ${MAX_COMPARISON_RATIONS} racji w porównaniu`
                      : isCompared
                        ? `Usuń ${product.name} z porównania`
                        : `Dodaj ${product.name} do porównania`
                  }
                  title={
                    !isCompared && !canAddCompare
                      ? `Limit ${MAX_COMPARISON_RATIONS} racji w porównaniu`
                      : isCompared
                        ? 'W porównaniu · kliknij, aby usunąć'
                        : 'Dodaj do porównania'
                  }
                  className={`inline-flex h-[40px] w-[38px] sm:w-[40px] items-center justify-center border transition-colors shrink-0 ${
                    isCompared
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522]/10 dark:bg-[#F1EEE5]/15 text-[#242522] dark:text-[#F1EEE5]'
                      : canAddCompare
                        ? 'border-[#242522]/20 dark:border-[#F1EEE5]/20 text-[#5E5E56] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                        : 'border-[#242522]/10 dark:border-[#F1EEE5]/10 text-[#5E5E56]/45 dark:text-[#A3A39B]/40 cursor-not-allowed'
                  }`}
                >
                  {isCompared ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectProduct(product.slug)}
                className="min-h-[40px] px-2.5 sm:px-3.5 py-2 border border-[#242522]/20 dark:border-[#F1EEE5]/20 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
              >
                Szczegóły
              </button>
              <button
                type="button"
                onClick={handleAdd}
                className={`min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 ${
                  addedFeedback
                    ? 'bg-[#5E5E56] text-[#FFFFFF]'
                    : 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816] hover:opacity-85'
                }`}
              >
                {addedFeedback
                  ? 'Dodano'
                  : product.stockQuantity <= 0
                    ? 'Sprawdź wariant'
                    : 'Do koszyka'}
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.article>
  );
}
