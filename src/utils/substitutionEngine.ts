import {
  AllergenCode,
  computeRationNutrition,
  ComputedNutrition,
  RATION_PRODUCTS,
  RationDietaryType,
  RationProduct,
} from '../data/rations';

export const ALLERGEN_LABELS: Record<AllergenCode, string> = {
  gluten: 'Gluten',
  orzechy: 'Orzechy',
  soja: 'Soja',
  mleko: 'Mleko / laktoza',
  ryby: 'Ryby',
};

export type SubstitutionExclusionReason =
  | 'same-product'
  | 'already-in-cart'
  | 'already-substituted'
  | 'out-of-stock'
  | 'insufficient-stock'
  | 'missing-nutrition'
  | 'incompatible-category'
  | 'incompatible-meal-use'
  | 'incompatible-diet'
  | 'incompatible-allergens'
  | 'lower-or-equal-energy-density';

export interface CandidateRejection {
  productId: string;
  productName: string;
  reason: SubstitutionExclusionReason;
  detail: string;
}

export interface SubstitutionCandidate {
  product: RationProduct;
  nutrition: ComputedNutrition;
  energyDensityPer100g: number;
  energyDensityImprovementPct: number;
  totalCalories: number;
  netWeightG: number;
  pricePln: number;
  score: number;
  compatibilityNotes: string[];
}

export interface SubstitutionAnalysis {
  originalProduct: RationProduct;
  originalNutrition: ComputedNutrition | null;
  originalEnergyDensityPer100g: number | null;
  requestedQuantity: number;
  availableStock: number;
  status: 'available' | 'out-of-stock' | 'insufficient-stock';
  isAvailable: boolean;
  recommendation: SubstitutionCandidate | null;
  candidates: SubstitutionCandidate[];
  rejections: CandidateRejection[];
  noAlternativeMessage: string | null;
}

export interface SubstitutionEngineOptions {
  catalog?: RationProduct[];
  cartProductIds?: string[];
  alreadySubstitutedProductIds?: string[];
  excludedAllergens?: AllergenCode[];
  dietaryPreference?: RationDietaryType | 'all';
}

export interface CartSubstitutionItem {
  product: RationProduct;
  quantity: number;
}

/**
 * Validates that a RationProduct contains complete, non-empty, finite nutritional data
 * derived from food components rather than fabricated fallbacks.
 */
export function hasValidNutritionalData(product: RationProduct): boolean {
  if (!product || !Array.isArray(product.components) || product.components.length === 0) {
    return false;
  }

  const foodComponents = product.components.filter((c) => c.category !== 'Akcesorium');
  if (foodComponents.length === 0) {
    return false;
  }

  for (const comp of foodComponents) {
    if (
      !Number.isFinite(comp.weightG) ||
      comp.weightG <= 0 ||
      !Number.isFinite(comp.proteinG) ||
      comp.proteinG < 0 ||
      !Number.isFinite(comp.carbsG) ||
      comp.carbsG < 0 ||
      !Number.isFinite(comp.fatG) ||
      comp.fatG < 0
    ) {
      return false;
    }
  }

  const nutrition = computeRationNutrition(product);
  if (
    !Number.isFinite(nutrition.kcal) ||
    nutrition.kcal <= 0 ||
    !Number.isFinite(nutrition.netFoodWeightG) ||
    nutrition.netFoodWeightG <= 0
  ) {
    return false;
  }

  return true;
}

/**
 * Computes energy density strictly in kcal per 100 g of net edible ration weight.
 * Returns null when nutritional data is missing or invalid.
 */
export function calculateEnergyDensityPer100g(product: RationProduct): number | null {
  if (!hasValidNutritionalData(product)) {
    return null;
  }
  const nutrition = computeRationNutrition(product);
  const rawDensity = (nutrition.kcal / nutrition.netFoodWeightG) * 100;
  if (!Number.isFinite(rawDensity) || rawDensity <= 0) {
    return null;
  }
  return Math.round(rawDensity * 10) / 10;
}

