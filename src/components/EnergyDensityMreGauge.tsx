import { useMemo, useState } from 'react';
import { ChevronDown, Scale } from 'lucide-react';
import {
  COMPARABLE_RATIONS,
  computeRationNutrition,
  ComputedNutrition,
  RationProduct,
} from '../data/rations';

export type DensityMassBasis = 'gross' | 'net';
export type MreBenchmarkId = 'us-mre' | 'pl-srg' | 'pl-sr';

export interface MreBenchmark {
  id: MreBenchmarkId;
  shortLabel: string;
  label: string;
  kcal: number;
  weightG: number;
  kcalPerG: number;
  typicalRangeLabel: string;
  typicalMin: number;
  typicalMax: number;
  note: string;
}

export const MRE_BENCHMARKS: MreBenchmark[] = [
  {
    id: 'us-mre',
    shortLabel: 'US MRE',
    label: 'US MRE (Meal, Ready-to-Eat)',
    kcal: 1250,
    weightG: 700,
    kcalPerG: 1.79,
    typicalRangeLabel: '1,70–2,00 kcal/g',
    typicalMin: 1.7,
    typicalMax: 2.0,
    note: 'Standardowa racja pojedyncza armii USA z podgrzewaczem FRH (śr. 1 250 kcal / ok. 700 g brutto).',
  },
  {
    id: 'pl-srg',
    shortLabel: 'PL S-RG 24H',
    label: 'Polska racja dobowa S-RG',
    kcal: 3700,
    weightG: 2100,
    kcalPerG: 1.76,
    typicalRangeLabel: '1,70–1,85 kcal/g',
    typicalMin: 1.7,
    typicalMax: 1.85,
    note: 'Całodobowa racja wojskowa S-RG z konserwami, dodatkami i akcesoriami (ok. 3 700 kcal / 2 100 g brutto).',
  },
  {
    id: 'pl-sr',
    shortLabel: 'PL S-R',
    label: 'Polska racja S-R',
    kcal: 1250,
    weightG: 650,
    kcalPerG: 1.92,
    typicalRangeLabel: '1,80–2,10 kcal/g',
    typicalMin: 1.8,
    typicalMax: 2.1,
    note: 'Pojedyncza racja polowa S-R (ok. 1 250 kcal / 650 g brutto).',
  },
];

const GAUGE_MIN = 1.1;
const GAUGE_MAX = 2.6;
const GAUGE_TICKS = [1.2, 1.5, 1.8, 2.1, 2.4];

function clampPercent(value: number): number {
  const raw = ((value - GAUGE_MIN) / (GAUGE_MAX - GAUGE_MIN)) * 100;
  return Math.max(0, Math.min(100, raw));
}

function formatDecimalPl(value: number, digits = 2): string {
  return value.toFixed(digits).replace('.', ',');
}

