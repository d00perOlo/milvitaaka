import {
  ComputedNutrition,
  computeRationNutrition,
  RationProduct,
} from '../data/rations';

export type NutritionServingScope = 'package' | 'per100g' | 'portion';

export const MISSING_DATA_LABEL = 'brak danych';

export interface ServingScopeMeta {
  id: NutritionServingScope;
  shortLabel: string;
  label: string;
  description: string;
}

export const NUTRITION_SERVING_SCOPES: readonly ServingScopeMeta[] = [
  {
    id: 'package',
    shortLabel: 'Całe opakowanie',
    label: 'Całe opakowanie',
    description: 'Suma wszystkich komponentów jadalnych w całym zestawie.',
  },
  {
    id: 'portion',
    shortLabel: 'Na porcję',
    label: 'Na 1 porcję',
    description: 'Wartość dla jednej porcji (suma pakietu podzielona przez liczbę porcji).',
  },
  {
    id: 'per100g',
    shortLabel: 'Na 100 g',
    label: 'Na 100 g produktu',
    description: 'Gęstość odżywcza w przeliczeniu na 100 g masy żywności netto.',
  },
] as const;

export interface ScaledNutritionMetrics {
  scope: NutritionServingScope;
  scopeLabel: string;
  factorValid: boolean;
  kcal: number | null;
  kj: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  proteinKcal: number | null;
  carbsKcal: number | null;
  fatKcal: number | null;
  proteinPct: number | null;
  carbsPct: number | null;
  fatPct: number | null;
  totalMacroG: number | null;
  proteinMassPct: number | null;
  carbsMassPct: number | null;
  fatMassPct: number | null;
  referenceMassG: number | null;
  energyDensityKcalPer100g: number | null;
  grossEnergyDensityKcalPer100g: number | null;
  netFoodWeightG: number | null;
  grossWeightG: number | null;
  packagingWeightG: number | null;
  portionsCount: number | null;
  mealsCount: number | null;
  portionWeightG: number | null;
  durationHours: number | null;
}

