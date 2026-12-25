import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AlertTriangle, Bookmark, FileDown, ShoppingBag, Trash2 } from 'lucide-react';
import {
  computeRationNutrition,
  isComparableRation,
  MAX_COMPARISON_RATIONS,
  RationProduct,
} from '../data/rations';
import {
  buildKitEnergySuggestions,
  KitEnergySuggestion,
} from '../utils/kitEnergySuggestions';
import { exportKitSummaryPdf } from '../utils/kitPdfExport';
import { BreadcrumbNavigation } from './BreadcrumbNavigation';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import { KitEnergyBudgetChart } from './KitEnergyBudgetChart';
import {
  ACTIVITY_LEVELS,
  ActivityLevelId,
  KitEnergyRequirementCalculator,
} from './KitEnergyRequirementCalculator';
import { KitNutritionSummaryCard } from './KitNutritionSummaryCard';
import { KitPackVolumeWeightMreCalculator } from './KitPackVolumeWeightMreCalculator';
import { KitSmartSubstitutions } from './KitSmartSubstitutions';
import { KitWeightCalculator } from './KitWeightCalculator';
import { ProductCard } from './ProductCard';
import { RationDietFilterValue } from './RationDietFilter';
import { RevealGridItem, RevealHeading } from './Reveal';

interface MyKitViewProps {
  savedProducts: RationProduct[];
  comparedIds: string[];
  dietFilter?: RationDietFilterValue;
  onDietFilterChange?: (next: RationDietFilterValue) => void;
  onBackHome: () => void;
  onExploreShop: () => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct) => void;
  onInspectIngredient?: (payload: {
    componentId?: string;
    componentName: string;
    productId?: string;
  }) => void;
  onAddKitToCart: (entries: { product: RationProduct; quantity: number }[]) => void;
  onToggleSaveToKit: (productId: string) => void;
  onAddProductToKit?: (productId: string) => void;
  onSwapProductInKit?: (fromProductId: string, toProductId: string) => void;
  onClearKit: () => void;
  onToggleCompare: (productId: string) => void;
}

const MIN_RECOMMENDED_KIT_KCAL = 2000;

