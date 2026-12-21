import { useMemo, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Backpack,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  Scale,
} from 'lucide-react';
import { computeRationNutrition, RationProduct } from '../data/rations';

export type PackLoadProfileId = 'fast-light' | 'trek' | 'expedition';

interface PackLoadProfile {
  id: PackLoadProfileId;
  label: string;
  limitKg: number;
  desc: string;
}

const PACK_LOAD_PROFILES: readonly PackLoadProfile[] = [
  {
    id: 'fast-light',
    label: 'Fast & Light',
    limitKg: 6,
    desc: 'Szybkie podejścia i biegi górskie · limit 6 kg',
  },
  {
    id: 'trek',
    label: 'Standard Trek',
    limitKg: 10,
    desc: 'Całodniowy marsz i biwak · limit 10 kg',
  },
  {
    id: 'expedition',
    label: 'Ekspedycja',
    limitKg: 15,
    desc: 'Wielodobowy trawers / zima · limit 15 kg',
  },
];

const GEAR_PRESETS_KG = [
  { label: 'Same racje (0 kg)', value: 0 },
  { label: 'Lekki (+4 kg)', value: 4 },
  { label: 'Standard (+7 kg)', value: 7 },
] as const;

interface KitWeightCalculatorProps {
  savedProducts: RationProduct[];
  quantities: Record<string, number>;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onResetCalculator: () => void;
  baseGearKg: number;
  onChangeBaseGearKg: (next: number) => void;
}

