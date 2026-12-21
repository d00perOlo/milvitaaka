import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
} from 'lucide-react';
import { MilvitaCartIcon } from './MilvitaCartIcon';
import {
  ALL_COMPARISON_RATION_IDS,
  computeRationNutrition,
  MAX_COMPARISON_RATIONS,
  RATION_PRODUCTS,
  RationProduct,
} from '../data/rations';
import { BuildYourSystemGuide } from './BuildYourSystemGuide';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import { MissionCalorieCalculator } from './MissionCalorieCalculator';
import { RevealHeading } from './Reveal';
import { SystemCaloriePlanner } from './SystemCaloriePlanner';
import { TopographicBackground } from './TopographicBackground';

interface InteractiveSystemToolsProps {
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct, quantity?: number) => void;
  onAddKitToCart: (entries: { product: RationProduct; quantity: number }[]) => void;
  onOpenBuilder?: () => void;
  comparedIds?: string[];
  onToggleCompare?: (productId: string) => void;
  onSetCompareIds?: (ids: string[]) => void;
  onOpenCompareDrawer?: () => void;
}

type SystemTab = 'calories' | 'builder' | 'comparison' | 'kit' | 'manual';

function getRationTabShortName(product: RationProduct): string {
  if (product.id === 'prod-energy') return 'LIGHT 12H';
  if (product.id === 'prod-24h') return 'CORE 24H';
  if (product.id === 'prod-field') return 'VEGE';
  return product.name;
}

function formatDurationDaysLabel(hours: number): string {
  const days = hours / 24;
  if (Number.isInteger(days)) {
    return days === 1 ? '1 doba' : `${days} doby`;
  }
  return `${days.toFixed(1).replace('.', ',')} doby`;
}

