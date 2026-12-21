import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import {
  AllergenCode,
  computeRationNutrition,
  isComparableRation,
  MAX_COMPARISON_RATIONS,
  RATION_PRODUCTS,
  RationProduct,
} from '../data/rations';
import {
  AllergenExclusionFilter,
  computeAllergenExclusionCounts,
  formatAllergenList,
  hasExcludedAllergen,
  toggleAllergenSelection,
} from './AllergenFilter';
import { ProductCard } from './ProductCard';
import {
  getRationDietType,
  RationDietFilter,
  RationDietFilterValue,
} from './RationDietFilter';
import { RevealGridItem, RevealHeading } from './Reveal';

interface ShopViewProps {
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct) => void;
  onInspectIngredient?: (payload: {
    componentId?: string;
    componentName: string;
    productId?: string;
  }) => void;
  onOpenBuilder?: () => void;
  dietFilter?: RationDietFilterValue;
  onDietFilterChange?: (next: RationDietFilterValue) => void;
  excludedAllergens?: AllergenCode[];
  onExcludedAllergensChange?: (next: AllergenCode[]) => void;
  comparedIds?: string[];
  onToggleCompare?: (productId: string) => void;
  onOpenCompare?: () => void;
  savedKitIds?: string[];
  onToggleSaveToKit?: (productId: string) => void;
}