export function isProductAvailableForQuantity(
  product: RationProduct,
  requestedQuantity: number
): { isAvailable: boolean; status: 'available' | 'out-of-stock' | 'insufficient-stock' } {
  const safeStock = Number.isFinite(product.stockQuantity) ? Math.max(0, product.stockQuantity) : 0;
  const safeRequested = Math.max(1, requestedQuantity);
  if (safeStock <= 0) {
    return { isAvailable: false, status: 'out-of-stock' };
  }
  if (safeRequested > safeStock) {
    return { isAvailable: false, status: 'insufficient-stock' };
  }
  return { isAvailable: true, status: 'available' };
}

export function isCategoryCompatible(
  original: RationProduct,
  candidate: RationProduct
): boolean {
  if (candidate.category === original.category) {
    return true;
  }
  const originalCompatible = original.compatibleCategories ?? [original.category];
  const candidateCompatible = candidate.compatibleCategories ?? [candidate.category];
  return (
    originalCompatible.includes(candidate.category) &&
    candidateCompatible.includes(original.category)
  );
}

export function isMealAndIntendedUseCompatible(
  original: RationProduct,
  candidate: RationProduct
): boolean {
  const originalUses = original.compatibleIntendedUses ?? [original.intendedUse];
  const candidateUses = candidate.compatibleIntendedUses ?? [candidate.intendedUse];

  const mutuallyCompatibleUse =
    originalUses.includes(candidate.intendedUse) && candidateUses.includes(original.intendedUse);

  if (!mutuallyCompatibleUse) {
    return false;
  }

  // Ensure both products serve meal-based rations (contain at least one main dish component)
  const originalHasMainDish = original.components.some((c) => c.category === 'Danie główne');
  const candidateHasMainDish = candidate.components.some((c) => c.category === 'Danie główne');
  return originalHasMainDish === candidateHasMainDish;
}

export function isDietaryCompatible(
  original: RationProduct,
  candidate: RationProduct,
  dietaryPreference: RationDietaryType | 'all' = 'all'
): boolean {
  // If user or original ration requires plant-based, never suggest meat-based options
  if (original.dietaryType === 'plant-based' || dietaryPreference === 'plant-based') {
    return candidate.dietaryType === 'plant-based';
  }
  // If user explicitly filtered to meat-based, respect it; otherwise omnivore accepts meat-based & plant-based
  if (dietaryPreference === 'meat-based') {
    return candidate.dietaryType === 'meat-based';
  }
  return true;
}

export function checkAllergenCompatibility(
  original: RationProduct,
  candidate: RationProduct,
  excludedAllergens: AllergenCode[] = []
): { compatible: boolean; conflictingAllergens: AllergenCode[] } {
  const excludedSet = new Set<AllergenCode>(excludedAllergens);
  const originalSet = new Set<AllergenCode>(original.allergens ?? []);
  const candidateAllergens = candidate.allergens ?? [];

  const conflicts: AllergenCode[] = [];

  for (const allergen of candidateAllergens) {
    // Reject if customer explicitly excluded this allergen OR if candidate introduces a new major allergen
    // that was not present in the original ration selected by the customer.
    if (excludedSet.has(allergen) || !originalSet.has(allergen)) {
      conflicts.push(allergen);
    }
  }

  return {
    compatible: conflicts.length === 0,
    conflictingAllergens: conflicts,
  };
}

