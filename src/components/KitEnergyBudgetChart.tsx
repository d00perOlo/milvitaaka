import { useEffect, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeRationNutrition, RationProduct } from '../data/rations';
import { RevealScaleItem } from './Reveal';

interface KitEnergyBudgetChartProps {
  savedProducts: RationProduct[];
  quantities: Record<string, number>;
  dailyTargetKcal: number;
  expeditionTargetKcal: number;
  durationDays: number;
  activityLabel: string;
}

interface BudgetSeriesMeta {
  dataKey: string;
  productId: string;
  name: string;
  shortName: string;
  quantity: number;
  kcal: number;
  shareOfDailyPct: number;
  accentColor: string;
}

type BudgetChartRow = {
  rowId: 'kit-total' | 'daily-target' | 'expedition-target';
  rowLabel: string;
  totalKcal: number;
  dailyTargetBar: number;
  expeditionTargetBar: number;
} & Record<string, string | number>;

const SEGMENT_FALLBACK_SHADES = ['#14B8A6', '#FF6B00', '#B6FF00', '#D97706', '#0F766E'];

function shortenProductName(name: string): string {
  return name
    .replace('MILVITA LIGHT 12H · ', 'LIGHT 12H · ')
    .replace('MILVITA 24H RATION', 'CORE 24H')
    .replace('ENERGY BAR · ', 'Energy Bar · ')
    .replace('PORCJA CORE 24H · ', 'Porcja CORE · ')
    .replace('PORCJA ROŚLINNA · ', 'Porcja VEGE · ');
}