function formatSignedDecimalPl(value: number, digits = 2): string {
  if (Math.abs(value) < 0.005) return `0,${'0'.repeat(digits)}`;
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(digits).replace('.', ',')}`;
}

export function computeProductDensityMetrics(
  nutrition: ComputedNutrition,
  basis: DensityMassBasis,
  benchmark: MreBenchmark
) {
  const weightG = basis === 'gross' ? nutrition.grossWeightG : nutrition.netFoodWeightG;
  const kcalPerG = weightG > 0 ? nutrition.kcal / weightG : 0;
  const diffKcalPerG = kcalPerG - benchmark.kcalPerG;
  const diffPct =
    benchmark.kcalPerG > 0 ? ((kcalPerG - benchmark.kcalPerG) / benchmark.kcalPerG) * 100 : 0;
  const equivalentBenchmarkWeightG =
    benchmark.kcalPerG > 0 ? Math.round(nutrition.kcal / benchmark.kcalPerG) : 0;
  const weightDeltaG = equivalentBenchmarkWeightG - weightG;

  return {
    weightG,
    kcalPerG,
    diffKcalPerG,
    diffPct,
    equivalentBenchmarkWeightG,
    weightDeltaG,
  };
}

interface EnergyDensityMreGaugeProps {
  product: RationProduct;
  nutrition: ComputedNutrition;
  compact?: boolean;
  onSelectProduct?: (slug: string) => void;
}

export function EnergyDensityMreGauge({
  product,
  nutrition,
  compact = false,
  onSelectProduct,
}: EnergyDensityMreGaugeProps) {
  const [basis, setBasis] = useState<DensityMassBasis>('gross');
  const [benchmarkId, setBenchmarkId] = useState<MreBenchmarkId>('us-mre');
  const [showPackSimulator, setShowPackSimulator] = useState(false);
  const [simDays, setSimDays] = useState(3);
  const [showCompactDetails, setShowCompactDetails] = useState(false);

  const benchmark =
    MRE_BENCHMARKS.find((item) => item.id === benchmarkId) ?? MRE_BENCHMARKS[0];

  const metrics = useMemo(
    () => computeProductDensityMetrics(nutrition, basis, benchmark),
    [nutrition, basis, benchmark]
  );

  const peerComparisons = useMemo(() => {
    return COMPARABLE_RATIONS.map((item) => {
      const nut = computeRationNutrition(item);
      const w = basis === 'gross' ? nut.grossWeightG : nut.netFoodWeightG;
      return {
        id: item.id,
        slug: item.slug,
        name: item.brandLine.replace('MILVITA ', ''),
        kcalPerG: w > 0 ? nut.kcal / w : 0,
        accentColor: item.accentColor,
        isCurrent: item.id === product.id,
      };
    });
  }, [basis, product.id]);

  // 2 500 kcal / day reference expedition load simulation
  const simTotalKcal = simDays * 2500;
  const simMilvitaWeightKg =
    metrics.kcalPerG > 0 ? simTotalKcal / (metrics.kcalPerG * 1000) : 0;
  const simMreWeightKg =
    benchmark.kcalPerG > 0 ? simTotalKcal / (benchmark.kcalPerG * 1000) : 0;
  const simSavedKg = simMreWeightKg - simMilvitaWeightKg;

  const productPct = clampPercent(metrics.kcalPerG);
  const benchmarkPct = clampPercent(benchmark.kcalPerG);
  const rangeStartPct = clampPercent(benchmark.typicalMin);
  const rangeWidthPct = Math.max(
    1,
    clampPercent(benchmark.typicalMax) - rangeStartPct
  );

  const isHigherOrEqual = metrics.diffKcalPerG >= -0.004;
  const isMeaningfullyHigher = metrics.diffPct >= 0.5;
  const isMeaningfullyLower = metrics.diffPct <= -0.5;

  const deltaLabel = isMeaningfullyHigher
    ? `+${Math.round(metrics.diffPct * 10) / 10}% vs ${benchmark.shortLabel}`
    : isMeaningfullyLower
      ? `${Math.round(metrics.diffPct * 10) / 10}% vs ${benchmark.shortLabel}`
      : `≈ równa ${benchmark.shortLabel}`;

  // Compact variant for catalog ProductCard
  if (compact) {
    const compactWeightDeltaLabel =
      metrics.weightDeltaG > 5
        ? `lżejsza o ${metrics.weightDeltaG} g`
        : metrics.weightDeltaG < -5
          ? `cięższa o ${Math.abs(metrics.weightDeltaG)} g`
          : 'zbliżona masa';

    return (
      <div
        className="mt-3.5 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] px-3 py-2.5"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
          <div className="min-w-0 flex items-center gap-1.5">
            <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
              {formatDecimalPl(metrics.kcalPerG)} kcal/g
            </span>
            <span className="text-[#77776F] dark:text-[#A3A39B]">
              ({basis === 'gross' ? 'brutto' : 'netto'})
            </span>
          </div>

          <button
            type="button"
            onClick={() => setBasis((prev) => (prev === 'gross' ? 'net' : 'gross'))}
            aria-label={`Przełącz podstawę gęstości energetycznej dla ${product.name}`}
            className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5E5E56] dark:text-[#A3A39B] underline underline-offset-3 hover:text-[#242522] dark:hover:text-[#F1EEE5] whitespace-nowrap shrink-0"
          >
            {basis === 'gross' ? 'Zobacz netto' : 'Zobacz brutto'}
          </button>
        </div>

        {/* Mini visual scale vs US MRE */}
        <div
          className="relative mt-2 h-2 w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10"
          role="img"
          aria-label={`Gęstość energetyczna ${formatDecimalPl(metrics.kcalPerG)} kcal/g wobec ${benchmark.shortLabel} ${formatDecimalPl(benchmark.kcalPerG)} kcal/g`}
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${productPct}%`,
              backgroundColor: product.accentColor,
            }}
          />
          <span
            style={{ left: `${benchmarkPct}%` }}
            title={`${benchmark.shortLabel}: ${formatDecimalPl(benchmark.kcalPerG)} kcal/g`}
            aria-hidden="true"
            className="absolute -top-0.5 -bottom-0.5 w-[2px] -translate-x-1/2 bg-[#242522] dark:bg-[#F1EEE5]"
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] tabular-nums">
          <span
            className={`font-semibold ${
              isMeaningfullyHigher
                ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                : isMeaningfullyLower
                  ? 'text-[#5E5E56] dark:text-[#A3A39B]'
                  : 'text-[#242522] dark:text-[#F1EEE5]'
            }`}
          >
            {deltaLabel} ({formatSignedDecimalPl(metrics.diffKcalPerG)} kcal/g)
          </span>

          <button
            type="button"
            onClick={() => setShowCompactDetails((prev) => !prev)}
            aria-expanded={showCompactDetails}
            className="inline-flex items-center gap-0.5 text-[#5E5E56] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
          >
            <span>MRE</span>
            <ChevronDown
              className={`h-3 w-3 transition-transform duration-200 ${
                showCompactDetails ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {showCompactDetails && (
          <div className="mt-2 space-y-2 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-2 text-[10px] leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Punkt odniesienia MRE">
              {MRE_BENCHMARKS.map((item) => {
                const active = item.id === benchmarkId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBenchmarkId(item.id)}
                    className={`min-h-[26px] border px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#5E5E56] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
            <p className="tabular-nums">
              {benchmark.shortLabel}:{' '}
              <strong className="text-[#242522] dark:text-[#F1EEE5]">
                {formatDecimalPl(benchmark.kcalPerG)} kcal/g
              </strong>{' '}
              · Dla {nutrition.kcal.toLocaleString('pl-PL')} kcal racja jest{' '}
              <strong className="text-[#242522] dark:text-[#F1EEE5]">
                {compactWeightDeltaLabel}
              </strong>{' '}
              ({metrics.weightG} g vs {metrics.equivalentBenchmarkWeightG} g).
            </p>
          </div>
        )}
      </div>
    );
  }

  // Full interactive panel for ProductDetailView
  return (
    <section
      aria-labelledby="energy-density-mre-heading"
      className="mt-5 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] p-4 sm:p-5 space-y-4"
    >
      {/* Header + Gross/Net Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3">
        <div>
          <p className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5E5E56] dark:text-[#A3A39B]">
            Benchmark logistyczny · kcal / g
          </p>
          <h2
            id="energy-density-mre-heading"
            className="mt-0.5 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]"
          >
            Gęstość energetyczna vs racje wojskowe MRE
          </h2>
        </div>

        <div
          role="group"
          aria-label="Podstawa masy do obliczenia gęstości energetycznej"
          className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] shrink-0"
        >
          {(
            [
              { id: 'gross', label: 'Brutto' },
              { id: 'net', label: 'Netto' },
            ] as const
          ).map((option, idx) => {
            const active = basis === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setBasis(option.id)}
                className={`min-h-[30px] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors whitespace-nowrap ${
                  idx > 0 ? 'border-l border-[#242522]/15 dark:border-[#F1EEE5]/15' : ''
                } ${
                  active
                    ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                    : 'text-[#5E5E56] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Benchmark Selector */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Wybór standardu wojskowego">
        <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
          Porównaj z:
        </span>
        {MRE_BENCHMARKS.map((item) => {
          const active = item.id === benchmarkId;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setBenchmarkId(item.id)}
              className={`min-h-[32px] border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                active
                  ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                  : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#5E5E56] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
              }`}
            >
              {item.shortLabel}{' '}
              <span className={active ? 'opacity-80' : 'text-[#77776F] dark:text-[#A3A39B]'}>
                ({formatDecimalPl(item.kcalPerG)})
              </span>
            </button>
          );
        })}
      </div>

      {/* Primary KPI Readout */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5 tabular-nums">
        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            {product.brandLine.replace('MILVITA ', '')} ({basis === 'gross' ? 'masa brutto' : 'masa netto'})
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-condensed text-4xl font-medium leading-none text-[#242522] dark:text-[#F1EEE5]">
              {formatDecimalPl(metrics.kcalPerG)}
            </span>
            <span className="text-xs font-medium text-[#5E5E56] dark:text-[#A3A39B]">kcal/g</span>
          </div>
          <p className="mt-1 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            {nutrition.kcal.toLocaleString('pl-PL')} kcal ÷ {metrics.weightG.toLocaleString('pl-PL')} g
          </p>
        </div>

        <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-2.5 sm:pt-0 sm:pl-3.5">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            Różnica względem {benchmark.shortLabel}
          </span>
          <p
            className={`mt-1 font-condensed text-2xl font-medium leading-none ${
              isMeaningfullyHigher
                ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                : isMeaningfullyLower
                  ? 'text-amber-800 dark:text-amber-300'
                  : 'text-[#242522] dark:text-[#F1EEE5]'
            }`}
          >
            {formatSignedDecimalPl(metrics.diffKcalPerG)} kcal/g
          </p>
          <p className="mt-1 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            {isHigherOrEqual ? deltaLabel : `${Math.round(metrics.diffPct * 10) / 10}% vs ${benchmark.shortLabel}`} · ref.{' '}
            {formatDecimalPl(benchmark.kcalPerG)} kcal/g
          </p>
        </div>
      </div>

      {/* Horizontal Tactical Gauge */}
      <div>
        <div
          className="relative h-6 w-full bg-[#242522]/8 dark:bg-[#F1EEE5]/10 border border-[#242522]/15 dark:border-[#F1EEE5]/15"
          role="img"
          aria-label={`Wskaźnik gęstości energetycznej: ${product.name} osiąga ${formatDecimalPl(metrics.kcalPerG)} kcal/g, podczas gdy ${benchmark.shortLabel} ma ${formatDecimalPl(benchmark.kcalPerG)} kcal/g`}
        >
          {/* Typical MRE range band */}
          <div
            style={{ left: `${rangeStartPct}%`, width: `${rangeWidthPct}%` }}
            title={`Typowy zakres ${benchmark.shortLabel}: ${benchmark.typicalRangeLabel}`}
            className="absolute inset-y-0 bg-[#242522]/12 dark:bg-[#F1EEE5]/15 border-x border-dashed border-[#242522]/35 dark:border-[#F1EEE5]/40"
          />

          {/* Product Density Bar */}
          <div
            className="absolute inset-y-1 left-0 transition-all duration-300"
            style={{
              width: `${productPct}%`,
              backgroundColor: product.accentColor,
            }}
          />

          {/* Benchmark marker */}
          <span
            style={{ left: `${benchmarkPct}%` }}
            title={`${benchmark.shortLabel}: ${formatDecimalPl(benchmark.kcalPerG)} kcal/g`}
            aria-hidden="true"
            className="absolute -top-1 -bottom-1 w-[2px] -translate-x-1/2 bg-[#242522] dark:bg-[#F1EEE5] z-10"
          />
        </div>

        {/* Scale Ticks */}
        <div className="relative mt-1.5 h-4 text-[10px] type-mono-spec tabular-nums text-[#77776F] dark:text-[#A3A39B]">
          {GAUGE_TICKS.map((tick) => (
            <span
              key={tick}
              style={{ left: `${clampPercent(tick)}%` }}
              className="absolute -translate-x-1/2 whitespace-nowrap"
            >
              {formatDecimalPl(tick, 1)}
            </span>
          ))}
        </div>

        {/* Legend & Benchmark Note */}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 shrink-0"
              style={{ backgroundColor: product.accentColor }}
              aria-hidden="true"
            />
            {product.brandLine.replace('MILVITA ', '')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-[2px] bg-[#242522] dark:bg-[#F1EEE5] shrink-0"
              aria-hidden="true"
            />
            {benchmark.shortLabel} ({formatDecimalPl(benchmark.kcalPerG)} kcal/g) · zakres {benchmark.typicalRangeLabel}
          </span>
        </div>
      </div>

      {/* Pack Weight Comparison Summary */}
      <div className="flex items-start gap-2 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
        <Scale className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#242522] dark:text-[#F1EEE5]" aria-hidden="true" />
        <p className="tabular-nums">
          Aby dostarczyć{' '}
          <strong className="text-[#242522] dark:text-[#F1EEE5]">
            {nutrition.kcal.toLocaleString('pl-PL')} kcal
          </strong>
          , {benchmark.shortLabel} ważyłby ok.{' '}
          <strong className="text-[#242522] dark:text-[#F1EEE5]">
            {metrics.equivalentBenchmarkWeightG.toLocaleString('pl-PL')} g
          </strong>{' '}
          vs <strong className="text-[#242522] dark:text-[#F1EEE5]">{metrics.weightG.toLocaleString('pl-PL')} g</strong>{' '}
          {basis === 'gross' ? 'brutto' : 'netto'} tej racji (
          {metrics.weightDeltaG > 5 ? (
            <strong className="text-[#0F766E] dark:text-[#2DD4BF]">
              oszczędzasz {metrics.weightDeltaG} g w plecaku
            </strong>
          ) : metrics.weightDeltaG < -5 ? (
            <strong className="text-amber-800 dark:text-amber-300">
              +{Math.abs(metrics.weightDeltaG)} g względem ekwiwalentu
            </strong>
          ) : (
            <strong className="text-[#242522] dark:text-[#F1EEE5]">zbliżona masa</strong>
          )}
          ).
        </p>
      </div>

      {/* Peer DROP 001 Line Comparison */}
      <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
          <span>Kolekcja DROP 001 ({basis === 'gross' ? 'brutto' : 'netto'})</span>
          <span>kcal/g</span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] tabular-nums">
          {peerComparisons.map((peer) => {
            const content = (
              <>
                <span className="inline-flex items-center gap-1.5 text-[10px] text-[#5E5E56] dark:text-[#A3A39B] truncate">
                  <span
                    className="inline-block h-2 w-2 shrink-0 border border-[#242522]/20"
                    style={{ backgroundColor: peer.accentColor }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{peer.name}</span>
                </span>
                <span className="mt-0.5 block font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {formatDecimalPl(peer.kcalPerG)}
                </span>
              </>
            );

            if (!peer.isCurrent && onSelectProduct) {
              return (
                <button
                  key={peer.id}
                  type="button"
                  onClick={() => onSelectProduct(peer.slug)}
                  className="text-left border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] px-2.5 py-1.5 hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                >
                  {content}
                </button>
              );
            }

            return (
              <div
                key={peer.id}
                className={`border px-2.5 py-1.5 ${
                  peer.isCurrent
                    ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E]'
                    : 'border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF]/60 dark:bg-[#1F211E]/60'
                }`}
              >
                {content}
              </div>
            );
          })}
        </div>
      </div>

      {/* Expandable Multi-Day Pack Weight Simulator */}
      <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3">
        <button
          type="button"
          onClick={() => setShowPackSimulator((prev) => !prev)}
          aria-expanded={showPackSimulator}
          className="flex w-full items-center justify-between gap-2 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:opacity-75 transition-opacity"
        >
          <span>Symulator masy plecaka (1–7 dni wyprawy)</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
              showPackSimulator ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {showPackSimulator && (
          <div className="mt-3 space-y-3 text-xs tabular-nums">
            <div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                <label htmlFor={`mre-sim-days-${product.id}`}>
                  Długość wyprawy (norma 2 500 kcal/dobę)
                </label>
                <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {simDays} {simDays === 1 ? 'dzień' : 'dni'} ·{' '}
                  {simTotalKcal.toLocaleString('pl-PL')} kcal
                </span>
              </div>
              <input
                id={`mre-sim-days-${product.id}`}
                type="range"
                min={1}
                max={7}
                step={1}
                value={simDays}
                onChange={(e) => setSimDays(Number(e.target.value))}
                className="mt-2 h-1.5 w-full cursor-pointer appearance-none bg-[#242522]/15 dark:bg-[#F1EEE5]/20 accent-[#242522] dark:accent-[#F1EEE5]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-3 text-[11px]">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  {product.brandLine.replace('MILVITA ', '')}
                </span>
                <span className="mt-0.5 block font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {formatDecimalPl(simMilvitaWeightKg, 2)} kg
                </span>
              </div>
              <div className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 pl-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  {benchmark.shortLabel}
                </span>
                <span className="mt-0.5 block font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {formatDecimalPl(simMreWeightKg, 2)} kg
                </span>
              </div>
              <div className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 pl-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  Różnica
                </span>
                <span
                  className={`mt-0.5 block font-semibold ${
                    simSavedKg > 0.02
                      ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                      : simSavedKg < -0.02
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-[#242522] dark:text-[#F1EEE5]'
                  }`}
                >
                  {simSavedKg > 0.02
                    ? `−${formatDecimalPl(simSavedKg, 2)} kg`
                    : simSavedKg < -0.02
                      ? `+${formatDecimalPl(Math.abs(simSavedKg), 2)} kg`
                      : '0,00 kg'}
                </span>
              </div>
            </div>

            <p className="text-[10px] leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
              {benchmark.note}{' '}
              {basis === 'net'
                ? 'Uwaga: w trybie Netto masa MILVITA nie obejmuje opakowania i podgrzewacza FRH; do bezpośredniego porównania z zapakowanym MRE użyj trybu Brutto.'
                : 'W trybie Brutto oba systemy porównywane są wraz z opakowaniem i wyposażeniem standardowym.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