function rankCandidate(
  original: RationProduct,
  originalNut: ComputedNutrition,
  originalDensity: number,
  candidate: RationProduct,
  candidateNut: ComputedNutrition,
  candidateDensity: number
): { score: number; energyDensityImprovementPct: number; compatibilityNotes: string[] } {
  const improvementPct =
    Math.round((((candidateDensity - originalDensity) / originalDensity) * 100) * 10) / 10;

  // 1. Primary objective: Higher energy density (kcal/100 g)
  const densityScore = improvementPct * 2.2 + (candidateDensity - originalDensity) * 0.4;

  // 2. Calorie sufficiency: favor meeting or exceeding original total calories
  const calorieRatio = candidateNut.kcal / Math.max(1, originalNut.kcal);
  const calorieScore =
    calorieRatio >= 1
      ? 24 - Math.min(12, (calorieRatio - 1) * 4)
      : Math.max(0, calorieRatio * 18);

  // 3. Price alignment & caloric value (PLN per 1000 kcal)
  const origPlnPer1000 = (original.pricePln / Math.max(1, originalNut.kcal)) * 1000;
  const candPlnPer1000 = (candidate.pricePln / Math.max(1, candidateNut.kcal)) * 1000;
  const valueGainScore = Math.max(-10, Math.min(16, (origPlnPer1000 - candPlnPer1000) * 0.6));
  const priceDiffRatio = Math.abs(candidate.pricePln - original.pricePln) / Math.max(1, original.pricePln);
  const priceProximityScore = Math.max(-10, 12 - priceDiffRatio * 10);

  // 4. Package weight alignment & same diet affinity
  const weightRatio = candidateNut.netFoodWeightG / Math.max(1, originalNut.netFoodWeightG);
  const weightScore = Math.max(-8, 10 - Math.abs(weightRatio - 1) * 6);
  const dietBonus = candidate.dietaryType === original.dietaryType ? 8 : 0;
  const categoryBonus = candidate.category === original.category ? 8 : 2;

  const score =
    Math.round(
      (densityScore +
        calorieScore +
        valueGainScore +
        priceProximityScore +
        weightScore +
        dietBonus +
        categoryBonus) *
        100
    ) / 100;

  const compatibilityNotes: string[] = [
    candidate.category === original.category
      ? `Ta sama kategoria: ${candidate.category}`
      : `Kompatybilna kategoria: ${candidate.category}`,
    candidate.dietaryType === 'plant-based' ? '100% roślinna (VEGE)' : 'Zgodny profil diety',
    'Bez nowych alergenów',
  ];

  return {
    score,
    energyDensityImprovementPct: improvementPct,
    compatibilityNotes,
  };
}

/**
 * Finds and ranks eligible available substitutes from RATION_PRODUCTS
 * with strictly higher energy density (kcal / 100 g) and full compatibility.
 */
