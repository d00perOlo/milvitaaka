import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  Clock,
  Flame,
  Leaf,
  Minus,
  Plus,
  RotateCcw,
  Scale,
} from 'lucide-react';
import { computeRationNutrition, RATION_PRODUCTS, RationProduct } from '../data/rations';
import { MilvitaCartIcon } from './MilvitaCartIcon';

interface MissionCalorieCalculatorProps {
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct, quantity?: number) => void;
  onAddKitToCart: (entries: { product: RationProduct; quantity: number }[]) => void;
  onLoadIntoKit: (quantities: Record<string, number>, days: number) => void;
}

type EffortIntensityId = 'low' | 'moderate' | 'high' | 'extreme';
type DietFilterMode = 'all' | 'vege-only';

interface EffortIntensityOption {
  id: EffortIntensityId;
  label: string;
  factor: number;
  summary: string;
  proteinGPerKgDay: number;
  carbsEnergyShare: number;
  fatEnergyShare: number;
}

const EFFORT_INTENSITIES: readonly EffortIntensityOption[] = [
  {
    id: 'low',
    label: 'Niska',
    factor: 1.35,
    summary: 'Biwak, obserwacja, spokojny marsz po płaskim terenie',
    proteinGPerKgDay: 1.2,
    carbsEnergyShare: 0.45,
    fatEnergyShare: 0.35,
  },
  {
    id: 'moderate',
    label: 'Średnia',
    factor: 1.7,
    summary: 'Całodniowy marsz lub trekking z umiarkowanym plecakiem',
    proteinGPerKgDay: 1.4,
    carbsEnergyShare: 0.5,
    fatEnergyShare: 0.3,
  },
  {
    id: 'high',
    label: 'Wysoka',
    factor: 2.15,
    summary: 'Podejścia górskie, szybkie tempo i cięższy ekwipunek',
    proteinGPerKgDay: 1.6,
    carbsEnergyShare: 0.54,
    fatEnergyShare: 0.28,
  },
  {
    id: 'extreme',
    label: 'Ekstremalna',
    factor: 2.65,
    summary: 'Zimowe działania, mróz, głęboki śnieg lub ciągła akcja',
    proteinGPerKgDay: 1.8,
    carbsEnergyShare: 0.52,
    fatEnergyShare: 0.32,
  },
];

const MISSION_HOUR_PRESETS = [
  { hours: 6, label: '6 h' },
  { hours: 12, label: '12 h' },
  { hours: 24, label: '24 h' },
  { hours: 36, label: '36 h' },
  { hours: 48, label: '48 h' },
  { hours: 72, label: '72 h' },
  { hours: 120, label: '5 dni' },
] as const;

interface RationCatalogEntry {
  key: 'light' | 'core' | 'vege';
  shortLabel: string;
  product: RationProduct;
  kcal: number;
  grossG: number;
  grossKg: number;
  netG: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  kcalPerKg: number;
}

interface MissionComboCandidate {
  id: string;
  kicker: string;
  title: string;
  note: string;
  accentColor: string;
  items: { entry: RationCatalogEntry; quantity: number }[];
  quantitiesMap: Record<string, number>;
  totalKcal: number;
  totalGrossKg: number;
  totalPricePln: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  kcalPerKg: number;
  coveragePct: number;
  deltaKcal: number;
}

function getShortLabel(product: RationProduct): string {
  if (product.id === 'prod-energy') return 'LIGHT 12H';
  if (product.id === 'prod-24h') return 'CORE 24H';
  if (product.id === 'prod-field') return 'VEGE';
  return product.name;
}

function formatDurationReadable(hours: number): string {
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  if (days === 0) return `${hours} h`;
  const dayWord = days === 1 ? 'doba' : days < 5 ? 'doby' : 'dób';
  if (remHours === 0) return `${hours} h (${days} ${dayWord})`;
  return `${hours} h (${days} ${dayWord} + ${remHours} h)`;
}

function formatSignedKcal(delta: number): string {
  if (delta > 0) return `+${delta.toLocaleString('pl-PL')} kcal`;
  if (delta < 0) return `${delta.toLocaleString('pl-PL')} kcal`;
  return '0 kcal';
}

