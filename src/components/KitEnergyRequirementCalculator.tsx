import { useMemo, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { computeRationNutrition, RationProduct } from '../data/rations';

export type ActivityLevelId = 'low' | 'medium' | 'high';

interface ActivityLevelOption {
  id: ActivityLevelId;
  label: string;
  kcalPerDay: number;
  summary: string;
}

export const ACTIVITY_LEVELS: readonly ActivityLevelOption[] = [
  {
    id: 'low',
    label: 'Niski',
    kcalPerDay: 2200,
    summary: 'Biwak, spokojne przejście lub niska intensywność · 2 200 kcal / 24h',
  },
  {
    id: 'medium',
    label: 'Średni',
    kcalPerDay: 3000,
    summary: 'Całodniowy trekking z plecakiem w zróżnicowanym terenie · 3 000 kcal / 24h',
  },
  {
    id: 'high',
    label: 'Wysoki',
    kcalPerDay: 4000,
    summary: 'Intensywne podejścia, duży wysiłek marszowy lub mróz · 4 000 kcal / 24h',
  },
];

const DURATION_PRESETS_DAYS = [
  { days: 0.5, label: '12h (0,5 dnia)' },
  { days: 1, label: '1 dzień (24h)' },
  { days: 2, label: '2 dni (48h)' },
  { days: 3, label: '3 dni (72h)' },
  { days: 5, label: '5 dni (120h)' },
] as const;

interface KitEnergyRequirementCalculatorProps {
  savedProducts: RationProduct[];
  quantities: Record<string, number>;
  activityId?: ActivityLevelId;
  onActivityChange?: (next: ActivityLevelId) => void;
  durationDays?: number;
  onDurationChange?: (next: number) => void;
}

function formatDaysLabel(days: number): string {
  const formatted = new Intl.NumberFormat('pl-PL', {
    minimumFractionDigits: days % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(days);
  if (days === 1) return `${formatted} dzień`;
  return `${formatted} dni`;
}

export function KitEnergyRequirementCalculator({
  savedProducts,
  quantities,
  activityId: controlledActivityId,
  onActivityChange,
  durationDays: controlledDurationDays,
  onDurationChange,
}: KitEnergyRequirementCalculatorProps) {
  const prefersReducedMotion = useReducedMotion();
  const [localActivityId, setLocalActivityId] = useState<ActivityLevelId>('medium');
  const [localDurationDays, setLocalDurationDays] = useState<number>(1);

  const activityId = controlledActivityId ?? localActivityId;
  const setActivityId = (next: ActivityLevelId) => {
    setLocalActivityId(next);
    onActivityChange?.(next);
  };

  const durationDays = controlledDurationDays ?? localDurationDays;
  const setDurationDays = (nextOrUpdater: number | ((prev: number) => number)) => {
    const resolved =
      typeof nextOrUpdater === 'function' ? nextOrUpdater(durationDays) : nextOrUpdater;
    setLocalDurationDays(resolved);
    onDurationChange?.(resolved);
  };

  const activeLevel = useMemo(
    () => ACTIVITY_LEVELS.find((item) => item.id === activityId) ?? ACTIVITY_LEVELS[1],
    [activityId]
  );

  const metrics = useMemo(() => {
    const kitKcal = savedProducts.reduce((sum, product) => {
      const qty = Math.max(0, quantities[product.id] ?? 1);
      const nut = computeRationNutrition(product);
      return sum + nut.kcal * qty;
    }, 0);

    const activeUnits = savedProducts.reduce(
      (sum, product) => sum + Math.max(0, quantities[product.id] ?? 1),
      0
    );

    const dailyTargetKcal = activeLevel.kcalPerDay;
    const totalTargetKcal = Math.round(dailyTargetKcal * durationDays);
    const durationHours = Math.round(durationDays * 24);
    const diffKcal = kitKcal - totalTargetKcal;
    const absDiffKcal = Math.abs(diffKcal);

    const rawCoveragePct =
      totalTargetKcal > 0 ? (kitKcal / totalTargetKcal) * 100 : 0;
    const coveragePct = Math.round(rawCoveragePct);

    const isDeficit = diffKcal < 0;
    const isSurplus = diffKcal > 0;
    const isExact = diffKcal === 0;

    // Track scale: 100% when covered <= 100%; expands dynamically for surplus so both 100% mark & surplus fit cleanly
    const trackMaxPct =
      rawCoveragePct <= 100
        ? 100
        : Math.min(250, Math.max(125, Math.ceil(rawCoveragePct / 25) * 25));

    const targetMarkerTrackPct = (100 / trackMaxPct) * 100;
    const filledTotalTrackPct = Math.min(100, (rawCoveragePct / trackMaxPct) * 100);
    const baseCoveredTrackPct = Math.min(filledTotalTrackPct, targetMarkerTrackPct);
    const surplusTrackPct = Math.max(0, filledTotalTrackPct - targetMarkerTrackPct);
    const deficitTrackPct = isDeficit
      ? Math.max(0, targetMarkerTrackPct - filledTotalTrackPct)
      : 0;

    const actualAutonomyDays =
      dailyTargetKcal > 0 ? kitKcal / dailyTargetKcal : 0;
    const actualAutonomyHours = Math.round(actualAutonomyDays * 24);

    // Recommendation hint for deficits
    const neededLightPacks = isDeficit ? Math.ceil(absDiffKcal / 2084) : 0;
    const neededCorePacks = isDeficit ? Math.ceil(absDiffKcal / 3364) : 0;

    return {
      kitKcal,
      activeUnits,
      dailyTargetKcal,
      totalTargetKcal,
      durationHours,
      diffKcal,
      absDiffKcal,
      coveragePct,
      isDeficit,
      isSurplus,
      isExact,
      trackMaxPct,
      targetMarkerTrackPct,
      filledTotalTrackPct,
      baseCoveredTrackPct,
      surplusTrackPct,
      deficitTrackPct,
      actualAutonomyDays,
      actualAutonomyHours,
      neededLightPacks,
      neededCorePacks,
    };
  }, [savedProducts, quantities, activeLevel, durationDays]);

  const handleStepDuration = (deltaDays: number) => {
    setDurationDays((prev) => {
      const next = Math.round((prev + deltaDays) * 2) / 2;
      return Math.max(0.5, Math.min(14, next));
    });
  };

  return (
    <section
      aria-label="Kalkulator dziennego zapotrzebowania energetycznego wyprawy"
      className="mt-8 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Kalkulator dziennego zapotrzebowania energetycznego</span>
          </div>
          <h2 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
            Czy Twój My Kit pokryje zapotrzebowanie wyprawy?
          </h2>
          <p className="mt-1 text-xs text-[#77776F] dark:text-[#A3A39B]">
            Wybierz intensywność wysiłku oraz czas trwania wyjścia, aby sprawdzić bilans kaloryczny zapisanych racji (niedobór lub nadmiar).
          </p>
        </div>

        <div className="shrink-0 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3] dark:bg-[#171816] px-3.5 py-2 text-right">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            Cel energetyczny wyprawy
          </div>
          <div className="font-condensed mt-0.5 text-xl font-medium tabular-nums text-[#242522] dark:text-[#F1EEE5]">
            {metrics.totalTargetKcal.toLocaleString('pl-PL')} kcal
          </div>
        </div>
      </div>

      {/* Controls Row: Activity Level + Expedition Duration */}
      <div className="grid grid-cols-1 divide-y divide-[#242522]/12 dark:divide-[#F1EEE5]/12 lg:grid-cols-12 lg:divide-y-0 lg:divide-x">
        {/* Left: Activity Level Selector */}
        <div className="p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
              1. Poziom aktywności
            </span>
            <span className="type-mono-spec text-xs font-semibold text-[#242522] dark:text-[#F1EEE5]">
              {activeLevel.kcalPerDay.toLocaleString('pl-PL')} kcal / 24h
            </span>
          </div>

          <div
            role="group"
            aria-label="Poziom aktywności w trakcie wyprawy"
            className="mt-3 grid grid-cols-3 gap-2"
          >
            {ACTIVITY_LEVELS.map((level) => {
              const isSelected = level.id === activityId;
              return (
                <button
                  key={level.id}
                  type="button"
                  onClick={() => setActivityId(level.id)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[56px] flex-col items-start justify-between border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                      : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FAF8F3]/60 dark:bg-[#171816]/60 text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                  }`}
                >
                  <span className="text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                    {level.label}
                  </span>
                  <span
                    className={`type-mono-spec mt-1 text-[11px] tabular-nums whitespace-nowrap ${
                      isSelected
                        ? 'text-[#FAF8F3]/85 dark:text-[#171816]/85'
                        : 'text-[#77776F] dark:text-[#A3A39B]'
                    }`}
                  >
                    {level.kcalPerDay.toLocaleString('pl-PL')} kcal/d
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
            {activeLevel.summary}
          </p>
        </div>

        {/* Right: Expedition Duration Selector */}
        <div className="p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="expedition-duration-slider"
              className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]"
            >
              2. Czas trwania wyprawy
            </label>
            <div className="inline-flex items-center gap-2">
              <div className="inline-flex items-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3]/60 dark:bg-[#171816]">
                <button
                  type="button"
                  onClick={() => handleStepDuration(-0.5)}
                  disabled={durationDays <= 0.5}
                  aria-label="Skróć wyprawę o 12 godzin"
                  className="flex h-8 w-8 items-center justify-center text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 disabled:opacity-30 transition-colors"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="type-mono-spec min-w-[104px] px-2 text-center text-xs font-semibold text-[#242522] dark:text-[#F1EEE5] whitespace-nowrap">
                  {formatDaysLabel(durationDays)} · {metrics.durationHours}h
                </span>
                <button
                  type="button"
                  onClick={() => handleStepDuration(0.5)}
                  disabled={durationDays >= 14}
                  aria-label="Wydłuż wyprawę o 12 godzin"
                  className="flex h-8 w-8 items-center justify-center text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 disabled:opacity-30 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <input
            id="expedition-duration-slider"
            type="range"
            min={0.5}
            max={14}
            step={0.5}
            value={durationDays}
            onChange={(e) => setDurationDays(Number(e.target.value))}
            className="mt-4 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
          />

          <div className="mt-3 flex flex-wrap gap-1.5">
            {DURATION_PRESETS_DAYS.map((preset) => {
              const isSelected = Math.abs(durationDays - preset.days) < 0.01;
              return (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => setDurationDays(preset.days)}
                  aria-pressed={isSelected}
                  className={`min-h-[32px] border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                      : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#77776F] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Coverage Output & Deficit/Surplus Progress Bar */}
      <div className="border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3]/75 dark:bg-[#171816]/65 p-5 sm:p-6">
        {/* Summary KPI Strip */}
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-5 tabular-nums">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              Energia w My Kit
            </dt>
            <dd className="font-condensed mt-1 text-3xl font-medium text-[#242522] dark:text-[#F1EEE5]">
              {metrics.kitKcal.toLocaleString('pl-PL')}{' '}
              <span className="text-sm font-normal text-[#77776F] dark:text-[#A3A39B]">
                kcal
              </span>
            </dd>
            <p className="mt-0.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
              Wystarczy na{' '}
              <strong className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                {formatDaysLabel(Math.round(metrics.actualAutonomyDays * 10) / 10)} ({metrics.actualAutonomyHours}h)
              </strong>{' '}
              przy tym wysiłku
            </p>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              Zapotrzebowanie wyprawy
            </dt>
            <dd className="font-condensed mt-1 text-3xl font-medium text-[#242522] dark:text-[#F1EEE5]">
              {metrics.totalTargetKcal.toLocaleString('pl-PL')}{' '}
              <span className="text-sm font-normal text-[#77776F] dark:text-[#A3A39B]">
                kcal
              </span>
            </dd>
            <p className="mt-0.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
              {activeLevel.kcalPerDay.toLocaleString('pl-PL')} kcal/24h ×{' '}
              {formatDaysLabel(durationDays)}
            </p>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              Bilans (Niedobór / Nadmiar)
            </dt>
            <dd
              className={`font-condensed mt-1 text-3xl font-medium ${
                metrics.isDeficit
                  ? 'text-[#B91C1C] dark:text-[#F87171]'
                  : 'text-[#0F766E] dark:text-[#14B8A6]'
              }`}
            >
              {metrics.isDeficit
                ? `-${metrics.absDiffKcal.toLocaleString('pl-PL')} kcal`
                : metrics.isSurplus
                  ? `+${metrics.absDiffKcal.toLocaleString('pl-PL')} kcal`
                  : '0 kcal'}
            </dd>
            <p className="mt-0.5 text-xs font-medium text-[#242522] dark:text-[#F1EEE5]">
              {metrics.isDeficit
                ? `Niedobór · pokrycie ${metrics.coveragePct}%`
                : metrics.isSurplus
                  ? `Nadmiar · pokrycie ${metrics.coveragePct}%`
                  : 'Dokładne pokrycie · 100%'}
            </p>
          </div>
        </dl>

        {/* Deficit / Surplus Progress Bar */}
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5]">
              {metrics.isDeficit ? (
                <>
                  <AlertTriangle
                    className="h-4 w-4 text-[#B91C1C] dark:text-[#F87171]"
                    aria-hidden="true"
                  />
                  <span>Pokrycie zapotrzebowania: {metrics.coveragePct}% (Niedobór)</span>
                </>
              ) : metrics.isSurplus ? (
                <>
                  <TrendingUp
                    className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]"
                    aria-hidden="true"
                  />
                  <span>Pokrycie zapotrzebowania: {metrics.coveragePct}% (Nadmiar)</span>
                </>
              ) : (
                <>
                  <CheckCircle2
                    className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]"
                    aria-hidden="true"
                  />
                  <span>Pokrycie zapotrzebowania: 100% (Optymalny balans)</span>
                </>
              )}
            </span>

            <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
              {metrics.kitKcal.toLocaleString('pl-PL')} /{' '}
              {metrics.totalTargetKcal.toLocaleString('pl-PL')} kcal
            </span>
          </div>

          {/* Progress Track with 100% Threshold Marker & Distinct Deficit / Surplus Segments */}
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, metrics.coveragePct)}
            aria-valuetext={`${metrics.coveragePct}% zapotrzebowania energetycznego (${
              metrics.isDeficit
                ? `niedobór ${metrics.absDiffKcal} kcal`
                : metrics.isSurplus
                  ? `nadmiar +${metrics.absDiffKcal} kcal`
                  : 'pełne pokrycie'
            })`}
            className="relative mt-3 h-7 w-full border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] overflow-hidden"
          >
            {/* Covered Base Portion (up to 100% target) */}
            {metrics.baseCoveredTrackPct > 0 && (
              <div
                className={`absolute inset-y-0 left-0 ${
                  metrics.isDeficit
                    ? metrics.coveragePct < 70
                      ? 'bg-[#DC2626]'
                      : 'bg-[#D97706]'
                    : 'bg-[#14B8A6]'
                } ${prefersReducedMotion ? '' : 'transition-all duration-300 ease-out'}`}
                style={{ width: `${metrics.baseCoveredTrackPct}%` }}
              />
            )}

            {/* Deficit Remaining Space Indicator (between covered % and 100% goal) */}
            {metrics.isDeficit && metrics.deficitTrackPct > 0 && (
              <div
                className="absolute inset-y-0 bg-[#DC2626]/12 dark:bg-[#F87171]/15"
                style={{
                  left: `${metrics.baseCoveredTrackPct}%`,
                  width: `${metrics.deficitTrackPct}%`,
                }}
              />
            )}

            {/* Surplus Portion (beyond 100% goal) */}
            {metrics.isSurplus && metrics.surplusTrackPct > 0 && (
              <div
                className={`absolute inset-y-0 bg-[#84CC16] ${
                  prefersReducedMotion ? '' : 'transition-all duration-300 ease-out'
                }`}
                style={{
                  left: `${metrics.targetMarkerTrackPct}%`,
                  width: `${metrics.surplusTrackPct}%`,
                }}
              />
            )}

            {/* 100% Target Threshold Vertical Hairline */}
            <div
              className="absolute inset-y-0 w-[2px] bg-[#242522] dark:bg-[#F1EEE5] z-10"
              style={{ left: `calc(${metrics.targetMarkerTrackPct}% - 1px)` }}
              aria-hidden="true"
            />
          </div>

          {/* Scale Legend & Markers beneath Progress Bar */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`inline-block h-2.5 w-2.5 shrink-0 ${
                    metrics.isDeficit
                      ? metrics.coveragePct < 70
                        ? 'bg-[#DC2626]'
                        : 'bg-[#D97706]'
                      : 'bg-[#14B8A6]'
                  }`}
                  aria-hidden="true"
                />
                <span>Pokryte z My Kit</span>
              </span>
              {metrics.isDeficit ? (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 border border-[#DC2626]/40 bg-[#DC2626]/15"
                    aria-hidden="true"
                  />
                  <span>
                    Brakująca energia (-{metrics.absDiffKcal.toLocaleString('pl-PL')} kcal)
                  </span>
                </span>
              ) : metrics.isSurplus ? (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 bg-[#84CC16]"
                    aria-hidden="true"
                  />
                  <span>
                    Rezerwa / Nadmiar (+{metrics.absDiffKcal.toLocaleString('pl-PL')} kcal)
                  </span>
                </span>
              ) : null}
            </div>

            <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
              Próg 100% = {metrics.totalTargetKcal.toLocaleString('pl-PL')} kcal (skala paska: 0–{metrics.trackMaxPct}%)
            </span>
          </div>
        </div>

        {/* Verdict Advisory Strip */}
        <div
          role="status"
          aria-live="polite"
          className={`mt-5 flex flex-col gap-2 border p-4 text-xs sm:flex-row sm:items-center sm:justify-between ${
            metrics.isDeficit
              ? 'border-[#DC2626]/35 dark:border-[#F87171]/35 bg-[#DC2626]/6 dark:bg-[#F87171]/10 text-[#242522] dark:text-[#F1EEE5]'
              : 'border-[#14B8A6]/40 dark:border-[#14B8A6]/40 bg-[#14B8A6]/8 dark:bg-[#14B8A6]/12 text-[#242522] dark:text-[#F1EEE5]'
          }`}
        >
          <div>
            {metrics.activeUnits === 0 ? (
              <span>
                <strong>Brak aktywnych pakietów w zestawie:</strong> ustaw ilość racji większą niż 0 w kalkulatorze wagi poniżej, aby przeliczyć pokrycie zapotrzebowania.
              </span>
            ) : metrics.isDeficit ? (
              <span>
                <strong>Niedobór {metrics.absDiffKcal.toLocaleString('pl-PL')} kcal:</strong>{' '}
                obecne racje nie pokryją całego zapotrzebowania ({formatDaysLabel(durationDays)}, poziom {activeLevel.label.toLowerCase()}). Aby wyrównać bilans, dodaj w zestawie np.{' '}
                <strong className="type-mono-spec">
                  +{metrics.neededLightPacks}× LIGHT 12H / VEGE
                </strong>{' '}
                lub{' '}
                <strong className="type-mono-spec">
                  +{metrics.neededCorePacks}× CORE 24H
                </strong>.
              </span>
            ) : metrics.isSurplus ? (
              <span>
                <strong>Zapas energetyczny zabezpieczony (+{metrics.absDiffKcal.toLocaleString('pl-PL')} kcal):</strong>{' '}
                zebrane racje pokrywają 100% zapotrzebowania na {formatDaysLabel(durationDays)} ({activeLevel.label.toLowerCase()} wysiłek) z bezpieczną rezerwą na nieprzewidziane warunki.
              </span>
            ) : (
              <span>
                <strong>Dokładne pokrycie zapotrzebowania (100%):</strong>{' '}
                energia zestawu idealnie odpowiada wyliczeniu dla {formatDaysLabel(durationDays)} i poziomu {activeLevel.label.toLowerCase()}.
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