export function KitWeightCalculator({
  savedProducts,
  quantities,
  onUpdateQuantity,
  onResetCalculator,
  baseGearKg,
  onChangeBaseGearKg,
}: KitWeightCalculatorProps) {
  const prefersReducedMotion = useReducedMotion();
  const [profileId, setProfileId] = useState<PackLoadProfileId>('trek');

  const activeProfile = useMemo(
    () => PACK_LOAD_PROFILES.find((p) => p.id === profileId) ?? PACK_LOAD_PROFILES[1],
    [profileId]
  );

  const calculation = useMemo(() => {
    const breakdown = savedProducts.map((product) => {
      const qty = Math.max(0, quantities[product.id] ?? 1);
      const nut = computeRationNutrition(product);
      const unitGrossG = nut.grossWeightG;
      const unitNetG = nut.netFoodWeightG;
      const unitOverheadG = Math.max(0, unitGrossG - unitNetG);
      const totalGrossG = unitGrossG * qty;
      const totalNetG = unitNetG * qty;
      const totalOverheadG = unitOverheadG * qty;
      const totalKcal = nut.kcal * qty;
      const totalHours = product.durationHours * qty;
      const kcalPerKg = unitGrossG > 0 ? Math.round(nut.kcal / (unitGrossG / 1000)) : 0;

      return {
        product,
        qty,
        unitGrossG,
        totalGrossG,
        totalGrossKg: totalGrossG / 1000,
        totalNetG,
        totalOverheadG,
        totalKcal,
        totalHours,
        kcalPerKg,
      };
    });

    const rationsGrossG = breakdown.reduce((sum, item) => sum + item.totalGrossG, 0);
    const rationsNetG = breakdown.reduce((sum, item) => sum + item.totalNetG, 0);
    const rationsOverheadG = breakdown.reduce((sum, item) => sum + item.totalOverheadG, 0);
    const totalKcal = breakdown.reduce((sum, item) => sum + item.totalKcal, 0);
    const totalHours = breakdown.reduce((sum, item) => sum + item.totalHours, 0);
    const totalUnits = breakdown.reduce((sum, item) => sum + item.qty, 0);

    const rationsGrossKg = rationsGrossG / 1000;
    const rationsNetKg = rationsNetG / 1000;
    const rationsOverheadKg = rationsOverheadG / 1000;
    const totalPackKg = rationsGrossKg + baseGearKg;

    const limitKg = activeProfile.limitKg;
    const rawPct = limitKg > 0 ? (totalPackKg / limitKg) * 100 : 0;
    const loadPct = Math.round(rawPct);
    const clampedFraction = Math.max(0, Math.min(1, rawPct / 100));

    const rationsShareOfPackPct =
      totalPackKg > 0 ? Math.round((rationsGrossKg / totalPackKg) * 100) : 0;
    const netShareOfPackPct =
      totalPackKg > 0 ? Math.round((rationsNetKg / totalPackKg) * 100) : 0;
    const overheadShareOfPackPct =
      totalPackKg > 0 ? Math.round((rationsOverheadKg / totalPackKg) * 100) : 0;
    const gearShareOfPackPct =
      totalPackKg > 0 ? Math.max(0, 100 - netShareOfPackPct - overheadShareOfPackPct) : 0;

    const kcalPerKgRations =
      rationsGrossKg > 0 ? Math.round(totalKcal / rationsGrossKg) : 0;
    const gramsPer100Kcal =
      totalKcal > 0 ? Math.round((rationsGrossG / totalKcal) * 100) : 0;

    const remainingKg = Math.max(0, limitKg - totalPackKg);
    const overweightKg = Math.max(0, totalPackKg - limitKg);
    const isOverLimit = totalPackKg > limitKg;

    let zone: {
      label: string;
      statusText: string;
      accentColor: string;
      badgeTextColor: string;
      advice: string;
      isWarning: boolean;
    };

    if (totalUnits === 0) {
      zone = {
        label: 'Brak aktywnych pakietów',
        statusText: 'Zwiększ liczbę pakietów powyżej 0, aby policzyć obciążenie',
        accentColor: '#77776F',
        badgeTextColor: 'text-[#77776F] dark:text-[#A3A39B]',
        advice: 'Dodaj minimum jeden pakiet z listy zapisanych racji, aby zasymulować masę ekwipunku.',
        isWarning: false,
      };
    } else if (isOverLimit) {
      zone = {
        label: 'Przeciążenie limitu',
        statusText: `Przekroczono limit ${limitKg} kg o +${overweightKg.toFixed(2)} kg`,
        accentColor: '#DC2626',
        badgeTextColor: 'text-[#DC2626]',
        advice: `Łączna masa przekracza próg dla profilu ${activeProfile.label}. Zredukuj liczbę cięższych pakietów lub zamień część na lekką rację LIGHT 12H / VEGE.`,
        isWarning: true,
      };
    } else if (rawPct >= 80) {
      zone = {
        label: 'Wysokie obciążenie',
        statusText: `Blisko górnego limitu (${loadPct}% z ${limitKg} kg)`,
        accentColor: '#D97706',
        badgeTextColor: 'text-[#B45309] dark:text-[#F59E0B]',
        advice: `Zostało ${remainingKg.toFixed(2)} kg rezerwy. Dobry balans przy dużym wydatku kalorycznym, lecz pilnuj wagi wody i odzieży.`,
        isWarning: true,
      };
    } else if (rawPct >= 45) {
      zone = {
        label: 'Optymalny balans',
        statusText: `Bezpieczna strefa marszowa (${loadPct}% z ${limitKg} kg)`,
        accentColor: '#84CC16',
        badgeTextColor: 'text-[#4D7C0F] dark:text-[#84CC16]',
        advice: `Racje żywnościowe stanowią ${rationsShareOfPackPct}% masy całkowitej przy wysokiej wydajności ${kcalPerKgRations.toLocaleString('pl-PL')} kcal/kg.`,
        isWarning: false,
      };
    } else {
      zone = {
        label: 'Lekkie obciążenie',
        statusText: `Wysoka mobilność (${loadPct}% z ${limitKg} kg)`,
        accentColor: '#14B8A6',
        badgeTextColor: 'text-[#0F766E] dark:text-[#14B8A6]',
        advice: `Niewielki wpływ na wagę plecaka — masz jeszcze ${remainingKg.toFixed(2)} kg zapasu na wodę lub warstwę docieplającą.`,
        isWarning: false,
      };
    }

    const loadLevel =
      totalUnits === 0 || totalPackKg <= 0
        ? 0
        : isOverLimit
          ? 5
          : rawPct >= 75
            ? 4
            : rawPct >= 50
              ? 3
              : rawPct >= 25
                ? 2
                : 1;

    const loadLevelDescriptions: Record<number, string> = {
      0: 'Plecak pusty (0 / 5)',
      1: 'Poziom 1 / 5 · Bardzo lekki (do 25% limitu)',
      2: 'Poziom 2 / 5 · Lekki marsz (25–50% limitu)',
      3: 'Poziom 3 / 5 · Zrównoważony (50–75% limitu)',
      4: 'Poziom 4 / 5 · Wysoki ładunek (75–100% limitu)',
      5: 'Poziom 5 / 5 · Przeciążenie (> 100% limitu)',
    };

    return {
      breakdown,
      rationsGrossG,
      rationsGrossKg,
      rationsNetG,
      rationsNetKg,
      rationsOverheadG,
      rationsOverheadKg,
      totalPackKg,
      totalKcal,
      totalHours,
      totalUnits,
      limitKg,
      loadPct,
      loadLevel,
      loadLevelText: loadLevelDescriptions[loadLevel],
      clampedFraction,
      rationsShareOfPackPct,
      netShareOfPackPct,
      overheadShareOfPackPct,
      gearShareOfPackPct,
      kcalPerKgRations,
      gramsPer100Kcal,
      remainingKg,
      overweightKg,
      isOverLimit,
      zone,
    };
  }, [savedProducts, quantities, baseGearKg, activeProfile]);

  // SVG Semi-Circular Gauge Geometry
  const CX = 140;
  const CY = 134;
  const RADIUS = 104;
  const ARC_LEN = Math.PI * RADIUS;
  const activeDashOffset = ARC_LEN * (1 - calculation.clampedFraction);
  const needleAngleRad = Math.PI * (1 - calculation.clampedFraction);
  const pointerX = CX + RADIUS * Math.cos(needleAngleRad);
  const pointerY = CY - RADIUS * Math.sin(needleAngleRad);

  // Also show rations-only portion inside the arc when baseGearKg > 0
  const rationsOnlyFraction =
    calculation.limitKg > 0
      ? Math.max(0, Math.min(calculation.clampedFraction, calculation.rationsGrossKg / calculation.limitKg))
      : 0;
  const rationsDashOffset = ARC_LEN * (1 - rationsOnlyFraction);

  const hasCustomOverrides =
    baseGearKg > 0 || savedProducts.some((p) => (quantities[p.id] ?? 1) !== 1);

  return (
    <section
      aria-label="Kalkulator całkowitej wagi plecaka i wskaźnik obciążenia"
      className="mt-8 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
    >
      {/* Calculator Header */}
      <div className="flex flex-col gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Total Pack Weight Calculator · Wskaźnik obciążenia</span>
          </div>
          <h2 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
            Wpływ wybranych racji na wagę plecaka
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasCustomOverrides && (
            <button
              type="button"
              onClick={onResetCalculator}
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Resetuj (1×)
            </button>
          )}
          <div
            role="group"
            aria-label="Profil limitu obciążenia"
            className="inline-flex flex-wrap border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/50 dark:bg-[#171816] p-0.5"
          >
            {PACK_LOAD_PROFILES.map((profile) => {
              const isActive = profile.id === profileId;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => setProfileId(profile.id)}
                  aria-pressed={isActive}
                  className={`min-h-[34px] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                  }`}
                >
                  {profile.label} (<span className="type-mono-spec">{profile.limitKg}kg</span>)
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split: Left Radial Gauge + Telemetry | Right Controls & Ration Quantities */}
      <div className="grid grid-cols-1 divide-y divide-[#242522]/12 dark:divide-[#F1EEE5]/12 lg:grid-cols-12 lg:divide-y-0 lg:divide-x">
        {/* LEFT COLUMN: Visual Gauge + Composition Split + Impact Banner */}
        <div className="p-5 sm:p-6 lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
              <span className="font-medium text-[#77776F] dark:text-[#A3A39B]">
                {activeProfile.desc}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${calculation.zone.badgeTextColor}`}
              >
                {calculation.zone.isWarning ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{calculation.zone.label}</span>
              </span>
            </div>

            {/* Precision Semi-Circular Visual Gauge */}
            <div className="mt-4 flex flex-col items-center border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5]/45 dark:bg-[#171816]/70 px-4 pt-5 pb-4">
              <div className="w-full max-w-[300px]">
                <svg
                  viewBox="0 0 280 164"
                  className="w-full h-auto overflow-visible"
                  role="img"
                  aria-label={`Wskaźnik wagi plecaka: ${calculation.totalPackKg.toFixed(2)} kg z limitu ${calculation.limitKg} kg (${calculation.loadPct}%)`}
                >
                  {/* Threshold zone markers on outer rim (0–45% optimal, 45–80% trek, 80–100% heavy) */}
                  <path
                    d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    strokeLinecap="butt"
                    className="text-[#242522]/10 dark:text-[#F1EEE5]/12"
                  />

                  {/* Active Total Pack Weight Arc */}
                  <path
                    d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`}
                    fill="none"
                    stroke={
                      baseGearKg > 0
                        ? calculation.isOverLimit
                          ? '#DC2626'
                          : '#77776F'
                        : calculation.zone.accentColor
                    }
                    strokeOpacity={baseGearKg > 0 && !calculation.isOverLimit ? 0.45 : 1}
                    strokeWidth="16"
                    strokeLinecap="butt"
                    strokeDasharray={ARC_LEN}
                    strokeDashoffset={activeDashOffset}
                    style={{
                      transition: prefersReducedMotion
                        ? 'none'
                        : 'stroke-dashoffset 320ms cubic-bezier(0.16, 1, 0.3, 1), stroke 200ms ease',
                    }}
                  />

                  {/* Rations-only Inner/Overlay Arc when Base Gear is also added */}
                  {baseGearKg > 0 && (
                    <path
                      d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`}
                      fill="none"
                      stroke={calculation.zone.accentColor}
                      strokeWidth="16"
                      strokeLinecap="butt"
                      strokeDasharray={ARC_LEN}
                      strokeDashoffset={rationsDashOffset}
                      style={{
                        transition: prefersReducedMotion
                          ? 'none'
                          : 'stroke-dashoffset 320ms cubic-bezier(0.16, 1, 0.3, 1), stroke 200ms ease',
                      }}
                    />
                  )}

                  {/* Quarter Scale Ticks & Labels */}
                  {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
                    const angle = Math.PI * (1 - fraction);
                    const innerR = RADIUS - 12;
                    const outerR = RADIUS + 12;
                    const labelR = RADIUS + 23;
                    const x1 = CX + innerR * Math.cos(angle);
                    const y1 = CY - innerR * Math.sin(angle);
                    const x2 = CX + outerR * Math.cos(angle);
                    const y2 = CY - outerR * Math.sin(angle);
                    const lx = CX + labelR * Math.cos(angle);
                    const ly = CY - labelR * Math.sin(angle);
                    const valKg = (calculation.limitKg * fraction).toFixed(
                      Number.isInteger(calculation.limitKg * fraction) ? 0 : 1
                    );

                    return (
                      <g key={fraction}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="currentColor"
                          strokeWidth="1.25"
                          className="text-[#242522]/35 dark:text-[#F1EEE5]/35"
                        />
                        <text
                          x={lx}
                          y={ly + 3}
                          textAnchor="middle"
                          className="fill-[#77776F] dark:fill-[#A3A39B] text-[9px] font-mono tabular-nums"
                        >
                          {valKg}kg
                        </text>
                      </g>
                    );
                  })}

                  {/* Active Needle Marker */}
                  {calculation.totalPackKg > 0 && (
                    <g
                      style={{
                        transition: prefersReducedMotion
                          ? 'none'
                          : 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                    >
                      <circle
                        cx={pointerX}
                        cy={pointerY}
                        r="5.5"
                        fill={calculation.zone.accentColor}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    </g>
                  )}

                  {/* Center Numeric Readout */}
                  <text
                    x={CX}
                    y={CY - 28}
                    textAnchor="middle"
                    className="fill-[#77776F] dark:fill-[#A3A39B] text-[10px] font-semibold uppercase tracking-[0.14em]"
                  >
                    ŁĄCZNA WAGA
                  </text>
                  <text
                    x={CX}
                    y={CY + 4}
                    textAnchor="middle"
                    className="fill-[#242522] dark:fill-[#F1EEE5] text-[30px] font-semibold font-mono tabular-nums"
                  >
                    {calculation.totalPackKg.toFixed(2)} kg
                  </text>
                  <text
                    x={CX}
                    y={CY + 24}
                    textAnchor="middle"
                    className="fill-[#77776F] dark:fill-[#A3A39B] text-[11px] font-mono tabular-nums"
                  >
                    {calculation.loadPct}% limitu ({calculation.limitKg} kg)
                  </text>
                </svg>
              </div>

              {/* Legend beneath dial */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5"
                    style={{ backgroundColor: calculation.zone.accentColor }}
                    aria-hidden="true"
                  />
                  Racje MILVITA:{' '}
                  <strong className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                    {calculation.rationsGrossKg.toFixed(2)} kg
                  </strong>
                </span>
                {baseGearKg > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 bg-[#77776F]/55"
                      aria-hidden="true"
                    />
                    Ekwipunek bazowy:{' '}
                    <strong className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                      {baseGearKg.toFixed(1)} kg
                    </strong>
                  </span>
                )}
              </div>

              {/* Dynamic Backpack Load Level Icons (1–5) */}
              <div
                className="mt-4 w-full border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3.5"
                role="img"
                aria-label={`Wizualna skala obciążenia plecaka: ${calculation.loadLevelText}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
                  <span className="text-[#77776F] dark:text-[#A3A39B]">
                    Odczuwalne obciążenie
                  </span>
                  <span className={`type-mono-spec ${calculation.zone.badgeTextColor}`}>
                    {calculation.loadLevelText}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-5 gap-1 sm:gap-1.5">
                  {[
                    { level: 1, title: 'Ultra lekki', mobileTitle: 'Ultra' },
                    { level: 2, title: 'Lekki', mobileTitle: 'Lekki' },
                    { level: 3, title: 'Średni', mobileTitle: 'Średni' },
                    { level: 4, title: 'Ciężki', mobileTitle: 'Ciężki' },
                    { level: 5, title: 'Maks.', mobileTitle: 'Maks.' },
                  ].map((slot) => {
                    const isFilled = slot.level <= calculation.loadLevel;
                    const isCurrentPeak = slot.level === calculation.loadLevel;
                    return (
                      <div
                        key={slot.level}
                        title={slot.title}
                        className={`flex flex-col items-center justify-center border py-2 px-0.5 sm:px-1 transition-colors duration-200 ${
                          isFilled
                            ? 'border-[#242522]/30 dark:border-[#F1EEE5]/35 bg-[#FFFFFF] dark:bg-[#1F211E]'
                            : 'border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-transparent opacity-45'
                        }`}
                        style={
                          isCurrentPeak
                            ? { borderColor: calculation.zone.accentColor }
                            : undefined
                        }
                      >
                        <Backpack
                          className="h-4 w-4 sm:h-5 sm:w-5 transition-transform duration-200"
                          style={{
                            color: isFilled ? calculation.zone.accentColor : undefined,
                            transform:
                              isCurrentPeak && !prefersReducedMotion
                                ? 'scale(1.12)'
                                : 'scale(1)',
                          }}
                          strokeWidth={isFilled ? 2.2 : 1.5}
                          aria-hidden="true"
                        />
                        <span className="type-mono-spec mt-1 text-center text-[8px] sm:text-[9px] leading-tight text-[#77776F] dark:text-[#A3A39B]">
                          <span className="sm:hidden">{slot.mobileTitle}</span>
                          <span className="hidden sm:inline">{slot.title}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Stacked Composition Breakdown Bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                <span className="font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5]">
                  Struktura ciężaru plecaka
                </span>
                <span className="type-mono-spec">
                  Racje = {calculation.rationsShareOfPackPct}% całości
                </span>
              </div>
              <div className="mt-1.5 flex h-3 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                {calculation.netShareOfPackPct > 0 && (
                  <div
                    style={{ width: `${calculation.netShareOfPackPct}%` }}
                    className="h-full bg-[#14B8A6] transition-all duration-300"
                    title={`Żywność netto: ${calculation.rationsNetKg.toFixed(2)} kg`}
                  />
                )}
                {calculation.overheadShareOfPackPct > 0 && (
                  <div
                    style={{ width: `${calculation.overheadShareOfPackPct}%` }}
                    className="h-full bg-[#242522]/70 dark:bg-[#F1EEE5]/70 transition-all duration-300"
                    title={`Opakowanie i akcesoria: ${calculation.rationsOverheadKg.toFixed(2)} kg`}
                  />
                )}
                {calculation.gearShareOfPackPct > 0 && (
                  <div
                    style={{ width: `${calculation.gearShareOfPackPct}%` }}
                    className="h-full bg-[#77776F]/45 transition-all duration-300"
                    title={`Ekwipunek bazowy: ${baseGearKg.toFixed(1)} kg`}
                  />
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
                <div className="flex items-center gap-1.5 text-[#77776F] dark:text-[#A3A39B]">
                  <span className="h-2 w-2 shrink-0 bg-[#14B8A6]" aria-hidden="true" />
                  <span>
                    Żywność:{' '}
                    <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                      {calculation.rationsNetKg.toFixed(2)} kg
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[#77776F] dark:text-[#A3A39B]">
                  <span
                    className="h-2 w-2 shrink-0 bg-[#242522]/70 dark:bg-[#F1EEE5]/70"
                    aria-hidden="true"
                  />
                  <span>
                    Opak./FRH:{' '}
                    <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                      {calculation.rationsOverheadG} g
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[#77776F] dark:text-[#A3A39B]">
                  <span className="h-2 w-2 shrink-0 bg-[#77776F]/45" aria-hidden="true" />
                  <span>
                    Plecak:{' '}
                    <span className="type-mono-spec text-[#242522] dark:text-[#F1EEE5]">
                      {baseGearKg.toFixed(1)} kg
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Load Impact Advisory Box */}
          <div className="mt-5 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/45 dark:bg-[#171816]/60 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {calculation.zone.statusText}
              </span>
              <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                {calculation.isOverLimit
                  ? `+${calculation.overweightKg.toFixed(2)} kg`
                  : `Zapas ${calculation.remainingKg.toFixed(2)} kg`}
              </span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
              {calculation.zone.advice}
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Quantity Steppers, Base Gear Weight & Efficiency Metrics */}
        <div className="p-5 sm:p-6 lg:col-span-6 flex flex-col justify-between space-y-5">
          {/* Efficiency Telemetry Row */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-px border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#242522]/12 dark:bg-[#F1EEE5]/12">
            <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
              <dt className="text-[10px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                Gęstość racji
              </dt>
              <dd className="type-mono-spec mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {calculation.kcalPerKgRations.toLocaleString('pl-PL')}{' '}
                <span className="text-[11px] font-normal text-[#77776F] dark:text-[#A3A39B]">
                  kcal/kg
                </span>
              </dd>
            </div>
            <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
              <dt className="text-[10px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                Masa na 100 kcal
              </dt>
              <dd className="type-mono-spec mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {calculation.gramsPer100Kcal}{' '}
                <span className="text-[11px] font-normal text-[#77776F] dark:text-[#A3A39B]">
                  g
                </span>
              </dd>
            </div>
            <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
              <dt className="text-[10px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                Pakiety / Czas
              </dt>
              <dd className="type-mono-spec mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {calculation.totalUnits} szt. · {calculation.totalHours}h
              </dd>
            </div>
          </dl>

          {/* Per-Ration Weight Share List with Steppers */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
              <span>Udział poszczególnych racji w wadze</span>
              <span className="type-mono-spec text-[#77776F] dark:text-[#A3A39B]">
                Ilość pakietów
              </span>
            </div>

            <div className="mt-2.5 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border border-[#242522]/12 dark:border-[#F1EEE5]/12">
              {calculation.breakdown.map((entry) => {
                const shareOfRationsPct =
                  calculation.rationsGrossG > 0
                    ? Math.round((entry.totalGrossG / calculation.rationsGrossG) * 100)
                    : 0;
                return (
                  <div
                    key={entry.product.id}
                    className={`p-3 transition-opacity ${
                      entry.qty === 0 ? 'opacity-50' : 'opacity-100'
                    }`}
                  >
                    <div className="flex flex-col gap-2 min-[400px]:flex-row min-[400px]:items-center min-[400px]:justify-between min-[400px]:gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0"
                            style={{ backgroundColor: entry.product.accentColor }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-[#242522] dark:text-[#F1EEE5] truncate">
                            {entry.product.name}
                          </span>
                        </div>
                        <div className="type-mono-spec mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                          {entry.totalGrossKg.toFixed(2)} kg brutto ·{' '}
                          {entry.totalKcal.toLocaleString('pl-PL')} kcal ·{' '}
                          {entry.kcalPerKg.toLocaleString('pl-PL')} kcal/kg
                        </div>
                      </div>

                      {/* Quantity Stepper */}
                      <div
                        className="inline-flex items-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/45 dark:bg-[#171816] shrink-0"
                        aria-label={`Ilość ${entry.product.name} w kalkulatorze`}
                      >
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(entry.product.id, -1)}
                          disabled={entry.qty <= 0}
                          aria-label={`Zmniejsz ilość ${entry.product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 disabled:opacity-30 transition-colors"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="type-mono-spec w-8 text-center text-xs font-semibold text-[#242522] dark:text-[#F1EEE5]">
                          {entry.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(entry.product.id, 1)}
                          disabled={entry.qty >= 12}
                          aria-label={`Zwiększ ilość ${entry.product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#242522] dark:text-[#F1EEE5] hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 disabled:opacity-30 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Visual weight share bar */}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${shareOfRationsPct}%`,
                            backgroundColor: entry.product.accentColor,
                          }}
                        />
                      </div>
                      <span className="type-mono-spec w-10 text-right text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                        {shareOfRationsPct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Optional Base Pack / Gear Weight Simulator */}
          <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/40 dark:bg-[#171816]/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="my-kit-base-gear-slider"
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]"
              >
                <Backpack className="h-3.5 w-3.5 text-[#77776F] dark:text-[#A3A39B]" aria-hidden="true" />
                <span>Masa bazowa ekwipunku (sprzęt i woda)</span>
              </label>
              <span className="type-mono-spec text-xs font-semibold text-[#242522] dark:text-[#F1EEE5]">
                +{baseGearKg.toFixed(1)} kg
              </span>
            </div>

            <input
              id="my-kit-base-gear-slider"
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={baseGearKg}
              onChange={(e) => onChangeBaseGearKg(Number(e.target.value))}
              className="mt-3 w-full accent-[#242522] dark:accent-[#F1EEE5] cursor-pointer"
            />

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {GEAR_PRESETS_KG.map((preset) => {
                const isSelected = Math.abs(baseGearKg - preset.value) < 0.01;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onChangeBaseGearKg(preset.value)}
                    aria-pressed={isSelected}
                    className={`min-h-[32px] border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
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
      </div>
    </section>
  );
}
