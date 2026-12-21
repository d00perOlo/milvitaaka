import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown } from 'lucide-react';
import { ComputedNutrition, RationProduct } from '../data/rations';
import { RevealHeading } from './Reveal';

interface PriceTrendChartProps {
  product: RationProduct;
  nutrition: ComputedNutrition;
}

type TrendMetricMode = 'pack' | 'per100g';

export interface PriceTrendPoint {
  period: string;
  batchLabel: string;
  pricePln: number;
  pricePer100gPln: number;
  kcalPerPln: number;
}

const PRODUCT_PRICE_FACTORS: Record<string, readonly number[]> = {
  // Prototypowe partie małoseryjne (V1/V2) były droższe jednostkowo; DROP 001 standaryzuje koszt pakowania
  'prod-energy': [1.18, 1.15, 1.09, 1.06, 1.03, 1.0],
  'prod-field': [1.17, 1.13, 1.08, 1.05, 1.02, 1.0],
  'prod-24h': [1.16, 1.12, 1.07, 1.04, 1.02, 1.0],
};

const TREND_TIMELINE: ReadonlyArray<{ period: string; batchLabel: string }> = [
  { period: "Maj '25", batchLabel: 'Partia badawcza V1' },
  { period: "Sie '25", batchLabel: 'Rewizja V2 (teren)' },
  { period: "Lis '25", batchLabel: 'Seria przedprodukcyjna V3' },
  { period: "Sty '26", batchLabel: 'Standaryzacja laminatu' },
  { period: "Mar '26", batchLabel: 'Rezerwacja Pre-Drop' },
  { period: 'DROP 001', batchLabel: 'Aktualna partia premierowa' },
];

export function buildRationPriceHistory(
  product: RationProduct,
  nutrition: ComputedNutrition
): PriceTrendPoint[] {
  const factors = PRODUCT_PRICE_FACTORS[product.id] ?? [1.16, 1.12, 1.07, 1.04, 1.02, 1.0];
  const netWeight100gUnits = Math.max(0.1, nutrition.netFoodWeightG / 100);

  return TREND_TIMELINE.map((slot, index) => {
    const isCurrent = index === TREND_TIMELINE.length - 1;
    const pricePln = isCurrent
      ? product.pricePln
      : Math.round(product.pricePln * (factors[index] ?? 1));
    const pricePer100gPln = Math.round((pricePln / netWeight100gUnits) * 100) / 100;
    const kcalPerPln = pricePln > 0 ? Math.round(nutrition.kcal / pricePln) : 0;

    return {
      period: slot.period,
      batchLabel: slot.batchLabel,
      pricePln,
      pricePer100gPln,
      kcalPerPln,
    };
  });
}