export function InteractiveSystemTools({
  onSelectProduct,
  onAddToCart,
  onAddKitToCart,
  onOpenBuilder,
  comparedIds: controlledCompareIds,
  onToggleCompare,
  onSetCompareIds,
  onOpenCompareDrawer,
}: InteractiveSystemToolsProps) {
  const [activeTab, setActiveTab] = useState<SystemTab>('calories');
  const [calorieMode, setCalorieMode] = useState<'mission' | 'zones'>('mission');
  const [localCompareIds, setLocalCompareIds] = useState<string[]>([
    'prod-energy',
    'prod-24h',
    'prod-field',
  ]);
  const [expandCompareContents, setExpandCompareContents] = useState(false);

  const activeCompareIds = controlledCompareIds ?? localCompareIds;

  const toggleInlineCompare = (productId: string) => {
    if (onToggleCompare) {
      onToggleCompare(productId);
      return;
    }
    setLocalCompareIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : prev.length >= MAX_COMPARISON_RATIONS
          ? prev
          : [...prev, productId]
    );
  };

  const applyInlineComparePreset = (ids: readonly string[]) => {
    if (onSetCompareIds) {
      onSetCompareIds([...ids]);
    } else {
      setLocalCompareIds([...ids]);
    }
  };

  const comparedEntries = useMemo(() => {
    return activeCompareIds
      .map((id) => RATION_PRODUCTS.find((p) => p.id === id))
      .filter((p): p is RationProduct => Boolean(p))
      .slice(0, MAX_COMPARISON_RATIONS)
      .map((product) => {
        const nut = computeRationNutrition(product);
        return {
          product,
          nut,
          grossWeightKg: nut.grossWeightG / 1000,
          netWeightKg: nut.netFoodWeightG / 1000,
          overheadG: Math.max(0, nut.grossWeightG - nut.netFoodWeightG),
        };
      });
  }, [activeCompareIds]);

  // --- KIT COMPOSER STATE ---
  const [kitQuantities, setKitQuantities] = useState<Record<string, number>>({
    'prod-24h': 1,
    'prod-energy': 1,
  });
  const [kitDays, setKitDays] = useState<number>(2);
  const [kitAddedFeedback, setKitAddedFeedback] = useState(false);

  const handleLoadIntoKit = (quantities: Record<string, number>, days: number) => {
    setKitQuantities(quantities);
    setKitDays(days);
    setActiveTab('kit');
  };

  const updateKitQty = (productId: string, delta: number) => {
    setKitQuantities((prev) => {
      const next = Math.max(0, Math.min(10, (prev[productId] || 0) + delta));
      return { ...prev, [productId]: next };
    });
  };

  const kitSummary = useMemo(() => {
    const selectedEntries = RATION_PRODUCTS.map((product) => ({
      product,
      quantity: kitQuantities[product.id] || 0,
      nutrition: computeRationNutrition(product),
    })).filter((e) => e.quantity > 0);

    const totalKcal = selectedEntries.reduce((s, e) => s + e.nutrition.kcal * e.quantity, 0);
    const totalGrossG = selectedEntries.reduce((s, e) => s + e.nutrition.grossWeightG * e.quantity, 0);
    const totalNetG = selectedEntries.reduce((s, e) => s + e.nutrition.netFoodWeightG * e.quantity, 0);
    const totalProtein = selectedEntries.reduce((s, e) => s + e.nutrition.proteinG * e.quantity, 0);
    const totalPrice = selectedEntries.reduce((s, e) => s + e.product.pricePln * e.quantity, 0);
    const totalUnits = selectedEntries.reduce((s, e) => s + e.quantity, 0);

    return {
      entries: selectedEntries.map(({ product, quantity }) => ({ product, quantity })),
      totalKcal,
      totalGrossKg: totalGrossG / 1000,
      totalNetKg: totalNetG / 1000,
      totalProtein,
      totalPrice,
      totalUnits,
      targetKcal: kitDays * 3000,
    };
  }, [kitQuantities, kitDays]);

  const handleCommitKit = () => {
    if (kitSummary.entries.length === 0) return;
    onAddKitToCart(kitSummary.entries);
    setKitAddedFeedback(true);
    window.setTimeout(() => setKitAddedFeedback(false), 1800);
  };

  const tabs: { id: SystemTab; label: string; subtitle: string }[] = [
    { id: 'calories', label: 'Kalkulator kalorii', subtitle: 'Waga, czas misji i wysiłek' },
    { id: 'builder', label: 'Kreator doboru', subtitle: 'Przewodnik krok po kroku' },
    { id: 'comparison', label: 'Porównanie', subtitle: 'Light 12h · Core 24h · Vege' },
    { id: 'kit', label: 'Kalkulator zestawu', subtitle: 'Symulacja kalorii i wagi' },
    { id: 'manual', label: 'Instrukcja polowa', subtitle: 'Przygotowanie i trwałość' },
  ];

  return (
    <section
      id="system-workspace"
      className="relative overflow-hidden border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5] dark:bg-[#171816] py-16 sm:py-24 transition-colors duration-200"
    >
      <FieldManualGrain />
      <TopographicBackground variant="light" />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <RevealHeading>
          <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  Jak działa system MILVITA
                </p>
                <FieldStamp label="CFG // 12-24H" />
              </div>
              <h2 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                Narzędzia konfiguracji i&nbsp;wiedza polowa
              </h2>
            </div>
            <div className="flex flex-col gap-3 md:items-end">
              <p className="type-prose text-sm text-[#77776F] dark:text-[#A3A39B]">
                Oblicz dzienne zapotrzebowanie na podstawie intensywności aktywności, porównaj parametry netto lub skomponuj indywidualny zestaw z&nbsp;natychmiastowym podglądem kalorii i&nbsp;wagi.
              </p>
              {onOpenBuilder && (
                <button
                  type="button"
                  onClick={onOpenBuilder}
                  className="inline-flex min-h-[38px] items-center justify-center gap-2 self-start md:self-end border border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] px-4 py-1.5 text-center text-xs font-semibold uppercase tracking-[0.1em] sm:tracking-[0.11em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-90 transition-opacity whitespace-normal sm:whitespace-nowrap shrink-0"
                >
                  Konfigurator własnej racji (12H / 24H / 48H)
                </button>
              )}
            </div>
          </div>
        </RevealHeading>

        {/* Functional 5-tab bar */}
        <div
          role="tablist"
          aria-label="Narzędzia konfiguracji MILVITA"
          className="mt-8 grid grid-cols-2 gap-2 md:grid-cols-5"
        >
          {tabs.map((tab, index) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`border p-3 sm:p-4 text-left transition-colors ${
                  index === 0 ? 'col-span-2 md:col-span-1' : ''
                } ${
                  isActive
                    ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                    : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522]/40 dark:hover:border-[#F1EEE5]/40'
                }`}
              >
                <div className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.1em] sm:tracking-[0.12em]">
                  {tab.label}
                </div>
                <div className="mt-1 text-xs opacity-75 line-clamp-2 sm:truncate">{tab.subtitle}</div>
              </button>
            );
          })}
        </div>

        {/* PANEL 0: INTERACTIVE MISSION CALORIE CALCULATOR & ADVANCED 24H ZONE PLANNER */}
        {activeTab === 'calories' && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="inline-flex self-start border border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] p-1"
                role="group"
                aria-label="Tryb kalkulatora kalorii"
              >
                <button
                  type="button"
                  aria-pressed={calorieMode === 'mission'}
                  onClick={() => setCalorieMode('mission')}
                  className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    calorieMode === 'mission'
                      ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                  }`}
                >
                  Kalkulator misji
                </button>
                <button
                  type="button"
                  aria-pressed={calorieMode === 'zones'}
                  onClick={() => setCalorieMode('zones')}
                  className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    calorieMode === 'zones'
                      ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                  }`}
                >
                  Planer stref 24h
                </button>
              </div>
              <p className="text-xs text-[#77776F] dark:text-[#A3A39B]">
                {calorieMode === 'mission'
                  ? 'Szybki dobór racji na podstawie wagi, czasu misji i intensywności wysiłku.'
                  : 'Szczegółowy rozkład dobowy w strefach wysiłku z uwzględnieniem wagi plecaka i termiki.'}
              </p>
            </div>

            {calorieMode === 'mission' ? (
              <MissionCalorieCalculator
                onSelectProduct={onSelectProduct}
                onAddToCart={onAddToCart}
                onAddKitToCart={onAddKitToCart}
                onLoadIntoKit={handleLoadIntoKit}
              />
            ) : (
              <SystemCaloriePlanner
                onSelectProduct={onSelectProduct}
                onAddKitToCart={onAddKitToCart}
                onLoadIntoKit={handleLoadIntoKit}
              />
            )}
          </div>
        )}

        {/* PANEL 1: BUILD YOUR SYSTEM (STEP-BY-STEP GUIDE) */}
        {activeTab === 'builder' && (
          <BuildYourSystemGuide
            onSelectProduct={onSelectProduct}
            onAddKitToCart={onAddKitToCart}
            onLoadIntoKit={handleLoadIntoKit}
          />
        )}

        {/* PANEL 2: COMPARISON */}
        {activeTab === 'comparison' && (
          <div className="font-archivo mt-6 space-y-4">
            {/* Multi-Select Selector Strip (2 or 3 across LIGHT 12H, CORE 24H, VEGE) */}
            <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 sm:p-5">
              <div className="flex flex-col gap-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
                    Porównywarka racji MILVITA · wybierz 2 lub 3 warianty (
                    <span className="type-mono-spec">
                      {comparedEntries.length}/{MAX_COMPARISON_RATIONS}
                    </span>
                    )
                  </div>
                  <p className="mt-0.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
                    Zestaw obok siebie czas działania, wartość energetyczną (<span className="type-mono-spec">kcal / kJ</span>), makroskładniki, masę i zawartość.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyInlineComparePreset(ALL_COMPARISON_RATION_IDS)}
                    className="border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                  >
                    Wszystkie (<span className="type-mono-spec">{MAX_COMPARISON_RATIONS}</span>) · Light · Core · Vege
                  </button>
                  {onOpenCompareDrawer && (
                    <button
                      type="button"
                      onClick={onOpenCompareDrawer}
                      className="inline-flex items-center gap-1.5 bg-[#242522] dark:bg-[#F1EEE5] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
                    >
                      <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                      Widok z wykresem
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {RATION_PRODUCTS.map((product) => {
                  const isSelected = activeCompareIds.includes(product.id);
                  const nut = computeRationNutrition(product);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => toggleInlineCompare(product.id)}
                      aria-pressed={isSelected}
                      className={`flex items-center justify-between gap-2 border p-3 text-left transition-colors ${
                        isSelected
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                          : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/50 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider opacity-80">
                          <span
                            className="inline-block h-2 w-2 shrink-0"
                            style={{ backgroundColor: product.accentColor }}
                            aria-hidden="true"
                          />
                          <span className="type-mono-spec">{product.durationHours}H</span>
                        </div>
                        <div className="mt-0.5 text-xs font-semibold truncate">
                          {getRationTabShortName(product)}
                        </div>
                        <div className="type-mono-spec text-[10px] opacity-75">
                          {nut.kcal.toLocaleString('pl-PL')} kcal · {(nut.grossWeightG / 1000).toFixed(2)} kg
                        </div>
                      </div>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center border ${
                          isSelected
                            ? 'border-[#F1EEE5]/40 dark:border-[#171816]/40 bg-[#F1EEE5]/15 dark:bg-[#171816]/15'
                            : 'border-[#242522]/20 dark:border-[#F1EEE5]/20'
                        }`}
                      >
                        {isSelected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {comparedEntries.length < 2 && (
                <p className="mt-3 text-xs text-[#77776F] dark:text-[#A3A39B]">
                  Zaznacz minimum 2 racje powyżej, aby porównać parametry w tabeli obok siebie.
                </p>
              )}
            </div>

            {comparedEntries.length > 0 && (
              <div className="overflow-x-auto border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]">
                <table className="w-full min-w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 align-top">
                      <th className="sticky left-0 z-10 w-[128px] min-w-[128px] sm:w-[190px] sm:min-w-[190px] border-r border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5] dark:bg-[#171816] p-2.5 sm:p-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                        Specyfikacja racji
                      </th>
                      {comparedEntries.map(({ product }) => (
                        <th
                          key={product.id}
                          className="min-w-[155px] sm:min-w-[185px] border-l border-[#242522]/12 dark:border-[#F1EEE5]/12 p-3 sm:p-4 align-top font-normal"
                        >
                          <div
                            className="mb-2.5 h-1 w-full"
                            style={{ backgroundColor: product.accentColor }}
                            aria-hidden="true"
                          />
                          <div className="type-mono-spec text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                            {product.sku} · {product.brandLine}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product.slug)}
                            className="mt-0.5 block text-left text-sm font-semibold text-[#242522] dark:text-[#F1EEE5] hover:underline"
                          >
                            {product.name}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10">
                    <tr>
                      <td className="sticky left-0 z-10 border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-2.5 sm:p-4 font-medium text-[#77776F] dark:text-[#A3A39B]">
                        Całkowity czas trwania
                      </td>
                      {comparedEntries.map(({ product }) => (
                        <td
                          key={product.id}
                          className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 p-3 sm:p-4"
                        >
                          <div className="type-mono-spec text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {product.durationHours} h ({formatDurationDaysLabel(product.durationHours)})
                          </div>
                          <div className="type-mono-spec mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                            {product.mealsCount} dania · {product.portionsCount} porcji
                          </div>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="sticky left-0 z-10 border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-2.5 sm:p-4 font-medium text-[#77776F] dark:text-[#A3A39B]">
                        Wartość energetyczna (kcal / kJ)
                      </td>
                      {comparedEntries.map(({ product, nut }) => (
                        <td
                          key={product.id}
                          className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 p-3 sm:p-4"
                        >
                          <div className="type-mono-spec text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {nut.kcal.toLocaleString('pl-PL')} kcal
                          </div>
                          <div className="type-mono-spec mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                            {nut.kj.toLocaleString('pl-PL')} kJ
                          </div>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="sticky left-0 z-10 border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-2.5 sm:p-4 font-medium text-[#77776F] dark:text-[#A3A39B]">
                        Białko, Węglowodany i Tłuszcze
                      </td>
                      {comparedEntries.map(({ product, nut }) => (
                        <td
                          key={product.id}
                          className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 p-3 sm:p-4 space-y-1"
                        >
                          <div className="flex h-2 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10 mb-2">
                            <div style={{ width: `${nut.proteinPct}%`, backgroundColor: '#14B8A6' }} />
                            <div style={{ width: `${nut.carbsPct}%`, backgroundColor: '#DC2626' }} />
                            <div style={{ width: `${nut.fatPct}%`, backgroundColor: '#84CC16' }} />
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#77776F] dark:text-[#A3A39B]">Białko</span>
                            <span className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {nut.proteinG} g ({nut.proteinPct}%)
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#77776F] dark:text-[#A3A39B]">Węglowodany</span>
                            <span className="type-mono-spec font-medium text-[#242522] dark:text-[#F1EEE5]">
                              {nut.carbsG} g ({nut.carbsPct}%)
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#77776F] dark:text-[#A3A39B]">Tłuszcze</span>
                            <span className="type-mono-spec font-medium text-[#242522] dark:text-[#F1EEE5]">
                              {nut.fatG} g ({nut.fatPct}%)
                            </span>
                          </div>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="sticky left-0 z-10 border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-2.5 sm:p-4 font-medium text-[#77776F] dark:text-[#A3A39B]">
                        Masa całkowita / Netto
                      </td>
                      {comparedEntries.map(({ product, nut, grossWeightKg, netWeightKg, overheadG }) => (
                        <td
                          key={product.id}
                          className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 p-3 sm:p-4"
                        >
                          <div className="type-mono-spec text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {grossWeightKg.toFixed(2)} kg brutto ({nut.grossWeightG} g)
                          </div>
                          <div className="type-mono-spec mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                            {netWeightKg.toFixed(2)} kg żywności · +{overheadG} g opak.
                          </div>
                        </td>
                      ))}
                    </tr>

                    <tr className="align-top">
                      <td className="sticky left-0 z-10 border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-2.5 sm:p-4 font-medium text-[#77776F] dark:text-[#A3A39B]">
                        <div>Lista zawartości</div>
                        <button
                          type="button"
                          onClick={() => setExpandCompareContents((prev) => !prev)}
                          className="mt-2 inline-flex items-center gap-1 border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]"
                        >
                          {expandCompareContents ? (
                            <>
                              <ChevronUp className="h-3 w-3" />
                              Zwiń
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3 w-3" />
                              Rozwiń wszystkie
                            </>
                          )}
                        </button>
                      </td>
                      {comparedEntries.map(({ product }) => {
                        const visibleParts = expandCompareContents
                          ? product.components
                          : product.components.slice(0, 5);
                        const restCount = Math.max(0, product.components.length - visibleParts.length);
                        return (
                          <td
                            key={product.id}
                            className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 p-3 sm:p-4 align-top"
                          >
                            <div className="type-mono-spec mb-1.5 text-[10px] uppercase text-[#77776F] dark:text-[#A3A39B]">
                              {product.components.length} pozycji
                            </div>
                            <ul className="space-y-1 text-[11px] leading-snug">
                              {visibleParts.map((comp) => (
                                <li
                                  key={comp.id}
                                  className="flex items-start justify-between gap-2 border-b border-[#242522]/6 dark:border-[#F1EEE5]/6 pb-1 last:border-b-0 last:pb-0"
                                >
                                  <span className="text-[#242522] dark:text-[#F1EEE5]">
                                    {comp.name}
                                  </span>
                                  <span className="type-mono-spec shrink-0 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                    {comp.weightG}g
                                  </span>
                                </li>
                              ))}
                            </ul>
                            {restCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandCompareContents(true)}
                                className="mt-2 type-mono-spec text-[10px] font-medium text-[#242522] dark:text-[#F1EEE5] underline underline-offset-2"
                              >
                                +{restCount} więcej pozycji
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>

                    <tr className="bg-[#F1EEE5]/40 dark:bg-[#171816]/40">
                      <td className="sticky left-0 z-10 border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5] dark:bg-[#171816] p-2.5 sm:p-4 font-medium text-[#77776F] dark:text-[#A3A39B]">
                        Cena i zakup
                      </td>
                      {comparedEntries.map(({ product }) => (
                        <td
                          key={product.id}
                          className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 p-3 sm:p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="type-mono-spec text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {product.pricePln} PLN
                            </span>
                            <button
                              type="button"
                              onClick={() => onAddToCart(product, 1)}
                              className="min-h-[34px] bg-[#242522] dark:bg-[#F1EEE5] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 whitespace-nowrap"
                            >
                              Dodaj
                            </button>
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* PANEL 3: KIT COMPOSER */}
        {activeTab === 'kit' && (
          <div className="mt-6 grid grid-cols-1 gap-8 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Kalkulator zapasu do koszyka
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#77776F] dark:text-[#A3A39B]">Cel dni w terenie:</span>
                  {[1, 2, 3, 5].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setKitDays(days)}
                      className={`px-2.5 py-1 border text-xs tabular-nums ${
                        kitDays === days
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                          : 'border-[#242522]/20 dark:border-[#F1EEE5]/20'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border-y border-[#242522]/12 dark:border-[#F1EEE5]/12">
                {RATION_PRODUCTS.map((product) => {
                  const nut = computeRationNutrition(product);
                  const qty = kitQuantities[product.id] || 0;
                  return (
                    <div
                      key={product.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="h-8 w-1 shrink-0"
                          style={{ backgroundColor: product.accentColor }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-sm text-[#242522] dark:text-[#F1EEE5] truncate">
                            {product.name}
                          </div>
                          <div className="text-xs text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                            {nut.kcal.toLocaleString('pl-PL')} kcal · {(nut.grossWeightG / 1000).toFixed(2)} kg · {product.pricePln} PLN
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateKitQty(product.id, -1)}
                          aria-label={`Usuń sztukę ${product.name}`}
                          className="flex h-9 w-9 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 hover:border-[#242522] dark:hover:border-[#F1EEE5]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateKitQty(product.id, 1)}
                          aria-label={`Dodaj sztukę ${product.name}`}
                          className="flex h-9 w-9 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 hover:border-[#242522] dark:hover:border-[#F1EEE5]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between bg-[#F1EEE5] dark:bg-[#171816] border border-[#242522]/12 dark:border-[#F1EEE5]/12 p-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Podsumowanie Twojego zestawu
                </div>

                <div className="mt-3 text-3xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {kitSummary.totalKcal.toLocaleString('pl-PL')} kcal
                </div>
                <p className="mt-1 text-xs text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                  Cel referencyjny dla {kitDays} dni: {kitSummary.targetKcal.toLocaleString('pl-PL')} kcal (
                  {Math.round((kitSummary.totalKcal / Math.max(1, kitSummary.targetKcal)) * 100)}%)
                </p>

                <dl className="mt-5 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border-y border-[#242522]/12 dark:border-[#F1EEE5]/12 text-xs tabular-nums">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#77776F] dark:text-[#A3A39B]">Liczba pakietów</dt>
                    <dd className="font-semibold">{kitSummary.totalUnits} szt.</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#77776F] dark:text-[#A3A39B]">Masa żywności netto</dt>
                    <dd className="font-semibold">{kitSummary.totalNetKg.toFixed(2)} kg</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#77776F] dark:text-[#A3A39B]">Masa całkowita brutto</dt>
                    <dd className="font-semibold">{kitSummary.totalGrossKg.toFixed(2)} kg</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#77776F] dark:text-[#A3A39B]">Białko łącznie</dt>
                    <dd className="font-semibold">{kitSummary.totalProtein} g</dd>
                  </div>
                  <div className="flex justify-between py-2.5 text-sm">
                    <dt className="font-medium">Wartość zestawu</dt>
                    <dd className="font-semibold">{kitSummary.totalPrice.toLocaleString('pl-PL')} PLN</dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                disabled={kitSummary.entries.length === 0}
                onClick={handleCommitKit}
                className="group mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 bg-[#242522] dark:bg-[#F1EEE5] px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] transition-opacity hover:opacity-85 disabled:opacity-40"
              >
                {kitAddedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Dodano zestaw do koszyka</span>
                  </>
                ) : (
                  <>
                    <MilvitaCartIcon
                      count={kitSummary.entries.length > 0 ? 1 : 0}
                      inverted
                      animateOnChange={false}
                      className="h-4 w-4"
                    />
                    <span>Dodaj cały zestaw do koszyka</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* PANEL 4: MANUAL */}
        {activeTab === 'manual' && (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {[
              {
                step: '01 · Przygotowanie na zimno',
                title: 'Spożycie natychmiastowe bez użycia sprzętu',
                body: 'Wszystkie dania retortowe (serie CORE i VEGE) oraz batony (LIGHT 12H) są fabrycznie gotowe do spożycia. W warunkach marszowych otwórz saszetkę przy nacięciu bocznym i jedz bezpośrednio.',
              },
              {
                step: '02 · Podgrzewacz bezpłomieniowy FRH',
                title: 'Ciepły posiłek w 8–10 minut bez ognia',
                body: 'Wsuń zamkniętą saszetkę z daniem do rękawa FRH, dolej 45 ml dowolnej wody w stanie ciekłym do linii oznaczenia, zagnij górną krawędź rękawa i oprzyj pod lekkim kątem. Zachowaj ostrożność przy gorącej parze.',
              },
              {
                step: '03 · Nawodnienie i elektrolity',
                title: 'Rozpuszczanie izotoników oraz uzdatnianie wody',
                body: 'Rozpuść saszetkę elektrolitową lub izotonik w 250–300 ml wody i wymieszaj przez 20–30 sekund. Każda racja MILVITA (LIGHT 12H, CORE 24H i VEGE) zawiera tabletki Aquatabs do uzdatniania wody w terenie (1 tabletka na 1 litr wody, odczekaj 30 minut).',
              },
              {
                step: '04 · Przechowywanie i mróz',
                title: 'Stabilność 36–48 miesięcy w temperaturach od -15°C do +30°C',
                body: 'Przechowuj w suchym miejscu bez długotrwałej ekspozycji powyżej +40°C. Batony owsiano-orzechowe oraz czekolada 70% zachowują odpowiednią plastyczność nawet w temperaturach ujemnych.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-6"
              >
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  {item.step}
                </div>
                <h3 className="mt-2 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {item.title}
                </h3>
                <p className="type-prose mt-3 text-sm text-[#77776F] dark:text-[#A3A39B]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
