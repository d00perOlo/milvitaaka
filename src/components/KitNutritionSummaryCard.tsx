import { useEffect, useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { computeRationNutrition, RationProduct } from '../data/rations';

type NutritionScope = 'total' | 'daily';

interface KitNutritionSummaryCardProps {
  savedProducts: RationProduct[];
  quantities: Record<string, number>;
}

interface DailyMacroSlice {
  key: 'carbs' | 'protein' | 'fat';
  name: string;
  englishLabel: string;
  dailyGrams: number;
  totalGrams: number;
  dailyKcal: number;
  totalKcal: number;
  energyPct: number;
  massPct: number;
  fill: string;
  textColorClass: string;
  factor: string;
}

const MACRO_COLORS = {
  carbs: '#DC2626',   // Szkarłatna czerwień (CORE 24H)
  protein: '#14B8A6', // Turkus (LIGHT 12H)
  fat: '#84CC16',     // Limonkowy (VEGE)
} as const;

export function KitNutritionSummaryCard({
  savedProducts,
  quantities,
}: KitNutritionSummaryCardProps) {
  const [scope, setScope] = useState<NutritionScope>('daily');
  const [hoveredMacro, setHoveredMacro] = useState<DailyMacroSlice['key'] | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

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

  const nutrition = useMemo(() => {
    const items = savedProducts.map((product) => {
      const qty = Math.max(0, quantities[product.id] ?? 1);
      const nut = computeRationNutrition(product);
      return {
        product,
        qty,
        kcal: nut.kcal * qty,
        kj: nut.kj * qty,
        proteinG: nut.proteinG * qty,
        fatG: nut.fatG * qty,
        carbsG: nut.carbsG * qty,
        fiberG: nut.fiberG * qty,
        hours: product.durationHours * qty,
      };
    });

    const totalKcal = items.reduce((sum, item) => sum + item.kcal, 0);
    const totalKj = items.reduce((sum, item) => sum + item.kj, 0);
    const totalProteinG = items.reduce((sum, item) => sum + item.proteinG, 0);
    const totalFatG = items.reduce((sum, item) => sum + item.fatG, 0);
    const totalCarbsG = items.reduce((sum, item) => sum + item.carbsG, 0);
    const totalFiberG = items.reduce((sum, item) => sum + item.fiberG, 0);
    const totalHours = items.reduce((sum, item) => sum + item.hours, 0);
    const totalUnits = items.reduce((sum, item) => sum + item.qty, 0);

    const days = totalHours / 24;
    const dailyFactor = totalHours > 0 ? 24 / totalHours : 0;

    const dailyKcal = Math.round(totalKcal * dailyFactor);
    const dailyKj = Math.round(totalKj * dailyFactor);
    const dailyProteinG = Math.round(totalProteinG * dailyFactor);
    const dailyFatG = Math.round(totalFatG * dailyFactor);
    const dailyCarbsG = Math.round(totalCarbsG * dailyFactor);
    const dailyFiberG = Math.round(totalFiberG * dailyFactor);

    const safeKcal = totalKcal > 0 ? totalKcal : 1;
    const proteinPct = totalKcal > 0 ? Math.round(((totalProteinG * 4) / safeKcal) * 100) : 0;
    const fatPct = totalKcal > 0 ? Math.round(((totalFatG * 9) / safeKcal) * 100) : 0;
    const carbsPct = totalKcal > 0 ? Math.max(0, 100 - proteinPct - fatPct) : 0;

    const totalMacroG = Math.max(1, totalCarbsG + totalProteinG + totalFatG);
    const carbsMassPct = totalKcal > 0 ? Math.round((totalCarbsG / totalMacroG) * 100) : 0;
    const proteinMassPct = totalKcal > 0 ? Math.round((totalProteinG / totalMacroG) * 100) : 0;
    const fatMassPct = totalKcal > 0 ? Math.max(0, 100 - carbsMassPct - proteinMassPct) : 0;

    // Ordered inner -> outer for Recharts RadialBarChart rings (Fat -> Protein -> Carbs)
    const radialMacros: DailyMacroSlice[] = [
      {
        key: 'fat',
        name: 'Tłuszcze',
        englishLabel: 'Fat',
        dailyGrams: dailyFatG,
        totalGrams: totalFatG,
        dailyKcal: dailyFatG * 9,
        totalKcal: totalFatG * 9,
        energyPct: fatPct,
        massPct: fatMassPct,
        fill: MACRO_COLORS.fat,
        textColorClass: 'text-[#4D7C0F] dark:text-[#84CC16]',
        factor: '9 kcal/g',
      },
      {
        key: 'protein',
        name: 'Białko',
        englishLabel: 'Protein',
        dailyGrams: dailyProteinG,
        totalGrams: totalProteinG,
        dailyKcal: dailyProteinG * 4,
        totalKcal: totalProteinG * 4,
        energyPct: proteinPct,
        massPct: proteinMassPct,
        fill: MACRO_COLORS.protein,
        textColorClass: 'text-[#0F766E] dark:text-[#14B8A6]',
        factor: '4 kcal/g',
      },
      {
        key: 'carbs',
        name: 'Węglowodany',
        englishLabel: 'Carbs',
        dailyGrams: dailyCarbsG,
        totalGrams: totalCarbsG,
        dailyKcal: dailyCarbsG * 4,
        totalKcal: totalCarbsG * 4,
        energyPct: carbsPct,
        massPct: carbsMassPct,
        fill: MACRO_COLORS.carbs,
        textColorClass: 'text-[#B91C1C] dark:text-[#EF4444]',
        factor: '4 kcal/g',
      },
    ];

    return {
      items,
      totalUnits,
      totalHours,
      days,
      totalKcal,
      totalKj,
      totalProteinG,
      totalFatG,
      totalCarbsG,
      totalFiberG,
      dailyKcal,
      dailyKj,
      dailyProteinG,
      dailyFatG,
      dailyCarbsG,
      dailyFiberG,
      proteinPct,
      fatPct,
      carbsPct,
      radialMacros,
    };
  }, [savedProducts, quantities]);

  const isDaily = scope === 'daily';
  const activeKcal = isDaily ? nutrition.dailyKcal : nutrition.totalKcal;
  const activeKj = isDaily ? nutrition.dailyKj : nutrition.totalKj;
  const activeProteinG = isDaily ? nutrition.dailyProteinG : nutrition.totalProteinG;
  const activeFatG = isDaily ? nutrition.dailyFatG : nutrition.totalFatG;
  const activeCarbsG = isDaily ? nutrition.dailyCarbsG : nutrition.totalCarbsG;
  const activeFiberG = isDaily ? nutrition.dailyFiberG : nutrition.totalFiberG;

  const secondaryKcal = isDaily ? nutrition.totalKcal : nutrition.dailyKcal;
  const secondaryProteinG = isDaily ? nutrition.totalProteinG : nutrition.dailyProteinG;
  const secondaryFatG = isDaily ? nutrition.totalFatG : nutrition.dailyFatG;

  const daysLabel =
    nutrition.days % 1 === 0 ? `${nutrition.days.toFixed(0)}` : `${nutrition.days.toFixed(1)}`;

  // Display order in right-hand legend/breakdown: Carbs -> Protein -> Fat (outer -> inner ring)
  const orderedBreakdown = useMemo(
    () => [...nutrition.radialMacros].reverse(),
    [nutrition.radialMacros]
  );

  const activeHoveredItem = useMemo(
    () => nutrition.radialMacros.find((m) => m.key === hoveredMacro) ?? null,
    [nutrition.radialMacros, hoveredMacro]
  );

  return (
    <section
      aria-label="Podsumowanie kalorii, białka i tłuszczów wybranego zestawu"
      className="mt-6 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Bilans energetyczny i makroskładniki zestawu</span>
          </div>
          <h2 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
            Podsumowanie kalorii, białka i tłuszczu
          </h2>
          <p className="mt-1 text-xs text-[#77776F] dark:text-[#A3A39B]">
            {nutrition.totalUnits > 0 ? (
              <>
                Agregacja dla{' '}
                <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                  {nutrition.totalUnits} szt.
                </span>{' '}
                ({nutrition.totalHours}h · {daysLabel} × 24h autonomii terenowej).
              </>
            ) : (
              'Brak aktywnych pakietów. Zwiększ ilość racji w kalkulatorze poniżej, aby przeliczyć wartości odżywcze.'
            )}
          </p>
        </div>

        {/* Scope Switch: Daily (24h) vs Total Kit */}
        <div
          role="group"
          aria-label="Tryb prezentacji wartości odżywczych"
          className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/50 dark:bg-[#171816] p-0.5 self-start sm:self-auto shrink-0"
        >
          <button
            type="button"
            onClick={() => setScope('daily')}
            aria-pressed={scope === 'daily'}
            className={`min-h-[34px] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
              scope === 'daily'
                ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
            }`}
          >
            Średnio na dobę (24h)
          </button>
          <button
            type="button"
            onClick={() => setScope('total')}
            aria-pressed={scope === 'total'}
            className={`min-h-[34px] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
              scope === 'total'
                ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
            }`}
          >
            Cały zestaw ({nutrition.totalHours}h)
          </button>
        </div>
      </div>

      {/* Primary 3-Column Metrics: Calories, Protein, Fat */}
      <dl className="grid grid-cols-1 divide-y divide-[#242522]/12 dark:divide-[#F1EEE5]/12 md:grid-cols-3 md:divide-y-0 md:divide-x">
        {/* Calories */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              {isDaily ? 'Kalorie na dobę (24h)' : 'Łączne kalorie zestawu'}
            </dt>
            <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
              {activeKj.toLocaleString('pl-PL')} kJ
            </span>
          </div>
          <dd className="font-condensed mt-2 text-3xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
            {activeKcal.toLocaleString('pl-PL')}{' '}
            <span className="text-sm font-normal text-[#77776F] dark:text-[#A3A39B]">kcal</span>
          </dd>
          <p className="mt-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
            {isDaily ? 'Cały zestaw: ' : 'Średnia dobowa (24h): '}
            <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
              {secondaryKcal.toLocaleString('pl-PL')} kcal
            </span>
          </p>
        </div>

        {/* Protein */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              {isDaily ? 'Białko na dobę (24h)' : 'Łączne białko'}
            </dt>
            <span className="type-mono-spec text-[11px] text-[#0F766E] dark:text-[#14B8A6]">
              {nutrition.proteinPct}% energii
            </span>
          </div>
          <dd className="font-condensed mt-2 text-3xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
            {activeProteinG.toLocaleString('pl-PL')}{' '}
            <span className="text-sm font-normal text-[#77776F] dark:text-[#A3A39B]">g</span>
          </dd>
          <p className="mt-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
            {isDaily ? 'Cały zestaw: ' : 'Średnio na 24h: '}
            <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
              {secondaryProteinG.toLocaleString('pl-PL')} g
            </span>{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="type-mono-spec">
              {(activeProteinG * 4).toLocaleString('pl-PL')} kcal
            </span>
          </p>
        </div>

        {/* Fat */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              {isDaily ? 'Tłuszcze na dobę (24h)' : 'Łączne tłuszcze'}
            </dt>
            <span className="type-mono-spec text-[11px] text-[#4D7C0F] dark:text-[#84CC16]">
              {nutrition.fatPct}% energii
            </span>
          </div>
          <dd className="font-condensed mt-2 text-3xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
            {activeFatG.toLocaleString('pl-PL')}{' '}
            <span className="text-sm font-normal text-[#77776F] dark:text-[#A3A39B]">g</span>
          </dd>
          <p className="mt-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
            {isDaily ? 'Cały zestaw: ' : 'Średnio na 24h: '}
            <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
              {secondaryFatG.toLocaleString('pl-PL')} g
            </span>{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="type-mono-spec">
              {(activeFatG * 9).toLocaleString('pl-PL')} kcal
            </span>
          </p>
        </div>
      </dl>

      {/* Recharts Radial Chart + Daily Macro Split Breakdown */}
      <div className="grid grid-cols-1 divide-y divide-[#242522]/12 dark:divide-[#F1EEE5]/12 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/35 dark:bg-[#171816]/55 lg:grid-cols-12 lg:divide-y-0 lg:divide-x">
        {/* Left: Recharts RadialBarChart */}
        <div className="p-5 sm:p-6 lg:col-span-5 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-between text-[11px] text-[#77776F] dark:text-[#A3A39B] mb-1">
            <span className="font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
              Wykres radialny makro (24h)
            </span>
            <span className="type-mono-spec text-[10px]">RECHARTS · % KCAL</span>
          </div>

          <div
            className="relative w-full max-w-[300px] h-[240px]"
            role="img"
            aria-label={`Wykres radialny makroskładników dobowych: Węglowodany ${nutrition.carbsPct}%, Białko ${nutrition.proteinPct}%, Tłuszcze ${nutrition.fatPct}%`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%"
                cy="50%"
                innerRadius="36%"
                outerRadius="94%"
                barSize={14}
                data={nutrition.radialMacros}
                startAngle={90}
                endAngle={-270}
              >
                <PolarAngleAxis
                  type="number"
                  domain={[0, 100]}
                  angleAxisId={0}
                  tick={false}
                />
                <RadialBar
                  background={{
                    fill: isDark ? 'rgba(241, 238, 229, 0.08)' : 'rgba(36, 37, 34, 0.08)',
                  }}
                  dataKey="energyPct"
                  cornerRadius={0}
                  isAnimationActive={!prefersReducedMotion}
                  animationDuration={500}
                  onMouseEnter={(data) => {
                    const key = (data as unknown as DailyMacroSlice)?.key;
                    if (key) setHoveredMacro(key);
                  }}
                  onMouseLeave={() => setHoveredMacro(null)}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as DailyMacroSlice;
                    return (
                      <div className="border border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#171816] p-2.5 text-xs shadow-md">
                        <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0"
                            style={{ backgroundColor: item.fill }}
                          />
                          <span>
                            {item.name} ({item.englishLabel})
                          </span>
                        </div>
                        <div className="mt-1 text-[#77776F] dark:text-[#A3A39B] type-mono-spec">
                          Na dobę (24h):{' '}
                          <strong className="text-[#242522] dark:text-[#F1EEE5]">
                            {item.dailyGrams.toLocaleString('pl-PL')} g
                          </strong>{' '}
                          ({item.energyPct}% kcal)
                        </div>
                        <div className="text-[#77776F] dark:text-[#A3A39B] type-mono-spec">
                          Cały zestaw:{' '}
                          <strong className="text-[#242522] dark:text-[#F1EEE5]">
                            {item.totalGrams.toLocaleString('pl-PL')} g
                          </strong>{' '}
                          ({item.totalKcal.toLocaleString('pl-PL')} kcal)
                        </div>
                      </div>
                    );
                  }}
                />
              </RadialBarChart>
            </ResponsiveContainer>

            {/* Center Telemetry Overlay */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                {activeHoveredItem ? activeHoveredItem.name : 'DOBA (24H)'}
              </span>
              <span className="font-condensed mt-0.5 text-xl font-medium tabular-nums leading-none text-[#242522] dark:text-[#F1EEE5]">
                {activeHoveredItem
                  ? `${activeHoveredItem.energyPct}%`
                  : `${nutrition.dailyKcal.toLocaleString('pl-PL')}`}
              </span>
              <span className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                {activeHoveredItem ? `${activeHoveredItem.dailyGrams} g/d` : 'kcal / 24h'}
              </span>
            </div>
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
            {orderedBreakdown.map((item) => (
              <button
                key={item.key}
                type="button"
                onMouseEnter={() => setHoveredMacro(item.key)}
                onMouseLeave={() => setHoveredMacro(null)}
                onClick={() =>
                  setHoveredMacro((prev) => (prev === item.key ? null : item.key))
                }
                className={`inline-flex items-center gap-1.5 transition-opacity ${
                  hoveredMacro !== null && hoveredMacro !== item.key
                    ? 'opacity-45'
                    : 'opacity-100'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0"
                  style={{ backgroundColor: item.fill }}
                  aria-hidden="true"
                />
                <span className="type-mono-spec">
                  {item.name} {item.energyPct}%
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Detailed Daily & Kit Macro Split Breakdown */}
        <div className="p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
                Rozkład makroskładników dobowych (Carbs / Protein / Fat)
              </h3>
              <p className="mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                Każdy pierścień wykresu przedstawia procentowy udział energetyczny makroskładnika w bilansie dobowym (24h).
              </p>
            </div>
            <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
              Węglowodany: {activeCarbsG.toLocaleString('pl-PL')} g
            </span>
          </div>

          <div className="space-y-3">
            {orderedBreakdown.map((item) => {
              const isHighlighted = hoveredMacro === item.key;
              return (
                <div
                  key={item.key}
                  onMouseEnter={() => setHoveredMacro(item.key)}
                  onMouseLeave={() => setHoveredMacro(null)}
                  className={`border p-3 transition-colors ${
                    isHighlighted
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E]'
                      : 'border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF]/70 dark:bg-[#1F211E]/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 shrink-0"
                        style={{ backgroundColor: item.fill }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                        {item.name}
                      </span>
                      <span className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                        · {item.englishLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 type-mono-spec text-xs">
                      <span className={`font-semibold ${item.textColorClass}`}>
                        {item.energyPct}% kcal
                      </span>
                      <span className="text-[#242522] dark:text-[#F1EEE5] font-semibold">
                        {item.dailyGrams.toLocaleString('pl-PL')} g / 24h
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 h-1.5 w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${item.energyPct}%`,
                        backgroundColor: item.fill,
                      }}
                    />
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#77776F] dark:text-[#A3A39B] type-mono-spec">
                    <span>
                      Energia dobowa: {item.dailyKcal.toLocaleString('pl-PL')} kcal ({item.factor})
                    </span>
                    <span>
                      Cały zestaw: {item.totalGrams.toLocaleString('pl-PL')} g · {item.massPct}% masy makro
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-3 text-[11px] text-[#77776F] dark:text-[#A3A39B] type-mono-spec">
            <span>
              Błonnik pokarmowy ({isDaily ? '24h' : 'zestaw'}):{' '}
              <strong className="text-[#242522] dark:text-[#F1EEE5]">
                {activeFiberG.toLocaleString('pl-PL')} g
              </strong>
            </span>
            <span>
              Dobowa suma makro:{' '}
              <strong className="text-[#242522] dark:text-[#F1EEE5]">
                {(
                  nutrition.dailyCarbsG +
                  nutrition.dailyProteinG +
                  nutrition.dailyFatG
                ).toLocaleString('pl-PL')}{' '}
                g / 24h
              </strong>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