export function findSmartSubstitutions(
  originalProduct: RationProduct,
  requestedQuantity: number,
  options: SubstitutionEngineOptions = {}
): SubstitutionAnalysis {
  const {
    catalog = RATION_PRODUCTS,
    cartProductIds = [],
    alreadySubstitutedProductIds = [],
    excludedAllergens = [],
    dietaryPreference = 'all',
  } = options;

  const safeRequestedQty = Math.max(1, Math.floor(requestedQuantity));
  const safeStock = Number.isFinite(originalProduct.stockQuantity)
    ? Math.max(0, originalProduct.stockQuantity)
    : 0;

  const availability = isProductAvailableForQuantity(originalProduct, safeRequestedQty);
  const originalValidNut = hasValidNutritionalData(originalProduct);
  const originalNut = originalValidNut ? computeRationNutrition(originalProduct) : null;
  const originalDensity = calculateEnergyDensityPer100g(originalProduct);

  if (availability.isAvailable) {
    return {
      originalProduct,
      originalNutrition: originalNut,
      originalEnergyDensityPer100g: originalDensity,
      requestedQuantity: safeRequestedQty,
      availableStock: safeStock,
      status: 'available',
      isAvailable: true,
      recommendation: null,
      candidates: [],
      rejections: [],
      noAlternativeMessage: null,
    };
  }

  const rejections: CandidateRejection[] = [];

  if (!originalValidNut || originalNut === null || originalDensity === null) {
    return {
      originalProduct,
      originalNutrition: null,
      originalEnergyDensityPer100g: null,
      requestedQuantity: safeRequestedQty,
      availableStock: safeStock,
      status: availability.status,
      isAvailable: false,
      recommendation: null,
      candidates: [],
      rejections,
      noAlternativeMessage:
        'Brak pełnych danych odżywczych produktu źródłowego — nie można bezpiecznie porównać gęstości energetycznej.',
    };
  }

  const cartIdSet = new Set(cartProductIds);
  const substitutedIdSet = new Set(alreadySubstitutedProductIds);
  const eligible: SubstitutionCandidate[] = [];

  for (const candidate of catalog) {
    if (candidate.id === originalProduct.id) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'same-product',
        detail: 'Produkt źródłowy.',
      });
      continue;
    }

    if (substitutedIdSet.has(candidate.id)) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'already-substituted',
        detail: 'Ten zamiennik został już zastosowany w bieżącej sesji koszyka.',
      });
      continue;
    }

    if (cartIdSet.has(candidate.id)) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'already-in-cart',
        detail: 'Produkt znajduje się już w koszyku (zapobieganie duplikacji zamienników).',
      });
      continue;
    }

    const candidateStock = Number.isFinite(candidate.stockQuantity)
      ? Math.max(0, candidate.stockQuantity)
      : 0;

    if (candidateStock <= 0) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'out-of-stock',
        detail: 'Zamiennik jest niedostępny w magazynie (0 szt.).',
      });
      continue;
    }

    if (candidateStock < safeRequestedQty) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'insufficient-stock',
        detail: `Niewystarczający stan zamiennika (${candidateStock} z wymaganych ${safeRequestedQty} szt.).`,
      });
      continue;
    }

    const candidateDensity = calculateEnergyDensityPer100g(candidate);
    if (candidateDensity === null || !hasValidNutritionalData(candidate)) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'missing-nutrition',
        detail: 'Brak zweryfikowanych danych odżywczych — wykluczono z porównania gęstości.',
      });
      continue;
    }

    if (!isCategoryCompatible(originalProduct, candidate)) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'incompatible-category',
        detail: `Niezgodna kategoria (${candidate.category} vs ${originalProduct.category}).`,
      });
      continue;
    }

    if (!isMealAndIntendedUseCompatible(originalProduct, candidate)) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'incompatible-meal-use',
        detail: 'Odmienne przeznaczenie terenowe lub typ posiłku.',
      });
      continue;
    }

    if (!isDietaryCompatible(originalProduct, candidate, dietaryPreference)) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'incompatible-diet',
        detail: 'Niezgodność z profilem diety (np. racja mięsna dla produktu roślinnego).',
      });
      continue;
    }

    const allergenCheck = checkAllergenCompatibility(originalProduct, candidate, excludedAllergens);
    if (!allergenCheck.compatible) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'incompatible-allergens',
        detail: `Niezgodność alergenowa: ${allergenCheck.conflictingAllergens
          .map((code) => ALLERGEN_LABELS[code] || code)
          .join(', ')}.`,
      });
      continue;
    }

    if (candidateDensity <= originalDensity) {
      rejections.push({
        productId: candidate.id,
        productName: candidate.name,
        reason: 'lower-or-equal-energy-density',
        detail: `Niższa lub równa gęstość energetyczna (${candidateDensity} vs ${originalDensity} kcal/100 g).`,
      });
      continue;
    }

    const candidateNut = computeRationNutrition(candidate);
    const ranked = rankCandidate(
      originalProduct,
      originalNut,
      originalDensity,
      candidate,
      candidateNut,
      candidateDensity
    );

    eligible.push({
      product: candidate,
      nutrition: candidateNut,
      energyDensityPer100g: candidateDensity,
      energyDensityImprovementPct: ranked.energyDensityImprovementPct,
      totalCalories: candidateNut.kcal,
      netWeightG: candidateNut.netFoodWeightG,
      pricePln: candidate.pricePln,
      score: ranked.score,
      compatibilityNotes: ranked.compatibilityNotes,
    });
  }

  eligible.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.energyDensityPer100g !== a.energyDensityPer100g) {
      return b.energyDensityPer100g - a.energyDensityPer100g;
    }
    return a.pricePln - b.pricePln;
  });

  const recommendation = eligible[0] ?? null;
  let noAlternativeMessage: string | null = null;

  if (!recommendation) {
    if (originalProduct.dietaryType === 'plant-based') {
      noAlternativeMessage =
        'Brak dostępnego roślinnego zamiennika o wyższej gęstości energetycznej w kolekcji DROP 001. Usuń niedostępny produkt, aby kontynuować zamówienie.';
    } else if (rejections.some((r) => r.reason === 'incompatible-allergens')) {
      noAlternativeMessage =
        'Żaden z dostępnych wariantów o wyższej gęstości energetycznej nie spełnia wymogów bezpieczeństwa alergenowego dla tej racji. Usuń pozycję z koszyka lub zmień ilość.';
    } else if (rejections.some((r) => r.reason === 'insufficient-stock' || r.reason === 'out-of-stock')) {
      noAlternativeMessage =
        'Brak dostępnych zamienników o wyższej gęstości energetycznej w wymaganej liczbie sztuk. Usuń niedostępny produkt lub zmniejsz ilość zamówienia.';
    } else {
      noAlternativeMessage =
        'Wybrana racja reprezentuje najwyższą gęstość energetyczną w swojej klasie i nie posiada obecnie dostępnego zamiennika o wyższym parametrze kcal/100 g.';
    }
  }

  return {
    originalProduct,
    originalNutrition: originalNut,
    originalEnergyDensityPer100g: originalDensity,
    requestedQuantity: safeRequestedQty,
    availableStock: safeStock,
    status: availability.status,
    isAvailable: false,
    recommendation,
    candidates: eligible,
    rejections,
    noAlternativeMessage,
  };
}