export function KitEnergyBudgetChart({
  savedProducts,
  quantities,
  dailyTargetKcal,
  expeditionTargetKcal,
  durationDays,
  activityLabel,
}: KitEnergyBudgetChartProps) {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 519px)').matches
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

    const compactMedia = window.matchMedia('(max-width: 519px)');
    const onCompactChange = () => setIsCompactViewport(compactMedia.matches);
    onCompactChange();
    compactMedia.addEventListener('change', onCompactChange);

    return () => {
      observer.disconnect();
      media.removeEventListener('change', onMediaChange);
      compactMedia.removeEventListener('change', onCompactChange);
    };
  }, []);

  const budgetModel = useMemo(() => {
    const usedColors = new Map<string, number>();

    const series: BudgetSeriesMeta[] = savedProducts
      .map((product, idx) => {
        const qty = Math.max(0, quantities[product.id] ?? 1);
        const nut = computeRationNutrition(product);
        const kcal = nut.kcal * qty;
        const baseColor =
          product.accentColor ||
          SEGMENT_FALLBACK_SHADES[idx % SEGMENT_FALLBACK_SHADES.length];
        const colorCount = usedColors.get(baseColor) ?? 0;
        usedColors.set(baseColor, colorCount + 1);

        // Distinguish multiple items sharing the same line accent color with subtle tonal step
        const segmentColor =
          colorCount === 0
            ? baseColor
            : baseColor === '#FF6B00'
              ? colorCount === 1
                ? '#EA580C'
                : '#C2410C'
              : baseColor === '#14B8A6'
                ? '#0D9488'
                : baseColor === '#B6FF00'
                  ? '#84CC16'
                  : SEGMENT_FALLBACK_SHADES[
                      (idx + colorCount) % SEGMENT_FALLBACK_SHADES.length
                    ];

        return {
          dataKey: `ration_${idx}`,
          productId: product.id,
          name: product.name,
          shortName: shortenProductName(product.name),
          quantity: qty,
          kcal,
          shareOfDailyPct:
            dailyTargetKcal > 0 ? Math.round((kcal / dailyTargetKcal) * 100) : 0,
          accentColor: segmentColor,
        };
      })
      .filter((item) => item.kcal > 0);

    const kitTotalKcal = series.reduce((sum, item) => sum + item.kcal, 0);
    const dailyDeltaKcal = kitTotalKcal - dailyTargetKcal;
    const dailyCoveragePct =
      dailyTargetKcal > 0 ? Math.round((kitTotalKcal / dailyTargetKcal) * 100) : 0;

    const kitRow: BudgetChartRow = {
      rowId: 'kit-total',
      rowLabel: isCompactViewport ? 'My Kit' : 'Skumulowany My Kit',
      totalKcal: kitTotalKcal,
      dailyTargetBar: 0,
      expeditionTargetBar: 0,
    };

    const dailyRow: BudgetChartRow = {
      rowId: 'daily-target',
      rowLabel: isCompactViewport ? 'Norma 24h' : 'Zapotrzebowanie 24h',
      totalKcal: dailyTargetKcal,
      dailyTargetBar: dailyTargetKcal,
      expeditionTargetBar: 0,
    };

    for (const item of series) {
      kitRow[item.dataKey] = item.kcal;
      dailyRow[item.dataKey] = 0;
    }

    const rows: BudgetChartRow[] = [kitRow, dailyRow];

    const showExpeditionRow = Math.abs(durationDays - 1) >= 0.05;
    if (showExpeditionRow) {
      const expeditionRow: BudgetChartRow = {
        rowId: 'expedition-target',
        rowLabel: `Wyprawa (${Math.round(durationDays * 24)}h)`,
        totalKcal: expeditionTargetKcal,
        dailyTargetBar: 0,
        expeditionTargetBar: expeditionTargetKcal,
      };
      for (const item of series) {
        expeditionRow[item.dataKey] = 0;
      }
      rows.push(expeditionRow);
    }

    const rawMax = Math.max(
      kitTotalKcal,
      dailyTargetKcal,
      showExpeditionRow ? expeditionTargetKcal : 0,
      1000
    );
    const axisMax = Math.ceil((rawMax * 1.12) / 500) * 500;

    return {
      series,
      rows,
      showExpeditionRow,
      kitTotalKcal,
      dailyDeltaKcal,
      dailyCoveragePct,
      axisMax,
    };
  }, [
    savedProducts,
    quantities,
    dailyTargetKcal,
    expeditionTargetKcal,
    durationDays,
    isCompactViewport,
  ]);

  const gridStroke = isDark ? 'rgba(241, 238, 229, 0.12)' : 'rgba(36, 37, 34, 0.1)';
  const axisTickColor = isDark ? '#A3A39B' : '#77776F';
  const categoryTickColor = isDark ? '#F1EEE5' : '#242522';
  const dividerStroke = isDark ? '#1F211E' : '#FFFFFF';
  const dailyBarColor = isDark ? '#F1EEE5' : '#242522';
  const expeditionBarColor = isDark ? '#57574F' : '#77776F';
  const refLineColor = isDark ? 'rgba(241, 238, 229, 0.45)' : 'rgba(36, 37, 34, 0.45)';

  const isDailyDeficit = budgetModel.dailyDeltaKcal < 0;
  const chartHeight = budgetModel.showExpeditionRow ? 228 : 176;

  return (
    <RevealScaleItem index={1} initialScale={0.975} yOffset={16}>
      <section
        aria-label="Wykres budżetu energetycznego My Kit względem dziennego zapotrzebowania"
        className="mt-8 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
      >
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Energy Budget · Skumulowane racje vs norma dobowa</span>
            </div>
            <h2 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
              Budżet energetyczny zestawu My Kit
            </h2>
            <p className="mt-1 text-xs text-[#77776F] dark:text-[#A3A39B]">
              Porównanie sumy kalorii wszystkich aktywnych racji w zestawie z Twoim dziennym zapotrzebowaniem (poziom: {activityLabel.toLowerCase()} ·{' '}
              <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                {dailyTargetKcal.toLocaleString('pl-PL')} kcal/24h
              </span>
              ).
            </p>
          </div>

          <div className="shrink-0 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3] dark:bg-[#171816] px-4 py-2.5 text-left sm:text-right tabular-nums">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              Bilans względem 24h
            </div>
            <div
              className={`font-condensed mt-0.5 text-2xl font-medium leading-none ${
                isDailyDeficit
                  ? 'text-[#B91C1C] dark:text-[#F87171]'
                  : 'text-[#0F766E] dark:text-[#14B8A6]'
              }`}
            >
              {budgetModel.dailyDeltaKcal > 0 ? '+' : ''}
              {budgetModel.dailyDeltaKcal.toLocaleString('pl-PL')} kcal
            </div>
            <div className="mt-1 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
              {budgetModel.dailyCoveragePct}% dziennego zapotrzebowania
            </div>
          </div>
        </div>

        {/* Recharts Horizontal Stacked Bar Chart */}
        <div className="p-5 sm:p-6">
          <div
            className="w-full min-w-0"
            style={{ height: chartHeight }}
            role="img"
            aria-label={`Wykres paskowy Energy Budget: Skumulowany My Kit ${budgetModel.kitTotalKcal.toLocaleString('pl-PL')} kcal wobec dziennego zapotrzebowania ${dailyTargetKcal.toLocaleString('pl-PL')} kcal (${budgetModel.dailyCoveragePct}%)`}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                layout="vertical"
                data={budgetModel.rows}
                margin={{
                  top: 22,
                  right: isCompactViewport ? 12 : 24,
                  left: isCompactViewport ? 0 : 4,
                  bottom: 4,
                }}
                barSize={28}
              >
                <CartesianGrid
                  horizontal={false}
                  strokeDasharray="3 3"
                  stroke={gridStroke}
                />
                <XAxis
                  type="number"
                  domain={[0, budgetModel.axisMax]}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                  tick={{
                    fill: axisTickColor,
                    fontSize: isCompactViewport ? 10 : 11,
                    fontFamily: '"IBM Plex Mono", monospace',
                  }}
                  tickFormatter={(val: number) => `${val.toLocaleString('pl-PL')}`}
                />
                <YAxis
                  type="category"
                  dataKey="rowLabel"
                  width={isCompactViewport ? 94 : 136}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill: categoryTickColor,
                    fontSize: isCompactViewport ? 10 : 11,
                    fontWeight: 600,
                  }}
                />
                <ReferenceLine
                  x={dailyTargetKcal}
                  stroke={refLineColor}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{
                    value: `Norma 24h (${dailyTargetKcal.toLocaleString('pl-PL')} kcal)`,
                    position: 'top',
                    fill: axisTickColor,
                    fontSize: 10,
                    fontFamily: '"IBM Plex Mono", monospace',
                  }}
                />
                <Tooltip
                  cursor={{
                    fill: isDark ? 'rgba(241, 238, 229, 0.05)' : 'rgba(36, 37, 34, 0.04)',
                  }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload as BudgetChartRow;
                    const nonZeroItems = payload.filter((p) => Number(p.value) > 0);

                    return (
                      <div className="border border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#171816] px-3.5 py-2.5 text-xs shadow-md tabular-nums">
                        <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                          {row.rowLabel}
                        </div>
                        <div className="mt-1.5 space-y-1 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                          {row.rowId === 'kit-total' ? (
                            budgetModel.series.length > 0 ? (
                              <>
                                {budgetModel.series.map((seg) => (
                                  <div
                                    key={seg.dataKey}
                                    className="flex items-center justify-between gap-4"
                                  >
                                    <span className="inline-flex items-center gap-1.5">
                                      <span
                                        className="inline-block h-2 w-2 shrink-0"
                                        style={{ backgroundColor: seg.accentColor }}
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {seg.quantity}× {seg.shortName}
                                      </span>
                                    </span>
                                    <span className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                      {seg.kcal.toLocaleString('pl-PL')} kcal
                                    </span>
                                  </div>
                                ))}
                                <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-1.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                  <span>Suma skumulowana:</span>
                                  <span className="type-mono-spec">
                                    {budgetModel.kitTotalKcal.toLocaleString('pl-PL')} kcal
                                  </span>
                                </div>
                              </>
                            ) : (
                              <span>Brak aktywnych racji (0 kcal)</span>
                            )
                          ) : (
                            nonZeroItems.map((entry) => (
                              <div
                                key={String(entry.dataKey)}
                                className="flex items-center justify-between gap-4"
                              >
                                <span>{entry.name}:</span>
                                <span className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                  {Number(entry.value).toLocaleString('pl-PL')} kcal
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  }}
                />

                {/* Stacked ration segments inside My Kit bar */}
                {budgetModel.series.map((segment) => (
                  <Bar
                    key={segment.dataKey}
                    dataKey={segment.dataKey}
                    name={`${segment.quantity}× ${segment.shortName}`}
                    stackId="energyBudget"
                    fill={segment.accentColor}
                    stroke={dividerStroke}
                    strokeWidth={2}
                    isAnimationActive={!prefersReducedMotion}
                    animationDuration={460}
                  />
                ))}

                {/* Daily target bar */}
                <Bar
                  dataKey="dailyTargetBar"
                  name="Dzienne zapotrzebowanie (24h)"
                  stackId="energyBudget"
                  fill={dailyBarColor}
                  stroke={dividerStroke}
                  strokeWidth={2}
                  isAnimationActive={!prefersReducedMotion}
                  animationDuration={460}
                />

                {/* Optional multi-day expedition target bar */}
                {budgetModel.showExpeditionRow && (
                  <Bar
                    dataKey="expeditionTargetBar"
                    name={`Cel wyprawy (${Math.round(durationDays * 24)}h)`}
                    stackId="energyBudget"
                    fill={expeditionBarColor}
                    stroke={dividerStroke}
                    strokeWidth={2}
                    isAnimationActive={!prefersReducedMotion}
                    animationDuration={460}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Segment Ledger below chart */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3.5 text-[11px] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[#77776F] dark:text-[#A3A39B]">
              {budgetModel.series.map((segment) => (
                <span key={segment.dataKey} className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0"
                    style={{ backgroundColor: segment.accentColor }}
                    aria-hidden="true"
                  />
                  <span>
                    {segment.quantity}× {segment.shortName}:{' '}
                    <strong className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                      {segment.kcal.toLocaleString('pl-PL')} kcal
                    </strong>{' '}
                    ({segment.shareOfDailyPct}% normy 24h)
                  </span>
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 bg-[#242522] dark:bg-[#F1EEE5]"
                  aria-hidden="true"
                />
                <span>
                  Norma 24h:{' '}
                  <strong className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                    {dailyTargetKcal.toLocaleString('pl-PL')} kcal
                  </strong>
                </span>
              </span>
            </div>

            <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
              Σ My Kit: {budgetModel.kitTotalKcal.toLocaleString('pl-PL')} kcal
            </span>
          </div>
        </div>
      </section>
    </RevealScaleItem>
  );
}