export function PriceTrendChart({ product, nutrition }: PriceTrendChartProps) {
  const [metricMode, setMetricMode] = useState<TrendMetricMode>('pack');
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

  const history = useMemo(
    () => buildRationPriceHistory(product, nutrition),
    [product, nutrition]
  );

  const summary = useMemo(() => {
    const first = history[0];
    const current = history[history.length - 1];
    const values = history.map((pt) =>
      metricMode === 'pack' ? pt.pricePln : pt.pricePer100gPln
    );
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const avgVal = values.reduce((sum, val) => sum + val, 0) / Math.max(1, values.length);
    const currentVal = metricMode === 'pack' ? current.pricePln : current.pricePer100gPln;
    const deltaPct =
      first && first.pricePln > 0
        ? Math.round(((current.pricePln - first.pricePln) / first.pricePln) * 100)
        : 0;
    const pad = Math.max(metricMode === 'pack' ? 4 : 0.4, (maxVal - minVal) * 0.25);

    return {
      minVal,
      maxVal,
      avgVal: Math.round(avgVal * 100) / 100,
      currentVal,
      deltaPct,
      isAtHistoricalLow: currentVal <= minVal,
      domainMin: Math.max(0, Math.floor((minVal - pad) * 10) / 10),
      domainMax: Math.ceil((maxVal + pad) * 10) / 10,
      kcalPerPln: current.kcalPerPln,
      initialPricePln: first?.pricePln ?? product.pricePln,
    };
  }, [history, metricMode, product.pricePln]);

  const dataKey = metricMode === 'pack' ? 'pricePln' : 'pricePer100gPln';
  const gridStroke = isDark ? 'rgba(241, 238, 229, 0.12)' : 'rgba(36, 37, 34, 0.1)';
  const axisTickColor = isDark ? '#A3A39B' : '#77776F';
  const refLineColor = isDark ? 'rgba(241, 238, 229, 0.35)' : 'rgba(36, 37, 34, 0.35)';
  const dotFill = isDark ? '#1F211E' : '#FFFFFF';

  const formatCurrency = (val: number) =>
    metricMode === 'pack'
      ? `${val.toFixed(0)} PLN`
      : `${val.toFixed(2).replace('.', ',')} PLN`;

  return (
    <section
      aria-label={`Trend cenowy dla ${product.name}`}
      className="mt-14 border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 pt-12"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <RevealHeading>
          <div>
            <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
              ANALIZA OPŁACALNOŚCI · HISTORIA SERII PRODUKCYJNYCH
            </p>
            <h2 className="font-condensed mt-1.5 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]">
              Trend cenowy w czasie dla {product.name}
            </h2>
          </div>
        </RevealHeading>

        {/* Toggle between Total Pack Price and Price per 100 g */}
        <div
          role="group"
          aria-label="Jednostka wykresu trendu cenowego"
          className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-0.5 self-start md:self-auto"
        >
          <button
            type="button"
            onClick={() => setMetricMode('pack')}
            aria-pressed={metricMode === 'pack'}
            className={`px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${
              metricMode === 'pack'
                ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
            }`}
          >
            Cena zestawu (PLN)
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('per100g')}
            aria-pressed={metricMode === 'per100g'}
            className={`px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${
              metricMode === 'per100g'
                ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
            }`}
          >
            Cena / 100 g
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Recharts LineChart */}
        <div className="lg:col-span-8 min-w-0 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3">
            <span className="type-mono-spec text-[11px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
              {metricMode === 'pack'
                ? 'Cena jednostkowa pakietu (PLN)'
                : 'Koszt 100 g masy netto żywności (PLN)'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
              <TrendingDown className="h-3.5 w-3.5 shrink-0" style={{ color: product.accentColor }} aria-hidden="true" />
              <span>
                {summary.deltaPct}% względem serii V1 ({summary.initialPricePln} PLN)
              </span>
            </span>
          </div>

          <div className="mt-4 h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={history}
                margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="period"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  domain={[summary.domainMin, summary.domainMax]}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    metricMode === 'pack'
                      ? `${Math.round(v)} zł`
                      : `${v.toFixed(2).replace('.', ',')}`
                  }
                />
                <ReferenceLine
                  y={summary.avgVal}
                  stroke={refLineColor}
                  strokeDasharray="4 4"
                />
                <Tooltip
                  cursor={{ stroke: refLineColor, strokeWidth: 1 }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const pt = payload[0].payload as PriceTrendPoint;
                    return (
                      <div className="border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#171816] px-3.5 py-2.5 text-xs shadow-sm">
                        <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                          {pt.period} · {pt.batchLabel}
                        </div>
                        <div className="mt-1.5 space-y-0.5 tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                          <div className="flex items-center justify-between gap-4">
                            <span>Cena pakietu:</span>
                            <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {pt.pricePln} PLN
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span>Koszt / 100 g:</span>
                            <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                              {pt.pricePer100gPln.toFixed(2).replace('.', ',')} PLN
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span>Wydajność:</span>
                            <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                              {pt.kcalPerPln} kcal / 1 PLN
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Line
                  type="monotone"
                  dataKey={dataKey}
                  stroke={product.accentColor}
                  strokeWidth={2.5}
                  dot={{
                    r: 4,
                    fill: dotFill,
                    stroke: product.accentColor,
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 6,
                    fill: product.accentColor,
                    stroke: dotFill,
                    strokeWidth: 2,
                  }}
                  isAnimationActive={!prefersReducedMotion}
                  animationDuration={500}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Value-Over-Time Summary Metrics */}
        <div className="lg:col-span-4 flex flex-col justify-between border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6">
          <div>
            <p className="type-kicker text-[10px] text-[#77776F] dark:text-[#A3A39B]">
              PODSUMOWANIE CENOWE · {product.brandLine}
            </p>
            <div className="mt-4 space-y-3 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 text-sm tabular-nums">
              <div className="flex items-baseline justify-between gap-2 pt-1">
                <span className="text-xs text-[#77776F] dark:text-[#A3A39B]">
                  Aktualna cena DROP 001
                </span>
                <span className="text-lg font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {formatCurrency(summary.currentVal)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-3">
                <span className="text-xs text-[#77776F] dark:text-[#A3A39B]">
                  Średnia z 6 etapów
                </span>
                <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {formatCurrency(summary.avgVal)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-3">
                <span className="text-xs text-[#77776F] dark:text-[#A3A39B]">
                  Zakres historyczny (min–max)
                </span>
                <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {formatCurrency(summary.minVal)} – {formatCurrency(summary.maxVal)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-3">
                <span className="text-xs text-[#77776F] dark:text-[#A3A39B]">
                  Wartość energetyczna za 1 PLN
                </span>
                <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {summary.kcalPerPln} kcal / PLN
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/60 dark:bg-[#171816] p-3.5 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
            <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
              {summary.isAtHistoricalLow
                ? 'Najniższy poziom cenowy tej racji: '
                : 'Stabilizacja kosztu partii: '}
            </span>
            Standaryzacja opakowań retortowych w partii DROP 001 obniżyła koszt zakupu o{' '}
            <span className="font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
              {Math.abs(summary.deltaPct)}%
            </span>{' '}
            względem pierwszych małych serii testowych V1.
          </div>
        </div>
      </div>
    </section>
  );
}