export function MyKitView({
  savedProducts,
  comparedIds,
  dietFilter: controlledDietFilter,
  onDietFilterChange,
  onBackHome,
  onExploreShop,
  onSelectProduct,
  onAddToCart,
  onInspectIngredient,
  onAddKitToCart,
  onToggleSaveToKit,
  onAddProductToKit,
  onSwapProductInKit,
  onClearKit,
  onToggleCompare,
}: MyKitViewProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [baseGearKg, setBaseGearKg] = useState<number>(0);
  const [localDietFilter, setLocalDietFilter] = useState<RationDietFilterValue>('all');
  const [activityId, setActivityId] = useState<ActivityLevelId>('medium');
  const [durationDays, setDurationDays] = useState<number>(1);
  const [recentlyAddedIds, setRecentlyAddedIds] = useState<string[]>([]);
  const seenProductIdsRef = useRef<Set<string>>(
    new Set(savedProducts.map((product) => product.id))
  );
  const highlightTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timerId of highlightTimersRef.current) {
        window.clearTimeout(timerId);
      }
      highlightTimersRef.current = [];
    };
  }, []);

  const dietFilter = controlledDietFilter ?? localDietFilter;
  const handleDietFilterChange = (next: RationDietFilterValue) => {
    setLocalDietFilter(next);
    onDietFilterChange?.(next);
  };

  useEffect(() => {
    setQuantities((prev) => {
      const next: Record<string, number> = {};
      for (const product of savedProducts) {
        next[product.id] = prev[product.id] ?? 1;
      }
      return next;
    });

    const currentIds = new Set(savedProducts.map((product) => product.id));
    const newlyAdded = savedProducts
      .map((product) => product.id)
      .filter((id) => !seenProductIdsRef.current.has(id));

    seenProductIdsRef.current = currentIds;

    if (newlyAdded.length > 0) {
      setRecentlyAddedIds((prev) => Array.from(new Set([...prev, ...newlyAdded])));
      const timerId = window.setTimeout(() => {
        setRecentlyAddedIds((prev) => prev.filter((id) => !newlyAdded.includes(id)));
        highlightTimersRef.current = highlightTimersRef.current.filter((id) => id !== timerId);
      }, 2200);
      highlightTimersRef.current.push(timerId);
    }
  }, [savedProducts]);

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setQuantities((prev) => {
      const current = prev[productId] ?? 1;
      const nextQty = Math.max(0, Math.min(12, current + delta));
      return { ...prev, [productId]: nextQty };
    });
  };

  const handleResetCalculator = () => {
    const resetMap: Record<string, number> = {};
    for (const product of savedProducts) {
      resetMap[product.id] = 1;
    }
    setQuantities(resetMap);
    setBaseGearKg(0);
  };

  const totals = useMemo(() => {
    return savedProducts.reduce(
      (acc, product) => {
        const qty = Math.max(0, quantities[product.id] ?? 1);
        const nut = computeRationNutrition(product);
        return {
          units: acc.units + qty,
          kcal: acc.kcal + nut.kcal * qty,
          netWeightG: acc.netWeightG + nut.netFoodWeightG * qty,
          grossWeightG: acc.grossWeightG + nut.grossWeightG * qty,
          hours: acc.hours + product.durationHours * qty,
          pricePln: acc.pricePln + product.pricePln * qty,
        };
      },
      {
        units: 0,
        kcal: 0,
        netWeightG: 0,
        grossWeightG: 0,
        hours: 0,
        pricePln: 0,
      }
    );
  }, [savedProducts, quantities]);

  const activeActivityLevel =
    ACTIVITY_LEVELS.find((lvl) => lvl.id === activityId) ?? ACTIVITY_LEVELS[1];
  const expeditionTargetKcal = Math.round(activeActivityLevel.kcalPerDay * durationDays);
  const effectiveEnergyTargetKcal =
    totals.kcal < MIN_RECOMMENDED_KIT_KCAL && expeditionTargetKcal < MIN_RECOMMENDED_KIT_KCAL
      ? MIN_RECOMMENDED_KIT_KCAL
      : expeditionTargetKcal;
  const activeEnergyDeficitKcal = Math.max(0, effectiveEnergyTargetKcal - totals.kcal);

  const suggestionPlan = useMemo(
    () =>
      buildKitEnergySuggestions({
        savedProducts,
        quantities,
        deficitKcal: activeEnergyDeficitKcal,
        targetKcal: effectiveEnergyTargetKcal,
        kitKcal: totals.kcal,
        dietFilter,
      }),
    [
      savedProducts,
      quantities,
      activeEnergyDeficitKcal,
      effectiveEnergyTargetKcal,
      totals.kcal,
      dietFilter,
    ]
  );

  const handleApplySuggestion = (suggestion: KitEnergySuggestion) => {
    if (suggestion.actionMode === 'swap' && suggestion.swapFromProduct) {
      const fromId = suggestion.swapFromProduct.id;
      const toId = suggestion.product.id;
      const fromQty = quantities[fromId] ?? 1;
      const toAlreadyInKit = savedProducts.some((p) => p.id === toId);

      setQuantities((prev) => {
        const next = { ...prev };
        if (fromQty > 1) {
          next[fromId] = fromQty - 1;
        } else {
          delete next[fromId];
        }
        const currentToQty = toAlreadyInKit ? (prev[toId] ?? 1) : 0;
        next[toId] = Math.min(12, currentToQty + 1);
        return next;
      });

      if (fromQty <= 1) {
        onSwapProductInKit?.(fromId, toId);
      } else if (!toAlreadyInKit) {
        onAddProductToKit?.(toId);
      }
      return;
    }

    const targetId = suggestion.product.id;
    const alreadyInKit = savedProducts.some((p) => p.id === targetId);
    setQuantities((prev) => {
      const currentQty = alreadyInKit ? (prev[targetId] ?? 1) : 0;
      const nextQty = Math.min(12, currentQty + suggestion.recommendedQty);
      return { ...prev, [targetId]: nextQty };
    });
    if (!alreadyInKit) {
      onAddProductToKit?.(targetId);
    }
  };

  const handleAddEntireKit = () => {
    if (savedProducts.length === 0) return;
    const entries = savedProducts
      .map((product) => ({
        product,
        quantity: Math.max(0, quantities[product.id] ?? 1),
      }))
      .filter((entry) => entry.quantity > 0);
    if (entries.length === 0) return;
    onAddKitToCart(entries);
  };

  const handleDownloadKitPdf = () => {
    if (totals.units === 0) return;
    exportKitSummaryPdf({
      savedProducts,
      quantities,
      baseGearKg,
    });
  };

  return (
    <div className="relative overflow-hidden min-h-[70vh] bg-[#F1EEE5] dark:bg-[#171816] py-10 sm:py-16 transition-colors duration-200">
      <FieldManualGrain />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4">
          <BreadcrumbNavigation
            items={[
              { label: 'Start', href: '#/', onClick: onBackHome },
              { label: 'Katalog', href: '#/sklep', onClick: onExploreShop },
              { label: 'My Kit', isCurrent: true },
            ]}
          />
        </div>

        <RevealHeading>
          <div className="mt-6 flex flex-col gap-5 border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  MY KIT · ZAPISANE RACJE TERENOWE
                </p>
                <FieldStamp label="KIT // 24H" />
              </div>
              <h1 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                Twój zapisany zestaw terenowy
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#77776F] dark:text-[#A3A39B]">
                Lista racji oznaczonych opcją „Zapisz w My Kit” jest przechowywana lokalnie w Twojej przeglądarce. Dostosuj liczbę pakietów i sprawdź wpływ zestawu na wagę plecaka przed dodaniem do koszyka.
              </p>
            </div>

            {savedProducts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onClearKit}
                  className="inline-flex min-h-[40px] items-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-transparent px-3.5 py-2 text-xs font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Wyczyść My Kit
                </button>
                <button
                  type="button"
                  onClick={handleDownloadKitPdf}
                  disabled={totals.units === 0}
                  aria-label="Pobierz zestawienie My Kit do druku w PDF"
                  className="inline-flex min-h-[40px] items-center gap-2 border border-[#242522]/30 dark:border-[#F1EEE5]/30 bg-[#FFFFFF] dark:bg-[#1F211E] px-3.5 sm:px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Pobierz My Kit (PDF)
                </button>
                <button
                  type="button"
                  onClick={handleAddEntireKit}
                  disabled={totals.units === 0}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 bg-[#242522] dark:bg-[#F1EEE5] px-3.5 sm:px-4 py-2 text-center text-xs font-semibold uppercase tracking-[0.1em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 disabled:opacity-40 transition-opacity whitespace-normal sm:whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Dodaj wszystko do koszyka ({totals.units})</span>
                </button>
              </div>
            )}
          </div>
        </RevealHeading>

        {savedProducts.length > 0 ? (
          <>
            {/* Aggregate Kit Telemetry Summary */}
            <dl className="mt-6 grid grid-cols-2 gap-px border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#242522]/15 dark:bg-[#F1EEE5]/15 sm:grid-cols-4">
              <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-4">
                <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Pakiety w zestawie
                </dt>
                <dd className="font-condensed mt-1 text-2xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {totals.units}{' '}
                  <span className="text-xs font-normal text-[#77776F] dark:text-[#A3A39B]">
                    · {totals.hours}h
                  </span>
                </dd>
              </div>
              <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-4">
                <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Łączna energia
                </dt>
                <dd className="font-condensed mt-1 text-2xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {totals.kcal.toLocaleString('pl-PL')} kcal
                </dd>
              </div>
              <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-4">
                <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Masa zestawu (brutto)
                </dt>
                <dd className="font-condensed mt-1 text-2xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {(totals.grossWeightG / 1000).toFixed(2)} kg{' '}
                  <span className="text-xs font-normal text-[#77776F] dark:text-[#A3A39B]">
                    · netto {(totals.netWeightG / 1000).toFixed(2)} kg
                  </span>
                </dd>
              </div>
              <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-4">
                <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Wartość zestawu
                </dt>
                <dd className="font-condensed mt-1 text-2xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {totals.pricePln.toLocaleString('pl-PL')} PLN
                </dd>
              </div>
            </dl>

            {totals.kcal < MIN_RECOMMENDED_KIT_KCAL && (
              <div
                role="alert"
                aria-live="polite"
                className="mt-6 flex flex-col gap-3 border border-[#D97706]/55 dark:border-[#F59E0B]/50 bg-[#D97706]/10 dark:bg-[#F59E0B]/10 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309] dark:text-[#FBBF24]"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#92400E] dark:text-[#FBBF24]">
                        Ostrzeżenie: niedobór energetyczny zestawu
                      </span>
                      <span className="type-mono-spec text-xs font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {totals.kcal.toLocaleString('pl-PL')} /{' '}
                        {MIN_RECOMMENDED_KIT_KCAL.toLocaleString('pl-PL')} kcal
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#242522]/85 dark:text-[#F1EEE5]/85">
                      Suma kalorii w Twoim zestawie jest niższa niż{' '}
                      <strong className="type-mono-spec">2 000 kcal</strong> (brakuje{' '}
                      <strong className="type-mono-spec">
                        {(MIN_RECOMMENDED_KIT_KCAL - totals.kcal).toLocaleString('pl-PL')} kcal
                      </strong>
                      ). Zwiększ liczbę pakietów w kalkulatorze poniżej lub dobierz dodatkową rację z oferty, aby zabezpieczyć zapotrzebowanie terenowe.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onExploreShop}
                  className="inline-flex min-h-[38px] items-center justify-center border border-[#92400E]/40 dark:border-[#FBBF24]/45 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#92400E] dark:text-[#FBBF24] hover:border-[#92400E] dark:hover:border-[#FBBF24] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Dobierz rację w katalogu
                </button>
              </div>
            )}

            {/* Aggregated Calories, Protein & Fat Summary Card */}
            <KitNutritionSummaryCard
              savedProducts={savedProducts}
              quantities={quantities}
            />

            {/* Daily Energy Requirement Calculator & Deficit/Surplus Progress Bar */}
            <KitEnergyRequirementCalculator
              savedProducts={savedProducts}
              quantities={quantities}
              activityId={activityId}
              onActivityChange={setActivityId}
              durationDays={durationDays}
              onDurationChange={setDurationDays}
            />

            {/* Recharts Energy Budget Stacked Horizontal Bar Chart */}
            <KitEnergyBudgetChart
              savedProducts={savedProducts}
              quantities={quantities}
              dailyTargetKcal={activeActivityLevel.kcalPerDay}
              expeditionTargetKcal={expeditionTargetKcal}
              durationDays={durationDays}
              activityLabel={activeActivityLevel.label}
            />

            {/* Smart Energy Substitutions & Diet-Aware Additions */}
            <KitSmartSubstitutions
              plan={suggestionPlan}
              dietFilter={dietFilter}
              onDietFilterChange={handleDietFilterChange}
              onApplySuggestion={handleApplySuggestion}
              onSelectProduct={onSelectProduct}
            />

            {/* Total Pack Weight Calculator & Visual Load Gauge */}
            <KitWeightCalculator
              savedProducts={savedProducts}
              quantities={quantities}
              onUpdateQuantity={handleUpdateQuantity}
              onResetCalculator={handleResetCalculator}
              baseGearKg={baseGearKg}
              onChangeBaseGearKg={setBaseGearKg}
            />

            {/* Pack Weight & Volume Calculator vs Military MRE */}
            <KitPackVolumeWeightMreCalculator
              savedProducts={savedProducts}
              quantities={quantities}
              baseGearKg={baseGearKg}
              onChangeBaseGearKg={setBaseGearKg}
            />

            {/* Saved Rations Grid */}
            <div className="mt-8 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
                <span className="type-kicker text-[#242522] dark:text-[#F1EEE5]">
                  Racje w zestawie ({savedProducts.length})
                </span>
                {recentlyAddedIds.length > 0 && (
                  <span
                    role="status"
                    aria-live="polite"
                    className="type-mono-spec text-[11px] font-medium text-[#0F766E] dark:text-[#14B8A6]"
                  >
                    + Dodano nową rację do zestawu
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {savedProducts.map((product, index) => {
                    const isRecentlyAdded = recentlyAddedIds.includes(product.id);
                    return (
                      <RevealGridItem
                        key={product.id}
                        index={index}
                        variant="slide-in"
                        xOffset={isRecentlyAdded ? -28 : -16}
                        yOffset={isRecentlyAdded ? 6 : 10}
                        immediate={isRecentlyAdded}
                        layout
                        className={
                          isRecentlyAdded
                            ? 'ring-1 ring-[#0F766E]/55 dark:ring-[#14B8A6]/55 transition-shadow duration-700'
                            : ''
                        }
                      >
                        <ProductCard
                          product={product}
                          index={index}
                          onSelectProduct={onSelectProduct}
                          onAddToCart={onAddToCart}
                          onInspectIngredient={onInspectIngredient}
                          isCompared={comparedIds.includes(product.id)}
                          canAddCompare={comparedIds.length < MAX_COMPARISON_RATIONS}
                          onToggleCompare={
                            isComparableRation(product.id) ? onToggleCompare : undefined
                          }
                          isSavedToKit
                          onToggleSaveToKit={onToggleSaveToKit}
                        />
                      </RevealGridItem>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-10 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5]">
              <Bookmark className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="type-display-card mt-4 text-[#242522] dark:text-[#F1EEE5]">
              Twój My Kit jest jeszcze pusty
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#77776F] dark:text-[#A3A39B]">
              Kliknij „Zapisz w My Kit” na dowolnej karcie racji w katalogu lub na karcie produktu, aby zapisać wybrane warianty i wrócić do nich później.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onExploreShop}
                className="min-h-[42px] bg-[#242522] dark:bg-[#F1EEE5] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
              >
                Przeglądaj katalog racji
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[42px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-6 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
              >
                Wróć na stronę główną
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
