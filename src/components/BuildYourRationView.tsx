import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Droplets,
  Flame,
  Info,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Scale,
  Trash2,
  Utensils,
} from 'lucide-react';
import { AllergenCode, RationProduct } from '../data/rations';
import {
  BASE_RATION_TIER_LIST,
  BASE_RATION_TIERS,
  BaseRationTierId,
  buildCustomRationProduct,
  computeCustomBuilderSummary,
  CUSTOM_RATION_COMPONENTS,
  CUSTOM_RATION_PRESETS,
  CustomComponentCategory,
  CustomRationCatalogItem,
} from '../data/customRationCatalog';
import { ALLERGEN_LABELS } from '../utils/substitutionEngine';
import {
  AllergenExclusionFilter,
  computeAllergenExclusionCounts,
  formatAllergenList,
  getConflictingAllergens,
  hasExcludedAllergen,
  toggleAllergenSelection,
} from './AllergenFilter';
import { BreadcrumbNavigation } from './BreadcrumbNavigation';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import { useFlyToCart } from './FlyToCartLayer';
import { MilvitaCartIcon } from './MilvitaCartIcon';
import { RationDietFilter, RationDietFilterValue } from './RationDietFilter';
import { RevealHeading } from './Reveal';

interface BuildYourRationViewProps {
  onBackHome: () => void;
  onExploreShop: () => void;
  onAddCustomRationToCart: (product: RationProduct, quantity: number) => void;
  onOpenCart: () => void;
  dietFilter?: RationDietFilterValue;
  onDietFilterChange?: (next: RationDietFilterValue) => void;
  excludedAllergens?: AllergenCode[];
  onExcludedAllergensChange?: (next: AllergenCode[]) => void;
}

type CategoryFilterValue = 'all' | CustomComponentCategory;

const CATEGORY_META: {
  id: CustomComponentCategory;
  label: string;
  kicker: string;
  description: string;
}[] = [
  {
    id: 'meals',
    label: 'Dania główne',
    kicker: 'MODUŁ 01 · POSIŁKI GŁÓWNE',
    description: 'Dania retortowe (420 g) gotowe do spożycia lub podgrzania w FRH oraz pożywne owsianki.',
  },
  {
    id: 'snacks',
    label: 'Przekąski i dodatki',
    kicker: 'MODUŁ 02 · ENERGIA W MARSZU',
    description: 'Tortille, suszona wołowina, orzechy, batony oraz dodatki wysokoenergetyczne.',
  },
  {
    id: 'drinks',
    label: 'Napoje i hydratacja',
    kicker: 'MODUŁ 03 · PŁYNY I ELEKTROLITY',
    description: 'Izotoniki, elektrolity uzupełniające sód i potas oraz zestawy kawy i herbaty.',
  },
];

