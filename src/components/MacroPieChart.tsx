import { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ComputedNutrition, RationProduct } from '../data/rations';
import {
  computeScaledNutrition,
  formatMetricWithUnit,
  formatNutrientNumber,
  formatWeightSummary,
  MISSING_DATA_LABEL,
  NUTRITION_SERVING_SCOPES,
  NutritionServingScope,
} from '../utils/nutritionMetrics';
import { RevealHeading } from './Reveal';

interface MacroPieChartProps {
  product: RationProduct;
  nutrition: ComputedNutrition;
  scope?: NutritionServingScope;
  onScopeChange?: (scope: NutritionServingScope) => void;
}

type MetricMode = 'energy' | 'mass';

interface MacroSlice {
  name: string;
  key: 'protein' | 'carbs' | 'fat';
  grams: number | null;
  kcal: number | null;
  energyPct: number | null;
  massPct: number | null;
  color: string;
  accentLabel: string;
  factor: string;
  role: string;
}

const MACRO_ACCENT_COLORS = {
  protein: '#14B8A6', // Turkus (LIGHT 12H)
  carbs: '#DC2626',   // Szkarłatna czerwień (CORE 24H)
  fat: '#84CC16',     // Limonkowy (VEGE)
} as const;

export function MacroPieChart({
  product,
  nutrition,
  scope: controlledScope,
  onScopeChange,
}: MacroPieChartProps) {
  const [internalScope, setInternalScope] = useState<NutritionServingScope>('package');
  const [metricMode, setMetricMode] = useState<MetricMode>('energy');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const activeScope = controlledScope ?? internalScope;
  const setScope = (next: NutritionServingScope) => {
    if (onScopeChange) {
      onScopeChange(next);
    } else {
      setInternalScope(next);
    }
  };

  useEffect(() => {
    setActiveIndex(null);
  }, [product.id, activeScope]);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMediaChange = () => setPrefersReducedMotion(media.matches);
    media.addEventListener('change', onMediaChange);

    return () => {
      observer.disconnect();
      media.removeEventListener('change', onMediaChange);
    };
  }, []);

  const scaled = useMemo(
    () => computeScaledNutrition(product, nutrition, activeScope),
    [product, nutrition, activeScope]
  );

  const valueDecimals = activeScope === 'package' ? 0 : 1;

  const macroData: MacroSlice[] = useMemo(
    () => [
      {
        name: 'Białko',
        key: 'protein',
        grams: scaled.proteinG,
        kcal: scaled.proteinKcal,
        energyPct: scaled.proteinPct,
        massPct: scaled.proteinMassPct,
        color: MACRO_ACCENT_COLORS.protein,
        accentLabel: 'Turkusowy',
        factor: '4 kcal/g',
        role: 'Regeneracja mięśniowa i wsparcie wydolności w wielogodzinnym wysiłku',
      },
      {
        name: 'Węglowodany',
        key: 'carbs',
        grams: scaled.carbsG,
        kcal: scaled.carbsKcal,
        energyPct: scaled.carbsPct,
        massPct: scaled.carbsMassPct,
        color: MACRO_ACCENT_COLORS.carbs,
        accentLabel: 'Szkarłatny',
        factor: '4 kcal/g',
        role: 'Stabilne źródło glikogenu dla tempa podejścia i funkcji poznawczych',
      },
      {
        name: 'Tłuszcze',
        key: 'fat',
        grams: scaled.fatG,
        kcal: scaled.fatKcal,
        energyPct: scaled.fatPct,
        massPct: scaled.fatMassPct,
        color: MACRO_ACCENT_COLORS.fat,
        accentLabel: 'Limonkowy',
        factor: '9 kcal/g',
        role: 'Skoncentrowana rezerwa energii przy minimalnej objętości ładunku',
      },
    ],
    [scaled]
  );

  const hasChartValues = useMemo(
    () =>
      macroData.some((slice) => {
        const val = metricMode === 'energy' ? slice.energyPct : slice.grams;
        return val !== null && val > 0;
      }),
    [macroData, metricMode]
  );

  const chartData = useMemo(
    () =>
      macroData.map((m) => ({
        ...m,
        value:
          metricMode === 'energy'
            ? m.energyPct ?? 0
            : m.grams ?? 0,
      })),
    [macroData, metricMode]
  );

  const activeSlice = activeIndex !== null ? macroData[activeIndex] : null;
  const densityBarPct =
    scaled.energyDensityKcalPer100g !== null
      ? Math.min(100, Math.round((scaled.energyDensityKcalPer100g / 300) * 100))
      : 0;

  return (
    <section
      aria-label="Wizualizacja wartości odżywczych i podziału makroskładników"
      className="mt-14 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-12"
    >
      {/* Editorial Section Header + Interactive Basis & Metric Switchers */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <RevealHeading>
          <div className="max-w-2xl">
            <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
              NAUKA ŻYWIENIA · ANALIZA MAKROSKŁADNIKÓW I GĘSTOŚCI ENERGETYCZNEJ
            </p>
            <h2 className="font-condensed mt-2 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]">
              Energia, gęstość kaloryczna i&nbsp;bilans makroskładników
            </h2>
          </div>
        </RevealHeading>

        <div className="flex flex-wrap items-center gap-3">
          {/* Serving Scope Selector: Całe opakowanie / Na porcję / Na 100 g */}
          <div
            role="group"
            aria-label="Jednostka przeliczenia wartości odżywczych"
            className="inline-flex flex-wrap border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-0.5"
          >
            {NUTRITION_SERVING_SCOPES.map((option) => {
              const isSelected = activeScope === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setScope(option.id)}
                  aria-pressed={isSelected}
                  className={`min-h-[34px] px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                      : 'text-[#242522] dark:text-[#F1EEE5]/85 hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10'
                  }`}
                >
                  {option.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Metric Mode Selector: % kcal vs Gramy */}
          <div
            role="group"
            aria-label="Tryb prezentacji wykresu kołowego"
            className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-0.5"
          >
            <button
              type="button"
              onClick={() => setMetricMode('energy')}
              aria-pressed={metricMode === 'energy'}
              className={`min-h-[34px] px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                metricMode === 'energy'
                  ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                  : 'text-[#242522] dark:text-[#F1EEE5]/85 hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10'
              }`}
            >
              Udział (% kcal)
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('mass')}
              aria-pressed={metricMode === 'mass'}
              className={`min-h-[34px] px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                metricMode === 'mass'
                  ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                  : 'text-[#242522] dark:text-[#F1EEE5]/85 hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10'
              }`}
            >
              Masa (g)
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Editorial KPI Strip: Energy, Density, Weight, Portions */}
      <div className="mt-6 grid grid-cols-1 gap-px border border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#242522]/12 dark:bg-[#F1EEE5]/12 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Total / Scaled Energy */}
        <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
              Energia · {scaled.scopeLabel}
            </span>
            <span
              className="inline-block h-2 w-2 shrink-0"
              style={{ backgroundColor: product.accentColor }}
              aria-hidden="true"
            />
          </div>
          <div className="mt-3">
            <div className="font-condensed text-3xl sm:text-4xl font-medium leading-none tracking-tight tabular-nums text-[#242522] dark:text-[#F1EEE5]">
              {scaled.kcal !== null
                ? `${formatNutrientNumber(scaled.kcal, valueDecimals)} kcal`
                : MISSING_DATA_LABEL}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
              <span>
                {scaled.kj !== null
                  ? `${formatNutrientNumber(scaled.kj, valueDecimals)} kJ`
                  : MISSING_DATA_LABEL}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {scaled.referenceMassG !== null
                  ? `baza ${formatNutrientNumber(scaled.referenceMassG, 1)} g żywności`
                  : `baza: ${MISSING_DATA_LABEL}`}
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: Energy Density (kcal / 100 g) */}
        <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
              Gęstość energetyczna
            </span>
            <span className="type-mono-spec text-[10px] uppercase text-[#5E5E56] dark:text-[#A3A39B]">
              kcal / 100 g
            </span>
          </div>
          <div className="mt-3">
            <div className="font-condensed text-3xl sm:text-4xl font-medium leading-none tracking-tight tabular-nums text-[#242522] dark:text-[#F1EEE5]">
              {scaled.energyDensityKcalPer100g !== null
                ? `${formatNutrientNumber(scaled.energyDensityKcalPer100g, 1)}`
                : MISSING_DATA_LABEL}
              {scaled.energyDensityKcalPer100g !== null && (
                <span className="ml-1.5 text-base font-normal text-[#5E5E56] dark:text-[#A3A39B]">
                  kcal/100 g
                </span>
              )}
            </div>

            {scaled.energyDensityKcalPer100g !== null ? (
              <>
                <div className="mt-2.5 h-[3px] w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                  <div
                    className={`h-full ${
                      prefersReducedMotion ? '' : 'transition-all duration-500 ease-out'
                    }`}
                    style={{
                      width: `${densityBarPct}%`,
                      backgroundColor: product.accentColor,
                    }}
                  />
                </div>
                <div className="mt-1.5 text-[11px] tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                  Brutto z opakowaniem:{' '}
                  {scaled.grossEnergyDensityKcalPer100g !== null
                    ? `${formatNutrientNumber(scaled.grossEnergyDensityKcalPer100g, 1)} kcal/100 g`
                    : MISSING_DATA_LABEL}
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                Brak masy żywności do obliczenia gęstości.
              </p>
            )}
          </div>
        </div>

        {/* KPI 3: Product Mass (Netto / Brutto) */}
        <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
              Masa produktu
            </span>
            <span className="type-mono-spec text-[10px] uppercase text-[#5E5E56] dark:text-[#A3A39B]">
              Netto / Brutto
            </span>
          </div>
          <div className="mt-3">
            <div className="font-condensed text-3xl sm:text-4xl font-medium leading-none tracking-tight tabular-nums text-[#242522] dark:text-[#F1EEE5]">
              {scaled.netFoodWeightG !== null
                ? `${formatNutrientNumber(scaled.netFoodWeightG, 0)} g`
                : MISSING_DATA_LABEL}
            </div>
            <div className="mt-2 text-xs tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
              Brutto pakietu:{' '}
              <strong className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                {formatWeightSummary(scaled.grossWeightG)}
              </strong>
            </div>
          </div>
        </div>

        {/* KPI 4: Portions & Meals */}
        <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
              Porcje i podział dnia
            </span>
            <span className="type-mono-spec text-[10px] uppercase text-[#5E5E56] dark:text-[#A3A39B]">
              {scaled.durationHours !== null ? `${scaled.durationHours}H` : MISSING_DATA_LABEL}
            </span>
          </div>
          <div className="mt-3">
            <div className="font-condensed text-3xl sm:text-4xl font-medium leading-none tracking-tight tabular-nums text-[#242522] dark:text-[#F1EEE5]">
              {scaled.portionsCount !== null
                ? `${scaled.portionsCount} porcji`
                : MISSING_DATA_LABEL}
            </div>
            <div className="mt-2 text-xs tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
              {scaled.portionWeightG !== null
                ? `~${formatNutrientNumber(scaled.portionWeightG, 1)} g / porcja`
                : MISSING_DATA_LABEL}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              {scaled.mealsCount !== null
                ? `${scaled.mealsCount} dania główne`
                : `dania: ${MISSING_DATA_LABEL}`}
            </div>
          </div>
        </div>
      </div>

      {/* Donut Chart + Macro Breakdown Panel */}
      <div className="mt-4 grid grid-cols-1 gap-8 border border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#FFFFFF] dark:bg-[#1F211E] p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
        {/* Left: Recharts Donut Chart */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative w-full max-w-[300px] h-[270px]">
            {hasChartValues ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    key={`${product.id}-${metricMode}-${activeScope}`}
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={102}
                    paddingAngle={2.5}
                    startAngle={90}
                    endAngle={-270}
                    dataKey="value"
                    isAnimationActive={!prefersReducedMotion}
                    animationDuration={450}
                    onMouseEnter={(_, index) => setActiveIndex(index)}
                    onMouseLeave={() => setActiveIndex(null)}
                    onClick={(_, index) =>
                      setActiveIndex((prev) => (prev === index ? null : index))
                    }
                  >
                    {chartData.map((entry, index) => {
                      const isSelected = activeIndex === index;
                      const isDimmed = activeIndex !== null && activeIndex !== index;
                      return (
                        <Cell
                          key={`cell-${entry.key}`}
                          fill={entry.color}
                          fillOpacity={isDimmed ? 0.3 : 1}
                          stroke={isDark ? '#1F211E' : '#FFFFFF'}
                          strokeWidth={isSelected ? 3 : 1.5}
                          className="cursor-pointer transition-opacity duration-200 outline-none"
                        />
                      );
                    })}
                  </Pie>
                  <Tooltip
                    wrapperStyle={{ zIndex: 30 }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload as MacroSlice;
                      return (
                        <div className="border border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#171816] p-3 text-xs shadow-md">
                          <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.name}
                          </div>
                          <div className="mt-1.5 text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                            Masa:{' '}
                            <strong className="text-[#242522] dark:text-[#F1EEE5]">
                              {formatMetricWithUnit(item.grams, 'g', valueDecimals)}
                            </strong>{' '}
                            {item.massPct !== null ? `(${item.massPct}% makro)` : ''}
                          </div>
                          <div className="text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                            Energia:{' '}
                            <strong className="text-[#242522] dark:text-[#F1EEE5]">
                              {formatMetricWithUnit(item.kcal, 'kcal', valueDecimals)}
                            </strong>{' '}
                            {item.energyPct !== null ? `(${item.energyPct}% kcal)` : ''}
                          </div>
                          <div className="text-[10px] text-[#5E5E56] dark:text-[#A3A39B] mt-1">
                            {scaled.scopeLabel} · {item.factor}
                          </div>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full w-full items-center justify-center border border-dashed border-[#242522]/20 dark:border-[#F1EEE5]/20">
                <span className="text-xs uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                  {MISSING_DATA_LABEL}
                </span>
              </div>
            )}

            {/* Donut Center Readout */}
            {hasChartValues && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#5E5E56] dark:text-[#A3A39B]">
                  {activeSlice ? activeSlice.name : scaled.scopeLabel}
                </span>
                <span className="font-condensed text-2xl sm:text-[28px] font-medium leading-none tabular-nums text-[#242522] dark:text-[#F1EEE5] mt-1">
                  {activeSlice
                    ? metricMode === 'energy'
                      ? activeSlice.energyPct !== null
                        ? `${activeSlice.energyPct}%`
                        : MISSING_DATA_LABEL
                      : formatMetricWithUnit(activeSlice.grams, 'g', valueDecimals)
                    : metricMode === 'energy'
                      ? formatMetricWithUnit(scaled.kcal, 'kcal', valueDecimals)
                      : formatMetricWithUnit(scaled.totalMacroG, 'g', valueDecimals)}
                </span>
                <span className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B] mt-1 tabular-nums">
                  {activeSlice
                    ? `${formatMetricWithUnit(activeSlice.kcal, 'kcal', valueDecimals)} · ${formatMetricWithUnit(activeSlice.grams, 'g', valueDecimals)}`
                    : metricMode === 'energy'
                      ? `${formatMetricWithUnit(scaled.totalMacroG, 'g', valueDecimals)} makro`
                      : formatMetricWithUnit(scaled.kcal, 'kcal', valueDecimals)}
                </span>
              </div>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            {macroData.map((m, idx) => (
              <button
                key={m.key}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex((prev) => (prev === idx ? null : idx))}
                className={`inline-flex items-center gap-1.5 transition-opacity ${
                  activeIndex !== null && activeIndex !== idx ? 'opacity-40' : 'opacity-100'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0"
                  style={{ backgroundColor: m.color }}
                />
                <span className="tabular-nums">
                  {m.name} (
                  {metricMode === 'energy'
                    ? m.energyPct !== null
                      ? `${m.energyPct}%`
                      : MISSING_DATA_LABEL
                    : formatMetricWithUnit(m.grams, 'g', valueDecimals)}
                  )
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Thin Linear Proportion Bar & 3 Macro Cards */}
        <div className="lg:col-span-7 space-y-4">
          <div className="border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
                Proporcje makroskładników · {scaled.scopeLabel}
              </span>
              <p className="mt-0.5 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                {NUTRITION_SERVING_SCOPES.find((s) => s.id === activeScope)?.description}
              </p>
            </div>
            <span className="type-mono-spec text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
              Błonnik: {formatMetricWithUnit(scaled.fiberG, 'g', valueDecimals)}
            </span>
          </div>

          {/* Continuous Editorial Proportion Spectrum Bar */}
          <div>
            <div
              className="flex h-2 w-full gap-0.5 overflow-hidden bg-[#242522]/8 dark:bg-[#F1EEE5]/8"
              role="img"
              aria-label={`Udział energetyczny: Białko ${scaled.proteinPct ?? MISSING_DATA_LABEL}%, Węglowodany ${scaled.carbsPct ?? MISSING_DATA_LABEL}%, Tłuszcze ${scaled.fatPct ?? MISSING_DATA_LABEL}%`}
            >
              {macroData.map((m) => {
                const pct =
                  metricMode === 'energy'
                    ? m.energyPct ?? 0
                    : m.massPct ?? 0;
                if (pct <= 0) return null;
                return (
                  <div
                    key={m.key}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: m.color,
                    }}
                    className={`h-full ${
                      prefersReducedMotion ? '' : 'transition-all duration-500 ease-out'
                    } ${activeIndex !== null && macroData[activeIndex]?.key !== m.key ? 'opacity-35' : 'opacity-100'}`}
                  />
                );
              })}
            </div>
          </div>

          {/* 3 Editorial Macro Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {macroData.map((m, idx) => {
              const isSelected = activeIndex === idx;
              const barPct =
                metricMode === 'energy' ? m.energyPct ?? 0 : m.massPct ?? 0;
              return (
                <button
                  key={m.key}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onClick={() => setActiveIndex((prev) => (prev === idx ? null : idx))}
                  aria-pressed={isSelected}
                  className={`text-left border transition-colors ${
                    isSelected
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FAF8F3] dark:bg-[#171816]'
                      : 'border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3]/60 dark:bg-[#171816]/60 hover:border-[#242522]/35 dark:hover:border-[#F1EEE5]/35'
                  }`}
                >
                  <div
                    className="h-[2px] w-full"
                    style={{ backgroundColor: m.color }}
                    aria-hidden="true"
                  />
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#242522] dark:text-[#F1EEE5]">
                        <span
                          className="inline-block h-2 w-2 shrink-0"
                          style={{ backgroundColor: m.color }}
                        />
                        {m.name}
                      </div>
                      <span className="type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
                        {m.factor}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-baseline justify-between gap-2 tabular-nums">
                      <span className="font-condensed text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                        {formatMetricWithUnit(m.grams, 'g', valueDecimals)}
                      </span>
                      <span className="text-xs font-medium text-[#5E5E56] dark:text-[#A3A39B]">
                        {m.energyPct !== null ? `${m.energyPct}% kcal` : MISSING_DATA_LABEL}
                      </span>
                    </div>

                    <div className="mt-2 h-[2px] w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                      <div
                        className={`h-full ${
                          prefersReducedMotion ? '' : 'transition-all duration-500 ease-out'
                        }`}
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: m.color,
                        }}
                      />
                    </div>

                    <div className="mt-2 text-[11px] text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                      {formatMetricWithUnit(m.kcal, 'kcal', valueDecimals)} ·{' '}
                      {m.massPct !== null ? `${m.massPct}% makro` : MISSING_DATA_LABEL}
                    </div>

                    <p className="mt-2 text-[11px] leading-snug text-[#5E5E56] dark:text-[#A3A39B]">
                      {m.role}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
            {activeSlice ? (
              <span>
                <strong className="uppercase text-[#242522] dark:text-[#F1EEE5]">
                  {activeSlice.name} ({scaled.scopeLabel}):
                </strong>{' '}
                {formatMetricWithUnit(activeSlice.grams, 'g', valueDecimals)} dostarcza{' '}
                {formatMetricWithUnit(activeSlice.kcal, 'kcal', valueDecimals)} (
                {activeSlice.energyPct !== null
                  ? `${activeSlice.energyPct}% łącznej energii`
                  : MISSING_DATA_LABEL}
                ). {activeSlice.role}.
              </span>
            ) : (
              <span>
                Wartości wynikają bezpośrednio z sumy składników recepturowych {product.name} i przeliczników Atwatera (4 kcal/g białko i węglowodany, 9 kcal/g tłuszcz). Kliknij dowolny wycinek lub kartę, aby odizolować składnik.
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
