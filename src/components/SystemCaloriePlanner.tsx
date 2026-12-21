import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  Flame,
  Leaf,
  Minus,
  Plus,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  ThermometerSnowflake,
} from 'lucide-react';
import { computeRationNutrition, RATION_PRODUCTS, RationProduct } from '../data/rations';
import { MilvitaCartIcon } from './MilvitaCartIcon';

interface SystemCaloriePlannerProps {
  onSelectProduct: (slug: string) => void;
  onAddKitToCart: (entries: { product: RationProduct; quantity: number }[]) => void;
  onLoadIntoKit: (quantities: Record<string, number>, days: number) => void;
}

type ThermalConditionId = 'temperate' | 'cool' | 'freezing';
type DietPreferenceMode = 'all' | 'vege-only';
type IntensityPresetId = 'camp' | 'trek' | 'mountain' | 'expedition' | 'custom';

interface IntensityPreset {
  id: Exclude<IntensityPresetId, 'custom'>;
  label: string;
  tag: string;
  lightHours: number;
  moderateHours: number;
  highHours: number;
  packKg: number;
  thermal: ThermalConditionId;
  desc: string;
}

interface RationUnitMeta {
  key: 'light' | 'core' | 'vege';
  shortLabel: 'LIGHT 12H' | 'CORE 24H' | 'VEGE';
  product: RationProduct;
  kcal: number;
  grossG: number;
  netG: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

interface SuggestedCombo {
  id: string;
  badge: string;
  title: string;
  rationale: string;
  accentColor: string;
  items: { meta: RationUnitMeta; quantity: number }[];
  quantitiesMap: Record<string, number>;
  totalKcal: number;
  dailyAvgKcal: number;
  totalGrossKg: number;
  totalPricePln: number;
  kcalPerKg: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  coveragePct: number;
  deltaKcal: number;
}

const INTENSITY_PRESETS: readonly IntensityPreset[] = [
  {
    id: 'camp',
    label: 'Biwak / Rezerwa',
    tag: 'NISKA',
    lightHours: 4,
    moderateHours: 1.5,
    highHours: 0,
    packKg: 5,
    thermal: 'temperate',
    desc: 'Spokojny dzień obozowy, krótkie przejście lub dyżur bez dużego obciążenia.',
  },
  {
    id: 'trek',
    label: 'Marsz / Trekking',
    tag: 'ŚREDNIA',
    lightHours: 4,
    moderateHours: 4.5,
    highHours: 0.5,
    packKg: 12,
    thermal: 'temperate',
    desc: 'Całodniowy marsz z plecakiem w zróżnicowanym terenie górskim lub leśnym.',
  },
  {
    id: 'mountain',
    label: 'Podejście / Patrol',
    tag: 'WYSOKA',
    lightHours: 3,
    moderateHours: 5,
    highHours: 2.5,
    packKg: 16,
    thermal: 'cool',
    desc: 'Długie podejścia z przewyższeniami, cięższy ekwipunek i chłodniejsze warunki.',
  },
  {
    id: 'expedition',
    label: 'Ekspedycja / Zima',
    tag: 'EKSTREM.',
    lightHours: 3,
    moderateHours: 5,
    highHours: 4,
    packKg: 20,
    thermal: 'freezing',
    desc: 'Zimowe działania graniowe, głęboki śnieg, mróz i długotrwały wysiłek.',
  },
];

const THERMAL_OPTIONS: {
  id: ThermalConditionId;
  label: string;
  tempHint: string;
  multiplier: number;
}[] = [
  { id: 'temperate', label: 'Umiarkowane', tempHint: '+5°C do +25°C (0%)', multiplier: 1.0 },
  { id: 'cool', label: 'Chłód', tempHint: '0°C do +5°C (+6%)', multiplier: 1.06 },
  { id: 'freezing', label: 'Mróz', tempHint: 'poniżej -5°C (+14%)', multiplier: 1.14 },
];

const DURATION_OPTIONS = [
  { days: 0.5, label: '12H' },
  { days: 1, label: '1 dzień' },
  { days: 2, label: '2 dni' },
  { days: 3, label: '3 dni' },
  { days: 5, label: '5 dni' },
] as const;

export function SystemCaloriePlanner({
  onSelectProduct,
  onAddKitToCart,
  onLoadIntoKit,
}: SystemCaloriePlannerProps) {
  const [activePresetId, setActivePresetId] = useState<IntensityPresetId>('trek');
  const [bodyWeightKg, setBodyWeightKg] = useState<number>(78);
  const [packWeightKg, setPackWeightKg] = useState<number>(12);
  const [thermal, setThermal] = useState<ThermalConditionId>('temperate');

  const [lightHours, setLightHours] = useState<number>(4);
  const [moderateHours, setModerateHours] = useState<number>(4.5);
  const [highHours, setHighHours] = useState<number>(0.5);

  const [durationDays, setDurationDays] = useState<number>(1);
  const [dietMode, setDietMode] = useState<DietPreferenceMode>('all');
  const [addedComboId, setAddedComboId] = useState<string | null>(null);

  const applyPreset = (preset: IntensityPreset) => {
    setActivePresetId(preset.id);
    setLightHours(preset.lightHours);
    setModerateHours(preset.moderateHours);
    setHighHours(preset.highHours);
    setPackWeightKg(preset.packKg);
    setThermal(preset.thermal);
  };

  const handleReset = () => {
    setBodyWeightKg(78);
    setDurationDays(1);
    setDietMode('all');
    applyPreset(INTENSITY_PRESETS[1]);
  };

  // Keep total active hours within a 24h day by trimming other zones cleanly if needed
  const updateZoneHours = (zone: 'light' | 'moderate' | 'high', nextVal: number) => {
    const clamped = Math.max(0, Math.min(24, Math.round(nextVal * 2) / 2));
    setActivePresetId('custom');

    let l = lightHours;
    let m = moderateHours;
    let h = highHours;

    if (zone === 'light') {
      l = Math.min(16, clamped);
      const overflow = l + m + h - 24;
      if (overflow > 0) {
        const takeH = Math.min(h, overflow);
        h -= takeH;
        m = Math.max(0, m - (overflow - takeH));
      }
    } else if (zone === 'moderate') {
      m = Math.min(16, clamped);
      const overflow = l + m + h - 24;
      if (overflow > 0) {
        const takeL = Math.min(l, overflow);
        l -= takeL;
        h = Math.max(0, h - (overflow - takeL));
      }
    } else {
      h = Math.min(14, clamped);
      const overflow = l + m + h - 24;
      if (overflow > 0) {
        const takeL = Math.min(l, overflow);
        l -= takeL;
        m = Math.max(0, m - (overflow - takeL));
      }
    }

    setLightHours(l);
    setModerateHours(m);
    setHighHours(h);
  };

  const restHours = Math.max(0, Math.round((24 - (lightHours + moderateHours + highHours)) * 2) / 2);

  // Real-time physiological daily caloric expenditure model (BMR + MET zones + pack carry + thermal cost)
  const energyModel = useMemo(() => {
    const bmrPerHour = (bodyWeightKg * 22.5) / 24; // ~1755 kcal/24h resting BMR for 78 kg
    const restKcal = restHours * bmrPerHour * 1.05;

    // Load carry adds ~1.1% metabolic cost per kg of backpack during active movement
    const packFactor = 1 + packWeightKg * 0.011;
    const thermalMult =
      THERMAL_OPTIONS.find((t) => t.id === thermal)?.multiplier ?? 1.0;

    // Zone gross MET values (total metabolic rate during those hours)
    const lightBaseKcal = lightHours * bmrPerHour * 2.3;
    const moderateBaseKcal = moderateHours * bmrPerHour * 4.2;
    const highBaseKcal = highHours * bmrPerHour * 6.8;

    const activityBaseOnlyKcal =
      Math.max(0, lightBaseKcal - lightHours * bmrPerHour) +
      Math.max(0, moderateBaseKcal - moderateHours * bmrPerHour) +
      Math.max(0, highBaseKcal - highHours * bmrPerHour);

    const movementTotalWithoutLoad =
      restKcal + lightBaseKcal + moderateBaseKcal + highBaseKcal;
    const loadExtraKcal =
      (lightBaseKcal + moderateBaseKcal + highBaseKcal) * (packFactor - 1);
    const preThermalTotal = movementTotalWithoutLoad + loadExtraKcal;
    const thermalExtraKcal = preThermalTotal * (thermalMult - 1);

    const rawDailyKcal = preThermalTotal + thermalExtraKcal;
    const dailyKcal = Math.round(rawDailyKcal / 10) * 10;
    const totalTargetKcal = Math.max(1000, Math.round((dailyKcal * durationDays) / 10) * 10);

    const bmrBaselineKcal = Math.round(
      restKcal + (lightHours + moderateHours + highHours) * bmrPerHour
    );
    const activityZoneKcal = Math.round(activityBaseOnlyKcal);
    const conditionsOverheadKcal = Math.max(
      0,
      dailyKcal - bmrBaselineKcal - activityZoneKcal
    );

    const activeHoursTotal = lightHours + moderateHours + highHours;
    const intensityLabel =
      dailyKcal >= 4200
        ? 'Ekstremalne obciążenie'
        : dailyKcal >= 3300
          ? 'Wysoka intensywność'
          : dailyKcal >= 2600
            ? 'Średnia intensywność'
            : 'Niska intensywność';

    return {
      dailyKcal,
      totalTargetKcal,
      bmrBaselineKcal,
      activityZoneKcal,
      conditionsOverheadKcal,
      activeHoursTotal,
      intensityLabel,
    };
  }, [
    bodyWeightKg,
    packWeightKg,
    thermal,
    lightHours,
    moderateHours,
    highHours,
    restHours,
    durationDays,
  ]);

  const unitCatalog = useMemo<Record<'light' | 'core' | 'vege', RationUnitMeta>>(() => {
    const lightP = RATION_PRODUCTS.find((p) => p.id === 'prod-energy') ?? RATION_PRODUCTS[0];
    const coreP = RATION_PRODUCTS.find((p) => p.id === 'prod-24h') ?? RATION_PRODUCTS[0];
    const vegeP = RATION_PRODUCTS.find((p) => p.id === 'prod-field') ?? RATION_PRODUCTS[0];

    const buildMeta = (
      key: 'light' | 'core' | 'vege',
      shortLabel: 'LIGHT 12H' | 'CORE 24H' | 'VEGE',
      product: RationProduct
    ): RationUnitMeta => {
      const n = computeRationNutrition(product);
      return {
        key,
        shortLabel,
        product,
        kcal: n.kcal,
        grossG: n.grossWeightG,
        netG: n.netFoodWeightG,
        proteinG: n.proteinG,
        carbsG: n.carbsG,
        fatG: n.fatG,
      };
    };

    return {
      light: buildMeta('light', 'LIGHT 12H', lightP),
      core: buildMeta('core', 'CORE 24H', coreP),
      vege: buildMeta('vege', 'VEGE', vegeP),
    };
  }, []);

  // Solve optimal MILVITA ration combinations dynamically from exact product catalog metrics
  const suggestedCombos = useMemo<SuggestedCombo[]>(() => {
    const target = energyModel.totalTargetKcal;
    const { light, core, vege } = unitCatalog;

    interface Candidate {
      l: number;
      c: number;
      v: number;
      totalKcal: number;
      totalGrossKg: number;
      totalPricePln: number;
      kcalPerKg: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      coveragePct: number;
      deltaKcal: number;
    }

    const candidates: Candidate[] = [];
    const seenKeys = new Set<string>();

    const pushCandidate = (l: number, c: number, v: number) => {
      if (l < 0 || c < 0 || v < 0 || l + c + v === 0) return;
      if (dietMode === 'vege-only' && (c > 0 || l > 0)) return;
      const key = `${l}-${c}-${v}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      const totalKcal = l * light.kcal + c * core.kcal + v * vege.kcal;
      const totalGrossG = l * light.grossG + c * core.grossG + v * vege.grossG;
      const totalGrossKg = totalGrossG / 1000;
      const totalPricePln =
        l * light.product.pricePln + c * core.product.pricePln + v * vege.product.pricePln;
      const proteinG = l * light.proteinG + c * core.proteinG + v * vege.proteinG;
      const carbsG = l * light.carbsG + c * core.carbsG + v * vege.carbsG;
      const fatG = l * light.fatG + c * core.fatG + v * vege.fatG;
      const kcalPerKg = totalGrossKg > 0 ? Math.round(totalKcal / totalGrossKg) : 0;
      const coveragePct = Math.round((totalKcal / Math.max(1, target)) * 100);
      const deltaKcal = totalKcal - target;

      // Keep sensible candidates within [65%, 165%] of target unless only 1 unit exists
      if (l + c + v > 1 && (coveragePct < 68 || coveragePct > 160)) return;

      candidates.push({
        l,
        c,
        v,
        totalKcal,
        totalGrossKg,
        totalPricePln,
        kcalPerKg,
        proteinG,
        carbsG,
        fatG,
        coveragePct,
        deltaKcal,
      });
    };

    const maxCore = dietMode === 'vege-only' ? 0 : Math.ceil(target / core.kcal) + 1;
    const maxLight = dietMode === 'vege-only' ? 0 : Math.ceil(target / light.kcal) + 1;
    const maxVege = Math.ceil(target / vege.kcal) + 1;

    if (dietMode === 'vege-only') {
      for (let v = 1; v <= maxVege; v++) {
        pushCandidate(0, 0, v);
      }
    } else {
      for (let c = 0; c <= maxCore; c++) {
        const remAfterC = target - c * core.kcal;
        const localMaxL = Math.min(maxLight, Math.max(1, Math.ceil(Math.max(0, remAfterC) / light.kcal) + 1));
        for (let l = 0; l <= localMaxL; l++) {
          const remAfterCL = remAfterC - l * light.kcal;
          const vFloor = Math.max(0, Math.floor(remAfterCL / vege.kcal));
          const vCeil = Math.max(0, Math.ceil(remAfterCL / vege.kcal));
          pushCandidate(l, c, 0);
          pushCandidate(l, c, vFloor);
          pushCandidate(l, c, vCeil);
        }
      }
    }

    const toCombo = (
      cand: Candidate,
      id: string,
      badge: string,
      title: string,
      rationale: string,
      accentColor: string
    ): SuggestedCombo => {
      const items: { meta: RationUnitMeta; quantity: number }[] = [];
      const quantitiesMap: Record<string, number> = {};
      if (cand.c > 0) {
        items.push({ meta: core, quantity: cand.c });
        quantitiesMap[core.product.id] = cand.c;
      }
      if (cand.l > 0) {
        items.push({ meta: light, quantity: cand.l });
        quantitiesMap[light.product.id] = cand.l;
      }
      if (cand.v > 0) {
        items.push({ meta: vege, quantity: cand.v });
        quantitiesMap[vege.product.id] = cand.v;
      }

      return {
        id,
        badge,
        title,
        rationale,
        accentColor,
        items,
        quantitiesMap,
        totalKcal: cand.totalKcal,
        dailyAvgKcal: Math.round(cand.totalKcal / Math.max(0.5, durationDays)),
        totalGrossKg: cand.totalGrossKg,
        totalPricePln: cand.totalPricePln,
        kcalPerKg: cand.kcalPerKg,
        proteinG: cand.proteinG,
        carbsG: cand.carbsG,
        fatG: cand.fatG,
        coveragePct: cand.coveragePct,
        deltaKcal: cand.deltaKcal,
      };
    };

    const scoreAccuracy = (cand: Candidate) => {
      const rel = Math.abs(cand.deltaKcal) / Math.max(1, target);
      let penalty = rel * 100;
      // Mild preference for non-negative small reserve over large deficit
      if (cand.deltaKcal < -target * 0.05) penalty += rel * 65;
      else if (cand.deltaKcal >= 0 && cand.deltaKcal <= target * 0.12) penalty -= 8;
      // Prefer fewer loose bags when caloric precision is similar
      penalty += (cand.l + cand.c + cand.v) * 1.4;
      // Slight tie-breaker for full 24h meals when duration >= 1d
      if (durationDays >= 1 && cand.c > 0) penalty -= 2.5;
      return penalty;
    };

    const scoreLightweight = (cand: Candidate) => {
      // Must cover at least 90% of need to count as valid lightweight cover
      const deficitPenalty = cand.coveragePct < 92 ? (92 - cand.coveragePct) * 6 : 0;
      return cand.totalGrossKg * 100 + deficitPenalty + Math.max(0, cand.deltaKcal) * 0.015;
    };

    const results: SuggestedCombo[] = [];
    const usedComboIds = new Set<string>();

    const bestMatch = [...candidates].sort((a, b) => scoreAccuracy(a) - scoreAccuracy(b))[0];
    if (bestMatch) {
      usedComboIds.add(`${bestMatch.l}-${bestMatch.c}-${bestMatch.v}`);
      results.push(
        toCombo(
          bestMatch,
          'opt-precision',
          'OPTYMALNY BILANS',
          dietMode === 'vege-only' ? 'Optymalny zestaw 100% roślinny VEGE' : 'Najlepsze dopasowanie kaloryczne',
          `Najbliższe pokrycie Twojego wyliczonego celu (${bestMatch.coveragePct}%) przy racjonalnej liczbie opakowań.`,
          bestMatch.c > 0 ? '#FF6B00' : bestMatch.v > 0 ? '#B6FF00' : '#14B8A6'
        )
      );
    }

    if (dietMode === 'all') {
      const lightOption = [...candidates]
        .filter((cand) => !usedComboIds.has(`${cand.l}-${cand.c}-${cand.v}`))
        .sort((a, b) => scoreLightweight(a) - scoreLightweight(b))[0];

      if (lightOption) {
        usedComboIds.add(`${lightOption.l}-${lightOption.c}-${lightOption.v}`);
        results.push(
          toCombo(
            lightOption,
            'opt-lightweight',
            'NAJLEPSZE KCAL / KG',
            'Wariant zoptymalizowany pod wagę plecaka',
            `Maksymalna gęstość energetyczna (${lightOption.kcalPerKg} kcal/kg brutto) przy pokryciu ${lightOption.coveragePct}% zapotrzebowania.`,
            '#14B8A6'
          )
        );
      }

      // Pure VEGE alternative covering target
      const vegeUnitsBest = Math.max(1, Math.round(target / vege.kcal));
      const vegeUnitsFloor = Math.max(1, Math.floor(target / vege.kcal));
      const vegeUnitsCeil = Math.max(1, Math.ceil(target / vege.kcal));
      const vegeOptions = Array.from(new Set([vegeUnitsFloor, vegeUnitsBest, vegeUnitsCeil])).map(
        (v) => ({
          l: 0,
          c: 0,
          v,
          totalKcal: v * vege.kcal,
          totalGrossKg: (v * vege.grossG) / 1000,
          totalPricePln: v * vege.product.pricePln,
          kcalPerKg: Math.round((v * vege.kcal) / ((v * vege.grossG) / 1000)),
          proteinG: v * vege.proteinG,
          carbsG: v * vege.carbsG,
          fatG: v * vege.fatG,
          coveragePct: Math.round(((v * vege.kcal) / Math.max(1, target)) * 100),
          deltaKcal: v * vege.kcal - target,
        })
      );
      const bestVege = vegeOptions.sort((a, b) => scoreAccuracy(a) - scoreAccuracy(b))[0];
      if (bestVege && !usedComboIds.has(`0-0-${bestVege.v}`)) {
        usedComboIds.add(`0-0-${bestVege.v}`);
        results.push(
          toCombo(
            bestVege,
            'opt-vege',
            '100% ROŚLINNY',
            'Alternatywa bezmięsna MILVITA VEGE',
            `Kompletny zestaw roślinny bez mięsa i konserwantów (${bestVege.coveragePct}% pokrycia celu).`,
            '#B6FF00'
          )
        );
      }
    } else {
      // In VEGE-only mode, show a +1 reserve pack option for safety margin
      const reserveOption = [...candidates]
        .filter((cand) => !usedComboIds.has(`${cand.l}-${cand.c}-${cand.v}`) && cand.deltaKcal >= 0)
        .sort((a, b) => a.totalKcal - b.totalKcal)[0];
      if (reserveOption) {
        results.push(
          toCombo(
            reserveOption,
            'opt-vege-reserve',
            'ZAPAS + REZERWA',
            'Wariant VEGE z rezerwą energetyczną',
            `Zapewnia pełne 100% zapotrzebowania z zapasem na niespodziewane wydłużenie trasy (${reserveOption.coveragePct}%).`,
            '#B6FF00'
          )
        );
      }
    }

    return results;
  }, [energyModel.totalTargetKcal, unitCatalog, dietMode, durationDays]);

  const handleAddComboToCart = (combo: SuggestedCombo) => {
    onAddKitToCart(
      combo.items.map(({ meta, quantity }) => ({
        product: meta.product,
        quantity,
      }))
    );
    setAddedComboId(combo.id);
    window.setTimeout(() => {
      setAddedComboId((curr) => (curr === combo.id ? null : curr));
    }, 1800);
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Top Interactive Grid: Intensity Profile Inputs + Live Daily Requirement & Combos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (6 cols): Activity Intensity Builder */}
        <div className="lg:col-span-6 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
                <span>Krok 1 · Twój profil intensywności wysiłku</span>
              </div>
              <h3 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                Określ intensywność dnia i warunki trasy
              </h3>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Resetuj
            </button>
          </div>

          {/* Preset Profiles */}
          <div className="mt-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              Szybki wybór profilu aktywności (lub dopasuj suwaki poniżej)
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {INTENSITY_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applyPreset(preset)}
                    className={`flex flex-col items-start justify-between border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3]/60 dark:bg-[#171816]/60 text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                    }`}
                  >
                    <span className="type-mono-spec text-[9px] uppercase tracking-widest opacity-75">
                      {preset.tag}
                    </span>
                    <span className="mt-1 text-xs font-semibold leading-tight">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 24h Activity Zone Sliders */}
          <div className="mt-5 space-y-4 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
              <span>Czas wysiłku w różnych strefach intensywności (24h)</span>
              <span className="type-mono-spec text-[#77776F] dark:text-[#A3A39B]">
                Aktywność: {energyModel.activeHoursTotal}h · Sen/Baza: {restHours}h
              </span>
            </div>

            {/* Visual 24h distribution bar */}
            <div
              className="flex h-2.5 w-full overflow-hidden border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816]"
              aria-hidden="true"
            >
              <div
                style={{ width: `${(lightHours / 24) * 100}%`, backgroundColor: '#77776F' }}
                title={`Lekka: ${lightHours}h`}
              />
              <div
                style={{ width: `${(moderateHours / 24) * 100}%`, backgroundColor: '#14B8A6' }}
                title={`Umiarkowana: ${moderateHours}h`}
              />
              <div
                style={{ width: `${(highHours / 24) * 100}%`, backgroundColor: '#FF6B00' }}
                title={`Wysoka: ${highHours}h`}
              />
            </div>

            {/* Zone 1: Light */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="zone-light-slider"
                  className="inline-flex items-center gap-2 font-medium text-[#242522] dark:text-[#F1EEE5]"
                >
                  <span className="inline-block h-2.5 w-2.5 bg-[#77776F]" aria-hidden="true" />
                  Lekka aktywność (obóz, spokojny marsz)
                </label>
                <span className="type-mono-spec font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {lightHours} h / dobę
                </span>
              </div>
              <input
                id="zone-light-slider"
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={lightHours}
                onChange={(e) => updateZoneHours('light', Number(e.target.value))}
                className="mt-1.5 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
              />
            </div>

            {/* Zone 2: Moderate */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="zone-moderate-slider"
                  className="inline-flex items-center gap-2 font-medium text-[#242522] dark:text-[#F1EEE5]"
                >
                  <span className="inline-block h-2.5 w-2.5 bg-[#14B8A6]" aria-hidden="true" />
                  Umiarkowana intensywność (trekking z plecakiem)
                </label>
                <span className="type-mono-spec font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {moderateHours} h / dobę
                </span>
              </div>
              <input
                id="zone-moderate-slider"
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={moderateHours}
                onChange={(e) => updateZoneHours('moderate', Number(e.target.value))}
                className="mt-1.5 w-full accent-[#14B8A6] cursor-pointer"
              />
            </div>

            {/* Zone 3: High */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="zone-high-slider"
                  className="inline-flex items-center gap-2 font-medium text-[#242522] dark:text-[#F1EEE5]"
                >
                  <span className="inline-block h-2.5 w-2.5 bg-[#FF6B00]" aria-hidden="true" />
                  Wysoka intensywność (podejścia, mróz, bieg/patrol)
                </label>
                <span className="type-mono-spec font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                  {highHours} h / dobę
                </span>
              </div>
              <input
                id="zone-high-slider"
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={highHours}
                onChange={(e) => updateZoneHours('high', Number(e.target.value))}
                className="mt-1.5 w-full accent-[#FF6B00] cursor-pointer"
              />
            </div>
          </div>

          {/* Body weight + Pack load + Thermal */}
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="planner-bodyweight"
                  className="inline-flex items-center gap-1.5 font-medium text-[#242522] dark:text-[#F1EEE5]"
                >
                  <Scale className="h-3.5 w-3.5 text-[#77776F]" aria-hidden="true" />
                  Masa ciała
                </label>
                <span className="type-mono-spec font-semibold tabular-nums">
                  {bodyWeightKg} kg
                </span>
              </div>
              <input
                id="planner-bodyweight"
                type="range"
                min={50}
                max={120}
                step={1}
                value={bodyWeightKg}
                onChange={(e) => setBodyWeightKg(Number(e.target.value))}
                className="mt-2 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="planner-packweight"
                  className="inline-flex items-center gap-1.5 font-medium text-[#242522] dark:text-[#F1EEE5]"
                >
                  <Activity className="h-3.5 w-3.5 text-[#77776F]" aria-hidden="true" />
                  Masa plecaka
                </label>
                <span className="type-mono-spec font-semibold tabular-nums">
                  {packWeightKg} kg
                </span>
              </div>
              <input
                id="planner-packweight"
                type="range"
                min={0}
                max={30}
                step={1}
                value={packWeightKg}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setPackWeightKg(Number(e.target.value));
                }}
                className="mt-2 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
              />
            </div>
          </div>

          {/* Thermal + Duration + Diet row */}
          <div className="mt-5 space-y-4 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-4">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                <ThermometerSnowflake className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Warunki termiczne</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {THERMAL_OPTIONS.map((opt) => {
                  const isSelected = thermal === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setActivePresetId('custom');
                        setThermal(opt.id);
                      }}
                      className={`border px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                          : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3]/60 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="type-mono-spec mt-0.5 text-[10px] opacity-75">
                        {opt.tempHint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Czas trwania planu
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {DURATION_OPTIONS.map((opt) => {
                    const isSelected = Math.abs(durationDays - opt.days) < 0.01;
                    return (
                      <button
                        key={opt.days}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setDurationDays(opt.days)}
                        className={`border px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                          isSelected
                            ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                            : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FAF8F3]/60 dark:bg-[#171816] hover:border-[#242522]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  <div className="inline-flex items-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3]/60 dark:bg-[#171816]">
                    <button
                      type="button"
                      onClick={() =>
                        setDurationDays((d) => Math.max(0.5, Math.round((d - 0.5) * 2) / 2))
                      }
                      aria-label="Skróć czas o 12 godzin"
                      className="flex h-7 w-7 items-center justify-center hover:bg-[#242522]/10"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="type-mono-spec px-2 text-[11px] font-semibold tabular-nums">
                      {durationDays}d
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDurationDays((d) => Math.min(7, Math.round((d + 0.5) * 2) / 2))
                      }
                      aria-label="Wydłuż czas o 12 godzin"
                      className="flex h-7 w-7 items-center justify-center hover:bg-[#242522]/10"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Filtr diety
                </div>
                <div className="mt-1.5 inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20">
                  <button
                    type="button"
                    aria-pressed={dietMode === 'all'}
                    onClick={() => setDietMode('all')}
                    className={`px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                      dietMode === 'all'
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'bg-[#FFFFFF] dark:bg-[#1F211E] text-[#77776F] dark:text-[#A3A39B]'
                    }`}
                  >
                    Wszystkie
                  </button>
                  <button
                    type="button"
                    aria-pressed={dietMode === 'vege-only'}
                    onClick={() => setDietMode('vege-only')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                      dietMode === 'vege-only'
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'bg-[#FFFFFF] dark:bg-[#1F211E] text-[#77776F] dark:text-[#A3A39B]'
                    }`}
                  >
                    <Leaf
                      className={`h-3 w-3 ${
                        dietMode === 'vege-only'
                          ? 'text-[#B6FF00] dark:text-[#4D7C0F]'
                          : 'text-[#4D7C0F] dark:text-[#B6FF00]'
                      }`}
                      aria-hidden="true"
                    />
                    Tylko VEGE
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (6 cols): Live Caloric Requirement Output + Optimal Ration Suggestions */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          {/* Live Energy Requirement Card */}
          <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  <Flame className="h-3.5 w-3.5 text-[#FF6B00]" aria-hidden="true" />
                  <span>Wyliczone zapotrzebowanie energetyczne</span>
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="font-condensed text-4xl sm:text-5xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                    {energyModel.dailyKcal.toLocaleString('pl-PL')}{' '}
                    <span className="text-lg font-normal text-[#77776F] dark:text-[#A3A39B]">
                      kcal / 24h
                    </span>
                  </span>
                  <span className="border border-[#14B8A6]/40 bg-[#14B8A6]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                    {energyModel.intensityLabel}
                  </span>
                </div>
              </div>

              {durationDays !== 1 && (
                <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3] dark:bg-[#171816] px-3.5 py-2 text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                    Cel całkowity ({durationDays} d)
                  </div>
                  <div className="font-condensed mt-0.5 text-2xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                    {energyModel.totalTargetKcal.toLocaleString('pl-PL')} kcal
                  </div>
                </div>
              )}
            </div>

            {/* Metabolic Breakdown Bar */}
            <dl className="mt-4 grid grid-cols-3 gap-3 text-xs tabular-nums">
              <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3]/70 dark:bg-[#171816]/70 p-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  Baza i spoczynek
                </dt>
                <dd className="type-mono-spec mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                  {energyModel.bmrBaselineKcal.toLocaleString('pl-PL')} kcal
                </dd>
              </div>
              <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3]/70 dark:bg-[#171816]/70 p-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  Koszt aktywności
                </dt>
                <dd className="type-mono-spec mt-1 text-sm font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                  +{energyModel.activityZoneKcal.toLocaleString('pl-PL')} kcal
                </dd>
              </div>
              <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3]/70 dark:bg-[#171816]/70 p-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  Plecak i termika
                </dt>
                <dd className="type-mono-spec mt-1 text-sm font-semibold text-[#FF6B00]">
                  +{energyModel.conditionsOverheadKcal.toLocaleString('pl-PL')} kcal
                </dd>
              </div>
            </dl>
          </div>

          {/* Optimal MILVITA Combinations List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]">
                Krok 2 · Optymalne kombinacje racji MILVITA
              </div>
              <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                Cel: {energyModel.totalTargetKcal.toLocaleString('pl-PL')} kcal
              </span>
            </div>

            {suggestedCombos.map((combo, idx) => {
              const isAdded = addedComboId === combo.id;
              return (
                <div
                  key={combo.id}
                  className={`border bg-[#FFFFFF] dark:bg-[#1F211E] p-4 sm:p-5 transition-colors ${
                    idx === 0
                      ? 'border-[#242522] dark:border-[#F1EEE5]'
                      : 'border-[#242522]/15 dark:border-[#F1EEE5]/15'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0"
                          style={{ backgroundColor: combo.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="type-mono-spec text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                          {combo.badge}
                        </span>
                      </div>
                      <h4 className="font-condensed mt-1 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                        {combo.title}
                      </h4>
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="type-mono-spec text-lg font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.totalKcal.toLocaleString('pl-PL')} kcal
                      </div>
                      {durationDays !== 1 && (
                        <div className="type-mono-spec text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                          śr. {combo.dailyAvgKcal.toLocaleString('pl-PL')} kcal / 24h
                        </div>
                      )}
                      <div
                        className={`type-mono-spec text-[11px] font-medium ${
                          combo.deltaKcal < -150
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : 'text-[#0F766E] dark:text-[#14B8A6]'
                        }`}
                      >
                        {combo.coveragePct}% celu (
                        {combo.deltaKcal >= 0 ? `+${combo.deltaKcal}` : combo.deltaKcal} kcal)
                      </div>
                    </div>
                  </div>

                  <p className="mt-1.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
                    {combo.rationale}
                  </p>

                  {/* Suggested Rations Breakdown Chips */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {combo.items.map(({ meta, quantity }) => (
                      <button
                        key={meta.product.id}
                        type="button"
                        onClick={() => onSelectProduct(meta.product.slug)}
                        className="inline-flex items-center gap-2 border border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FAF8F3] dark:bg-[#171816] px-3 py-1.5 text-xs font-semibold text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                      >
                        <span
                          className="h-3 w-1 shrink-0"
                          style={{ backgroundColor: meta.product.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="type-mono-spec">{quantity}×</span>
                        <span>{meta.shortLabel}</span>
                        <span className="type-mono-spec text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                          ({(meta.kcal * quantity).toLocaleString('pl-PL')} kcal)
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Key Technical Specs */}
                  <dl className="mt-3.5 grid grid-cols-2 gap-2 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 py-2.5 text-[11px] tabular-nums sm:grid-cols-4">
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Masa brutto</dt>
                      <dd className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.totalGrossKg.toFixed(2)} kg
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Gęstość</dt>
                      <dd className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.kcalPerKg} kcal/kg
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">B / W / T</dt>
                      <dd className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.proteinG}/{combo.carbsG}/{combo.fatG} g
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77776F] dark:text-[#A3A39B]">Cena pakietu</dt>
                      <dd className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {combo.totalPricePln.toLocaleString('pl-PL')} PLN
                      </dd>
                    </div>
                  </dl>

                  {/* Action Buttons */}
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddComboToCart(combo)}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap"
                    >
                      {isAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Dodano do koszyka</span>
                        </>
                      ) : (
                        <>
                          <MilvitaCartIcon count={1} inverted animateOnChange={false} className="h-3.5 w-3.5" />
                          <span>Dodaj zestaw do koszyka</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onLoadIntoKit(combo.quantitiesMap, Math.max(1, Math.round(durationDays)))
                      }
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap"
                    >
                      <span>Symuluj w kalkulatorze</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