export function ShopView({
  onSelectProduct,
  onAddToCart,
  onInspectIngredient,
  onOpenBuilder,
  dietFilter: controlledDietFilter,
  onDietFilterChange,
  excludedAllergens: controlledExcludedAllergens,
  onExcludedAllergensChange,
  comparedIds = [],
  onToggleCompare,
  onOpenCompare,
  savedKitIds = [],
  onToggleSaveToKit,
}: ShopViewProps) {
  const [lineFilter, setLineFilter] = useState<string>('Wszystkie');
  const [localDietFilter, setLocalDietFilter] = useState<RationDietFilterValue>('all');
  const dietFilter = controlledDietFilter ?? localDietFilter;
  const setDietFilter = (next: RationDietFilterValue) => {
    setLocalDietFilter(next);
    onDietFilterChange?.(next);
  };
  const [localExcludedAllergens, setLocalExcludedAllergens] = useState<AllergenCode[]>([]);
  const excludedAllergens = controlledExcludedAllergens ?? localExcludedAllergens;
  const setExcludedAllergens = (next: AllergenCode[]) => {
    setLocalExcludedAllergens(next);
    onExcludedAllergensChange?.(next);
  };
  const [durationFilter, setDurationFilter] = useState<string>('Wszystkie');
  const [sortBy, setSortBy] = useState<'default' | 'kcal-desc' | 'price-asc' | 'weight-asc'>('default');

  const lines = [
    { value: 'Wszystkie', label: 'Wszystkie linie', accentColor: null },
    { value: 'MILVITA LIGHT 12H', label: 'LIGHT 12H', accentColor: '#14B8A6' },
    { value: 'MILVITA CORE 24H', label: 'CORE 24H', accentColor: '#FF6B00' },
    { value: 'MILVITA VEGE', label: 'VEGE', accentColor: '#B6FF00' },
  ] as const;
  const durations = [
    { key: 'Wszystkie', label: 'Wszystkie czasy' },
    { key: '12', label: '12H' },
    { key: '24', label: '24H' },
  ];

  const baseMatchedProducts = useMemo(() => {
    return RATION_PRODUCTS.filter((p) => {
      if (lineFilter !== 'Wszystkie' && p.brandLine !== lineFilter) {
        return false;
      }
      if (durationFilter === '12' && p.durationHours !== 12) return false;
      if (durationFilter === '24' && p.durationHours !== 24) return false;
      return true;
    });
  }, [lineFilter, durationFilter]);

  const allergenFilteredPool = useMemo(
    () =>
      baseMatchedProducts.filter(
        (p) => !hasExcludedAllergen(p.allergens, excludedAllergens)
      ),
    [baseMatchedProducts, excludedAllergens]
  );

  const dietCounts = useMemo(() => {
    const meatBased = allergenFilteredPool.filter(
      (p) => getRationDietType(p) === 'meat-based'
    ).length;
    const plantBased = allergenFilteredPool.filter(
      (p) => getRationDietType(p) === 'plant-based'
    ).length;
    return {
      all: allergenFilteredPool.length,
      meatBased,
      plantBased,
    };
  }, [allergenFilteredPool]);

  const dietFilteredPool = useMemo(
    () =>
      dietFilter === 'all'
        ? baseMatchedProducts
        : baseMatchedProducts.filter((p) => getRationDietType(p) === dietFilter),
    [baseMatchedProducts, dietFilter]
  );

  const allergenCounts = useMemo(
    () =>
      computeAllergenExclusionCounts(
        dietFilteredPool,
        (product) => product.allergens,
        excludedAllergens
      ),
    [dietFilteredPool, excludedAllergens]
  );

  const filteredProducts = useMemo(() => {
    const base =
      dietFilter === 'all'
        ? allergenFilteredPool
        : allergenFilteredPool.filter((p) => getRationDietType(p) === dietFilter);

    if (sortBy === 'default') return base;

    return [...base].sort((a, b) => {
      const nutA = computeRationNutrition(a);
      const nutB = computeRationNutrition(b);
      if (sortBy === 'kcal-desc') return nutB.kcal - nutA.kcal;
      if (sortBy === 'price-asc') return a.pricePln - b.pricePln;
      if (sortBy === 'weight-asc') return nutA.netFoodWeightG - nutB.netFoodWeightG;
      return 0;
    });
  }, [allergenFilteredPool, dietFilter, sortBy]);

  const hasActiveFilters =
    lineFilter !== 'Wszystkie' ||
    dietFilter !== 'all' ||
    excludedAllergens.length > 0 ||
    durationFilter !== 'Wszystkie' ||
    sortBy !== 'default';

  const handleResetAllFilters = () => {
    setLineFilter('Wszystkie');
    setDietFilter('all');
    setExcludedAllergens([]);
    setDurationFilter('Wszystkie');
    setSortBy('default');
  };

  const handleToggleAllergen = (code: AllergenCode) => {
    setExcludedAllergens(toggleAllergenSelection(excludedAllergens, code));
  };

  const activeSummaryParts: string[] = [];
  if (dietFilter === 'meat-based') activeSummaryParts.push('Dieta: mięsna');
  if (dietFilter === 'plant-based') activeSummaryParts.push('Dieta: roślinna');
  if (excludedAllergens.length > 0) {
    activeSummaryParts.push(`Wykluczone alergeny: ${formatAllergenList(excludedAllergens)}`);
  }
  if (durationFilter !== 'Wszystkie') {
    activeSummaryParts.push(`Czas: ${durationFilter}H`);
  }

  return (
    <div className="min-h-[70vh] bg-[#FAF8F3] dark:bg-[#171816] py-14 sm:py-20 transition-colors duration-200">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <RevealHeading>
          <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-8">
            <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
              Katalog MILVITA · Kolekcja DROP 001
            </p>
            <div className="mt-2.5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <h1 className="type-display-section text-[#242522] dark:text-[#F1EEE5]">
                  Racje zaprojektowane jak pełnowartościowa kuchnia wyprawowa
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {onOpenCompare && (
                  <button
                    type="button"
                    onClick={onOpenCompare}
                    className="inline-flex min-h-[38px] items-center gap-2 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0 tabular-nums"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Porównywarka ({comparedIds.length}/{MAX_COMPARISON_RATIONS})
                  </button>
                )}
                <p className="text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                  Wyświetlono: {filteredProducts.length} z {RATION_PRODUCTS.length} pozycji
                </p>
              </div>
            </div>
          </div>
        </RevealHeading>

        {onOpenBuilder && (
          <div className="mt-6 flex flex-col gap-4 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.15em] text-[#5E5E56] dark:text-[#A3A39B]">
                CUSTOM LAB · KOMPONOWANIE RACJI
              </p>
              <h2 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                Potrzebujesz własnej kombinacji dań na 12H, 24H lub 48H?
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                Skonfiguruj indywidualną rację z pojedynczych dań retortowych, przekąsek i elektrolitów z podglądem kalorii, makro, alergenów i ceny na żywo.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenBuilder}
              className="w-full sm:w-auto min-h-[42px] shrink-0 bg-[#242522] dark:bg-[#F1EEE5] px-5 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.12em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-90 transition-opacity whitespace-normal sm:whitespace-nowrap"
            >
              Skomponuj własną rację
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="mt-7 space-y-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {lines.map((line) => {
                const isSelected = lineFilter === line.value;
                return (
                  <button
                    key={line.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setLineFilter(line.value)}
                    className={`inline-flex min-h-[38px] items-center gap-2 px-3.5 py-1.5 text-xs font-medium tracking-wide border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                        : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                    }`}
                  >
                    {line.accentColor && (
                      <span
                        className="inline-block h-2 w-2 shrink-0"
                        style={{ backgroundColor: line.accentColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{line.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Czas wsparcia racji">
                {durations.map((dur) => (
                  <button
                    key={dur.key}
                    type="button"
                    aria-pressed={durationFilter === dur.key}
                    onClick={() => setDurationFilter(dur.key)}
                    className={`min-h-[36px] px-3 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      durationFilter === dur.key
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'border-transparent bg-[#FFFFFF] dark:bg-[#1F211E] text-[#77776F] dark:text-[#A3A39B] hover:border-[#242522]/25 dark:hover:border-[#F1EEE5]/25 hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                    }`}
                  >
                    {dur.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
                <span className="sr-only">Sortowanie</span>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'default' | 'kcal-desc' | 'price-asc' | 'weight-asc')
                  }
                  className="min-h-[38px] border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-1.5 text-xs text-[#242522] dark:text-[#F1EEE5] focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                >
                  <option value="default">Kolejność Drop 001</option>
                  <option value="kcal-desc">Najwyższa kaloryczność (kcal)</option>
                  <option value="price-asc">Cena: od najniższej</option>
                  <option value="weight-asc">Masa netto: od najlżejszej</option>
                </select>
              </label>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-4">
            <RationDietFilter
              value={dietFilter}
              onChange={setDietFilter}
              counts={dietCounts}
            />
            <AllergenExclusionFilter
              excludedAllergens={excludedAllergens}
              onToggle={handleToggleAllergen}
              onClear={() => setExcludedAllergens([])}
              counts={allergenCounts}
              ariaLabel="Wyklucz alergeny z katalogu racji"
            />
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
              <p className="tabular-nums">
                {activeSummaryParts.length > 0
                  ? activeSummaryParts.join(' · ')
                  : 'Aktywne filtry katalogu'}
              </p>
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="text-xs font-medium text-[#5E5E56] dark:text-[#A3A39B] underline underline-offset-4 hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
              >
                Resetuj wszystkie filtry
              </button>
            </div>
          )}
        </div>

        {/* Product Grid */}
        {filteredProducts.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product, index) => (
              <RevealGridItem key={product.id} index={index}>
                <ProductCard
                  product={product}
                  index={index}
                  onSelectProduct={onSelectProduct}
                  onAddToCart={onAddToCart}
                  onInspectIngredient={onInspectIngredient}
                  isCompared={comparedIds.includes(product.id)}
                  canAddCompare={comparedIds.length < MAX_COMPARISON_RATIONS}
                  onToggleCompare={
                    onToggleCompare && isComparableRation(product.id)
                      ? onToggleCompare
                      : undefined
                  }
                  isSavedToKit={savedKitIds.includes(product.id)}
                  onToggleSaveToKit={onToggleSaveToKit}
                />
              </RevealGridItem>
            ))}
          </div>
        ) : (
          <div className="mt-12 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-8 sm:p-10 text-center">
            <p className="type-display-card text-[#242522] dark:text-[#F1EEE5]">
              Brak gotowych racji spełniających wybrane filtry.
            </p>
            {excludedAllergens.length > 0 && (
              <p className="mx-auto mt-2.5 max-w-xl text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                Gotowe pakiety z kolekcji DROP 001 nie spełniają jednoczesnego wykluczenia:{' '}
                <strong className="text-[#242522] dark:text-[#F1EEE5]">
                  {formatAllergenList(excludedAllergens)}
                </strong>
                . Możesz zmienić filtry lub złożyć własną rację w konfiguratorze wyłącznie ze składników bez tych alergenów.
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="min-h-[40px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-transparent px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
              >
                Resetuj filtry
              </button>
              {onOpenBuilder && excludedAllergens.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenBuilder}
                  className="min-h-[40px] bg-[#242522] dark:bg-[#F1EEE5] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
                >
                  Skomponuj rację bez tych alergenów
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