export function MissionCalorieCalculator({
  onSelectProduct,
  onAddToCart,
  onAddKitToCart,
  onLoadIntoKit,
}: MissionCalorieCalculatorProps) {
  const [weightKg, setWeightKg] = useState<number>(78);
  const [weightInput, setWeightInput] = useState<string>('78');
  const [missionHours, setMissionHours] = useState<number>(24);
  const [hoursInput, setHoursInput] = useState<string>('24');
  const [intensityId, setIntensityId] = useState<EffortIntensityId>('moderate');
  const [dietMode, setDietMode] = useState<DietFilterMode>('all');
  const [addedKey, setAddedKey] = useState<string | null>(null);

  const setWeight = (next: number) => {
    const clamped = Math.max(40, Math.min(150, Math.round(next)));
    setWeightKg(clamped);
    setWeightInput(String(clamped));
  };

  const setHours = (next: number) => {
    const clamped = Math.max(4, Math.min(168, Math.round(next)));
    setMissionHours(clamped);
    setHoursInput(String(clamped));
  };

  const handleReset = () => {
    setWeight(78);
    setHours(24);
    setIntensityId('moderate');
    setDietMode('all');
  };

  const activeIntensity = useMemo(
    () => EFFORT_INTENSITIES.find((item) => item.id === intensityId) ?? EFFORT_INTENSITIES[1],
    [intensityId]
  );

  // Physiological mission energy model (weight-adjusted resting baseline + effort multiplier × mission hours)
  const calc = useMemo(() => {
    const bmrPer24h = weightKg * 22.5;
    const bmrPerHour = bmrPer24h / 24;
    const dailyKcal = Math.round((bmrPer24h * activeIntensity.factor) / 10) * 10;
    const totalKcal = Math.max(
      400,
      Math.round((bmrPerHour * missionHours * activeIntensity.factor) / 10) * 10
    );
    const bmrMissionKcal = Math.round(bmrPerHour * missionHours);
    const activityMissionKcal = Math.max(0, totalKcal - bmrMissionKcal);
    const kcalPerHour = Math.round(totalKcal / Math.max(1, missionHours));

    const daysFraction = missionHours / 24;
    const proteinTargetG = Math.round(weightKg * activeIntensity.proteinGPerKgDay * daysFraction);
    const proteinKcal = proteinTargetG * 4;
    const remainingKcal = Math.max(0, totalKcal - proteinKcal);
    const carbFatSum = activeIntensity.carbsEnergyShare + activeIntensity.fatEnergyShare;
    const carbsTargetG = Math.round(
      ((remainingKcal * (activeIntensity.carbsEnergyShare / carbFatSum)) / 4)
    );
    const fatTargetG = Math.round(
      ((remainingKcal * (activeIntensity.fatEnergyShare / carbFatSum)) / 9)
    );

    return {
      dailyKcal,
      totalKcal,
      bmrMissionKcal,
      activityMissionKcal,
      kcalPerHour,
      bmrSharePct: Math.min(100, Math.round((bmrMissionKcal / Math.max(1, totalKcal)) * 100)),
      proteinTargetG,
      carbsTargetG,
      fatTargetG,
    };
  }, [weightKg, missionHours, activeIntensity]);

  const catalog = useMemo(() => {
    const mapEntry = (
      key: 'light' | 'core' | 'vege',
      product: RationProduct
    ): RationCatalogEntry => {
      const nut = computeRationNutrition(product);
      const grossKg = nut.grossWeightG / 1000;
      return {
        key,
        shortLabel: getShortLabel(product),
        product,
        kcal: nut.kcal,
        grossG: nut.grossWeightG,
        grossKg,
        netG: nut.netFoodWeightG,
        proteinG: nut.proteinG,
        carbsG: nut.carbsG,
        fatG: nut.fatG,
        kcalPerKg: grossKg > 0 ? Math.round(nut.kcal / grossKg) : 0,
      };
    };

    const lightProduct = RATION_PRODUCTS.find((p) => p.id === 'prod-energy') ?? RATION_PRODUCTS[0];
    const coreProduct = RATION_PRODUCTS.find((p) => p.id === 'prod-24h') ?? RATION_PRODUCTS[0];
    const vegeProduct = RATION_PRODUCTS.find((p) => p.id === 'prod-field') ?? RATION_PRODUCTS[0];

    const light = mapEntry('light', lightProduct);
    const core = mapEntry('core', coreProduct);
    const vege = mapEntry('vege', vegeProduct);

    return {
      light,
      core,
      vege,
      list: [light, core, vege],
    };
  }, []);

  // Single-ration comparison vs mission calorie target
  const singleLineComparison = useMemo(() => {
    const target = calc.totalKcal;
    const pool = dietMode === 'vege-only' ? [catalog.vege] : catalog.list;
    return pool.map((entry) => {
      const oneUnitCoveragePct = Math.round((entry.kcal / Math.max(1, target)) * 100);
      const unitsNeeded = Math.max(1, Math.ceil(target / Math.max(1, entry.kcal)));
      const floorUnits = Math.max(1, Math.floor(target / Math.max(1, entry.kcal)));
      const floorCoveragePct = Math.round(((floorUnits * entry.kcal) / Math.max(1, target)) * 100);
      const bestSingleUnits =
        floorUnits >= 1 && Math.abs(floorCoveragePct - 100) <= 6 ? floorUnits : unitsNeeded;
      const packKcal = bestSingleUnits * entry.kcal;
      const packCoveragePct = Math.round((packKcal / Math.max(1, target)) * 100);
      const packDeltaKcal = packKcal - target;

      return {
        entry,
        oneUnitCoveragePct,
        bestSingleUnits,
        packKcal,
        packCoveragePct,
        packDeltaKcal,
        packGrossKg: bestSingleUnits * entry.grossKg,
        packPricePln: bestSingleUnits * entry.product.pricePln,
        isSinglePackSufficient: oneUnitCoveragePct >= 92 && oneUnitCoveragePct <= 145,
      };
    });
  }, [calc.totalKcal, catalog, dietMode]);

  // Optimal ration combination solver
  const recommendations = useMemo<MissionComboCandidate[]>(() => {
    const target = calc.totalKcal;
    const { light, core, vege } = catalog;

    interface RawCombo {
      l: number;
      c: number;
      v: number;
      totalKcal: number;
      totalGrossKg: number;
      totalPricePln: number;
      totalProteinG: number;
      totalCarbsG: number;
      totalFatG: number;
      kcalPerKg: number;
      coveragePct: number;
      deltaKcal: number;
    }

    const candidates: RawCombo[] = [];
    const seen = new Set<string>();

    const register = (l: number, c: number, v: number) => {
      if (l < 0 || c < 0 || v < 0 || l + c + v === 0) return;
      if (dietMode === 'vege-only' && (l > 0 || c > 0)) return;
      const key = `${l}:${c}:${v}`;
      if (seen.has(key)) return;
      seen.add(key);

      const totalKcal = l * light.kcal + c * core.kcal + v * vege.kcal;
      const totalGrossKg = l * light.grossKg + c * core.grossKg + v * vege.grossKg;
      const totalPricePln =
        l * light.product.pricePln + c * core.product.pricePln + v * vege.product.pricePln;
      const totalProteinG = l * light.proteinG + c * core.proteinG + v * vege.proteinG;
      const totalCarbsG = l * light.carbsG + c * core.carbsG + v * vege.carbsG;
      const totalFatG = l * light.fatG + c * core.fatG + v * vege.fatG;
      const coveragePct = Math.round((totalKcal / Math.max(1, target)) * 100);
      const deltaKcal = totalKcal - target;
      const kcalPerKg = totalGrossKg > 0 ? Math.round(totalKcal / totalGrossKg) : 0;

      if (l + c + v > 1 && (coveragePct < 75 || coveragePct > 170)) return;

      candidates.push({
        l,
        c,
        v,
        totalKcal,
        totalGrossKg,
        totalPricePln,
        totalProteinG,
        totalCarbsG,
        totalFatG,
        kcalPerKg,
        coveragePct,
        deltaKcal,
      });
    };

    if (dietMode === 'vege-only') {
      const maxV = Math.max(2, Math.ceil(target / vege.kcal) + 1);
      for (let v = 1; v <= maxV; v++) {
        register(0, 0, v);
      }
    } else {
      const maxC = Math.min(10, Math.ceil(target / core.kcal) + 1);
      const maxL = Math.min(12, Math.ceil(target / light.kcal) + 1);
      for (let c = 0; c <= maxC; c++) {
        const remAfterC = target - c * core.kcal;
        const localMaxL = Math.min(
          maxL,
          Math.max(1, Math.ceil(Math.max(0, remAfterC) / light.kcal) + 1)
        );
        for (let l = 0; l <= localMaxL; l++) {
          const remAfterCL = remAfterC - l * light.kcal;
          const vFloor = Math.max(0, Math.floor(remAfterCL / vege.kcal));
          const vCeil = Math.max(0, Math.ceil(remAfterCL / vege.kcal));
          register(l, c, 0);
          register(l, c, vFloor);
          register(l, c, vCeil);
        }
      }
    }

    const toCandidate = (
      raw: RawCombo,
      id: string,
      kicker: string,
      title: string,
      note: string,
      accentColor: string
    ): MissionComboCandidate => {
      const items: { entry: RationCatalogEntry; quantity: number }[] = [];
      const quantitiesMap: Record<string, number> = {};
      if (raw.c > 0) {
        items.push({ entry: core, quantity: raw.c });
        quantitiesMap[core.product.id] = raw.c;
      }
      if (raw.l > 0) {
        items.push({ entry: light, quantity: raw.l });
        quantitiesMap[light.product.id] = raw.l;
      }
      if (raw.v > 0) {
        items.push({ entry: vege, quantity: raw.v });
        quantitiesMap[vege.product.id] = raw.v;
      }

      return {
        id,
        kicker,
        title,
        note,
        accentColor,
        items,
        quantitiesMap,
        totalKcal: raw.totalKcal,
        totalGrossKg: raw.totalGrossKg,
        totalPricePln: raw.totalPricePln,
        totalProteinG: raw.totalProteinG,
        totalCarbsG: raw.totalCarbsG,
        totalFatG: raw.totalFatG,
        kcalPerKg: raw.kcalPerKg,
        coveragePct: raw.coveragePct,
        deltaKcal: raw.deltaKcal,
      };
    };

    const scoreBestMatch = (cand: RawCombo) => {
      const relErr = Math.abs(cand.deltaKcal) / Math.max(1, target);
      let score = relErr * 100;
      if (cand.deltaKcal < -target * 0.04) score += relErr * 70;
      else if (cand.deltaKcal >= 0 && cand.deltaKcal <= target * 0.14) score -= 7;
      score += (cand.l + cand.c + cand.v) * 1.1;
      if (missionHours <= 14 && cand.l > 0 && cand.c === 0) score -= 4;
      if (missionHours >= 20 && cand.c > 0) score -= 2.5;
      return score;
    };

    const scoreLightestValid = (cand: RawCombo) => {
      const deficitPenalty = cand.coveragePct < 94 ? (94 - cand.coveragePct) * 7 : 0;
      return cand.totalGrossKg * 100 + deficitPenalty + Math.max(0, cand.deltaKcal) * 0.012;
    };

    const output: MissionComboCandidate[] = [];
    const usedKeys = new Set<string>();

    const primary = [...candidates].sort((a, b) => scoreBestMatch(a) - scoreBestMatch(b))[0];
    if (primary) {
      usedKeys.add(`${primary.l}:${primary.c}:${primary.v}`);
      const isSingle = primary.l + primary.c + primary.v === 1;
      const singleLabel =
        primary.c === 1
          ? 'Racja MILVITA CORE 24H'
          : primary.v === 1
            ? 'Racja MILVITA VEGE'
            : 'Racja MILVITA LIGHT 12H';

      output.push(
        toCandidate(
          primary,
          'mission-best',
          'Rekomendacja główna',
          isSingle
            ? singleLabel
            : dietMode === 'vege-only'
              ? 'Optymalny zestaw 100% VEGE'
              : 'Optymalne dopasowanie do misji',
          `Pokrywa ${primary.coveragePct}% wyliczonego zapotrzebowania (${formatSignedKcal(primary.deltaKcal)}) przy minimalnej liczbie opakowań.`,
          primary.c > 0 ? '#FF6B00' : primary.v > 0 ? '#84CC16' : '#14B8A6'
        )
      );
    }

    if (dietMode === 'all') {
      const lightweight = [...candidates]
        .filter((cand) => !usedKeys.has(`${cand.l}:${cand.c}:${cand.v}`))
        .sort((a, b) => scoreLightestValid(a) - scoreLightestValid(b))[0];

      if (lightweight) {
        usedKeys.add(`${lightweight.l}:${lightweight.c}:${lightweight.v}`);
        output.push(
          toCandidate(
            lightweight,
            'mission-lightest',
            'Najwyższa gęstość kcal / kg',
            'Wariant o niskiej masie plecaka',
            `${lightweight.kcalPerKg.toLocaleString('pl-PL')} kcal/kg brutto przy pokryciu ${lightweight.coveragePct}% zapotrzebowania misji.`,
            '#14B8A6'
          )
        );
      }
    } else {
      const reserve = [...candidates]
        .filter((cand) => !usedKeys.has(`${cand.l}:${cand.c}:${cand.v}`) && cand.deltaKcal >= 0)
        .sort((a, b) => a.totalKcal - b.totalKcal)[0];
      if (reserve) {
        output.push(
          toCandidate(
            reserve,
            'mission-vege-reserve',
            'Wariant z rezerwą bezpieczeństwa',
            'Zapas VEGE na wydłużenie misji',
            `Pełne pokrycie energetyczne (${reserve.coveragePct}%) z dodatkowym marginesem na nieprzewidziane opóźnienie.`,
            '#84CC16'
          )
        );
      }
    }

    return output;
  }, [calc.totalKcal, catalog, dietMode, missionHours]);

  const handleAddCombo = (combo: MissionComboCandidate) => {
    onAddKitToCart(combo.items.map(({ entry, quantity }) => ({ product: entry.product, quantity })));
    setAddedKey(combo.id);
    window.setTimeout(() => setAddedKey((prev) => (prev === combo.id ? null : prev)), 1800);
  };

  const handleAddSingleLine = (entry: RationCatalogEntry, quantity: number) => {
    onAddToCart(entry.product, quantity);
    const key = `single-${entry.key}`;
    setAddedKey(key);
    window.setTimeout(() => setAddedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: 3 Core Parameters (Weight, Mission Duration, Effort Intensity) */}
        <div className="lg:col-span-5 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4">
            <div>
              <p className="text-[11px] font-semibold text-[#77776F] dark:text-[#A3A39B]">
                Parametry misji
              </p>
              <h3 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]">
                Oblicz kalorie i dobierz rację
              </h3>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-3 py-1.5 text-xs font-medium text-[#77776F] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Resetuj</span>
            </button>
          </div>

          <div className="mt-5 space-y-6">
            {/* 1. Body Weight */}
            <div>
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="mission-weight-input"
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#242522] dark:text-[#F1EEE5]"
                >
                  <Scale className="h-4 w-4 text-[#77776F] dark:text-[#A3A39B]" aria-hidden="true" />
                  <span>Waga użytkownika</span>
                </label>
                <div className="inline-flex items-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/45 dark:bg-[#171816]">
                  <input
                    id="mission-weight-input"
                    type="number"
                    min={40}
                    max={150}
                    step={1}
                    value={weightInput}
                    onChange={(e) => {
                      setWeightInput(e.target.value);
                      const parsed = Number(e.target.value);
                      if (Number.isFinite(parsed) && parsed >= 40 && parsed <= 150) {
                        setWeightKg(Math.round(parsed));
                      }
                    }}
                    onBlur={() => setWeight(Number(weightInput) || 78)}
                    className="type-mono-spec w-16 bg-transparent px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5] focus:outline-none"
                  />
                  <span className="type-mono-spec border-l border-[#242522]/15 dark:border-[#F1EEE5]/15 px-2.5 py-1.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
                    kg
                  </span>
                </div>
              </div>
              <input
                type="range"
                aria-label="Suwak wagi użytkownika w kilogramach"
                min={40}
                max={150}
                step={1}
                value={weightKg}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="mt-2.5 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
              />
              <div className="type-mono-spec mt-1 flex justify-between text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                <span>40 kg</span>
                <span>95 kg</span>
                <span>150 kg</span>
              </div>
            </div>

            {/* 2. Mission Duration */}
            <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-5">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="mission-hours-input"
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#242522] dark:text-[#F1EEE5]"
                >
                  <Clock className="h-4 w-4 text-[#77776F] dark:text-[#A3A39B]" aria-hidden="true" />
                  <span>Czas misji</span>
                </label>
                <div className="inline-flex items-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/45 dark:bg-[#171816]">
                  <button
                    type="button"
                    onClick={() => setHours(missionHours - 2)}
                    disabled={missionHours <= 4}
                    aria-label="Skróć czas misji o 2 godziny"
                    className="flex h-8 w-8 items-center justify-center text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 disabled:opacity-30 transition-colors"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <input
                    id="mission-hours-input"
                    type="number"
                    min={4}
                    max={168}
                    step={1}
                    value={hoursInput}
                    onChange={(e) => {
                      setHoursInput(e.target.value);
                      const parsed = Number(e.target.value);
                      if (Number.isFinite(parsed) && parsed >= 4 && parsed <= 168) {
                        setMissionHours(Math.round(parsed));
                      }
                    }}
                    onBlur={() => setHours(Number(hoursInput) || 24)}
                    className="type-mono-spec w-14 bg-transparent px-1 py-1 text-center text-sm font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5] focus:outline-none"
                  />
                  <span className="type-mono-spec pr-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
                    h
                  </span>
                  <button
                    type="button"
                    onClick={() => setHours(missionHours + 2)}
                    disabled={missionHours >= 168}
                    aria-label="Wydłuż czas misji o 2 godziny"
                    className="flex h-8 w-8 items-center justify-center border-l border-[#242522]/15 dark:border-[#F1EEE5]/15 text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 disabled:opacity-30 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <input
                type="range"
                aria-label="Suwak czasu misji w godzinach"
                min={4}
                max={168}
                step={2}
                value={missionHours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="mt-2.5 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
              />

              <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Gotowe przedziały czasu misji">
                {MISSION_HOUR_PRESETS.map((preset) => {
                  const isActive = missionHours === preset.hours;
                  return (
                    <button
                      key={preset.hours}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setHours(preset.hours)}
                      className={`min-h-[34px] border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                          : 'border-[#242522]/16 dark:border-[#F1EEE5]/16 bg-[#F1EEE5]/40 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <p className="type-mono-spec mt-2 text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                Wybrany czas: {formatDurationReadable(missionHours)}
              </p>
            </div>

            {/* 3. Effort Intensity */}
            <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-[#242522] dark:text-[#F1EEE5]">
                  <Activity className="h-4 w-4 text-[#77776F] dark:text-[#A3A39B]" aria-hidden="true" />
                  <span>Intensywność wysiłku</span>
                </span>
                <span className="type-mono-spec text-xs tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                  {activeIntensity.factor.toFixed(2).replace('.', ',')}× BMR
                </span>
              </div>

              <div
                className="mt-2.5 grid grid-cols-2 gap-2"
                role="group"
                aria-label="Intensywność wysiłku podczas misji"
              >
                {EFFORT_INTENSITIES.map((option) => {
                  const isActive = intensityId === option.id;
                  const estHourly = Math.round((weightKg * 22.5 * option.factor) / 24);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setIntensityId(option.id)}
                      className={`flex min-h-[58px] flex-col items-start justify-between border p-3 text-left transition-colors ${
                        isActive
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                          : 'border-[#242522]/16 dark:border-[#F1EEE5]/16 bg-[#F1EEE5]/40 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                      }`}
                    >
                      <span className="text-xs font-semibold whitespace-nowrap">
                        {option.label}
                      </span>
                      <span
                        className={`type-mono-spec mt-1 text-[11px] tabular-nums whitespace-nowrap ${
                          isActive
                            ? 'text-[#F1EEE5]/80 dark:text-[#171816]/80'
                            : 'text-[#77776F] dark:text-[#A3A39B]'
                        }`}
                      >
                        ~{estHourly} kcal / h
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                {activeIntensity.summary}
              </p>
            </div>

            {/* Diet Preference Toggle */}
            <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#77776F] dark:text-[#A3A39B]">
                Preferencja dietetyczna
              </span>
              <div
                className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20"
                role="group"
                aria-label="Filtr diety w rekomendacjach"
              >
                <button
                  type="button"
                  aria-pressed={dietMode === 'all'}
                  onClick={() => setDietMode('all')}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    dietMode === 'all'
                      ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'bg-transparent text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                  }`}
                >
                  Wszystkie racje
                </button>
                <button
                  type="button"
                  aria-pressed={dietMode === 'vege-only'}
                  onClick={() => setDietMode('vege-only')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    dietMode === 'vege-only'
                      ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'bg-transparent text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                  }`}
                >
                  <Leaf
                    className={`h-3.5 w-3.5 ${
                      dietMode === 'vege-only'
                        ? 'text-[#B6FF00] dark:text-[#3F6212]'
                        : 'text-[#4D7C0F] dark:text-[#B6FF00]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Tylko VEGE</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Energy Result + Recommended MILVITA Ration Set */}
        <div className="lg:col-span-7 space-y-5">
          {/* Calculated Mission Calorie Demand Summary */}
          <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6">
            <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
                  <Flame className="h-3.5 w-3.5 text-[#FF6B00]" aria-hidden="true" />
                  <span>Zapotrzebowanie na całą misję</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDurationReadable(missionHours)}</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-condensed text-4xl sm:text-5xl font-medium leading-none tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                    {calc.totalKcal.toLocaleString('pl-PL')}
                  </span>
                  <span className="type-mono-spec text-base text-[#77776F] dark:text-[#A3A39B]">
                    kcal
                  </span>
                </div>
              </div>

              <div className="type-mono-spec flex flex-wrap gap-x-5 gap-y-2 text-xs tabular-nums sm:text-right">
                <div>
                  <div className="text-[11px] font-sans text-[#77776F] dark:text-[#A3A39B]">
                    Średnio na godzinę
                  </div>
                  <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {calc.kcalPerHour.toLocaleString('pl-PL')} kcal/h
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-[#77776F] dark:text-[#A3A39B]">
                    Tempo dobowe
                  </div>
                  <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {calc.dailyKcal.toLocaleString('pl-PL')} kcal/24h
                  </div>
                </div>
              </div>
            </div>

            {/* Energy Split Bar: BMR vs Effort */}
            <div className="mt-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                <span>
                  Metabolizm spoczynkowy: {calc.bmrMissionKcal.toLocaleString('pl-PL')} kcal ({calc.bmrSharePct}%)
                </span>
                <span>
                  Wysiłek ({activeIntensity.label.toLowerCase()}): +{calc.activityMissionKcal.toLocaleString('pl-PL')} kcal ({100 - calc.bmrSharePct}%)
                </span>
              </div>
              <div
                className="flex h-2.5 w-full overflow-hidden border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816]"
                role="img"
                aria-label={`Udział metabolizmu spoczynkowego ${calc.bmrSharePct}% i wysiłku ${100 - calc.bmrSharePct}%`}
              >
                <div
                  className="h-full bg-[#242522] dark:bg-[#F1EEE5] transition-all duration-200"
                  style={{ width: `${calc.bmrSharePct}%` }}
                />
                <div
                  className="h-full bg-[#FF6B00] transition-all duration-200"
                  style={{ width: `${100 - calc.bmrSharePct}%` }}
                />
              </div>
            </div>

            {/* Orientative Macro Targets */}
            <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-4 text-xs tabular-nums">
              <div>
                <dt className="text-[#77776F] dark:text-[#A3A39B]">Cel białka</dt>
                <dd className="type-mono-spec mt-0.5 text-sm font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                  ~{calc.proteinTargetG.toLocaleString('pl-PL')} g
                </dd>
              </div>
              <div>
                <dt className="text-[#77776F] dark:text-[#A3A39B]">Cel węglowodanów</dt>
                <dd className="type-mono-spec mt-0.5 text-sm font-semibold text-[#B91C1C] dark:text-[#F87171]">
                  ~{calc.carbsTargetG.toLocaleString('pl-PL')} g
                </dd>
              </div>
              <div>
                <dt className="text-[#77776F] dark:text-[#A3A39B]">Cel tłuszczów</dt>
                <dd className="type-mono-spec mt-0.5 text-sm font-semibold text-[#4D7C0F] dark:text-[#84CC16]">
                  ~{calc.fatTargetG.toLocaleString('pl-PL')} g
                </dd>
              </div>
            </dl>
          </div>

          {/* Optimal Ration Recommendations */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
              <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                Rekomendowany dobór racji MILVITA
              </span>
              <span className="type-mono-spec tabular-nums">
                {weightKg} kg · {missionHours} h · {activeIntensity.label}
              </span>
            </div>

            {recommendations.map((combo, idx) => {
              const isAdded = addedKey === combo.id;
              return (
                <article
                  key={combo.id}
                  className={`border bg-[#FFFFFF] dark:bg-[#1F211E] p-5 transition-colors ${
                    idx === 0
                      ? 'border-[#242522] dark:border-[#F1EEE5]'
                      : 'border-[#242522]/15 dark:border-[#F1EEE5]/15'
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0"
                          style={{ backgroundColor: combo.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{combo.kicker}</span>
                      </div>
                      <h4 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                        {combo.title}
                      </h4>
                    </div>

                    <div className="sm:text-right tabular-nums">
                      <div className="type-mono-spec text-lg font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.totalKcal.toLocaleString('pl-PL')} kcal
                      </div>
                      <div
                        className={`type-mono-spec text-xs font-medium ${
                          combo.deltaKcal < -180
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : 'text-[#0F766E] dark:text-[#14B8A6]'
                        }`}
                      >
                        {combo.coveragePct}% celu · {formatSignedKcal(combo.deltaKcal)}
                      </div>
                    </div>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                    {combo.note}
                  </p>

                  {/* Selected Ration Units */}
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {combo.items.map(({ entry, quantity }) => (
                      <button
                        key={entry.product.id}
                        type="button"
                        onClick={() => onSelectProduct(entry.product.slug)}
                        className="inline-flex min-h-[36px] items-center gap-2 border border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#F1EEE5]/50 dark:bg-[#171816] px-3 py-1.5 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap"
                      >
                        <span
                          className="h-3 w-1 shrink-0"
                          style={{ backgroundColor: entry.product.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="type-mono-spec font-semibold">{quantity}×</span>
                        <span>{entry.shortLabel}</span>
                        <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                          {(entry.kcal * quantity).toLocaleString('pl-PL')} kcal
                        </span>
                      </button>
                    ))}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 py-3 text-xs tabular-nums sm:grid-cols-4">
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Masa brutto</dt>
                      <dd className="type-mono-spec mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.totalGrossKg.toFixed(2).replace('.', ',')} kg
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Gęstość</dt>
                      <dd className="type-mono-spec mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.kcalPerKg.toLocaleString('pl-PL')} kcal/kg
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">B / W / T</dt>
                      <dd className="type-mono-spec mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.totalProteinG}/{combo.totalCarbsG}/{combo.totalFatG} g
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Cena zestawu</dt>
                      <dd className="type-mono-spec mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.totalPricePln.toLocaleString('pl-PL')} PLN
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddCombo(combo)}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap"
                    >
                      {isAdded ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Dodano do koszyka</span>
                        </>
                      ) : (
                        <>
                          <MilvitaCartIcon
                            count={1}
                            inverted
                            animateOnChange={false}
                            className="h-4 w-4"
                          />
                          <span>Dodaj zestaw do koszyka</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onLoadIntoKit(
                          combo.quantitiesMap,
                          Math.max(1, Math.round(missionHours / 24))
                        )
                      }
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-4 py-2 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap"
                    >
                      <span>Edytuj w kalkulatorze zestawu</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Comparison Strip: Single-Line Fit vs Mission Target */}
      <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6">
        <div className="flex flex-col gap-1 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 sm:flex-row sm:items-baseline sm:justify-between">
          <h4 className="text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
            Porównanie pojedynczych linii MILVITA względem celu {calc.totalKcal.toLocaleString('pl-PL')} kcal
          </h4>
          <span className="text-xs text-[#77776F] dark:text-[#A3A39B]">
            Linia pionowa oznacza 100% zapotrzebowania misji
          </span>
        </div>

        <div className="mt-4 space-y-4">
          {singleLineComparison.map(({ entry, oneUnitCoveragePct, bestSingleUnits, packKcal, packCoveragePct, packDeltaKcal, packGrossKg, packPricePln }) => {
            const isAdded = addedKey === `single-${entry.key}`;
            const barMaxPct = Math.max(125, Math.min(200, Math.max(oneUnitCoveragePct, packCoveragePct)));
            const markerLeftPct = (100 / barMaxPct) * 100;
            const packFillPct = Math.min(100, (packCoveragePct / barMaxPct) * 100);
            const singleFillPct = Math.min(100, (oneUnitCoveragePct / barMaxPct) * 100);

            return (
              <div
                key={entry.product.id}
                className="grid grid-cols-1 gap-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-4 last:border-b-0 last:pb-0 md:grid-cols-12 md:items-center"
              >
                <div className="md:col-span-3 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0"
                      style={{ backgroundColor: entry.product.accentColor }}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => onSelectProduct(entry.product.slug)}
                      className="text-sm font-semibold text-[#242522] dark:text-[#F1EEE5] hover:underline truncate"
                    >
                      {entry.shortLabel}
                    </button>
                  </div>
                  <div className="type-mono-spec mt-0.5 text-xs tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                    {entry.kcal.toLocaleString('pl-PL')} kcal · {entry.grossKg.toFixed(2).replace('.', ',')} kg / szt.
                  </div>
                </div>

                <div className="md:col-span-6">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {bestSingleUnits}× {entry.shortLabel} = {packKcal.toLocaleString('pl-PL')} kcal ({packCoveragePct}%)
                    </span>
                    <span
                      className={`type-mono-spec text-[11px] ${
                        packDeltaKcal < -180
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : 'text-[#0F766E] dark:text-[#14B8A6]'
                      }`}
                    >
                      {formatSignedKcal(packDeltaKcal)}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(100, packCoveragePct)}
                    aria-label={`${bestSingleUnits}× ${entry.shortLabel} pokrywa ${packCoveragePct}% zapotrzebowania misji`}
                    className="relative h-4 w-full overflow-hidden border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/70 dark:bg-[#171816]"
                  >
                    <div
                      className="absolute inset-y-0 left-0 opacity-35 transition-all duration-200"
                      style={{
                        width: `${packFillPct}%`,
                        backgroundColor: entry.product.accentColor,
                      }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 transition-all duration-200"
                      style={{
                        width: `${singleFillPct}%`,
                        backgroundColor: entry.product.accentColor,
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 z-10 w-[2px] bg-[#242522] dark:bg-[#F1EEE5]"
                      style={{ left: `calc(${markerLeftPct}% - 1px)` }}
                    />
                  </div>
                  <div className="type-mono-spec mt-1 flex items-center justify-between text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                    <span>1 szt. = {oneUnitCoveragePct}% celu</span>
                    <span>
                      {packGrossKg.toFixed(2).replace('.', ',')} kg · {packPricePln.toLocaleString('pl-PL')} PLN
                    </span>
                  </div>
                </div>

                <div className="md:col-span-3 flex md:justify-end">
                  <button
                    type="button"
                    onClick={() => handleAddSingleLine(entry, bestSingleUnits)}
                    className="inline-flex min-h-[38px] w-full md:w-auto items-center justify-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3.5 py-1.5 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap"
                  >
                    {isAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Dodano</span>
                      </>
                    ) : (
                      <span>Dodaj {bestSingleUnits} szt.</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
