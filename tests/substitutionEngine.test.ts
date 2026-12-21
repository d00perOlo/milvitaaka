import assert from 'node:assert/strict';
import { computeRationNutrition, RATION_PRODUCTS, RationProduct } from '../src/data/rations';
import {
  applyCartSubstitution,
  calculateEnergyDensityPer100g,
  evaluateCartSubstitutions,
  findSmartSubstitutions,
} from '../src/utils/substitutionEngine';

function cloneWithPatch(
  base: RationProduct,
  patch: Partial<RationProduct>
): RationProduct {
  return { ...base, ...patch };
}

function getBaseProduct(id: string): RationProduct {
  const found = RATION_PRODUCTS.find((p) => p.id === id);
  if (!found) {
    throw new Error(`Expected product ${id} in RATION_PRODUCTS`);
  }
  return found;
}

const prod24h = getBaseProduct('prod-24h');
const prodEnergy = getBaseProduct('prod-energy');
const prodField = getBaseProduct('prod-field');

// Synthetic multi-day fixtures derived from prod24h to test substitution ranking, energy density & allergen filtering
const prod48h: RationProduct = {
  ...prod24h,
  id: 'prod-48h-fixture',
  sku: 'MV-FIX-48H',
  slug: 'milvita-48h-fixture',
  name: 'MILVITA 48H TEST FIXTURE',
  stockQuantity: 6,
  durationHours: 48,
  pricePln: 219,
  allergens: [...prod24h.allergens, 'orzechy'],
  components: prod24h.components.map((comp) =>
    comp.category === 'Akcesorium'
      ? comp
      : {
          ...comp,
          fatG: Math.round(comp.fatG * 1.45),
        }
  ),
};

const prod72h: RationProduct = {
  ...prod24h,
  id: 'prod-72h-fixture',
  sku: 'MV-FIX-72H',
  slug: 'milvita-72h-fixture',
  name: 'MILVITA 72H TEST FIXTURE',
  stockQuantity: 0,
  durationHours: 72,
  pricePln: 319,
  allergens: [...prod24h.allergens, 'mleko', 'ryby'],
  components: prod24h.components.map((comp) =>
    comp.category === 'Akcesorium'
      ? comp
      : {
          ...comp,
          fatG: Math.round(comp.fatG * 1.8),
        }
  ),
};

const TEST_CATALOG: RationProduct[] = [prodEnergy, prod24h, prodField, prod48h, prod72h];