export function BuildYourRationView({
  onBackHome,
  onExploreShop,
  onAddCustomRationToCart,
  onOpenCart,
  dietFilter: controlledDietFilter,
  onDietFilterChange,
  excludedAllergens: controlledExcludedAllergens,
  onExcludedAllergensChange,
}: BuildYourRationViewProps) {
  const [selectedTierId, setSelectedTierId] = useState<BaseRationTierId>('24h');
  const [quantities, setQuantities] = useState<Record<string, number>>(
    () => ({ ...CUSTOM_RATION_PRESETS['24h'][0].quantities })
  );
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterValue>('all');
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
  const [customName, setCustomName] = useState<string>('');
  const [rationOrderQty, setRationOrderQty] = useState<number>(1);
  const [expandedIngredientsId, setExpandedIngredientsId] = useState<string | null>(null);
  const [addedFeedbackName, setAddedFeedbackName] = useState<string | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const { triggerFlyToCart } = useFlyToCart();

  const activeTier = BASE_RATION_TIERS[selectedTierId];
  const summary = useMemo(
    () => computeCustomBuilderSummary(selectedTierId, quantities),
    [selectedTierId, quantities]
  );

  const allergenFilteredComponents = useMemo(
    () =>
      CUSTOM_RATION_COMPONENTS.filter(
        (item) => !hasExcludedAllergen(item.allergens, excludedAllergens)
      ),
    [excludedAllergens]
  );

  const dietFilteredComponents = useMemo(
    () =>
      dietFilter === 'all'
        ? CUSTOM_RATION_COMPONENTS
        : CUSTOM_RATION_COMPONENTS.filter((item) => item.dietaryType === dietFilter),
    [dietFilter]
  );

  const dietCounts = useMemo(
    () => ({
      all: allergenFilteredComponents.length,
      meatBased: allergenFilteredComponents.filter((c) => c.dietaryType === 'meat-based').length,
      plantBased: allergenFilteredComponents.filter((c) => c.dietaryType === 'plant-based').length,
    }),
    [allergenFilteredComponents]
  );

  const allergenCounts = useMemo(
    () =>
      computeAllergenExclusionCounts(
        dietFilteredComponents,
        (item) => item.allergens,
        excludedAllergens
      ),
    [dietFilteredComponents, excludedAllergens]
  );

  const matchingPool = useMemo(
    () =>
      allergenFilteredComponents.filter(
        (item) => dietFilter === 'all' || item.dietaryType === dietFilter
      ),
    [allergenFilteredComponents, dietFilter]
  );

  const visibleComponentsByCategory = useMemo(() => {
    const filtered = matchingPool.filter(
      (item) => categoryFilter === 'all' || item.catalogCategory === categoryFilter
    );

    return CATEGORY_META.map((cat) => ({
      ...cat,
      items: filtered.filter((item) => item.catalogCategory === cat.id),
    })).filter((group) => group.items.length > 0);
  }, [matchingPool, categoryFilter]);

  const categoryCounts = useMemo(
    () => ({
      all: matchingPool.length,
      meals: matchingPool.filter((c) => c.catalogCategory === 'meals').length,
      snacks: matchingPool.filter((c) => c.catalogCategory === 'snacks').length,
      drinks: matchingPool.filter((c) => c.catalogCategory === 'drinks').length,
    }),
    [matchingPool]
  );

  const getItemConflicts = (item: CustomRationCatalogItem) => {
    const conflictingAllergens = getConflictingAllergens(item.allergens, excludedAllergens);
    const dietMismatch = dietFilter !== 'all' && item.dietaryType !== dietFilter;
    return {
      conflictingAllergens,
      dietMismatch,
      hasConflict: conflictingAllergens.length > 0 || dietMismatch,
    };
  };

  const conflictingSelectedEntries = useMemo(() => {
    return summary.selectedEntries
      .map((entry) => {
        const conflictingAllergens = getConflictingAllergens(
          entry.item.allergens,
          excludedAllergens
        );
        const dietMismatch = dietFilter !== 'all' && entry.item.dietaryType !== dietFilter;
        return {
          ...entry,
          conflictingAllergens,
          dietMismatch,
        };
      })
      .filter((entry) => entry.conflictingAllergens.length > 0 || entry.dietMismatch);
  }, [summary.selectedEntries, excludedAllergens, dietFilter]);

  const conflictMap = useMemo(() => {
    const map = new Map<
      string,
      { conflictingAllergens: AllergenCode[]; dietMismatch: boolean }
    >();
    for (const entry of conflictingSelectedEntries) {
      map.set(entry.item.id, {
        conflictingAllergens: entry.conflictingAllergens,
        dietMismatch: entry.dietMismatch,
      });
    }
    return map;
  }, [conflictingSelectedEntries]);

  const handleSelectTier = (nextTierId: BaseRationTierId) => {
    setSelectedTierId(nextTierId);
    const presets = CUSTOM_RATION_PRESETS[nextTierId];
    const matchingPreset =
      dietFilter === 'plant-based'
        ? presets.find((p) => p.dietLabel === 'Roślinny') ?? presets[0]
        : presets[0];
    setQuantities({ ...matchingPreset.quantities });
    setAddedFeedbackName(null);
  };

  const handleApplyPreset = (presetQuantities: Record<string, number>) => {
    setQuantities({ ...presetQuantities });
    setAddedFeedbackName(null);
  };

  const handleClearAll = () => {
    setQuantities({});
    setAddedFeedbackName(null);
  };

  const handleToggleAllergen = (code: AllergenCode) => {
    setExcludedAllergens(toggleAllergenSelection(excludedAllergens, code));
    setAddedFeedbackName(null);
  };

  const handleResetDietAndAllergens = () => {
    setDietFilter('all');
    setExcludedAllergens([]);
    setCategoryFilter('all');
  };

  const handleRemoveConflictingItems = () => {
    setQuantities((prev) => {
      const cleaned: Record<string, number> = {};
      for (const item of CUSTOM_RATION_COMPONENTS) {
        const qty = prev[item.id] ?? 0;
        if (qty > 0 && !getItemConflicts(item).hasConflict) {
          cleaned[item.id] = qty;
        }
      }
      return cleaned;
    });
    setAddedFeedbackName(null);
  };

  const getPresetConflictCount = (presetQuantities: Record<string, number>): number => {
    return CUSTOM_RATION_COMPONENTS.filter((item) => {
      const qty = presetQuantities[item.id] ?? 0;
      return qty > 0 && getItemConflicts(item).hasConflict;
    }).length;
  };

  const updateComponentQty = (item: CustomRationCatalogItem, delta: number) => {
    setQuantities((prev) => {
      const current = prev[item.id] ?? 0;
      const next = Math.max(0, Math.min(item.maxQtyPerRation, current + delta));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return { ...prev, [item.id]: next };
    });
    setAddedFeedbackName(null);
  };

  const handleSubmitCustomRation = () => {
    if (summary.selectedEntries.length === 0 || conflictingSelectedEntries.length > 0) return;
    const customProduct = buildCustomRationProduct(selectedTierId, quantities, customName);
    triggerFlyToCart({
      sourceElement: submitButtonRef.current,
      accentColor: customProduct.accentColor,
      quantity: rationOrderQty,
    });
    onAddCustomRationToCart(customProduct, rationOrderQty);
    setAddedFeedbackName(customProduct.name);
  };

  // Calorie target progress calculation relative to chosen base tier
  const targetMidKcal = Math.round((activeTier.targetKcalMin + activeTier.targetKcalMax) / 2);
  const kcalFillPct = Math.min(100, Math.round((summary.totalKcal / activeTier.targetKcalMax) * 100));
  const targetMinMarkerPct = Math.round((activeTier.targetKcalMin / activeTier.targetKcalMax) * 100);

  const energyStatus =
    summary.totalUnits === 0
      ? {
          label: 'Brak produktów w konfiguracji',
          detail: `Dodaj dania i przekąski, aby wypełnić bazę ${activeTier.shortCode}.`,
          toneClass: 'text-[#77776F] dark:text-[#A3A39B]',
        }
      : summary.totalKcal < activeTier.targetKcalMin
        ? {
            label: `Poniżej celu ${activeTier.shortCode} (-${(
              activeTier.targetKcalMin - summary.totalKcal
            ).toLocaleString('pl-PL')} kcal)`,
            detail: `Zalecany zakres dla ${activeTier.shortCode}: ${activeTier.targetKcalMin.toLocaleString(
              'pl-PL'
            )}–${activeTier.targetKcalMax.toLocaleString('pl-PL')} kcal.`,
            toneClass: 'text-amber-800 dark:text-amber-300',
          }
        : summary.totalKcal <= activeTier.targetKcalMax
          ? {
              label: `Optymalny zakres ${activeTier.shortCode}`,
              detail: `Złożona racja mieści się idealnie w normie energetycznej (${targetMidKcal.toLocaleString(
                'pl-PL'
              )} kcal śr.).`,
              toneClass: 'text-[#14B8A6]',
            }
          : {
              label: `Nadwyżka względem ${activeTier.shortCode} (+${(
                summary.totalKcal - activeTier.targetKcalMax
              ).toLocaleString('pl-PL')} kcal)`,
              detail: 'Wysoka kaloryczność na ciężkie warunki zimowe lub zwiększony wydatek.',
              toneClass: 'text-[#242522] dark:text-[#F1EEE5]',
            };

  const freeShippingThreshold = 250;
  const orderSubtotalPln = summary.totalPricePln * rationOrderQty;
  const freeShippingProgressPct = Math.min(
    100,
    Math.round((orderSubtotalPln / freeShippingThreshold) * 100)
  );

  return (
    <div className="relative overflow-hidden min-h-[75vh] bg-[#FAF8F3] dark:bg-[#171816] py-12 sm:py-16 transition-colors duration-200">
      <FieldManualGrain />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <BreadcrumbNavigation
          items={[
            { label: 'Strona główna', onClick: onBackHome },
            { label: 'Konfigurator racji (Build Your Own Ration)' },
          ]}
        />

        {/* Editorial Hero Header */}
        <RevealHeading>
          <div className="mt-4 border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 pb-8">
            <div className="flex flex-wrap items-center gap-3">
              <FieldStamp label="CUSTOM LAB // BYOR" />
              <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                Build Your Own Ration · Modułowy System Skomponowany
              </p>
            </div>

            <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <h1 className="type-display-section text-[#242522] dark:text-[#F1EEE5]">
                  Skomponuj własną rację polową według czasu misji i zapotrzebowania
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                  Wybierz bazowy format pakietu (12H, 24H lub 48H) z laminowaną torbą, podgrzewaczem Aidpol Speedy Hot i tabletkami Aquatabs, a następnie dobierz dowolne dania główne, przekąski i napoje. System przelicza kalorie, makroskładniki, masę i cenę na żywo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onExploreShop}
                  className="inline-flex min-h-[40px] items-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Gotowe racje w sklepie
                </button>
              </div>
            </div>
          </div>
        </RevealHeading>

        {/* STEP 01: BASE RATION SIZE SELECTOR */}
        <section aria-labelledby="step-base-tier-heading" className="mt-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.16em] text-[#77776F] dark:text-[#A3A39B]">
                Krok 01 · Format bazowy i pakiet startowy FRH
              </p>
              <h2
                id="step-base-tier-heading"
                className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]"
              >
                Wybierz rozmiar racji bazowej (12H / 24H / 48H)
              </h2>
            </div>
            <p className="text-xs text-[#77776F] dark:text-[#A3A39B] tabular-nums">
              Wybrano: <strong className="text-[#242522] dark:text-[#F1EEE5]">{activeTier.title}</strong> ({activeTier.basePricePln} PLN baza)
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {BASE_RATION_TIER_LIST.map((tier) => {
              const isSelected = tier.id === selectedTierId;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => handleSelectTier(tier.id)}
                  aria-pressed={isSelected}
                  className={`group relative text-left border p-5 transition-colors flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E]'
                      : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF]/65 dark:bg-[#1F211E]/60 hover:border-[#242522]/50 dark:hover:border-[#F1EEE5]/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0"
                          style={{ backgroundColor: tier.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="type-mono-spec text-[11px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]">
                          {tier.shortCode} · {tier.durationHours}h
                        </span>
                      </div>

                      <span className="text-xs font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                        {isSelected ? 'AKTYWNA BAZA' : `${tier.basePricePln} PLN baza`}
                      </span>
                    </div>

                    <h3 className="font-condensed mt-2.5 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {tier.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                      {tier.subtitle}
                    </p>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-3 text-[11px] tabular-nums">
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Cel kaloryczny</dt>
                      <dd className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {tier.targetKcalMin.toLocaleString('pl-PL')}–{tier.targetKcalMax.toLocaleString('pl-PL')} kcal
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Baza + FRH</dt>
                      <dd className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {tier.basePricePln} PLN · {tier.packagingWeightG + tier.accessoriesWeightG} g
                      </dd>
                    </div>
                    <div className="col-span-2 text-[#5E5E56] dark:text-[#A3A39B]">
                      Sugestia: {tier.recommendedMeals} · {tier.recommendedSnacks} · {tier.recommendedDrinks}
                    </div>
                  </dl>
                </button>
              );
            })}
          </div>

          {/* Preset Loadout Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B] mr-1">
                Szybkie szablony ({activeTier.shortCode}):
              </span>
              {CUSTOM_RATION_PRESETS[selectedTierId].map((preset) => {
                const presetConflictCount = getPresetConflictCount(preset.quantities);
                const hasFilterActive = dietFilter !== 'all' || excludedAllergens.length > 0;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.quantities)}
                    title={
                      presetConflictCount > 0
                        ? `Szablon zawiera ${presetConflictCount} składnik(i) kolidujące z aktywnymi filtrami diety/alergenów`
                        : undefined
                    }
                    className={`inline-flex min-h-[34px] items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      presetConflictCount > 0
                        ? 'border-amber-700/40 dark:border-amber-300/40 text-amber-900 dark:text-amber-200 hover:border-amber-800 dark:hover:border-amber-300'
                        : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] hover:bg-[#242522] hover:text-[#F1EEE5] dark:hover:border-[#F1EEE5] dark:hover:bg-[#F1EEE5] dark:hover:text-[#171816]'
                    }`}
                  >
                    <span>{preset.label}</span>
                    {hasFilterActive && presetConflictCount > 0 && (
                      <span className="text-[10px] tabular-nums opacity-85">
                        ({presetConflictCount} konfl.)
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#242522]/15 dark:border-[#F1EEE5]/15 px-3 py-1 text-xs text-[#77776F] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Wyczyść składniki</span>
              </button>
            </div>
          </div>
        </section>

        {/* STEP 02 & 03: TWO-COLUMN BUILDER & LIVE TELEMETRY */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* LEFT: COMPONENT SELECTION CATALOG */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* Step 02 Header & Category Filter Tabs */}
            <div className="space-y-4 border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.16em] text-[#77776F] dark:text-[#A3A39B]">
                    Krok 02 · Wybór dań, przekąsek i hydratacji
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kategorie składników">
                  {(
                    [
                      { id: 'all', label: `Wszystkie (${categoryCounts.all})` },
                      { id: 'meals', label: `Dania główne (${categoryCounts.meals})` },
                      { id: 'snacks', label: `Przekąski (${categoryCounts.snacks})` },
                      { id: 'drinks', label: `Napoje (${categoryCounts.drinks})` },
                    ] as const
                  ).map((tab) => {
                    const active = categoryFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCategoryFilter(tab.id)}
                        className={`min-h-[34px] border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                            : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#5E5E56] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dietary Preference & Allergen Exclusion Filters */}
              <div className="space-y-2.5 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3.5">
                <RationDietFilter
                  value={dietFilter}
                  onChange={setDietFilter}
                  counts={dietCounts}
                  label="Dieta:"
                  compact
                />
                <AllergenExclusionFilter
                  excludedAllergens={excludedAllergens}
                  onToggle={handleToggleAllergen}
                  onClear={() => setExcludedAllergens([])}
                  counts={allergenCounts}
                  compact
                  ariaLabel="Wyklucz alergeny ze składników konfiguratora"
                />
              </div>

              {(dietFilter !== 'all' || excludedAllergens.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                  <p className="tabular-nums">
                    Pasujące składniki: <strong className="text-[#242522] dark:text-[#F1EEE5]">{matchingPool.length}</strong> z {CUSTOM_RATION_COMPONENTS.length}
                    {excludedAllergens.length > 0 && ` · Wykluczono: ${formatAllergenList(excludedAllergens)}`}
                  </p>
                  <button
                    type="button"
                    onClick={handleResetDietAndAllergens}
                    className="font-medium underline underline-offset-4 hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                  >
                    Resetuj filtry diety i alergenów
                  </button>
                </div>
              )}
            </div>

            {conflictingSelectedEntries.length > 0 && (
              <div
                role="alert"
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border border-amber-700/40 dark:border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-950 dark:text-amber-200"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      {conflictingSelectedEntries.length} wybrane pozycje kolidują z aktywnymi filtrami diety lub alergenów
                    </p>
                    <p className="mt-0.5 text-[11px] opacity-90">
                      Dotyczy:{' '}
                      {conflictingSelectedEntries
                        .map((entry) => entry.item.name)
                        .slice(0, 4)
                        .join(', ')}
                      {conflictingSelectedEntries.length > 4
                        ? ` i ${conflictingSelectedEntries.length - 4} inne`
                        : ''}
                      .
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveConflictingItems}
                  className="min-h-[36px] shrink-0 border border-amber-800/40 dark:border-amber-300/50 bg-[#FFFFFF] dark:bg-[#171816] px-3.5 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-200 hover:bg-amber-800 hover:text-white dark:hover:bg-amber-300 dark:hover:text-[#171816] transition-colors whitespace-nowrap"
                >
                  Usuń kolidujące ({conflictingSelectedEntries.length})
                </button>
              </div>
            )}

            {visibleComponentsByCategory.length === 0 && (
              <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-8 text-center">
                <p className="font-condensed text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                  Brak składników spełniających wybrane filtry.
                </p>
                <p className="mt-1.5 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                  W wybranej kategorii i kombinacji diety/alergenów nie znaleziono pasujących pozycji.
                </p>
                <button
                  type="button"
                  onClick={handleResetDietAndAllergens}
                  className="mt-4 min-h-[38px] bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
                >
                  Resetuj filtry diety i alergenów
                </button>
              </div>
            )}

            {visibleComponentsByCategory.map((group) => (
              <section key={group.id} aria-labelledby={`cat-heading-${group.id}`} className="space-y-3">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <div>
                    <p className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                      {group.kicker}
                    </p>
                    <h3
                      id={`cat-heading-${group.id}`}
                      className="font-condensed text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]"
                    >
                      {group.label}
                    </h3>
                  </div>
                  <p className="text-xs text-[#77776F] dark:text-[#A3A39B] max-w-sm">
                    {group.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {group.items.map((item) => {
                    const qty = quantities[item.id] ?? 0;
                    const isSelected = qty > 0;
                    const showIngredients = expandedIngredientsId === item.id;
                    const isPlant = item.dietaryType === 'plant-based';

                    return (
                      <article
                        key={item.id}
                        className={`flex flex-col justify-between border p-4 transition-colors ${
                          isSelected
                            ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E]'
                            : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF]/80 dark:bg-[#1F211E]/75 hover:border-[#242522]/40 dark:hover:border-[#F1EEE5]/40'
                        }`}
                      >
                        <div>
                          {/* Header row */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-[10px] uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                              <span className={isPlant ? 'text-[#5C8D0F] dark:text-[#84CC16] font-semibold' : ''}>
                                {isPlant ? 'Roślinne' : 'Mięsne / Białkowe'}
                              </span>
                              <span> · {item.weightG} g</span>
                            </div>
                            <span className="font-condensed text-lg font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5] shrink-0">
                              {item.pricePln} PLN
                            </span>
                          </div>

                          <h4 className="font-condensed mt-1.5 text-xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]">
                            {item.name}
                          </h4>
                          <p className="mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                            {item.portionLabel}
                          </p>

                          {/* Per-unit macro telemetry */}
                          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-2 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 py-2 text-[11px] tabular-nums">
                            <div>
                              <dt className="text-[9px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                Energia
                              </dt>
                              <dd className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {item.kcal} kcal
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[9px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                Białko
                              </dt>
                              <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                                {item.proteinG} g
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[9px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                Węgl.
                              </dt>
                              <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                                {item.carbsG} g
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[9px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                Tłuszcz
                              </dt>
                              <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                                {item.fatG} g
                              </dd>
                            </div>
                          </dl>

                          {/* Concise allergen metadata always visible on card */}
                          <p className="mt-2 text-[11px] leading-snug text-[#5E5E56] dark:text-[#A3A39B]">
                            <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              Alergeny:
                            </span>{' '}
                            {item.allergens.length > 0
                              ? formatAllergenList(item.allergens)
                              : 'brak zadeklarowanych'}
                          </p>

                          {/* Expandable ingredient & prep line */}
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedIngredientsId(showIngredients ? null : item.id)
                              }
                              aria-expanded={showIngredients}
                              className="inline-flex items-center gap-1 text-[11px] text-[#5E5E56] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                            >
                              <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{showIngredients ? 'Ukryj skład i alergeny' : 'Skład i przygotowanie'}</span>
                            </button>
                            {showIngredients && (
                              <div className="mt-1.5 border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3] dark:bg-[#171816] p-2.5 text-[11px] leading-relaxed text-[#5E5E56] dark:text-[#A3A39B] space-y-1">
                                <p>
                                  <strong className="text-[#242522] dark:text-[#F1EEE5]">Skład:</strong>{' '}
                                  {item.ingredients}
                                </p>
                                <p>
                                  <strong className="text-[#242522] dark:text-[#F1EEE5]">Użycie:</strong>{' '}
                                  {item.preparation}
                                </p>
                                {item.allergens.length > 0 && (
                                  <p>
                                    <strong className="text-[#242522] dark:text-[#F1EEE5]">Alergeny:</strong>{' '}
                                    {item.allergens.map((a) => ALLERGEN_LABELS[a]).join(', ')}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Stepper controls */}
                        <div className="mt-3.5 flex items-center justify-between gap-3 pt-1">
                          {isSelected ? (
                            <>
                              <div className="inline-flex items-center border border-[#242522] dark:border-[#F1EEE5] bg-[#FAF8F3] dark:bg-[#171816]">
                                <button
                                  type="button"
                                  onClick={() => updateComponentQty(item, -1)}
                                  aria-label={`Usuń 1× ${item.name}`}
                                  className="flex h-9 w-9 items-center justify-center hover:bg-[#242522] hover:text-[#F1EEE5] dark:hover:bg-[#F1EEE5] dark:hover:text-[#171816] transition-colors"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-9 text-center text-xs font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateComponentQty(item, 1)}
                                  disabled={qty >= item.maxQtyPerRation}
                                  aria-label={`Dodaj 1× ${item.name}`}
                                  className="flex h-9 w-9 items-center justify-center hover:bg-[#242522] hover:text-[#F1EEE5] dark:hover:bg-[#F1EEE5] dark:hover:text-[#171816] disabled:opacity-35 transition-colors"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="text-right text-xs tabular-nums">
                                <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                  +{(item.kcal * qty).toLocaleString('pl-PL')} kcal
                                </span>
                                <span className="block text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                  {item.pricePln * qty} PLN
                                </span>
                              </div>
                            </>
                          ) : (
                            <>
                              <span className="text-[11px] text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                                Limit: maks. {item.maxQtyPerRation} szt.
                              </span>
                              <button
                                type="button"
                                onClick={() => updateComponentQty(item, 1)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] hover:bg-[#242522] hover:text-[#F1EEE5] dark:hover:border-[#F1EEE5] dark:hover:bg-[#F1EEE5] dark:hover:text-[#171816] transition-colors whitespace-nowrap"
                              >
                                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Dodaj</span>
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {/* RIGHT STICKY: LIVE CALORIE, MACRO, WEIGHT & PRICE SUMMARY */}
          <aside
            aria-label="Podsumowanie własnej racji na żywo"
            className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.75rem)] lg:overflow-y-auto space-y-4"
          >
            <div className="border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3.5">
                <div>
                  <p className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.15em] text-[#77776F] dark:text-[#A3A39B]">
                    Krok 03 · Manifest racji na żywo
                  </p>
                  <h2 className="font-condensed mt-0.5 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                    {activeTier.title}
                  </h2>
                </div>
                <span className="type-mono-spec text-[11px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] tabular-nums">
                  {summary.totalUnits} poz.
                </span>
              </div>

              {/* Custom label input */}
              <div>
                <label
                  htmlFor="custom-ration-label"
                  className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]"
                >
                  Własna etykieta zestawu (opcjonalnie)
                </label>
                <input
                  id="custom-ration-label"
                  type="text"
                  maxLength={42}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={`np. Beskidy ${activeTier.shortCode} / Wersja lekka`}
                  className="mt-1.5 w-full border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3] dark:bg-[#171816] px-3 py-2 text-xs text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/70 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                />
              </div>

              {/* Total Calorie Telemetry Box */}
              <div className="border border-[#242522] dark:border-[#F1EEE5]/25 bg-[#242522] dark:bg-[#171816] p-4 text-[#F1EEE5]">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F1EEE5]/75">
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
                    Energia całkowita racji
                  </span>
                  <span className="type-mono-spec tabular-nums">
                    {summary.totalKj.toLocaleString('pl-PL')} kJ
                  </span>
                </div>

                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <div className="font-condensed text-4xl font-medium leading-none tracking-[-0.02em] text-[#FFFFFF] tabular-nums">
                    {summary.totalKcal.toLocaleString('pl-PL')}{' '}
                    <span className="text-lg font-normal text-[#F1EEE5]/75">kcal</span>
                  </div>
                  <div className="text-right text-[11px] tabular-nums text-[#F1EEE5]/80">
                    {summary.kcalPer100gNet !== null
                      ? `${summary.kcalPer100gNet.toFixed(1)} kcal/100 g`
                      : '— kcal/100 g'}
                  </div>
                </div>

                {/* Progress bar toward Base Target Range */}
                <div className="mt-3">
                  <div className="relative h-2 w-full bg-[#F1EEE5]/15 overflow-hidden">
                    <div
                      style={{
                        width: `${kcalFillPct}%`,
                        backgroundColor: activeTier.accentColor,
                      }}
                      className="h-full transition-all duration-300"
                    />
                    <span
                      style={{ left: `${targetMinMarkerPct}%` }}
                      title={`Minimum dla ${activeTier.shortCode}: ${activeTier.targetKcalMin} kcal`}
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-[2px] bg-[#FFFFFF]"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] tabular-nums text-[#F1EEE5]/70">
                    <span>0 kcal</span>
                    <span>
                      Cel {activeTier.shortCode}: {activeTier.targetKcalMin.toLocaleString('pl-PL')}–
                      {activeTier.targetKcalMax.toLocaleString('pl-PL')} kcal
                    </span>
                  </div>
                </div>
              </div>

              {/* Target Zone Feedback */}
              <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] px-3.5 py-2.5 text-xs">
                <p className={`font-semibold ${energyStatus.toneClass}`}>{energyStatus.label}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                  {energyStatus.detail}
                </p>
              </div>

              {/* Macro Breakdown */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                  <span>Profil makroskładników</span>
                  <span className="tabular-nums">Błonnik: {summary.fiberG} g</span>
                </div>

                <div className="flex h-2 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                  <div
                    style={{ width: `${summary.proteinPct}%`, backgroundColor: '#14B8A6' }}
                    className="h-full transition-all duration-300"
                    title={`Białko ${summary.proteinPct}%`}
                  />
                  <div
                    style={{ width: `${summary.carbsPct}%`, backgroundColor: '#DC2626' }}
                    className="h-full transition-all duration-300"
                    title={`Węglowodany ${summary.carbsPct}%`}
                  />
                  <div
                    style={{ width: `${summary.fatPct}%`, backgroundColor: '#84CC16' }}
                    className="h-full transition-all duration-300"
                    title={`Tłuszcze ${summary.fatPct}%`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                  <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 p-2">
                    <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                      <span className="inline-block h-2 w-2 bg-[#14B8A6]" aria-hidden="true" />
                      Białko
                    </div>
                    <div className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      {summary.proteinG} g{' '}
                      <span className="text-[10px] font-normal text-[#77776F] dark:text-[#A3A39B]">
                        ({summary.proteinPct}%)
                      </span>
                    </div>
                  </div>
                  <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 p-2">
                    <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                      <span className="inline-block h-2 w-2 bg-[#DC2626]" aria-hidden="true" />
                      Węgl.
                    </div>
                    <div className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      {summary.carbsG} g{' '}
                      <span className="text-[10px] font-normal text-[#77776F] dark:text-[#A3A39B]">
                        ({summary.carbsPct}%)
                      </span>
                    </div>
                  </div>
                  <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 p-2">
                    <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                      <span className="inline-block h-2 w-2 bg-[#84CC16]" aria-hidden="true" />
                      Tłuszcz
                    </div>
                    <div className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      {summary.fatG} g{' '}
                      <span className="text-[10px] font-normal text-[#77776F] dark:text-[#A3A39B]">
                        ({summary.fatPct}%)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Weight & Water Telemetry */}
              <dl className="grid grid-cols-1 min-[400px]:grid-cols-3 divide-y min-[400px]:divide-y-0 min-[400px]:divide-x divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border-y border-[#242522]/12 dark:border-[#F1EEE5]/12 py-3 text-[11px] tabular-nums">
                <div className="py-2 first:pt-0 min-[400px]:py-0 min-[400px]:pr-2">
                  <dt className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    <Scale className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Netto / Brutto
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {(summary.netFoodWeightG / 1000).toFixed(2)} / {(summary.grossWeightG / 1000).toFixed(2)} kg
                  </dd>
                </div>
                <div className="py-2 min-[400px]:py-0 min-[400px]:px-2">
                  <dt className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    <Utensils className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Kompozycja
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {summary.mealsQty}D · {summary.snacksQty}P · {summary.drinksQty}N
                  </dd>
                </div>
                <div className="py-2 last:pb-0 min-[400px]:py-0 min-[400px]:pl-2">
                  <dt className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    <Droplets className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Woda min.
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {summary.waterRequiredMl} ml
                  </dd>
                </div>
              </dl>

              {/* Diet & Allergen Summary */}
              <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] px-3.5 py-2.5 text-[11px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold uppercase tracking-[0.1em] text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                    Profil diety i alergenów
                  </span>
                  <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {summary.selectedEntries.length === 0
                      ? '—'
                      : summary.dietaryType === 'plant-based'
                        ? '100% roślinna'
                        : 'Mięsno-roślinna'}
                  </span>
                </div>
                <p className="text-[#5E5E56] dark:text-[#A3A39B]">
                  {summary.selectedEntries.length === 0
                    ? 'Brak składników do analizy alergenów.'
                    : summary.allergens.length === 0
                      ? 'Brak zadeklarowanych alergenów w wybranym zestawie.'
                      : `Zawiera alergeny: ${formatAllergenList(summary.allergens)}.`}
                </p>
              </div>

              {/* Selected Items Manifest */}
              <div>
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                  <span>Wybrane pozycje ({summary.selectedEntries.length})</span>
                  <span>+ Baza {activeTier.shortCode}</span>
                </div>

                {summary.selectedEntries.length > 0 ? (
                  <ul className="mt-2 max-h-56 overflow-y-auto divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] px-3">
                    <li className="flex items-center justify-between gap-2 py-2 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                        <Package className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{activeTier.accessoriesName}</span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                        {activeTier.basePricePln} PLN
                      </span>
                    </li>
                    {summary.selectedEntries.map(({ item, quantity, subtotalKcal, subtotalPricePln }) => {
                      const entryConflict = conflictMap.get(item.id);
                      const conflictReasons: string[] = [];
                      if (entryConflict?.dietMismatch) {
                        conflictReasons.push(
                          dietFilter === 'plant-based' ? 'nie jest roślinne' : 'nie jest mięsne'
                        );
                      }
                      if (entryConflict && entryConflict.conflictingAllergens.length > 0) {
                        conflictReasons.push(
                          `zawiera: ${formatAllergenList(entryConflict.conflictingAllergens)}`
                        );
                      }
                      return (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 py-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#242522] dark:text-[#F1EEE5]">
                              {quantity}× {item.name}
                            </p>
                            <p className="text-[10px] text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                              {subtotalKcal.toLocaleString('pl-PL')} kcal · {item.weightG * quantity} g · {subtotalPricePln} PLN
                            </p>
                            {conflictReasons.length > 0 && (
                              <p className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                Konflikt ({conflictReasons.join(', ')})
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => updateComponentQty(item, -quantity)}
                            aria-label={`Usuń ${item.name} z racji`}
                            className="p-1 text-[#77776F] hover:text-[#DC2626] transition-colors shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="mt-2 border border-dashed border-[#242522]/25 dark:border-[#F1EEE5]/25 p-4 text-center text-xs text-[#77776F] dark:text-[#A3A39B]">
                    Wybierz co najmniej jeden składnik po lewej stronie lub załaduj jeden z szablonów powyżej.
                  </div>
                )}
              </div>

              {/* Price Breakdown & Add to Cart CTA */}
              <div className="space-y-3 border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 pt-4">
                <div className="space-y-1 text-xs tabular-nums">
                  <div className="flex justify-between text-[#5E5E56] dark:text-[#A3A39B]">
                    <span>Baza {activeTier.shortCode} (opakowanie + FRH + Aquatabs)</span>
                    <span>{activeTier.basePricePln} PLN</span>
                  </div>
                  <div className="flex justify-between text-[#5E5E56] dark:text-[#A3A39B]">
                    <span>Wybrane moduły żywnościowe ({summary.totalUnits} szt.)</span>
                    <span>{summary.componentsPricePln} PLN</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-2 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10">
                    <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      Cena jednej racji
                    </span>
                    <span className="font-condensed text-3xl font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      {summary.totalPricePln} PLN
                    </span>
                  </div>
                </div>

                {/* Free shipping meter */}
                <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3] dark:bg-[#171816] p-2.5 text-[11px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#5E5E56] dark:text-[#A3A39B]">
                      {orderSubtotalPln >= freeShippingThreshold
                        ? 'Darmowa dostawa Shopify odblokowana (>= 250 PLN)'
                        : `Do darmowej dostawy brakuje ${freeShippingThreshold - orderSubtotalPln} PLN`}
                    </span>
                    <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      {freeShippingProgressPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 w-full bg-[#242522]/12 dark:bg-[#F1EEE5]/12">
                    <div
                      style={{ width: `${freeShippingProgressPct}%` }}
                      className="h-full bg-[#242522] dark:bg-[#F1EEE5] transition-all duration-300"
                    />
                  </div>
                </div>

                {conflictingSelectedEntries.length > 0 && (
                  <div
                    role="alert"
                    className="border border-amber-700/40 dark:border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 p-3 text-[11px] text-amber-950 dark:text-amber-200 space-y-2"
                  >
                    <p className="font-semibold leading-snug">
                      Aby dodać rację do koszyka, usuń składniki kolidujące z wybranymi filtrami diety lub alergenów.
                    </p>
                    <button
                      type="button"
                      onClick={handleRemoveConflictingItems}
                      className="min-h-[34px] w-full border border-amber-800/40 dark:border-amber-300/50 bg-[#FFFFFF] dark:bg-[#171816] px-3 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-200 hover:bg-amber-800 hover:text-white dark:hover:bg-amber-300 dark:hover:text-[#171816] transition-colors"
                    >
                      Usuń kolidujące składniki ({conflictingSelectedEntries.length})
                    </button>
                  </div>
                )}

                {/* Quantity multiplier & Add CTA */}
                <div className="flex items-stretch gap-2.5">
                  <div
                    className="inline-flex items-center border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FAF8F3] dark:bg-[#171816] shrink-0"
                    aria-label="Liczba kompletów racji do dodania"
                  >
                    <button
                      type="button"
                      onClick={() => setRationOrderQty((q) => Math.max(1, q - 1))}
                      aria-label="Zmniejsz liczbę racji"
                      className="flex h-11 w-9 items-center justify-center hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-xs font-semibold tabular-nums">
                      {rationOrderQty}×
                    </span>
                    <button
                      type="button"
                      onClick={() => setRationOrderQty((q) => Math.min(10, q + 1))}
                      aria-label="Zwiększ liczbę racji"
                      className="flex h-11 w-9 items-center justify-center hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    ref={submitButtonRef}
                    type="button"
                    disabled={
                      summary.selectedEntries.length === 0 ||
                      conflictingSelectedEntries.length > 0
                    }
                    onClick={handleSubmitCustomRation}
                    className="flex flex-1 min-h-[44px] items-center justify-center gap-2 bg-[#242522] dark:bg-[#F1EEE5] px-3 sm:px-4 py-2.5 text-center text-xs font-semibold uppercase leading-tight tracking-[0.1em] sm:tracking-[0.12em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-normal sm:whitespace-nowrap tabular-nums"
                  >
                    <MilvitaCartIcon className="h-4 w-4 shrink-0" />
                    <span>Dodaj do koszyka · {orderSubtotalPln} PLN</span>
                  </button>
                </div>

                {addedFeedbackName && (
                  <div
                    role="status"
                    className="flex items-center justify-between gap-2 border border-[#14B8A6]/50 bg-[#14B8A6]/10 px-3 py-2 text-xs text-[#242522] dark:text-[#F1EEE5]"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Check className="h-4 w-4 shrink-0 text-[#14B8A6]" aria-hidden="true" />
                      <span className="truncate">Dodano: {addedFeedbackName}</span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenCart}
                      className="shrink-0 font-semibold underline underline-offset-4 hover:opacity-80"
                    >
                      Otwórz koszyk
                    </button>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
