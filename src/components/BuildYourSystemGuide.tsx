import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { MilvitaCartIcon } from './MilvitaCartIcon';
import { computeRationNutrition, RationProduct, RATION_PRODUCTS } from '../data/rations';

interface BuildYourSystemGuideProps {
  onSelectProduct: (slug: string) => void;
  onAddKitToCart: (entries: { product: RationProduct; quantity: number }[]) => void;
  onLoadIntoKit: (quantities: Record<string, number>, days: number) => void;
}

type GuideStep = 1 | 2 | 3;
type ExertionLevel = 'light' | 'standard' | 'intense';
type SystemPreference = 'balanced' | 'mobility' | 'vege';

interface ModuleEntry {
  key: 'light' | 'core' | 'vege';
  shortLabel: 'LIGHT' | 'CORE' | 'VEGE';
  roleLabel: string;
  product: RationProduct;
  quantity: number;
  unitKcal: number;
  unitGrossG: number;
  unitNetG: number;
  unitProteinG: number;
  unitCarbsG: number;
  unitFatG: number;
}

interface SystemRecommendation {
  id: string;
  title: string;
  rationale: string;
  modules: ModuleEntry[];
  totalKcal: number;
  totalGrossG: number;
  totalNetG: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalPricePln: number;
  kcalPerKg: number;
  coveragePct: number;
  deltaKcal: number;
}

const DURATION_PRESETS = [
  {
    hours: 12,
    tag: '12H',
    title: 'Krótkie wyjście / Podejście',
    desc: 'Pół dnia w szybkim tempie, biegi górskie, lekki plecak.',
  },
  {
    hours: 24,
    tag: '24H',
    title: 'Pełna doba w terenie',
    desc: 'Jednodniowy patrol, biwak zimowy lub zapas ewakuacyjny.',
  },
  {
    hours: 48,
    tag: '2 DNI',
    title: 'Dwudniowy trawers',
    desc: 'Weekendowe przejście graniowe (łączenie modułów CORE 24H, LIGHT 12H i VEGE).',
  },
  {
    hours: 72,
    tag: '3 DNI',
    title: 'Trzydniowa ekspedycja',
    desc: 'Pełna autonomia przez 3 doby przy użyciu wielopaków CORE, LIGHT lub VEGE.',
  },
] as const;

const EXERTION_OPTIONS: {
  id: ExertionLevel;
  label: string;
  dailyKcal: number;
  note: string;
}[] = [
  {
    id: 'light',
    label: 'Umiarkowany marsz / Biwak',
    dailyKcal: 2400,
    note: 'Spokojne tempo, niewielkie przewyższenia, niski wydatek bazowy.',
  },
  {
    id: 'standard',
    label: 'Trekking górski / Teren',
    dailyKcal: 3200,
    note: 'Całodniowe przejście z plecakiem 10–15 kg w zróżnicowanym terenie.',
  },
  {
    id: 'intense',
    label: 'Wysoki wysiłek / Zima',
    dailyKcal: 4000,
    note: 'Niskie temperatury, głębokie podejścia, długi czas pod obciążeniem.',
  },
];

const PREFERENCE_OPTIONS: {
  id: SystemPreference;
  label: string;
  desc: string;
}[] = [
  {
    id: 'balanced',
    label: 'Zbalansowany (CORE + LIGHT + VEGE)',
    desc: 'Łączy sycące dania główne CORE z lekkimi modułami energetycznymi do kieszeni.',
  },
  {
    id: 'mobility',
    label: 'Priorytet lekkości (LIGHT + CORE/VEGE)',
    desc: 'Minimalizuje wagę ekwipunku przy zachowaniu wymaganej liczby kalorii.',
  },
  {
    id: 'vege',
    label: 'Bezmięsny / Roślinny (VEGE + LIGHT)',
    desc: 'Eliminuje mięso — bazuje na strączkach VEGE i batonach LIGHT.',
  },
];

