import { useMemo, useState } from 'react';
import { Backpack, Box, Scale } from 'lucide-react';
import { computeRationNutrition, RationProduct } from '../data/rations';
import { MRE_BENCHMARKS, MreBenchmarkId } from './EnergyDensityMreGauge';

type MrePackingMode = 'packed' | 'stripped';

interface BenchmarkVolumeSpec {
  packedLitersPerUnit: number;
  strippedLitersPerUnit: number;
  note: string;
}

const BENCHMARK_VOLUME_SPECS: Record<MreBenchmarkId, BenchmarkVolumeSpec> = {
  'us-mre': {
    // DLA case spec: ~28.9 L / 12 meal bags = 2.41 L per sealed outer bag; ~1.85 L field-stripped
    packedLitersPerUnit: 2.41,
    strippedLitersPerUnit: 1.85,
    note: 'US MRE: 2,41 L/szt. wg gabarytu kartonu 12 szt. (~28,9 L) lub ok. 1,85 L po usunięciu zewnętrznej torby.',
  },
  'pl-srg': {
    packedLitersPerUnit: 3.9,
    strippedLitersPerUnit: 3.2,
    note: 'PL S-RG 24H: ok. 3,90 L w oryginalnym opakowaniu lub ok. 3,20 L po kompresji bez kartonika.',
  },
  'pl-sr': {
    packedLitersPerUnit: 1.75,
    strippedLitersPerUnit: 1.4,
    note: 'PL S-R: ok. 1,75 L w oryginalnym pakiecie lub ok. 1,40 L po rozpakowaniu zewnętrznym.',
  },
};

const PRODUCT_PACK_LITERS: Record<string, number> = {
  'prod-energy': 1.35, // LIGHT 12H (~1.09 kg gross, flat barrier pouch)
  'prod-24h': 2.35, // CORE 24H (~1.90 kg gross, reinforced pouch)
  'prod-field': 1.25, // VEGE (~1.04 kg gross, compact plant-based pouch)
};

function estimateRationVolumeL(product: RationProduct, grossWeightG: number): number {
  const known = PRODUCT_PACK_LITERS[product.id];
  if (typeof known === 'number') return known;
  // Flat retort pouches without rigid cans average ~1.24 L per 1 kg gross weight
  return Math.round((grossWeightG / 1000) * 1.24 * 100) / 100;
}

const BACKPACK_PRESETS = [20, 30, 45, 65] as const;

function formatDecimalPl(value: number, digits = 2): string {
  return value.toFixed(digits).replace('.', ',');
}

function formatSignedGramsPl(grams: number): string {
  const rounded = Math.round(grams);
  if (Math.abs(rounded) < 5) return '0 g';
  const sign = rounded > 0 ? '−' : '+';
  return `${sign}${Math.abs(rounded).toLocaleString('pl-PL')} g`;
}

function formatSignedLitersPl(liters: number): string {
  if (Math.abs(liters) < 0.05) return '0,0 L';
  const sign = liters > 0 ? '−' : '+';
  return `${sign}${formatDecimalPl(Math.abs(liters), 1)} L`;
}

interface KitPackVolumeWeightMreCalculatorProps {
  savedProducts: RationProduct[];
  quantities: Record<string, number>;
  baseGearKg: number;
  onChangeBaseGearKg?: (next: number) => void;
}