let passed = 0;
function runTest(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

// Scenario 1: Product available
runTest('Scenario 1: Product available triggers no substitution', () => {
  const analysis = findSmartSubstitutions(prodEnergy, 2, {
    catalog: TEST_CATALOG,
  });
  assert.equal(analysis.isAvailable, true);
  assert.equal(analysis.status, 'available');
  assert.equal(analysis.recommendation, null);

  const available24h = findSmartSubstitutions(prod24h, 2, {
    catalog: TEST_CATALOG,
  });
  assert.equal(available24h.isAvailable, true);
  assert.equal(available24h.status, 'available');
});

// Scenario 2: Product out of stock with a suitable alternative
runTest('Scenario 2: Product out of stock finds suitable available alternative', () => {
  const outOfStock24h = cloneWithPatch(prod24h, { stockQuantity: 0 });
  const catalog = TEST_CATALOG.map((p) => (p.id === prod24h.id ? outOfStock24h : p));

  const analysis = findSmartSubstitutions(outOfStock24h, 1, { catalog });
  assert.equal(analysis.isAvailable, false);
  assert.equal(analysis.status, 'out-of-stock');
  assert.ok(analysis.recommendation, 'Expected a smart recommendation');
  assert.equal(analysis.recommendation.product.id, prod48h.id);
  assert.ok(analysis.recommendation.product.stockQuantity >= 1);
  assert.equal(analysis.noAlternativeMessage, null);
});

// Scenario 3: Product out of stock without an alternative
runTest('Scenario 3: Out of stock product with no valid alternative shows clear fallback', () => {
  // 3a: PROD-72H fixture is out of stock (0) and already has highest kcal/100g
  const analysis72h = findSmartSubstitutions(prod72h, 1, {
    catalog: TEST_CATALOG,
  });
  assert.equal(analysis72h.isAvailable, false);
  assert.equal(analysis72h.status, 'out-of-stock');
  assert.equal(analysis72h.recommendation, null);
  assert.ok(analysis72h.noAlternativeMessage && analysis72h.noAlternativeMessage.length > 0);

  // 3b: Plant-based VEGE (prod-field) out of stock has no plant-based higher-density substitute
  const outOfStockVege = cloneWithPatch(prodField, { stockQuantity: 0 });
  const catalog = TEST_CATALOG.map((p) => (p.id === prodField.id ? outOfStockVege : p));
  const analysisVege = findSmartSubstitutions(outOfStockVege, 1, { catalog });
  assert.equal(analysisVege.isAvailable, false);
  assert.equal(analysisVege.recommendation, null);
  assert.ok(analysisVege.noAlternativeMessage?.includes('roślinnego zamiennika'));
});

// Scenario 4: Alternative with higher energy density
runTest('Scenario 4: Prioritizes alternatives with strictly higher energy density (kcal/100g)', () => {
  const density24h = calculateEnergyDensityPer100g(prod24h);
  const density48h = calculateEnergyDensityPer100g(prod48h);
  const densityEnergy = calculateEnergyDensityPer100g(prodEnergy);
  const densityField = calculateEnergyDensityPer100g(prodField);

  assert.ok(density24h !== null && density48h !== null);
  assert.ok(density48h > density24h, '48H density should exceed 24H density');
  assert.ok(densityEnergy !== null && densityField !== null);
  assert.ok(densityField > densityEnergy, 'VEGE density should exceed LIGHT 12H density');

  // When 24H has insufficient stock (requesting 3 when stock is 2 -> using explicit stockQuantity 2)
  const lowStock24h = cloneWithPatch(prod24h, { stockQuantity: 2 });
  const analysis24h = findSmartSubstitutions(lowStock24h, 3, {
    catalog: TEST_CATALOG.map((p) => (p.id === prod24h.id ? lowStock24h : p)),
  });
  assert.equal(analysis24h.status, 'insufficient-stock');
  assert.ok(analysis24h.recommendation);
  assert.equal(analysis24h.recommendation.product.id, prod48h.id);
  assert.ok(analysis24h.recommendation.energyDensityPer100g > density24h);
  assert.ok(analysis24h.recommendation.energyDensityImprovementPct > 0);

  // If 48H were out of stock and 24H requested as substitute for 48H -> rejected for lower energy density
  const out48 = cloneWithPatch(prod48h, { stockQuantity: 0 });
  const catalogOnly24 = [out48, cloneWithPatch(prod24h, { stockQuantity: 10 })];
  const reverseAnalysis = findSmartSubstitutions(out48, 1, { catalog: catalogOnly24 });
  assert.equal(reverseAnalysis.recommendation, null);
  assert.ok(
    reverseAnalysis.rejections.some((r) => r.reason === 'lower-or-equal-energy-density')
  );
});

// Scenario 5: Alternative with incompatible allergens
runTest('Scenario 5: Filters out candidates introducing incompatible allergens or matching exclusions', () => {
  const out24h = cloneWithPatch(prod24h, { stockQuantity: 0 });
  // Make prod72h in-stock; prod72h contains 'mleko' & 'ryby' not in prod24h -> must be rejected!
  const inStock72h = cloneWithPatch(prod72h, { stockQuantity: 5 });
  const catalogWith72Only = [out24h, inStock72h];

  const allergenBlocked = findSmartSubstitutions(out24h, 1, {
    catalog: catalogWith72Only,
  });
  assert.equal(allergenBlocked.recommendation, null);
  assert.ok(
    allergenBlocked.rejections.some(
      (r) => r.productId === prod72h.id && r.reason === 'incompatible-allergens'
    )
  );

  // Also check explicit customer allergen exclusion (excluding 'orzechy' blocks prod48h)
  const customerExcluded = findSmartSubstitutions(out24h, 1, {
    catalog: TEST_CATALOG.map((p) => (p.id === prod24h.id ? out24h : p)),
    excludedAllergens: ['orzechy'],
  });
  assert.equal(customerExcluded.recommendation, null);
  assert.ok(
    customerExcluded.rejections.some(
      (r) => r.productId === prod48h.id && r.reason === 'incompatible-allergens'
    )
  );
});

// Scenario 6: Missing nutritional data
runTest('Scenario 6: Excludes candidates with missing or invalid nutritional data', () => {
  const out24h = cloneWithPatch(prod24h, { stockQuantity: 0 });
  const brokenNutrition48h = cloneWithPatch(prod48h, {
    stockQuantity: 10,
    components: [],
  });

  assert.equal(calculateEnergyDensityPer100g(brokenNutrition48h), null);

  const analysis = findSmartSubstitutions(out24h, 1, {
    catalog: [out24h, brokenNutrition48h],
  });
  assert.equal(analysis.recommendation, null);
  assert.ok(
    analysis.rejections.some(
      (r) => r.productId === prod48h.id && r.reason === 'missing-nutrition'
    )
  );

  // Also test missing nutrition on original product itself
  const brokenOriginal = cloneWithPatch(prod24h, { stockQuantity: 0, components: [] });
  const origAnalysis = findSmartSubstitutions(brokenOriginal, 1, {
    catalog: [brokenOriginal, prod48h],
  });
  assert.equal(origAnalysis.originalEnergyDensityPer100g, null);
  assert.equal(origAnalysis.recommendation, null);
});

// Scenario 7: Insufficient alternative stock
runTest('Scenario 7: Rejects alternatives whose stock is lower than requested quantity', () => {
  const lowStock24h = cloneWithPatch(prod24h, { stockQuantity: 2 });
  const lowStock48h = cloneWithPatch(prod48h, { stockQuantity: 2 });
  const catalog = TEST_CATALOG.map((p) =>
    p.id === prod48h.id ? lowStock48h : p.id === prod24h.id ? lowStock24h : p
  );

  // Customer wants 3 units of prod24h (only 2 in stock), alternative prod48h only has 2 in stock
  const analysis = findSmartSubstitutions(lowStock24h, 3, { catalog });
  assert.equal(analysis.status, 'insufficient-stock');
  assert.equal(analysis.recommendation, null);
  assert.ok(
    analysis.rejections.some(
      (r) => r.productId === prod48h.id && r.reason === 'insufficient-stock'
    )
  );
});

// Scenario 8: Successful substitution, preserve other items, prevent duplicates, and correct cart totals
runTest('Scenario 8: Successful substitution updates totals and prevents duplicates', () => {
  const lowStock24h = cloneWithPatch(prod24h, { stockQuantity: 2 });
  const catalog = TEST_CATALOG.map((p) => (p.id === prod24h.id ? lowStock24h : p));

  // Cart has: LIGHT 12H (qty 1, available) + CORE 24H (qty 3, exceeds stock of 2)
  const initialCart = [
    { product: prodEnergy, quantity: 1 },
    { product: lowStock24h, quantity: 3 },
  ];

  const evaluation = evaluateCartSubstitutions(initialCart, { catalog });
  assert.equal(evaluation.hasBlockingIssues, true);
  assert.equal(evaluation.issues.length, 1);

  const issue = evaluation.issues[0];
  assert.equal(issue.originalProduct.id, prod24h.id);
  assert.ok(issue.recommendation);
  assert.equal(issue.recommendation.product.id, prod48h.id);

  // Apply explicit customer confirmation
  const updatedCart = applyCartSubstitution(
    initialCart,
    prod24h.id,
    issue.recommendation.product,
    issue.requestedQuantity
  );

  // Verify other item preserved & exact replacement count
  assert.equal(updatedCart.length, 2);
  assert.equal(updatedCart[0].product.id, prodEnergy.id);
  assert.equal(updatedCart[0].quantity, 1);
  assert.equal(updatedCart[1].product.id, prod48h.id);
  assert.equal(updatedCart[1].quantity, 3);

  // Verify cart is now fully available with zero blocking issues
  const postEval = evaluateCartSubstitutions(updatedCart, { catalog });
  assert.equal(postEval.hasBlockingIssues, false);
  assert.equal(postEval.issues.length, 0);

  // Verify totals match exact prices & computed kcal
  const expectedPrice = prodEnergy.pricePln * 1 + prod48h.pricePln * 3;
  const actualPrice = updatedCart.reduce((s, i) => s + i.product.pricePln * i.quantity, 0);
  assert.equal(actualPrice, expectedPrice);

  const expectedKcal =
    computeRationNutrition(prodEnergy).kcal * 1 +
    computeRationNutrition(prod48h).kcal * 3;
  const actualKcal = updatedCart.reduce(
    (s, i) => s + computeRationNutrition(i.product).kcal * i.quantity,
    0
  );
  assert.equal(actualKcal, expectedKcal);

  // Verify duplicate prevention: if candidate is already in cart, never suggest it again
  const dupEval = findSmartSubstitutions(cloneWithPatch(prod24h, { stockQuantity: 0 }), 1, {
    catalog,
    cartProductIds: [prod48h.id],
  });
  assert.equal(dupEval.recommendation, null);
  assert.ok(dupEval.rejections.some((r) => r.reason === 'already-in-cart'));
});

console.log(`\nALL ${passed}/8 SMART SUBSTITUTION SCENARIOS PASSED.`);