function isPositiveFinite(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

function isNonNegativeFinite(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function formatNutrientNumber(
  value: number | null | undefined,
  maxDecimals = 1
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return MISSING_DATA_LABEL;
  }
  return new Intl.NumberFormat('pl-PL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatMetricWithUnit(
  value: number | null | undefined,
  unit: string,
  maxDecimals = 1
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return MISSING_DATA_LABEL;
  }
  return `${formatNutrientNumber(value, maxDecimals)} ${unit}`;
}

export function formatWeightSummary(grams: number | null | undefined): string {
  if (!isPositiveFinite(grams)) {
    return MISSING_DATA_LABEL;
  }
  if (grams >= 1000) {
    const kg = roundToDecimals(grams / 1000, 2);
    return `${formatNutrientNumber(grams, 0)} g (${new Intl.NumberFormat('pl-PL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(kg)} kg)`;
  }
  return `${formatNutrientNumber(grams, 1)} g`;
}

export function computeScaledNutrition(
  product: RationProduct,
  computedNutrition?: ComputedNutrition,
  scope: NutritionServingScope = 'package'
): ScaledNutritionMetrics {
  const base = computedNutrition ?? computeRationNutrition(product);

  const hasNetWeight = isPositiveFinite(base.netFoodWeightG);
  const hasGrossWeight = isPositiveFinite(base.grossWeightG);
  const hasPortions = isPositiveFinite(product.portionsCount);
  const hasMeals = isPositiveFinite(product.mealsCount);
  const hasDuration = isPositiveFinite(product.durationHours);
  const hasPackaging = isNonNegativeFinite(product.packagingWeightG);
  const hasComponents = Array.isArray(product.components) && product.components.length > 0;

  const hasEnergy = isPositiveFinite(base.kcal);
  const hasMacros =
    hasComponents &&
    (isPositiveFinite(base.proteinG) ||
      isPositiveFinite(base.carbsG) ||
      isPositiveFinite(base.fatG));

  let factor = 1;
  let factorValid = true;
  let scopeLabel = 'Całe opakowanie';

  if (scope === 'per100g') {
    factorValid = hasNetWeight;
    factor = hasNetWeight ? 100 / base.netFoodWeightG : 0;
    scopeLabel = 'Na 100 g';
  } else if (scope === 'portion') {
    factorValid = hasPortions;
    factor = hasPortions ? 1 / product.portionsCount : 0;
    scopeLabel = 'Na 1 porcję';
  }

  const decimals = scope === 'package' ? 0 : 1;

  const scaleVal = (raw: number, available: boolean): number | null => {
    if (!factorValid || !available || !isNonNegativeFinite(raw)) {
      return null;
    }
    return roundToDecimals(raw * factor, decimals);
  };

  const kcal = scaleVal(base.kcal, hasEnergy);
  const kj = scaleVal(base.kj, hasEnergy);
  const proteinG = scaleVal(base.proteinG, hasMacros);
  const carbsG = scaleVal(base.carbsG, hasMacros);
  const fatG = scaleVal(base.fatG, hasMacros);
  const fiberG = scaleVal(base.fiberG, hasMacros);

  const proteinKcal =
    proteinG !== null ? roundToDecimals(proteinG * 4, decimals) : null;
  const carbsKcal =
    carbsG !== null ? roundToDecimals(carbsG * 4, decimals) : null;
  const fatKcal =
    fatG !== null ? roundToDecimals(fatG * 9, decimals) : null;

  const totalMacroG =
    proteinG !== null && carbsG !== null && fatG !== null
      ? roundToDecimals(proteinG + carbsG + fatG, decimals)
      : null;

  const proteinPct = factorValid && hasEnergy ? base.proteinPct : null;
  const carbsPct = factorValid && hasEnergy ? base.carbsPct : null;
  const fatPct = factorValid && hasEnergy ? base.fatPct : null;

  const safeTotalMacroG = totalMacroG !== null && totalMacroG > 0 ? totalMacroG : null;
  const proteinMassPct =
    safeTotalMacroG !== null && proteinG !== null
      ? Math.round((proteinG / safeTotalMacroG) * 100)
      : null;
  const carbsMassPct =
    safeTotalMacroG !== null && carbsG !== null
      ? Math.round((carbsG / safeTotalMacroG) * 100)
      : null;
  const fatMassPct =
    proteinMassPct !== null && carbsMassPct !== null
      ? Math.max(0, 100 - proteinMassPct - carbsMassPct)
      : null;

  const referenceMassG =
    !factorValid || !hasNetWeight
      ? null
      : scope === 'per100g'
        ? 100
        : scope === 'portion'
          ? roundToDecimals(base.netFoodWeightG / product.portionsCount, 1)
          : base.netFoodWeightG;

  const energyDensityKcalPer100g =
    hasNetWeight && hasEnergy
      ? roundToDecimals((base.kcal / base.netFoodWeightG) * 100, 1)
      : null;

  const grossEnergyDensityKcalPer100g =
    hasGrossWeight && hasEnergy
      ? roundToDecimals((base.kcal / base.grossWeightG) * 100, 1)
      : null;

  const portionWeightG =
    hasNetWeight && hasPortions
      ? roundToDecimals(base.netFoodWeightG / product.portionsCount, 1)
      : null;

  return {
    scope,
    scopeLabel,
    factorValid,
    kcal,
    kj,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    proteinKcal,
    carbsKcal,
    fatKcal,
    proteinPct,
    carbsPct,
    fatPct,
    totalMacroG,
    proteinMassPct,
    carbsMassPct,
    fatMassPct,
    referenceMassG,
    energyDensityKcalPer100g,
    grossEnergyDensityKcalPer100g,
    netFoodWeightG: hasNetWeight ? base.netFoodWeightG : null,
    grossWeightG: hasGrossWeight ? base.grossWeightG : null,
    packagingWeightG: hasPackaging ? product.packagingWeightG : null,
    portionsCount: hasPortions ? product.portionsCount : null,
    mealsCount: hasMeals ? product.mealsCount : null,
    portionWeightG,
    durationHours: hasDuration ? product.durationHours : null,
  };
}