/**
 * Evaluates every item inside the cart and returns only items that are
 * out of stock or exceed available inventory, paired with their best substitution.
 */
export function evaluateCartSubstitutions(
  items: CartSubstitutionItem[],
  options: Omit<SubstitutionEngineOptions, 'cartProductIds'> = {}
): {
  issues: SubstitutionAnalysis[];
  hasBlockingIssues: boolean;
} {
  const cartProductIds = items.map((entry) => entry.product.id);
  const issues: SubstitutionAnalysis[] = [];

  for (const item of items) {
    // Exclude all OTHER cart items (plus the original) to avoid duplicate substitutions
    const otherCartIds = cartProductIds.filter((id) => id !== item.product.id);
    const analysis = findSmartSubstitutions(item.product, item.quantity, {
      ...options,
      cartProductIds: otherCartIds,
    });
    if (!analysis.isAvailable) {
      issues.push(analysis);
    }
  }

  return {
    issues,
    hasBlockingIssues: issues.length > 0,
  };
}

/**
 * Pure cart transformation for applying a customer-confirmed product substitution.
 * Preserves all other cart items, prevents duplicate entries, and clamps to available stock.
 */
export function applyCartSubstitution(
  items: CartSubstitutionItem[],
  originalProductId: string,
  replacementProduct: RationProduct,
  requestedQuantity: number
): CartSubstitutionItem[] {
  const safeReplacementStock = Math.max(0, replacementProduct.stockQuantity);
  if (safeReplacementStock <= 0) {
    return items;
  }

  const targetQuantity = Math.min(Math.max(1, Math.floor(requestedQuantity)), safeReplacementStock);
  const existingReplacement = items.find(
    (entry) => entry.product.id === replacementProduct.id && entry.product.id !== originalProductId
  );

  if (existingReplacement) {
    return items
      .filter((entry) => entry.product.id !== originalProductId)
      .map((entry) =>
        entry.product.id === replacementProduct.id
          ? {
              ...entry,
              quantity: Math.min(safeReplacementStock, entry.quantity + targetQuantity),
            }
          : entry
      );
  }

  return items.map((entry) =>
    entry.product.id === originalProductId
      ? {
          product: replacementProduct,
          quantity: targetQuantity,
        }
      : entry
  );
}