export function KitPackVolumeWeightMreCalculator({
  savedProducts,
  quantities,
  baseGearKg,
  onChangeBaseGearKg,
}: KitPackVolumeWeightMreCalculatorProps) {
  const [backpackCapacityL, setBackpackCapacityL] = useState<number>(30);
  const [baseGearVolumeL, setBaseGearVolumeL] = useState<number>(0);
  const [benchmarkId, setBenchmarkId] = useState<MreBenchmarkId>('us-mre');
  const [packingMode, setPackingMode] = useState<MrePackingMode>('packed');

  const benchmark =
    MRE_BENCHMARKS.find((item) => item.id === benchmarkId) ?? MRE_BENCHMARKS[0];
  const volumeSpec = BENCHMARK_VOLUME_SPECS[benchmark.id];

  const analysis = useMemo(() => {
    const breakdown = savedProducts
      .map((product) => {
        const qty = Math.max(0, quantities[product.id] ?? 1);
        const nut = computeRationNutrition(product);
        const unitVolumeL = estimateRationVolumeL(product, nut.grossWeightG);
        return {
          product,
          qty,
          unitGrossG: nut.grossWeightG,
          unitKcal: nut.kcal,
          unitVolumeL,
          subtotalGrossG: nut.grossWeightG * qty,
          subtotalKcal: nut.kcal * qty,
          subtotalVolumeL: unitVolumeL * qty,
        };
      })
      .filter((entry) => entry.qty > 0);

    const totalRationsKcal = breakdown.reduce((sum, entry) => sum + entry.subtotalKcal, 0);
    const totalRationsGrossG = breakdown.reduce((sum, entry) => sum + entry.subtotalGrossG, 0);
    const totalRationsVolumeL = breakdown.reduce((sum, entry) => sum + entry.subtotalVolumeL, 0);

    const baseGearG = Math.round(baseGearKg * 1000);
    const milvitaTotalPackKg = (totalRationsGrossG + baseGearG) / 1000;
    const milvitaTotalVolumeL = totalRationsVolumeL + baseGearVolumeL;

    // Equivalent MRE quantity delivering exact same total kcal
    const mreUnitCount = benchmark.kcal > 0 ? totalRationsKcal / benchmark.kcal : 0;
    const mreEquivalentWeightG = Math.round(mreUnitCount * benchmark.weightG);
    const mreUnitVolumeL =
      packingMode === 'packed'
        ? volumeSpec.packedLitersPerUnit
        : volumeSpec.strippedLitersPerUnit;
    const mreEquivalentVolumeL = mreUnitCount * mreUnitVolumeL;

    const mreTotalPackKg = (mreEquivalentWeightG + baseGearG) / 1000;
    const mreTotalVolumeL = mreEquivalentVolumeL + baseGearVolumeL;

    // Positive value = savings achieved by choosing MILVITA over MRE
    const savedGrams = mreEquivalentWeightG - totalRationsGrossG;
    const savedWeightPct =
      mreEquivalentWeightG > 0 ? (savedGrams / mreEquivalentWeightG) * 100 : 0;

    const savedLiters = mreEquivalentVolumeL - totalRationsVolumeL;
    const savedVolumePct =
      mreEquivalentVolumeL > 0 ? (savedLiters / mreEquivalentVolumeL) * 100 : 0;

    const milvitaKcalPerG =
      totalRationsGrossG > 0 ? totalRationsKcal / totalRationsGrossG : 0;
    const milvitaKcalPerL =
      totalRationsVolumeL > 0 ? totalRationsKcal / totalRationsVolumeL : 0;
    const mreKcalPerL =
      mreEquivalentVolumeL > 0 ? totalRationsKcal / mreEquivalentVolumeL : 0;

    const milvitaFillPct =
      backpackCapacityL > 0 ? (milvitaTotalVolumeL / backpackCapacityL) * 100 : 0;
    const mreFillPct =
      backpackCapacityL > 0 ? (mreTotalVolumeL / backpackCapacityL) * 100 : 0;

    return {
      breakdown,
      totalRationsKcal,
      totalRationsGrossG,
      totalRationsVolumeL,
      milvitaTotalPackKg,
      milvitaTotalVolumeL,
      mreUnitCount,
      mreEquivalentWeightG,
      mreEquivalentVolumeL,
      mreTotalPackKg,
      mreTotalVolumeL,
      savedGrams,
      savedWeightPct,
      savedLiters,
      savedVolumePct,
      milvitaKcalPerG,
      milvitaKcalPerL,
      mreKcalPerL,
      milvitaFillPct,
      mreFillPct,
    };
  }, [savedProducts, quantities, baseGearKg, baseGearVolumeL, benchmark, volumeSpec, packingMode]);

  const milvitaOverCapacity = analysis.milvitaTotalVolumeL > backpackCapacityL + 0.05;
  const mreOverCapacity = analysis.mreTotalVolumeL > backpackCapacityL + 0.05;

  const baseGearFillShareMilvita =
    backpackCapacityL > 0
      ? Math.min(100, (baseGearVolumeL / backpackCapacityL) * 100)
      : 0;
  const rationsFillShareMilvita =
    backpackCapacityL > 0
      ? Math.min(
          Math.max(0, 100 - baseGearFillShareMilvita),
          (analysis.totalRationsVolumeL / backpackCapacityL) * 100
        )
      : 0;
  const rationsFillShareMre =
    backpackCapacityL > 0
      ? Math.min(
          Math.max(0, 100 - baseGearFillShareMilvita),
          (analysis.mreEquivalentVolumeL / backpackCapacityL) * 100
        )
      : 0;

  return (
    <section
      aria-labelledby="kit-pack-volume-mre-heading"
      className="mt-6 border border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.15em] text-[#77776F] dark:text-[#A3A39B]">
            MY KIT · LOGISTYKA PLECAKA VS MRE
          </p>
          <h2
            id="kit-pack-volume-mre-heading"
            className="font-condensed mt-1 text-2xl sm:text-3xl font-medium text-[#242522] dark:text-[#F1EEE5]"
          >
            Kalkulator wagi, objętości plecaka i oszczędności względem MRE
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
            Sprawdź łączną wagę i szacowaną objętość zestawu po spakowaniu oraz porównaj, ile gramów i litrów miejsca zaoszczędzisz względem tej samej liczby kalorii w standardowych racjach wojskowych.
          </p>
        </div>

        {/* MRE Packing Mode Toggle */}
        <div
          role="group"
          aria-label="Tryb pakowania racji wojskowych MRE"
          className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3] dark:bg-[#171816] shrink-0 self-start lg:self-auto"
        >
          {(
            [
              { id: 'packed', label: 'MRE oryginalne' },
              { id: 'stripped', label: 'MRE rozpakowane' },
            ] as const
          ).map((mode, idx) => {
            const active = packingMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPackingMode(mode.id)}
                className={`min-h-[36px] px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  idx > 0 ? 'border-l border-[#242522]/15 dark:border-[#F1EEE5]/15' : ''
                } ${
                  active
                    ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                    : 'text-[#5E5E56] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Benchmark Selector */}
        <div className="lg:col-span-5 space-y-2">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
            Standard odniesienia (ekwiwalent kcal)
          </span>
          <div
            role="group"
            aria-label="Wybór standardu racji wojskowych MRE"
            className="flex flex-wrap gap-1.5"
          >
            {MRE_BENCHMARKS.map((item) => {
              const active = item.id === benchmarkId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBenchmarkId(item.id)}
                  className={`min-h-[36px] border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    active
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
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
          <p className="text-[11px] leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
            {volumeSpec.note}
          </p>
        </div>

        {/* Backpack Capacity & Base Gear Volume Controls */}
        <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <label
                htmlFor="kit-backpack-capacity-range"
                className="font-semibold text-[#242522] dark:text-[#F1EEE5]"
              >
                Pojemność plecaka
              </label>
              <span className="font-condensed text-lg font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {backpackCapacityL} L
              </span>
            </div>
            <input
              id="kit-backpack-capacity-range"
              type="range"
              min={15}
              max={85}
              step={5}
              value={backpackCapacityL}
              onChange={(e) => setBackpackCapacityL(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none bg-[#242522]/15 dark:bg-[#F1EEE5]/20 accent-[#242522] dark:accent-[#F1EEE5]"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {BACKPACK_PRESETS.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={backpackCapacityL === size}
                  onClick={() => setBackpackCapacityL(size)}
                  className={`min-h-[26px] border px-2 py-0.5 text-[10px] font-semibold tabular-nums transition-colors ${
                    backpackCapacityL === size
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#5E5E56] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                  }`}
                >
                  {size} L
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <label
                htmlFor="kit-base-gear-volume-range"
                className="font-semibold text-[#242522] dark:text-[#F1EEE5]"
              >
                Sprzęt bazowy w plecaku
              </label>
              <span className="font-condensed text-lg font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {baseGearVolumeL} L · {formatDecimalPl(baseGearKg, 1)} kg
              </span>
            </div>
            <input
              id="kit-base-gear-volume-range"
              type="range"
              min={0}
              max={55}
              step={1}
              value={baseGearVolumeL}
              onChange={(e) => setBaseGearVolumeL(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none bg-[#242522]/15 dark:bg-[#F1EEE5]/20 accent-[#242522] dark:accent-[#F1EEE5]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
              <span>Odzież, śpiwór, woda (bez racji)</span>
              {onChangeBaseGearKg && (
                <button
                  type="button"
                  onClick={() => {
                    setBaseGearVolumeL(14);
                    onChangeBaseGearKg(4.5);
                  }}
                  className="underline underline-offset-3 hover:text-[#242522] dark:hover:text-[#F1EEE5]"
                >
                  Preset 14 L / 4,5 kg
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4 Primary KPI Tiles */}
      <dl className="grid grid-cols-2 gap-px border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#242522]/15 dark:bg-[#F1EEE5]/15 lg:grid-cols-4 tabular-nums">
        <div className="bg-[#FAF8F3] dark:bg-[#171816] p-4">
          <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Waga plecaka (MILVITA)
          </dt>
          <dd className="font-condensed mt-1.5 text-2xl sm:text-3xl font-medium text-[#242522] dark:text-[#F1EEE5]">
            {formatDecimalPl(analysis.milvitaTotalPackKg, 2)} kg
          </dd>
          <p className="mt-0.5 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            Racje: {(analysis.totalRationsGrossG / 1000).toFixed(2).replace('.', ',')} kg
          </p>
        </div>

        <div className="bg-[#FAF8F3] dark:bg-[#171816] p-4">
          <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Objętość w plecaku
          </dt>
          <dd
            className={`font-condensed mt-1.5 text-2xl sm:text-3xl font-medium ${
              milvitaOverCapacity
                ? 'text-[#B45309] dark:text-[#FBBF24]'
                : 'text-[#242522] dark:text-[#F1EEE5]'
            }`}
          >
            {formatDecimalPl(analysis.milvitaTotalVolumeL, 1)} L
          </dd>
          <p className="mt-0.5 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            {Math.round(analysis.milvitaFillPct)}% pojemności {backpackCapacityL} L
          </p>
        </div>

        <div className="bg-[#FAF8F3] dark:bg-[#171816] p-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            Różnica wagi vs {benchmark.shortLabel}
          </dt>
          <dd
            className={`font-condensed mt-1.5 text-2xl sm:text-3xl font-medium ${
              analysis.savedGrams > 5
                ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                : analysis.savedGrams < -5
                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#242522] dark:text-[#F1EEE5]'
            }`}
          >
            {formatSignedGramsPl(analysis.savedGrams)}
          </dd>
          <p className="mt-0.5 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            {analysis.totalRationsKcal === 0
              ? 'Dodaj racje do zestawu'
              : analysis.savedGrams > 5
                ? `Oszczędzasz ${Math.abs(analysis.savedWeightPct).toFixed(1).replace('.', ',')}% masy`
                : analysis.savedGrams < -5
                  ? `O ${Math.abs(analysis.savedWeightPct).toFixed(1).replace('.', ',')}% cięższy ekwiwalent`
                  : 'Równa masa ekwiwalentu'}
          </p>
        </div>

        <div className="bg-[#FAF8F3] dark:bg-[#171816] p-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            Oszczędność objętości
          </dt>
          <dd
            className={`font-condensed mt-1.5 text-2xl sm:text-3xl font-medium ${
              analysis.savedLiters > 0.05
                ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                : analysis.savedLiters < -0.05
                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#242522] dark:text-[#F1EEE5]'
            }`}
          >
            {formatSignedLitersPl(analysis.savedLiters)}
          </dd>
          <p className="mt-0.5 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            {analysis.totalRationsKcal === 0
              ? 'Brak racji w plecaku'
              : analysis.savedLiters > 0.05
                ? `${Math.abs(analysis.savedVolumePct).toFixed(0)}% mniej miejsca w plecaku`
                : analysis.savedLiters < -0.05
                  ? `${Math.abs(analysis.savedVolumePct).toFixed(0)}% więcej miejsca`
                  : 'Zbliżona objętość'}
          </p>
        </div>
      </dl>

      {/* Dual Backpack Fill Bars */}
      <div className="space-y-3 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
            <Backpack className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Wypełnienie plecaka {backpackCapacityL} L (dla{' '}
            {analysis.totalRationsKcal.toLocaleString('pl-PL')} kcal)
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 bg-[#242522]/35 dark:bg-[#F1EEE5]/35" aria-hidden="true" />
              Sprzęt bazowy
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 bg-[#14B8A6]" aria-hidden="true" />
              Racje MILVITA
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 bg-[#77776F] dark:bg-[#A3A39B]" aria-hidden="true" />
              Ekwiwalent {benchmark.shortLabel}
            </span>
          </div>
        </div>

        {/* MILVITA Bar */}
        <div className="space-y-1 tabular-nums">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
              MILVITA My Kit
            </span>
            <span
              className={
                milvitaOverCapacity
                  ? 'font-semibold text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#5E5E56] dark:text-[#A3A39B]'
              }
            >
              {formatDecimalPl(analysis.milvitaTotalVolumeL, 1)} / {backpackCapacityL} L ·{' '}
              {formatDecimalPl(analysis.milvitaTotalPackKg, 2)} kg
              {milvitaOverCapacity
                ? ` (brakuje ${formatDecimalPl(analysis.milvitaTotalVolumeL - backpackCapacityL, 1)} L)`
                : ` (wolne ${formatDecimalPl(backpackCapacityL - analysis.milvitaTotalVolumeL, 1)} L)`}
            </span>
          </div>
          <div
            className="flex h-4 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10"
            role="img"
            aria-label={`Wypełnienie plecaka ${backpackCapacityL} L zestawem MILVITA: ${formatDecimalPl(analysis.milvitaTotalVolumeL, 1)} L`}
          >
            <div
              style={{ width: `${baseGearFillShareMilvita}%` }}
              className="h-full bg-[#242522]/35 dark:bg-[#F1EEE5]/35 transition-all duration-300"
            />
            <div
              style={{ width: `${rationsFillShareMilvita}%` }}
              className={`h-full transition-all duration-300 ${
                milvitaOverCapacity ? 'bg-[#D97706]' : 'bg-[#14B8A6]'
              }`}
            />
          </div>
        </div>

        {/* MRE Bar */}
        <div className="space-y-1 tabular-nums">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-[#5E5E56] dark:text-[#A3A39B]">
              {benchmark.shortLabel} ({formatDecimalPl(analysis.mreUnitCount, 1)} szt. ·{' '}
              {packingMode === 'packed' ? 'oryginalne' : 'rozpakowane'})
            </span>
            <span
              className={
                mreOverCapacity
                  ? 'font-semibold text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#5E5E56] dark:text-[#A3A39B]'
              }
            >
              {formatDecimalPl(analysis.mreTotalVolumeL, 1)} / {backpackCapacityL} L ·{' '}
              {formatDecimalPl(analysis.mreTotalPackKg, 2)} kg
              {mreOverCapacity
                ? ` (brakuje ${formatDecimalPl(analysis.mreTotalVolumeL - backpackCapacityL, 1)} L)`
                : ` (wolne ${formatDecimalPl(backpackCapacityL - analysis.mreTotalVolumeL, 1)} L)`}
            </span>
          </div>
          <div
            className="flex h-4 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10"
            role="img"
            aria-label={`Wypełnienie plecaka ${backpackCapacityL} L ekwiwalentem ${benchmark.shortLabel}: ${formatDecimalPl(analysis.mreTotalVolumeL, 1)} L`}
          >
            <div
              style={{ width: `${baseGearFillShareMilvita}%` }}
              className="h-full bg-[#242522]/35 dark:bg-[#F1EEE5]/35 transition-all duration-300"
            />
            <div
              style={{ width: `${rationsFillShareMre}%` }}
              className={`h-full transition-all duration-300 ${
                mreOverCapacity ? 'bg-[#D97706]' : 'bg-[#77776F] dark:bg-[#A3A39B]'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Detailed Comparison Table + Per-Item Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 overflow-x-auto border border-[#242522]/12 dark:border-[#F1EEE5]/12">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] text-[10px] uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Parametr (same racje)</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  MILVITA
                </th>
                <th className="px-3 py-2.5 text-right font-semibold">{benchmark.shortLabel}</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Różnica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10">
              <tr>
                <td className="px-3.5 py-2.5 text-[#5E5E56] dark:text-[#A3A39B]">
                  Masa brutto żywności
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {analysis.totalRationsGrossG.toLocaleString('pl-PL')} g
                </td>
                <td className="px-3 py-2.5 text-right text-[#5E5E56] dark:text-[#A3A39B]">
                  {analysis.mreEquivalentWeightG.toLocaleString('pl-PL')} g
                </td>
                <td
                  className={`px-3.5 py-2.5 text-right font-semibold ${
                    analysis.savedGrams > 5
                      ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                      : analysis.savedGrams < -5
                        ? 'text-[#B45309] dark:text-[#FBBF24]'
                        : 'text-[#242522] dark:text-[#F1EEE5]'
                  }`}
                >
                  {formatSignedGramsPl(analysis.savedGrams)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 text-[#5E5E56] dark:text-[#A3A39B]">
                  Objętość po spakowaniu
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {formatDecimalPl(analysis.totalRationsVolumeL, 2)} L
                </td>
                <td className="px-3 py-2.5 text-right text-[#5E5E56] dark:text-[#A3A39B]">
                  {formatDecimalPl(analysis.mreEquivalentVolumeL, 2)} L
                </td>
                <td
                  className={`px-3.5 py-2.5 text-right font-semibold ${
                    analysis.savedLiters > 0.05
                      ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                      : analysis.savedLiters < -0.05
                        ? 'text-[#B45309] dark:text-[#FBBF24]'
                        : 'text-[#242522] dark:text-[#F1EEE5]'
                  }`}
                >
                  {formatSignedLitersPl(analysis.savedLiters)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 text-[#5E5E56] dark:text-[#A3A39B]">
                  Gęstość energetyczna
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {formatDecimalPl(analysis.milvitaKcalPerG, 2)} kcal/g
                </td>
                <td className="px-3 py-2.5 text-right text-[#5E5E56] dark:text-[#A3A39B]">
                  {formatDecimalPl(benchmark.kcalPerG, 2)} kcal/g
                </td>
                <td className="px-3.5 py-2.5 text-right text-[#5E5E56] dark:text-[#A3A39B]">
                  {analysis.totalRationsKcal > 0
                    ? `${analysis.milvitaKcalPerG >= benchmark.kcalPerG ? '+' : '−'}${formatDecimalPl(
                        Math.abs(analysis.milvitaKcalPerG - benchmark.kcalPerG),
                        2
                      )}`
                    : '—'}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 text-[#5E5E56] dark:text-[#A3A39B]">
                  Gęstość pakowania
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {Math.round(analysis.milvitaKcalPerL).toLocaleString('pl-PL')} kcal/L
                </td>
                <td className="px-3 py-2.5 text-right text-[#5E5E56] dark:text-[#A3A39B]">
                  {Math.round(analysis.mreKcalPerL).toLocaleString('pl-PL')} kcal/L
                </td>
                <td className="px-3.5 py-2.5 text-right text-[#5E5E56] dark:text-[#A3A39B]">
                  {analysis.totalRationsKcal > 0 && analysis.mreKcalPerL > 0
                    ? `${analysis.milvitaKcalPerL >= analysis.mreKcalPerL ? '+' : '−'}${Math.abs(
                        Math.round(analysis.milvitaKcalPerL - analysis.mreKcalPerL)
                      ).toLocaleString('pl-PL')} kcal/L`
                    : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            Udział pakietów w objętości i wadze
          </p>
          {analysis.breakdown.length > 0 ? (
            <ul className="mt-2 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 text-xs tabular-nums">
              {analysis.breakdown.map((entry) => (
                <li
                  key={entry.product.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {entry.qty}× {entry.product.brandLine.replace('MILVITA ', '')}
                    </p>
                    <p className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                      {entry.subtotalKcal.toLocaleString('pl-PL')} kcal ·{' '}
                      {formatDecimalPl(entry.unitVolumeL, 2)} L/szt.
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      {formatDecimalPl(entry.subtotalVolumeL, 2)} L
                    </span>
                    <span className="block text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                      {(entry.subtotalGrossG / 1000).toFixed(2).replace('.', ',')} kg
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-[#77776F] dark:text-[#A3A39B]">
              Zwiększ liczbę pakietów powyżej zera, aby przeliczyć objętość i oszczędność względem MRE.
            </p>
          )}
        </div>
      </div>

      <p className="text-[10px] leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
        Uwaga metodologiczna: objętości pakowania są wartościami szacunkowymi (płaskie torebki retortowe MILVITA bez puszek: ok. 1,20–1,25 L/kg brutto; {volumeSpec.note}). Różnica wagi i objętości obliczana jest dla dokładnego ekwiwalentu kalorycznego Twojego zestawu ({analysis.totalRationsKcal.toLocaleString('pl-PL')} kcal).
      </p>
    </section>
  );
}