export function BuildYourSystemGuide({
  onSelectProduct,
  onAddKitToCart,
  onLoadIntoKit,
}: BuildYourSystemGuideProps) {
  const prefersReducedMotion = useReducedMotion();

  const [step, setStep] = useState<GuideStep>(1);
  const [maxVisitedStep, setMaxVisitedStep] = useState<GuideStep>(1);

  // Step 1 state: activity duration
  const [durationHours, setDurationHours] = useState<number>(24);

  // Step 2 state: caloric needs & preference
  const [exertion, setExertion] = useState<ExertionLevel>('standard');
  const [kcalAdjustment, setKcalAdjustment] = useState<number>(0);
  const [preference, setPreference] = useState<SystemPreference>('balanced');
  const [pureVegeOnly, setPureVegeOnly] = useState<boolean>(false);

  // Step 3 state: view mode (primary vs alternative) + cart feedback
  const [selectedPlanMode, setSelectedPlanMode] = useState<'primary' | 'alternative'>('primary');
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  const goToStep = (next: GuideStep) => {
    setStep(next);
    setMaxVisitedStep((prev) => (next > prev ? next : prev));
    if (next === 3) {
      setSelectedPlanMode('primary');
    }
  };

  const dailyKcal = useMemo(
    () => EXERTION_OPTIONS.find((opt) => opt.id === exertion)?.dailyKcal ?? 3200,
    [exertion]
  );

  const targetKcal = useMemo(() => {
    const base = Math.round(((durationHours / 24) * dailyKcal) / 50) * 50;
    return Math.max(800, base + kcalAdjustment);
  }, [durationHours, dailyKcal, kcalAdjustment]);

  const moduleCatalog = useMemo(() => {
    const lightProduct = RATION_PRODUCTS.find((p) => p.id === 'prod-energy') ?? RATION_PRODUCTS[0];
    const coreProduct = RATION_PRODUCTS.find((p) => p.id === 'prod-24h') ?? RATION_PRODUCTS[0];
    const vegeProduct = RATION_PRODUCTS.find((p) => p.id === 'prod-field') ?? RATION_PRODUCTS[0];

    const lightNut = computeRationNutrition(lightProduct);
    const coreNut = computeRationNutrition(coreProduct);
    const vegeNut = computeRationNutrition(vegeProduct);

    return {
      light: { product: lightProduct, nut: lightNut },
      core: { product: coreProduct, nut: coreNut },
      vege: { product: vegeProduct, nut: vegeNut },
    };
  }, []);

  const buildRecommendation = (
    l: number,
    c: number,
    v: number,
    id: string,
    title: string,
    rationale: string
  ): SystemRecommendation => {
    const rawModules: ModuleEntry[] = [];

    if (c > 0) {
      rawModules.push({
        key: 'core',
        shortLabel: 'CORE',
        roleLabel: 'Baza główna · Dania retortowe i pakiety dobowe',
        product: moduleCatalog.core.product,
        quantity: c,
        unitKcal: moduleCatalog.core.nut.kcal,
        unitGrossG: moduleCatalog.core.nut.grossWeightG,
        unitNetG: moduleCatalog.core.nut.netFoodWeightG,
        unitProteinG: moduleCatalog.core.nut.proteinG,
        unitCarbsG: moduleCatalog.core.nut.carbsG,
        unitFatG: moduleCatalog.core.nut.fatG,
      });
    }
    if (v > 0) {
      rawModules.push({
        key: 'vege',
        shortLabel: 'VEGE',
        roleLabel: 'Moduł roślinny · Dania strączkowe i nawodnienie',
        product: moduleCatalog.vege.product,
        quantity: v,
        unitKcal: moduleCatalog.vege.nut.kcal,
        unitGrossG: moduleCatalog.vege.nut.grossWeightG,
        unitNetG: moduleCatalog.vege.nut.netFoodWeightG,
        unitProteinG: moduleCatalog.vege.nut.proteinG,
        unitCarbsG: moduleCatalog.vege.nut.carbsG,
        unitFatG: moduleCatalog.vege.nut.fatG,
      });
    }
    if (l > 0) {
      rawModules.push({
        key: 'light',
        shortLabel: 'LIGHT',
        roleLabel: 'Moduł szybkiej energii · Wysoka gęstość do kieszeni',
        product: moduleCatalog.light.product,
        quantity: l,
        unitKcal: moduleCatalog.light.nut.kcal,
        unitGrossG: moduleCatalog.light.nut.grossWeightG,
        unitNetG: moduleCatalog.light.nut.netFoodWeightG,
        unitProteinG: moduleCatalog.light.nut.proteinG,
        unitCarbsG: moduleCatalog.light.nut.carbsG,
        unitFatG: moduleCatalog.light.nut.fatG,
      });
    }

    const totalKcal = rawModules.reduce((s, m) => s + m.unitKcal * m.quantity, 0);
    const totalGrossG = rawModules.reduce((s, m) => s + m.unitGrossG * m.quantity, 0);
    const totalNetG = rawModules.reduce((s, m) => s + m.unitNetG * m.quantity, 0);
    const totalProteinG = rawModules.reduce((s, m) => s + m.unitProteinG * m.quantity, 0);
    const totalCarbsG = rawModules.reduce((s, m) => s + m.unitCarbsG * m.quantity, 0);
    const totalFatG = rawModules.reduce((s, m) => s + m.unitFatG * m.quantity, 0);
    const totalPricePln = rawModules.reduce((s, m) => s + m.product.pricePln * m.quantity, 0);
    const kcalPerKg = totalGrossG > 0 ? Math.round(totalKcal / (totalGrossG / 1000)) : 0;
    const coveragePct = Math.round((totalKcal / Math.max(1, targetKcal)) * 100);
    const deltaKcal = totalKcal - targetKcal;

    return {
      id,
      title,
      rationale,
      modules: rawModules,
      totalKcal,
      totalGrossG,
      totalNetG,
      totalProteinG,
      totalCarbsG,
      totalFatG,
      totalPricePln,
      kcalPerKg,
      coveragePct,
      deltaKcal,
    };
  };

  const { primaryPlan, alternativePlan } = useMemo(() => {
    const scoreCombination = (
      l: number,
      c: number,
      v: number,
      pref: SystemPreference,
      pureVege: boolean
    ) => {
      if (l + c + v === 0) return Number.POSITIVE_INFINITY;
      if (pref === 'vege' && c > 0) return Number.POSITIVE_INFINITY;
      if (pref === 'vege' && pureVege && l > 0) return Number.POSITIVE_INFINITY;

      const kcal =
        l * moduleCatalog.light.nut.kcal +
        c * moduleCatalog.core.nut.kcal +
        v * moduleCatalog.vege.nut.kcal;
      const grossKg =
        (l * moduleCatalog.light.nut.grossWeightG +
          c * moduleCatalog.core.nut.grossWeightG +
          v * moduleCatalog.vege.nut.grossWeightG) /
        1000;

      const diff = kcal - targetKcal;
      const relDiff = Math.abs(diff) / targetKcal;

      // Penalize under-fueling slightly more than small positive buffer
      let penalty = relDiff * 100;
      if (diff < -targetKcal * 0.06) {
        penalty += (Math.abs(diff) / targetKcal) * 55;
      } else if (diff >= 0 && diff <= targetKcal * 0.14) {
        penalty -= 4;
      }

      if (pref === 'balanced') {
        if (durationHours >= 24 && c === 0) penalty += 22;
        if (durationHours <= 12 && c > 0 && targetKcal < 2200) penalty += 16;
        // Favor realistic hot meal count vs module sprawl
        if (l > 4) penalty += (l - 4) * 8;
        if (v > 3 && c > 0) penalty += 6;
        penalty += grossKg * 1.4;
      } else if (pref === 'mobility') {
        // Strong emphasis on kcal/kg while preserving 1 meal kit on multi-day trips
        const density = grossKg > 0 ? kcal / grossKg : 0;
        penalty -= density / 220;
        penalty += grossKg * 5.2;
        if (durationHours >= 36 && c + v === 0) penalty += 12;
      } else if (pref === 'vege') {
        if (v === 0) penalty += 35;
        if (durationHours >= 24 && v < Math.floor(durationHours / 24)) penalty += 10;
        if (l > 4) penalty += (l - 4) * 6;
        penalty += grossKg * 1.6;
      }

      // Slight preference for compact module counts
      penalty += (l + c + v) * 0.9;

      return penalty;
    };

    const maxC = preference === 'vege' ? 0 : Math.min(6, Math.ceil(targetKcal / 2800) + 1);
    const maxV = Math.min(8, Math.ceil(targetKcal / 1400) + 1);
    const maxL = preference === 'vege' && pureVegeOnly ? 0 : Math.min(9, Math.ceil(targetKcal / 1200) + 1);

    const candidates: { l: number; c: number; v: number; score: number }[] = [];
    for (let c = 0; c <= maxC; c++) {
      for (let v = 0; v <= maxV; v++) {
        for (let l = 0; l <= maxL; l++) {
          const score = scoreCombination(l, c, v, preference, pureVegeOnly);
          if (Number.isFinite(score)) {
            candidates.push({ l, c, v, score });
          }
        }
      }
    }

    candidates.sort((a, b) => a.score - b.score);
    const best = candidates[0] ?? { l: 1, c: 1, v: 0, score: 0 };

    // Build an insightful alternative: either mobility-optimized or plant-augmented variant
    const altPref: SystemPreference =
      preference === 'balanced'
        ? 'mobility'
        : preference === 'mobility'
          ? 'balanced'
          : 'vege';

    const altCandidates = candidates
      .filter((cand) => !(cand.l === best.l && cand.c === best.c && cand.v === best.v))
      .map((cand) => ({
        ...cand,
        altScore: scoreCombination(cand.l, cand.c, cand.v, altPref, false),
      }))
      .filter((cand) => Number.isFinite(cand.altScore))
      .sort((a, b) => a.altScore - b.altScore);

    const alt =
      altCandidates[0] ??
      candidates[1] ?? {
        l: best.l + 1,
        c: best.c,
        v: best.v,
        score: best.score + 5,
      };

    const describePlan = (l: number, c: number, v: number, isAlt: boolean) => {
      const parts: string[] = [];
      if (c > 0) parts.push(`${c}× CORE`);
      if (v > 0) parts.push(`${v}× VEGE`);
      if (l > 0) parts.push(`${l}× LIGHT`);
      const mixTitle = parts.join(' + ');

      if (preference === 'vege') {
        return {
          title: isAlt ? `Wariant alternatywny: ${mixTitle}` : `System roślinny: ${mixTitle}`,
          rationale:
            l > 0
              ? 'Moduły VEGE zapewniają pełnowartościowe dania bezmięsne, a pakiety LIGHT dopełniają bilans kaloryczny bez zbędnej objętości.'
              : 'Zestaw w 100% oparty na modułach VEGE — bez produktów odzwierzęcych, z dwoma ciepłymi daniami w każdym pakiecie.',
        };
      }
      if (preference === 'mobility' || (isAlt && altPref === 'mobility')) {
        return {
          title: isAlt ? `Wariant lżejszy: ${mixTitle}` : `System wysokiej mobilności: ${mixTitle}`,
          rationale:
            'Zoptymalizowany pod kątem najwyższej gęstości energetycznej (kcal/kg), minimalizujący masę noszoną w plecaku.',
        };
      }
      return {
        title: isAlt ? `Wariant alternatywny: ${mixTitle}` : `System zbalansowany: ${mixTitle}`,
        rationale:
          c > 0 && l > 0
            ? 'Racje CORE zabezpieczają bazę pełnych dań z podgrzewaczem FRH, a kieszonkowe moduły LIGHT domykają docelowe zapotrzebowanie kaloryczne.'
            : c > 0
              ? 'Kompletna baza posiłków retortowych, przekąsek i elektrolitów dobrana bezpośrednio pod wybrany czas aktywności.'
              : 'Kompaktowa konfiguracja łącząca lekkość i szybkie uwalnianie energii na krótsze okno czasowe.',
      };
    };

    const primaryCopy = describePlan(best.l, best.c, best.v, false);
    const altCopy = describePlan(alt.l, alt.c, alt.v, true);

    return {
      primaryPlan: buildRecommendation(
        best.l,
        best.c,
        best.v,
        'primary',
        primaryCopy.title,
        primaryCopy.rationale
      ),
      alternativePlan: buildRecommendation(
        alt.l,
        alt.c,
        alt.v,
        'alternative',
        altCopy.title,
        altCopy.rationale
      ),
    };
  }, [durationHours, targetKcal, preference, pureVegeOnly, moduleCatalog]);

  const activePlan = selectedPlanMode === 'primary' ? primaryPlan : alternativePlan;

  const handleAddRecommendedToCart = () => {
    const entries = activePlan.modules.map((m) => ({
      product: m.product,
      quantity: m.quantity,
    }));
    onAddKitToCart(entries);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleSendToManualKit = () => {
    const quantities: Record<string, number> = {};
    for (const m of activePlan.modules) {
      quantities[m.product.id] = m.quantity;
    }
    const approxDays = Math.max(1, Math.round(durationHours / 24));
    onLoadIntoKit(quantities, approxDays);
  };

  const stepItems: { num: GuideStep; label: string; summary: string }[] = [
    {
      num: 1,
      label: '01 · Czas aktywności',
      summary: `${durationHours}H`,
    },
    {
      num: 2,
      label: '02 · Zapotrzebowanie',
      summary: `${targetKcal.toLocaleString('pl-PL')} kcal`,
    },
    {
      num: 3,
      label: '03 · Moduły systemu',
      summary: activePlan.modules.map((m) => `${m.quantity}× ${m.shortLabel}`).join(' + '),
    },
  ];

  const transitionConfig = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <div className="mt-6 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E]">
      {/* Top Wizard Header & Live Caloric Anchor */}
      <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5 py-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
            Kreator doboru · Przewodnik krok po kroku
          </div>
          <h3 className="mt-1 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
            Dobierz optymalną kombinację LIGHT, CORE i&nbsp;VEGE
          </h3>
        </div>

        {/* Live Telemetry Readout (single cohesive metrics strip, tabular-nums) */}
        <div className="flex flex-wrap items-center gap-6 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 lg:border-t-0 lg:pt-0 text-xs tabular-nums">
          <div>
            <div className="text-[10px] uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
              Czas wyjścia
            </div>
            <div className="mt-0.5 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
              {durationHours} godzin
            </div>
          </div>
          <div className="h-7 w-px bg-[#242522]/12 dark:bg-[#F1EEE5]/12" aria-hidden="true" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
              Cel energetyczny
            </div>
            <div className="mt-0.5 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
              {targetKcal.toLocaleString('pl-PL')} kcal
            </div>
          </div>
          <div className="h-7 w-px bg-[#242522]/12 dark:bg-[#F1EEE5]/12" aria-hidden="true" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
              Sugestia systemu
            </div>
            <div className="mt-0.5 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
              {activePlan.modules.map((m) => `${m.quantity}× ${m.shortLabel}`).join(' + ')}
            </div>
          </div>
        </div>
      </div>

      {/* 3-Step Interactive Stepper Bar */}
      <div
        role="navigation"
        aria-label="Kroki konfiguracji systemu"
        className="grid grid-cols-1 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 sm:grid-cols-3 sm:divide-y-0 sm:divide-x"
      >
        {stepItems.map((item) => {
          const isCurrent = step === item.num;
          const isCompleted = maxVisitedStep > item.num || (item.num < step);
          const isReachable = item.num <= maxVisitedStep || item.num === 3;

          return (
            <button
              key={item.num}
              type="button"
              disabled={!isReachable}
              onClick={() => goToStep(item.num)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex min-h-[56px] items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors ${
                isCurrent
                  ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                  : 'bg-[#F1EEE5]/45 dark:bg-[#171816]/60 text-[#242522] dark:text-[#F1EEE5] hover:bg-[#F1EEE5] dark:hover:bg-[#171816]'
              } disabled:opacity-50`}
            >
              <div className="min-w-0">
                <div
                  className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${
                    isCurrent
                      ? 'text-[#F1EEE5]/75 dark:text-[#171816]/75'
                      : 'text-[#77776F] dark:text-[#A3A39B]'
                  }`}
                >
                  {item.label}
                </div>
                <div className="mt-0.5 text-sm font-medium tabular-nums truncate">
                  {item.summary}
                </div>
              </div>
              {isCompleted && !isCurrent && (
                <Check className="h-4 w-4 shrink-0 text-[#14B8A6]" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Step Body */}
      <div className="p-5 sm:p-8">
        <AnimatePresence mode="wait">
          {/* STEP 1: SELECT ACTIVITY DURATION */}
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={transitionConfig}
              className="space-y-8"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                    Krok 01 z 03 · Czas trwania aktywności
                  </div>
                  <h4 className="mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                    Jak długo planujesz działać w&nbsp;terenie?
                  </h4>
                </div>
                <p className="text-xs text-[#77776F] dark:text-[#A3A39B]">
                  Wybierz gotowy przedział lub ustaw dokładną liczbę godzin.
                </p>
              </div>

              {/* 4 Duration Presets */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {DURATION_PRESETS.map((preset) => {
                  const isSelected = durationHours === preset.hours;
                  return (
                    <button
                      key={preset.hours}
                      type="button"
                      onClick={() => setDurationHours(preset.hours)}
                      className={`flex flex-col justify-between border p-5 text-left transition-colors ${
                        isSelected
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                          : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/45 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-condensed text-3xl font-semibold tabular-nums">
                            {preset.tag}
                          </span>
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              isSelected
                                ? 'text-[#F1EEE5]/80 dark:text-[#171816]/80'
                                : 'text-[#77776F] dark:text-[#A3A39B]'
                            }`}
                          >
                            ~{Math.round(((preset.hours / 24) * dailyKcal) / 50) * 50} kcal
                          </span>
                        </div>
                        <div className="mt-3 text-sm font-medium">{preset.title}</div>
                        <p
                          className={`mt-1.5 text-xs leading-relaxed ${
                            isSelected
                              ? 'text-[#F1EEE5]/80 dark:text-[#171816]/80'
                              : 'text-[#77776F] dark:text-[#A3A39B]'
                          }`}
                        >
                          {preset.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Custom Duration Slider */}
              <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/40 dark:bg-[#171816]/70 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="guide-duration-slider"
                    className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]"
                  >
                    Precyzyjna regulacja czasu aktywności (6H – 96H)
                  </label>
                  <span className="text-sm font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                    {durationHours} godzin ({(durationHours / 24).toFixed(durationHours % 24 === 0 ? 0 : 1)} doby)
                  </span>
                </div>
                <input
                  id="guide-duration-slider"
                  type="range"
                  min={6}
                  max={96}
                  step={6}
                  value={durationHours}
                  onChange={(e) => setDurationHours(Number(e.target.value))}
                  className="mt-4 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
                />
                <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                  <span>6H</span>
                  <span>24H</span>
                  <span>48H</span>
                  <span>72H</span>
                  <span>96H</span>
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-5">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="inline-flex min-h-[46px] items-center gap-2.5 bg-[#242522] dark:bg-[#F1EEE5] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
                >
                  <span>Dalej: Określ potrzeby kaloryczne</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: CALORIC NEEDS & MODULE PREFERENCE */}
          {step === 2 && (
            <motion.div
              key="step-2"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={transitionConfig}
              className="space-y-8"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                    Krok 02 z 03 · Wydatek energetyczny i preferencje
                  </div>
                  <h4 className="mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                    Dopasuj poziom wysiłku i&nbsp;charakter zestawu
                  </h4>
                </div>
                <div className="text-xs text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                  Dla {durationHours}H wyliczono cel:{' '}
                  <strong className="text-[#242522] dark:text-[#F1EEE5]">
                    {targetKcal.toLocaleString('pl-PL')} kcal
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Left: Exertion & caloric fine-tuning */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                    A. Intensywność wysiłku (kcal / 24h)
                  </div>
                  <div className="space-y-2.5">
                    {EXERTION_OPTIONS.map((opt) => {
                      const isSelected = exertion === opt.id;
                      const estKcal = Math.round(((durationHours / 24) * opt.dailyKcal) / 50) * 50;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setExertion(opt.id)}
                          className={`w-full border p-4 text-left transition-colors ${
                            isSelected
                              ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                              : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/40 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">{opt.label}</span>
                            <span className="text-xs font-semibold tabular-nums whitespace-nowrap shrink-0">
                              {opt.dailyKcal.toLocaleString('pl-PL')} kcal/24h · {estKcal.toLocaleString('pl-PL')} kcal
                            </span>
                          </div>
                          <p
                            className={`mt-1 text-xs ${
                              isSelected
                                ? 'text-[#F1EEE5]/80 dark:text-[#171816]/80'
                                : 'text-[#77776F] dark:text-[#A3A39B]'
                            }`}
                          >
                            {opt.note}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Fine caloric offset */}
                  <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/35 dark:bg-[#171816]/60 p-4">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <label
                        htmlFor="guide-kcal-offset"
                        className="font-semibold uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]"
                      >
                        Korekta własna kalorii
                      </label>
                      <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {kcalAdjustment > 0 ? `+${kcalAdjustment}` : kcalAdjustment} kcal
                      </span>
                    </div>
                    <input
                      id="guide-kcal-offset"
                      type="range"
                      min={-600}
                      max={800}
                      step={100}
                      value={kcalAdjustment}
                      onChange={(e) => setKcalAdjustment(Number(e.target.value))}
                      className="mt-3 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Right: Module priority */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                    B. Priorytet doboru linii MILVITA
                  </div>
                  <div className="space-y-2.5">
                    {PREFERENCE_OPTIONS.map((opt) => {
                      const isSelected = preference === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPreference(opt.id)}
                          className={`w-full border p-4 text-left transition-colors ${
                            isSelected
                              ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                              : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/40 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                          }`}
                        >
                          <div className="text-sm font-medium">{opt.label}</div>
                          <p
                            className={`mt-1 text-xs ${
                              isSelected
                                ? 'text-[#F1EEE5]/80 dark:text-[#171816]/80'
                                : 'text-[#77776F] dark:text-[#A3A39B]'
                            }`}
                          >
                            {opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {preference === 'vege' && (
                    <label className="flex items-start gap-3 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/40 dark:bg-[#171816] p-4 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pureVegeOnly}
                        onChange={(e) => setPureVegeOnly(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#242522] dark:accent-[#F1EEE5]"
                      />
                      <span>
                        <strong className="block text-[#242522] dark:text-[#F1EEE5]">
                          Wyłącznie 100% roślinny VEGE (bez modułów LIGHT)
                        </strong>
                        <span className="mt-0.5 block text-[#77776F] dark:text-[#A3A39B]">
                          Racja LIGHT 12H zawiera danie z kurczaka i wołowinę suszoną — zaznacz, aby oprzeć cały system wyłącznie na w 100% roślinnych modułach VEGE.
                        </span>
                      </span>
                    </label>
                  )}

                  {/* Quick module legend */}
                  <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 flex flex-wrap items-center gap-4 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 bg-[#14B8A6]" aria-hidden="true" />
                      <span>LIGHT 12H ({moduleCatalog.light.nut.kcal} kcal)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 bg-[#DC2626]" aria-hidden="true" />
                      <span>CORE 24H ({moduleCatalog.core.nut.kcal} kcal)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 bg-[#84CC16]" aria-hidden="true" />
                      <span>VEGE ({moduleCatalog.vege.nut.kcal} kcal)</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-5">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex min-h-[44px] items-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Wróć do czasu aktywności</span>
                </button>

                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className="inline-flex min-h-[46px] items-center gap-2.5 bg-[#242522] dark:bg-[#F1EEE5] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
                >
                  <span>Wygeneruj optymalny system</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: OPTIMAL COMBINATION RESULT */}
          {step === 3 && (
            <motion.div
              key="step-3"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={transitionConfig}
              className="space-y-7"
            >
              {/* Header + Plan Toggle (Primary vs Alternative) */}
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                    Krok 03 z 03 · Rekomendowana kombinacja ({durationHours}H ·{' '}
                    {targetKcal.toLocaleString('pl-PL')} kcal)
                  </div>
                  <h4 className="mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                    {activePlan.title}
                  </h4>
                  <p className="mt-1.5 max-w-2xl text-sm text-[#77776F] dark:text-[#A3A39B]">
                    {activePlan.rationale}
                  </p>
                </div>

                {/* Variant Switcher */}
                <div className="flex items-center gap-1 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/50 dark:bg-[#171816] p-1 shrink-0 self-start lg:self-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedPlanMode('primary')}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selectedPlanMode === 'primary'
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                    }`}
                  >
                    Optymalny dobór
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlanMode('alternative')}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selectedPlanMode === 'alternative'
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                    }`}
                  >
                    Wariant alternatywny
                  </button>
                </div>
              </div>

              {/* Caloric Contribution Bar */}
              <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="font-semibold uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
                    Pokrycie zapotrzebowania kalorycznego
                  </span>
                  <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {activePlan.totalKcal.toLocaleString('pl-PL')} /{' '}
                    {targetKcal.toLocaleString('pl-PL')} kcal ({activePlan.coveragePct}% ·{' '}
                    {activePlan.deltaKcal >= 0
                      ? `+${activePlan.deltaKcal.toLocaleString('pl-PL')}`
                      : activePlan.deltaKcal.toLocaleString('pl-PL')}{' '}
                    kcal)
                  </span>
                </div>

                {/* Stacked Proportional Module Bar */}
                <div className="mt-3 flex h-3 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                  {activePlan.modules.map((m) => {
                    const share =
                      activePlan.totalKcal > 0
                        ? ((m.unitKcal * m.quantity) / activePlan.totalKcal) * 100
                        : 0;
                    return (
                      <div
                        key={m.key}
                        style={{
                          width: `${share}%`,
                          backgroundColor: m.product.accentColor,
                        }}
                        title={`${m.shortLabel} (${m.quantity}×): ${Math.round(share)}% energii zestawu`}
                        className="h-full transition-all duration-300"
                      />
                    );
                  })}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                  {activePlan.modules.map((m) => {
                    const modKcal = m.unitKcal * m.quantity;
                    const modPct = Math.round((modKcal / Math.max(1, activePlan.totalKcal)) * 100);
                    return (
                      <span key={m.key} className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0"
                          style={{ backgroundColor: m.product.accentColor }}
                          aria-hidden="true"
                        />
                        <strong className="text-[#242522] dark:text-[#F1EEE5]">
                          {m.quantity}× {m.shortLabel}
                        </strong>
                        <span>
                          {modKcal.toLocaleString('pl-PL')} kcal ({modPct}%)
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Recommended Module Cards Grid */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {activePlan.modules.map((m) => {
                  const groupKcal = m.unitKcal * m.quantity;
                  const groupGrossKg = (m.unitGrossG * m.quantity) / 1000;
                  const groupPrice = m.product.pricePln * m.quantity;

                  return (
                    <div
                      key={m.key}
                      className="flex flex-col justify-between border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#171816] p-5"
                    >
                      <div>
                        <div
                          className="h-1 w-full mb-4"
                          style={{ backgroundColor: m.product.accentColor }}
                          aria-hidden="true"
                        />
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                            {m.product.brandLine}
                          </span>
                          <span className="font-condensed text-2xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                            ×{m.quantity}
                          </span>
                        </div>
                        <h5 className="mt-1 text-lg font-medium text-[#242522] dark:text-[#F1EEE5]">
                          {m.product.name}
                        </h5>
                        <p className="mt-1 text-xs text-[#77776F] dark:text-[#A3A39B]">
                          {m.roleLabel}
                        </p>

                        <div
                          className={`mt-4 aspect-[4/3] overflow-hidden ${
                            m.product.imageFit === 'contain'
                              ? 'bg-[#FFFFFF]'
                              : 'bg-[#F1EEE5] dark:bg-[#1F211E]'
                          }`}
                        >
                          <img
                            src={m.product.outdoorImage}
                            alt={m.product.outdoorAlt}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className={`h-full w-full ${
                              m.product.imageFit === 'contain' ? 'object-contain p-2' : 'object-cover'
                            }`}
                          />
                        </div>

                        <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-[#242522]/12 dark:border-[#F1EEE5]/12 py-3 text-xs tabular-nums">
                          <div>
                            <dt className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                              Energia ({m.quantity} szt.)
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {groupKcal.toLocaleString('pl-PL')} kcal
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                              Masa brutto
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {groupGrossKg.toFixed(2)} kg
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                              Wartość
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {groupPrice.toLocaleString('pl-PL')} PLN
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(m.product.slug)}
                        className="mt-4 min-h-[40px] w-full border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3 py-2 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                      >
                        Zobacz specyfikację {m.shortLabel}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Combined Technical Spec Strip */}
              <dl className="grid grid-cols-2 gap-4 border-y border-[#242522]/12 dark:border-[#F1EEE5]/12 py-4 text-xs tabular-nums sm:grid-cols-5">
                <div>
                  <dt className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">Łączna energia</dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {activePlan.totalKcal.toLocaleString('pl-PL')} kcal
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                    Masa brutto / netto
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {(activePlan.totalGrossG / 1000).toFixed(2)} /{' '}
                    {(activePlan.totalNetG / 1000).toFixed(2)} kg
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                    Gęstość masowa
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {activePlan.kcalPerKg.toLocaleString('pl-PL')} kcal/kg
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                    Makro (B / W / T)
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {activePlan.totalProteinG}g / {activePlan.totalCarbsG}g / {activePlan.totalFatG}g
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                    Cena kompletu
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {activePlan.totalPricePln.toLocaleString('pl-PL')} PLN
                  </dd>
                </div>
              </dl>

              {/* Final Actions Row */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="inline-flex min-h-[44px] items-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-4 py-2.5 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Zmień parametry</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSendToManualKit}
                    className="inline-flex min-h-[44px] items-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-4 py-2.5 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edytuj ręcznie w Kit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDurationHours(24);
                      setExertion('standard');
                      setKcalAdjustment(0);
                      setPreference('balanced');
                      setPureVegeOnly(false);
                      goToStep(1);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 px-3 py-2.5 text-xs font-medium text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Resetuj</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddRecommendedToCart}
                  className="group inline-flex min-h-[48px] items-center justify-center gap-2.5 bg-[#242522] dark:bg-[#F1EEE5] px-7 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Dodano system do koszyka</span>
                    </>
                  ) : (
                    <>
                      <MilvitaCartIcon
                        count={1}
                        inverted
                        animateOnChange={false}
                        className="h-4 w-4"
                      />
                      <span>
                        Dodaj cały system do koszyka ({activePlan.totalPricePln.toLocaleString('pl-PL')} PLN)
                      </span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
