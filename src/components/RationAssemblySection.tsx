import { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import {
  computeRationNutrition,
  RATION_PRODUCTS,
  RationComponent,
  RationProduct,
} from '../data/rations';
import { getEditorialProductMedia } from '../data/editorialMedia';
import {
  computeScaledNutrition,
  formatMetricWithUnit,
  formatNutrientNumber,
  formatWeightSummary,
  MISSING_DATA_LABEL,
} from '../utils/nutritionMetrics';
import { EASE_MANUAL, RevealHeading, RevealScaleItem } from './Reveal';

interface RationAssemblySectionProps {
  onSelectProduct: (slug: string) => void;
  initialProductId?: string;
  compact?: boolean;
}

type AssemblyPhase = 1 | 2 | 3 | 4;

const PHASE_STEPS: ReadonlyArray<{ phase: AssemblyPhase; label: string }> = [
  { phase: 1, label: '01 · Składniki' },
  { phase: 2, label: '02 · Układanie' },
  { phase: 3, label: '03 · Zestaw' },
  { phase: 4, label: '04 · Pakiet i bilans' },
] as const;

/** Architectural field-manual module stamp per component category */
function ComponentModuleCode({
  category,
  index,
  accentColor,
}: {
  category: RationComponent['category'];
  index: number;
  accentColor: string;
}) {
  const code =
    category === 'Danie główne'
      ? 'DN'
      : category === 'Hydratacja'
        ? 'HD'
        : category === 'Akcesorium'
          ? 'AK'
          : 'PK';

  return (
    <div className="flex h-full w-full flex-col items-center justify-center leading-none tabular-nums">
      <span className="type-mono-spec text-[9px] text-[#5E5E56] dark:text-[#A3A39B]">
        0{index + 1}
      </span>
      <span className="font-condensed mt-0.5 text-xs font-bold tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5]">
        {code}
      </span>
      <span
        className="mt-1 h-[2px] w-4"
        style={{ backgroundColor: accentColor }}
        aria-hidden="true"
      />
    </div>
  );
}

/** Picks up to 6 key representative items spanning dishes, snacks, hydration, accessories */
function selectRepresentativeComponents(
  nutritionComponents: ReturnType<typeof computeRationNutrition>['components']
) {
  const orderedCategories: RationComponent['category'][] = [
    'Danie główne',
    'Przekąska',
    'Hydratacja',
    'Akcesorium',
  ];
  const picked: typeof nutritionComponents = [];
  const usedIds = new Set<string>();

  // First take all main dishes (up to 3)
  for (const item of nutritionComponents) {
    if (item.category === 'Danie główne' && picked.length < 3) {
      picked.push(item);
      usedIds.add(item.id);
    }
  }
  // Then ensure snack, hydration, accessory representation up to 6 slots total
  for (const cat of orderedCategories) {
    if (cat === 'Danie główne') continue;
    for (const item of nutritionComponents) {
      if (picked.length >= 6) break;
      if (item.category === cat && !usedIds.has(item.id)) {
        picked.push(item);
        usedIds.add(item.id);
        if (cat === 'Hydratacja' || cat === 'Akcesorium') break;
      }
    }
  }
  // Fill remaining slots with key snacks if below 6
  for (const item of nutritionComponents) {
    if (picked.length >= 6) break;
    if (!usedIds.has(item.id)) {
      picked.push(item);
      usedIds.add(item.id);
    }
  }

  return picked;
}

const DISPERSED_OFFSETS = [
  { x: -18, y: -16 },
  { x: 16, y: -14 },
  { x: -14, y: 12 },
  { x: 18, y: 10 },
  { x: -12, y: 16 },
  { x: 14, y: 14 },
] as const;

export function RationAssemblySection({
  onSelectProduct,
  initialProductId,
  compact = false,
}: RationAssemblySectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  const isInView = useInView(stageRef, { once: true, margin: '-40px' });

  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProductId ?? RATION_PRODUCTS[0].id
  );
  const [phase, setPhase] = useState<AssemblyPhase>(prefersReducedMotion ? 4 : 1);
  const [cycleKey, setCycleKey] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  // Sync if initialProductId changes (e.g. navigating between PDP pages)
  useEffect(() => {
    if (initialProductId) {
      setSelectedProductId(initialProductId);
      setCycleKey((k) => k + 1);
    }
  }, [initialProductId]);

  const activeProduct: RationProduct = useMemo(
    () =>
      RATION_PRODUCTS.find((p) => p.id === selectedProductId) ?? RATION_PRODUCTS[0],
    [selectedProductId]
  );

  const nutrition = useMemo(
    () => computeRationNutrition(activeProduct),
    [activeProduct]
  );

  const scaled = useMemo(
    () => computeScaledNutrition(activeProduct, nutrition, 'package'),
    [activeProduct, nutrition]
  );

  const editorial = useMemo(
    () => getEditorialProductMedia(activeProduct.id),
    [activeProduct.id]
  );

  const modules = useMemo(
    () => selectRepresentativeComponents(nutrition.components),
    [nutrition.components]
  );

  const remainingItemsCount = Math.max(0, nutrition.components.length - modules.length);

  // Subtle compositor scroll-depth transform as section moves through viewport
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start end', 'end start'],
  });
  const packDepthY = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    prefersReducedMotion ? [0, 0, 0] : [18, 0, -14]
  );
  const packDepthScale = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    prefersReducedMotion ? [1, 1, 1] : [0.97, 1, 0.99]
  );

  useEffect(() => {
    setImgFailed(false);
  }, [activeProduct.id]);

  // Choreographed progression once section enters viewport or user switches/replays
  useEffect(() => {
    if (prefersReducedMotion) {
      setPhase(4);
      return;
    }
    if (!isInView) return;

    setPhase(1);
    const t2 = window.setTimeout(() => setPhase(2), 650);
    const t3 = window.setTimeout(() => setPhase(3), 1350);
    const t4 = window.setTimeout(() => setPhase(4), 1950);

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [isInView, activeProduct.id, cycleKey, prefersReducedMotion]);

  const handleSelectRation = (productId: string) => {
    if (productId === selectedProductId) return;
    setSelectedProductId(productId);
    setCycleKey((k) => k + 1);
  };

  const handleReplay = () => {
    if (prefersReducedMotion) {
      setPhase(4);
      return;
    }
    setCycleKey((k) => k + 1);
  };

  const transitionEase = EASE_MANUAL;

  return (
    <section
      id={compact ? 'product-ration-assembly' : 'ration-assembly'}
      aria-labelledby="ration-assembly-heading"
      className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3] dark:bg-[#171816] py-16 sm:py-24 transition-colors duration-200 overflow-x-clip"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="flex flex-col gap-5 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <RevealHeading className="max-w-2xl">
            <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
              KOMPONOWANIE ZESTAWU · ARCHITEKTURA RACJI
            </p>
            <h2
              id="ration-assembly-heading"
              className="type-display-section mt-2.5 text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]"
            >
              Od pojedynczych składników do gotowego pakietu MILVITA
            </h2>
            <p className="type-prose mt-3 text-sm sm:text-base text-[#5E5E56] dark:text-[#A3A39B]">
              Każda racja to przemyślany układ dań głównych, przekąsek, hydratacji i akcesoriów terenowych. Zobacz, jak komponenty łączą się w kompletny bilans energetyczny.
            </p>
          </RevealHeading>

          {/* Product Selector + Replay Control */}
          <RevealScaleItem
            index={1}
            initialScale={0.965}
            yOffset={14}
            className="flex flex-wrap items-center gap-2.5 self-start lg:self-end"
          >
            <div
              role="group"
              aria-label="Wybierz linię do złożenia zestawu"
              className="inline-flex flex-wrap border border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] p-0.5"
            >
              {RATION_PRODUCTS.map((item) => {
                const isSelected = item.id === activeProduct.id;
                const shortName =
                  item.id === 'prod-energy'
                    ? 'LIGHT 12H'
                    : item.id === 'prod-24h'
                      ? 'CORE 24H'
                      : 'VEGE';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectRation(item.id)}
                    aria-pressed={isSelected}
                    className={`inline-flex min-h-[36px] items-center gap-2 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                        : 'text-[#242522] dark:text-[#F1EEE5]/85 hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10'
                    }`}
                  >
                    <span
                      className="inline-block h-2 w-2 shrink-0"
                      style={{ backgroundColor: item.accentColor }}
                      aria-hidden="true"
                    />
                    <span>{shortName}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReplay}
              aria-label="Odtwórz animację składania zestawu ponownie"
              className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Odtwórz</span>
            </button>
          </RevealScaleItem>
        </div>

        {/* Clean Bright Editorial Assembly Stage */}
        <div ref={stageRef} className="mt-8">
          <RevealScaleItem
            index={0}
            initialScale={0.985}
            yOffset={20}
            className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] transition-colors duration-200"
          >
            {/* Stage Phase Stepper Bar */}
            <RevealScaleItem
              index={1}
              initialScale={0.985}
              yOffset={10}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 px-5 py-3.5 sm:px-8"
            >
              <div className="flex flex-wrap items-center gap-2 sm:gap-4" role="group" aria-label="Etapy składania zestawu">
                {PHASE_STEPS.map((step) => {
                  const isReached = phase >= step.phase;
                  const isCurrent = phase === step.phase;
                  return (
                    <button
                      key={step.phase}
                      type="button"
                      onClick={() => setPhase(step.phase)}
                      aria-pressed={isCurrent}
                      className={`min-h-[32px] px-2 py-1 text-[11px] uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 ${
                        isCurrent
                          ? 'font-semibold text-[#242522] dark:text-[#F1EEE5] underline underline-offset-4'
                          : isReached
                            ? 'font-medium text-[#242522]/80 dark:text-[#F1EEE5]/80 hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                            : 'text-[#5E5E56]/60 dark:text-[#A3A39B]/60 hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                      }`}
                    >
                      {step.label}
                    </button>
                  );
                })}
              </div>

              <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                {activeProduct.brandLine} · {activeProduct.components.length} pozycji w zestawie
              </span>
            </RevealScaleItem>

          {/* Core Assembly Canvas: Ingredients Sequence -> Unified Grid -> MILVITA Packshot & Metrics */}
          <div className="p-5 sm:p-8 lg:p-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              {/* Left 7 Columns: Steps 2-5 (Individual Ingredients -> Ordered Grid + Names -> Joined Set) */}
              <div className="lg:col-span-7">
                <RevealScaleItem
                  index={1}
                  initialScale={0.98}
                  yOffset={12}
                  className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-2 mb-4"
                >
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
                    {phase === 1
                      ? 'Krok 1–2 · Pojawienie się pojedynczych składników'
                      : phase === 2
                        ? 'Krok 3–4 · Uporządkowanie modułów i etykiet'
                        : 'Krok 5 · Zintegrowany system żywieniowy'}
                  </span>
                  <span className="type-mono-spec text-[11px] tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                    {modules.length} głównych modułów
                    {remainingItemsCount > 0 ? ` + ${remainingItemsCount} dodatki` : ''}
                  </span>
                </RevealScaleItem>

                {/* Ordered Container Border intensifies softly at Step 5 (phase >= 3) */}
                <RevealScaleItem index={2} initialScale={0.975} yOffset={16}>
                  <motion.div
                    key={`${activeProduct.id}-${cycleKey}`}
                    className={`grid grid-cols-1 gap-3 sm:grid-cols-2 border bg-[#FAF8F3]/75 dark:bg-[#171816]/75 p-4 sm:p-5 transition-colors duration-500 ${
                      phase >= 3
                        ? 'border-[#242522]/30 dark:border-[#F1EEE5]/35'
                        : 'border-[#242522]/10 dark:border-[#F1EEE5]/12'
                    }`}
                  >
                    {modules.map((comp, idx) => {
                      const offset = DISPERSED_OFFSETS[idx % DISPERSED_OFFSETS.length];
                      const isVisible = isInView || prefersReducedMotion;
                      const isOrdered = phase >= 2 || prefersReducedMotion;
                      const showLabels = phase >= 2 || prefersReducedMotion;
                      const gridStagger = Math.min(idx, 5) * 0.06;

                      return (
                        <motion.div
                          key={comp.id}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 1, x: 0, y: 0, scale: 1 }
                              : {
                                  opacity: 0,
                                  x: offset.x,
                                  y: offset.y + 14,
                                  scale: 0.94,
                                }
                          }
                          animate={
                            !isVisible
                              ? { opacity: 0, x: offset.x, y: offset.y + 14, scale: 0.94 }
                              : isOrdered
                                ? { opacity: 1, x: 0, y: 0, scale: 1 }
                                : {
                                    opacity: 1,
                                    x: offset.x * 0.45,
                                    y: offset.y * 0.45,
                                    scale: 0.97,
                                  }
                          }
                          transition={{
                            duration: prefersReducedMotion ? 0 : phase === 1 ? 0.48 : 0.52,
                            delay: prefersReducedMotion
                              ? 0
                              : phase === 1
                                ? gridStagger
                                : idx * 0.04,
                            ease: transitionEase,
                          }}
                          className="flex items-center gap-3.5 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-3"
                        >
                        {/* Architectural Component Module Code */}
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5]">
                          <ComponentModuleCode
                            category={comp.category}
                            index={idx}
                            accentColor={activeProduct.accentColor}
                          />
                        </div>

                        {/* Ingredient Name & Real Portion Specs appearing alongside */}
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? { opacity: 1, x: 0 }
                              : { opacity: 0, x: 8 }
                          }
                          animate={
                            showLabels
                              ? { opacity: 1, x: 0 }
                              : { opacity: 0.25, x: 6 }
                          }
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.35,
                            delay: prefersReducedMotion ? 0 : idx * 0.04,
                          }}
                          className="min-w-0 flex-1"
                        >
                          <div className="text-[10px] uppercase tracking-[0.1em] text-[#5E5E56] dark:text-[#A3A39B] truncate">
                            {comp.category}
                          </div>
                          <div className="mt-0.5 text-xs sm:text-[13px] font-medium text-[#242522] dark:text-[#F1EEE5] truncate">
                            {comp.name}
                          </div>
                          <div className="mt-0.5 text-[11px] tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                            {comp.weightG} g
                            {comp.kcal > 0 ? ` · ${comp.kcal} kcal` : ' · wyposażenie'}
                          </div>
                        </motion.div>
                      </motion.div>
                    );
                  })}
                  </motion.div>
                </RevealScaleItem>

                {/* Step 5 Visual Convergence Connector Bar */}
                <RevealScaleItem
                  index={3}
                  initialScale={0.97}
                  yOffset={12}
                  className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="relative h-[2px] flex-1 bg-[#242522]/10 dark:bg-[#F1EEE5]/10 overflow-hidden">
                    <motion.div
                      initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
                      animate={{
                        scaleX:
                          phase >= 3 || prefersReducedMotion
                            ? 1
                            : phase === 2
                              ? 0.45
                              : 0.12,
                      }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.55,
                        ease: transitionEase,
                      }}
                      style={{
                        transformOrigin: 'left center',
                        backgroundColor: activeProduct.accentColor,
                      }}
                      className="h-full w-full"
                    />
                  </div>
                  <motion.span
                    animate={{
                      opacity: phase >= 3 || prefersReducedMotion ? 1 : 0.45,
                    }}
                    className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] sm:whitespace-nowrap shrink-0"
                  >
                    {phase >= 3
                      ? `Połączono ${activeProduct.components.length} elementów w zestaw`
                      : 'Łączenie elementów...'}
                  </motion.span>
                </RevealScaleItem>
              </div>

              {/* Right 5 Columns: Step 6 (MILVITA Pouch Photograph) + Step 7 (Real Weight & Calorie Specs) */}
              <RevealScaleItem
                index={2}
                initialScale={0.96}
                yOffset={22}
                className="lg:col-span-5"
              >
                <motion.div
                  style={{ y: packDepthY, scale: packDepthScale }}
                  className="flex flex-col border border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#FAF8F3] dark:bg-[#171816]"
                >
                  <div
                    className="h-[3px] w-full"
                    style={{ backgroundColor: activeProduct.accentColor }}
                    aria-hidden="true"
                  />

                {/* Step 6: MILVITA Pouch Appearance */}
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1, scale: 1 }
                      : { opacity: 0.18, scale: 0.94 }
                  }
                  animate={
                    phase >= 4 || prefersReducedMotion
                      ? { opacity: 1, scale: 1 }
                      : phase === 3
                        ? { opacity: 0.65, scale: 0.97 }
                        : { opacity: 0.18, scale: 0.94 }
                  }
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.65,
                    ease: transitionEase,
                  }}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#FAF8F3] dark:bg-[#F1EEE5]/95 flex items-center justify-center p-5 sm:p-7 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10"
                >
                  {!imgFailed ? (
                    <img
                      src={activeProduct.outdoorImage}
                      alt={activeProduct.outdoorAlt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center p-6 text-[#5E5E56]">
                      <span className="font-condensed text-2xl font-bold tracking-wider text-[#242522]">
                        MILVITA
                      </span>
                      <span className="mt-1 text-xs">{activeProduct.brandLine}</span>
                    </div>
                  )}

                  {/* Subtle inset glimpse of real contents photo — visible on all breakpoints */}
                  <div className="absolute bottom-3 left-3 h-12 w-16 sm:h-14 sm:w-20 overflow-hidden border border-[#242522]/20 bg-[#FAF8F3]">
                    <img
                      src={editorial.contentsImage}
                      alt={editorial.contentsAlt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </motion.div>

                {/* Step 7: Real Weight & Caloric Metrics */}
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1, y: 0, scale: 1 }
                      : { opacity: 0, y: 12, scale: 0.97 }
                  }
                  animate={
                    phase >= 4 || prefersReducedMotion
                      ? { opacity: 1, y: 0, scale: 1 }
                      : { opacity: 0.25, y: 8, scale: 0.98 }
                  }
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.48,
                    delay: prefersReducedMotion ? 0 : 0.12,
                    ease: transitionEase,
                  }}
                  className="p-5 sm:p-6"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                    <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      {activeProduct.name}
                    </span>
                    <span className="type-mono-spec tabular-nums">
                      {activeProduct.durationHours}H · {activeProduct.portionsCount} porcji
                    </span>
                  </div>

                  {/* Verified Mass & Calorie Parameters */}
                  <dl className="mt-4 grid grid-cols-2 gap-4 border-y border-[#242522]/12 dark:border-[#F1EEE5]/12 py-4 tabular-nums">
                    <RevealScaleItem index={3} initialScale={0.95} yOffset={12}>
                      <dt className="text-[11px] uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                        Kaloryczność
                      </dt>
                      <dd className="font-condensed mt-1 text-2xl sm:text-3xl font-medium leading-none text-[#242522] dark:text-[#F1EEE5]">
                        {formatMetricWithUnit(scaled.kcal, 'kcal', 0)}
                      </dd>
                      <dd className="mt-1 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                        {scaled.energyDensityKcalPer100g !== null
                          ? `${formatNutrientNumber(scaled.energyDensityKcalPer100g, 1)} kcal/100 g`
                          : MISSING_DATA_LABEL}
                      </dd>
                    </RevealScaleItem>

                    <RevealScaleItem
                      index={4}
                      initialScale={0.95}
                      yOffset={12}
                      className="border-l border-[#242522]/12 dark:border-[#F1EEE5]/12 pl-4"
                    >
                      <dt className="text-[11px] uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                        Masa netto / brutto
                      </dt>
                      <dd className="font-condensed mt-1 text-2xl sm:text-3xl font-medium leading-none text-[#242522] dark:text-[#F1EEE5]">
                        {scaled.netFoodWeightG !== null
                          ? `${formatNutrientNumber(scaled.netFoodWeightG, 0)} g`
                          : MISSING_DATA_LABEL}
                      </dd>
                      <dd className="mt-1 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                        brutto: {formatWeightSummary(scaled.grossWeightG)}
                      </dd>
                    </RevealScaleItem>
                  </dl>

                  <RevealScaleItem
                    index={5}
                    initialScale={0.96}
                    yOffset={10}
                    className="mt-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                      Cena partii: <strong className="text-[#242522] dark:text-[#F1EEE5]">{activeProduct.pricePln} PLN</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(activeProduct.slug)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#FAF8F3] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <span>Zobacz produkt</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </RevealScaleItem>
                </motion.div>
                </motion.div>
              </RevealScaleItem>
            </div>
          </div>
          </RevealScaleItem>
        </div>
      </div>
    </section>
  );
}
