import {
  computeRationNutrition,
  RATION_PRODUCTS,
  RationProduct,
} from '../data/rations';
import { CUSTOM_RATION_COMPONENTS } from '../data/customRationCatalog';
import { getEditorialProductMedia } from '../data/editorialMedia';
import { RationDietFilterValue } from '../components/RationDietFilter';

function buildAddonRationProduct(options: {
  id: string;
  sku: string;
  name: string;
  brandLine: RationProduct['brandLine'];
  accentColor: string;
  accentLabel: string;
  shortTag: string;
  category: RationProduct['category'];
  componentId: string;
  templateProductId: string;
  packagingWeightG: number;
  durationHours: number;
  summary: string;
  fieldUse: string;
}): RationProduct {
  const component =
    CUSTOM_RATION_COMPONENTS.find((c) => c.id === options.componentId) ??
    CUSTOM_RATION_COMPONENTS[0];
  const template =
    RATION_PRODUCTS.find((p) => p.id === options.templateProductId) ?? RATION_PRODUCTS[1];
  const media = getEditorialProductMedia(options.id);

  return {
    id: options.id,
    shopifyVariantId: template.shopifyVariantId,
    sku: options.sku,
    slug: template.slug,
    name: options.name,
    brandLine: options.brandLine,
    accentColor: options.accentColor,
    accentLabel: options.accentLabel,
    shortTag: options.shortTag,
    category: options.category,
    compatibleCategories: [options.category, 'Zestawy terenowe'],
    mealType: `${component.category} (${component.portionLabel})`,
    intendedUse: template.intendedUse,
    compatibleIntendedUses: template.compatibleIntendedUses,
    dietaryType: component.dietaryType,
    allergens: component.allergens,
    stockQuantity: 24,
    durationHours: options.durationHours,
    pricePln: component.pricePln,
    shelfLifeMonths: template.shelfLifeMonths,
    mealsCount: component.category === 'Danie główne' ? 1 : 0,
    portionsCount: 1,
    packagingWeightG: options.packagingWeightG,
    waterRequiredMl: component.waterRequiredMl,
    summary: options.summary,
    fieldUse: options.fieldUse,
    outdoorImage: media.contentsImage,
    closeupImage: template.closeupImage,
    imageFit: 'cover',
    closeupFit: 'contain',
    outdoorAlt: `${options.name} — element uzupełniający z oferty MILVITA`,
    closeupAlt: template.closeupAlt,
    dropStatus: 'DROP 001',
    components: [
      {
        id: `${options.id}-comp`,
        name: component.name,
        category: component.category,
        portionLabel: component.portionLabel,
        weightG: component.weightG,
        proteinG: component.proteinG,
        carbsG: component.carbsG,
        fatG: component.fatG,
        fiberG: component.fiberG,
        ingredients: component.ingredients,
        preparation: component.preparation,
      },
    ],
  };
}

export const KIT_ENERGY_ADDON_PRODUCTS: RationProduct[] = [
  buildAddonRationProduct({
    id: 'kit-addon-energy-bar-core',
    sku: 'MV-ADD-BAR-CORE',
    name: 'ENERGY BAR · BATON PROTEINOWY',
    brandLine: 'MILVITA CORE 24H',
    accentColor: '#FF6B00',
    accentLabel: 'ENERGY BAR · CORE',
    shortTag: 'ENERGY BAR / +196 KCAL W MARSZU',
    category: 'Pakiety energetyczne',
    componentId: 'byor-snack-bar-whey',
    templateProductId: 'prod-24h',
    packagingWeightG: 4,
    durationHours: 2,
    summary:
      'Skoncentrowany baton proteinowo-energetyczny (50 g, 196 kcal) z płatków owsianych, kakao i koncentratu białek. Szybkie domknięcie małego deficytu energii w trasie.',
    fieldUse: 'Gotowy do spożycia bezpośrednio w marszu, nie twardnieje w niskich temperaturach.',
  }),
  buildAddonRationProduct({
    id: 'kit-addon-energy-bar-vege',
    sku: 'MV-ADD-BAR-VEGE',
    name: 'ENERGY BAR · BATON ROŚLINNY',
    brandLine: 'MILVITA VEGE',
    accentColor: '#B6FF00',
    accentLabel: 'ENERGY BAR · VEGE',
    shortTag: 'ENERGY BAR / +188 KCAL · 100% ROŚLINNY',
    category: 'Pakiety energetyczne',
    componentId: 'byor-snack-bar-vege',
    templateProductId: 'prod-field',
    packagingWeightG: 4,
    durationHours: 2,
    summary:
      'W pełni roślinny baton energetyczno-proteinowy (50 g, 188 kcal) na bazie białka grochu i soi, płatków owsianych i kakao. Zgodny z filtrem Plant-based.',
    fieldUse: 'Lekkie doładowanie w marszu dla diety roślinnej bez zbędnej objętości plecaka.',
  }),
  buildAddonRationProduct({
    id: 'kit-addon-core-portion',
    sku: 'MV-ADD-CORE-BEEF',
    name: 'PORCJA CORE 24H · WOŁOWINA Z MAKARONEM',
    brandLine: 'MILVITA CORE 24H',
    accentColor: '#FF6B00',
    accentLabel: 'CORE 24H · PORCJA GŁÓWNA',
    shortTag: 'LINIA CORE / +540 KCAL · 420 G',
    category: 'Racje dobowe',
    componentId: 'byor-meal-beef',
    templateProductId: 'prod-24h',
    packagingWeightG: 16,
    durationHours: 6,
    summary:
      'Dodatkowa pełnowartościowa porcja dania głównego z linii MILVITA CORE 24H (420 g netto, 540 kcal). Stabilne źródło węglowodanów złożonych, białka i tłuszczów.',
    fieldUse: 'Sterylizowana saszetka retortowa gotowa na zimno lub po podgrzaniu w rękawie FRH.',
  }),
  buildAddonRationProduct({
    id: 'kit-addon-vege-portion',
    sku: 'MV-ADD-VEGE-CHILI',
    name: 'PORCJA ROŚLINNA · CHILI SIN CARNE',
    brandLine: 'MILVITA VEGE',
    accentColor: '#B6FF00',
    accentLabel: 'VEGE · PORCJA GŁÓWNA',
    shortTag: 'LINIA VEGE / +455 KCAL · 420 G',
    category: 'Zestawy terenowe',
    componentId: 'byor-meal-chili',
    templateProductId: 'prod-field',
    packagingWeightG: 16,
    durationHours: 6,
    summary:
      'Dodatkowa porcja dania głównego 100% roślinnego (Chili sin carne z ryżem, 420 g netto, 455 kcal). Roślinna alternatywa dla porcji z linii CORE.',
    fieldUse: 'Pełnowartościowy posiłek roślinny gotowy do zjedzenia w terenie bez gotowania.',
  }),
];

export const ALL_KIT_PRODUCTS: RationProduct[] = [
  ...RATION_PRODUCTS,
  ...KIT_ENERGY_ADDON_PRODUCTS,
];

export function findKitCompatibleProductById(productId: string): RationProduct | undefined {
  return ALL_KIT_PRODUCTS.find((p) => p.id === productId);
}

export type KitSuggestionKind = 'energy-bar' | 'core-portion' | 'core-upgrade' | 'vege-ration';

export interface KitEnergySuggestion {
  id: string;
  kind: KitSuggestionKind;
  actionMode: 'add' | 'swap';
  categoryBadge: string;
  title: string;
  rationale: string;
  product: RationProduct;
  swapFromProduct?: RationProduct;
  recommendedQty: number;
  unitKcal: number;
  addedKcal: number;
  addedGrossWeightG: number;
  addedPricePln: number;
  unitProteinG: number;
  unitCarbsG: number;
  unitFatG: number;
  projectedKitKcal: number;
  projectedDeficitKcal: number;
  projectedCoveragePct: number;
  closesDeficit: boolean;
}

export interface KitEnergySuggestionPlan {
  hasDeficit: boolean;
  deficitKcal: number;
  targetKcal: number;
  kitKcal: number;
  dietFilter: RationDietFilterValue;
  dietFilterNote: string;
  suggestions: KitEnergySuggestion[];
}

export function buildKitEnergySuggestions({
  savedProducts,
  quantities,
  deficitKcal,
  targetKcal,
  kitKcal,
  dietFilter,
}: {
  savedProducts: RationProduct[];
  quantities: Record<string, number>;
  deficitKcal: number;
  targetKcal: number;
  kitKcal: number;
  dietFilter: RationDietFilterValue;
}): KitEnergySuggestionPlan {
  const safeDeficit = Math.max(0, Math.round(deficitKcal));
  const safeTarget = Math.max(1, Math.round(targetKcal));

  const dietFilterNote =
    dietFilter === 'plant-based'
      ? 'Aktywny filtr diety: Plant-based — proponujemy wyłącznie warianty w 100% roślinne (roślinny Energy Bar, porcja Chili sin carne oraz pakiet VEGE; wykluczono mięsne porcje linii CORE).'
      : dietFilter === 'meat-based'
        ? 'Aktywny filtr diety: Meat-based — proponujemy klasyczny Energy Bar oraz mięsne porcje i pakiety z linii MILVITA CORE 24H.'
        : 'Aktywny filtr diety: All — system dobiera zarówno szybkie moduły Energy Bar, jak i wysokokaloryczne porcje z linii MILVITA CORE 24H.';

  if (safeDeficit <= 0) {
    return {
      hasDeficit: false,
      deficitKcal: 0,
      targetKcal: safeTarget,
      kitKcal,
      dietFilter,
      dietFilterNote,
      suggestions: [],
    };
  }

  const isPlantOnly = dietFilter === 'plant-based';

  const barProduct =
    KIT_ENERGY_ADDON_PRODUCTS.find((p) =>
      isPlantOnly ? p.id === 'kit-addon-energy-bar-vege' : p.id === 'kit-addon-energy-bar-core'
    ) ?? KIT_ENERGY_ADDON_PRODUCTS[0];
  const barNut = computeRationNutrition(barProduct);
  const rawBarsNeeded = Math.max(1, Math.ceil(safeDeficit / Math.max(1, barNut.kcal)));
  // Keep bar count realistic (up to 4 bars for quick boost; larger deficits pair with a full dish/ration)
  const barQty = safeDeficit <= 780 ? Math.min(4, rawBarsNeeded) : Math.min(2, rawBarsNeeded);
  const barAddedKcal = barNut.kcal * barQty;
  const barProjectedKcal = kitKcal + barAddedKcal;

  const portionProduct =
    KIT_ENERGY_ADDON_PRODUCTS.find((p) =>
      isPlantOnly ? p.id === 'kit-addon-vege-portion' : p.id === 'kit-addon-core-portion'
    ) ?? KIT_ENERGY_ADDON_PRODUCTS[2];
  const portionNut = computeRationNutrition(portionProduct);
  const rawPortionsNeeded = Math.max(1, Math.ceil(safeDeficit / Math.max(1, portionNut.kcal)));
  const portionQty = safeDeficit >= 950 ? Math.min(2, rawPortionsNeeded) : 1;
  const portionAddedKcal = portionNut.kcal * portionQty;
  const portionProjectedKcal = kitKcal + portionAddedKcal;

  const suggestions: KitEnergySuggestion[] = [
    {
      id: `sug-bar-${barProduct.id}`,
      kind: 'energy-bar',
      actionMode: 'add',
      categoryBadge: isPlantOnly
        ? 'ENERGY BAR · 100% ROŚLINNY'
        : 'ENERGY BAR · SZYBKIE DOŁADOWANIE',
      title: isPlantOnly ? 'Dodaj Energy Bar (Roślinny)' : 'Dodaj Energy Bar',
      rationale:
        barProjectedKcal >= safeTarget
          ? `${barQty}× ${barProduct.components[0]?.name ?? 'Energy Bar'} (${barAddedKcal.toLocaleString('pl-PL')} kcal) domyka cały brak energii przy minimalnej masie +${barNut.grossWeightG * barQty} g.`
          : `Lekkie uzupełnienie kalorii w marszu (+${barAddedKcal.toLocaleString('pl-PL')} kcal przy masie +${barNut.grossWeightG * barQty} g), bez konieczności podgrzewania.`,
      product: barProduct,
      recommendedQty: barQty,
      unitKcal: barNut.kcal,
      addedKcal: barAddedKcal,
      addedGrossWeightG: barNut.grossWeightG * barQty,
      addedPricePln: barProduct.pricePln * barQty,
      unitProteinG: barNut.proteinG,
      unitCarbsG: barNut.carbsG,
      unitFatG: barNut.fatG,
      projectedKitKcal: barProjectedKcal,
      projectedDeficitKcal: Math.max(0, safeTarget - barProjectedKcal),
      projectedCoveragePct: Math.round((barProjectedKcal / safeTarget) * 100),
      closesDeficit: barProjectedKcal >= safeTarget,
    },
    {
      id: `sug-portion-${portionProduct.id}`,
      kind: 'core-portion',
      actionMode: 'add',
      categoryBadge: isPlantOnly
        ? 'LINIA VEGE · DODATKOWA PORCJA'
        : 'LINIA CORE · DODATKOWA PORCJA',
      title: isPlantOnly
        ? 'Dodaj dodatkową porcję (VEGE)'
        : 'Dodaj dodatkową porcję z linii CORE',
      rationale:
        portionProjectedKcal >= safeTarget
          ? `${portionQty}× ${portionProduct.components[0]?.name ?? portionProduct.name} (${portionAddedKcal.toLocaleString('pl-PL')} kcal) całkowicie uzupełnia brak energii i zapewnia pełnowartościowy posiłek.`
          : `Pełnowartościowy posiłek retortowy (+${portionAddedKcal.toLocaleString('pl-PL')} kcal) znacząco zmniejsza deficyt energii w plecaku.`,
      product: portionProduct,
      recommendedQty: portionQty,
      unitKcal: portionNut.kcal,
      addedKcal: portionAddedKcal,
      addedGrossWeightG: portionNut.grossWeightG * portionQty,
      addedPricePln: portionProduct.pricePln * portionQty,
      unitProteinG: portionNut.proteinG,
      unitCarbsG: portionNut.carbsG,
      unitFatG: portionNut.fatG,
      projectedKitKcal: portionProjectedKcal,
      projectedDeficitKcal: Math.max(0, safeTarget - portionProjectedKcal),
      projectedCoveragePct: Math.round((portionProjectedKcal / safeTarget) * 100),
      closesDeficit: portionProjectedKcal >= safeTarget,
    },
  ];

  // Third option when energy gap is substantial (>= 900 kcal):
  // - Under 'all' or 'meat-based': Swap LIGHT 12H -> CORE 24H (if LIGHT 12H active in kit) or add full CORE 24H
  // - Under 'plant-based': Add full MILVITA VEGE 12H pack (strictly preserving plant-based filter)
  if (safeDeficit >= 900) {
    if (isPlantOnly) {
      const vegePack = RATION_PRODUCTS.find((p) => p.id === 'prod-field');
      if (vegePack) {
        const vegeNut = computeRationNutrition(vegePack);
        const vegeQty = Math.min(2, Math.max(1, Math.ceil(safeDeficit / Math.max(1, vegeNut.kcal))));
        const vegeAddedKcal = vegeNut.kcal * vegeQty;
        const vegeProjectedKcal = kitKcal + vegeAddedKcal;
        suggestions.push({
          id: 'sug-vege-pack',
          kind: 'vege-ration',
          actionMode: 'add',
          categoryBadge: 'LINIA VEGE · PEŁNY PAKIET 12H',
          title: 'Dodaj dodatkowy pakiet MILVITA VEGE',
          rationale: `Przy większym deficycie (-${safeDeficit.toLocaleString('pl-PL')} kcal) pełny pakiet roślinny VEGE dostarcza +${vegeAddedKcal.toLocaleString('pl-PL')} kcal wraz z przekąskami i hydratacją.`,
          product: vegePack,
          recommendedQty: vegeQty,
          unitKcal: vegeNut.kcal,
          addedKcal: vegeAddedKcal,
          addedGrossWeightG: vegeNut.grossWeightG * vegeQty,
          addedPricePln: vegePack.pricePln * vegeQty,
          unitProteinG: vegeNut.proteinG,
          unitCarbsG: vegeNut.carbsG,
          unitFatG: vegeNut.fatG,
          projectedKitKcal: vegeProjectedKcal,
          projectedDeficitKcal: Math.max(0, safeTarget - vegeProjectedKcal),
          projectedCoveragePct: Math.round((vegeProjectedKcal / safeTarget) * 100),
          closesDeficit: vegeProjectedKcal >= safeTarget,
        });
      }
    } else {
      const corePack = RATION_PRODUCTS.find((p) => p.id === 'prod-24h');
      const lightPack = savedProducts.find(
        (p) => p.id === 'prod-energy' && (quantities[p.id] ?? 1) > 0
      );

      if (corePack) {
        const coreNut = computeRationNutrition(corePack);
        const lightNut = lightPack ? computeRationNutrition(lightPack) : null;

        // If kit currently holds LIGHT 12H and deficit fits within ~1600 kcal, offer a 1-for-1 upgrade swap LIGHT 12H -> CORE 24H
        if (lightPack && lightNut && safeDeficit <= 1500) {
          const deltaKcal = coreNut.kcal - lightNut.kcal;
          const deltaGrossG = coreNut.grossWeightG - lightNut.grossWeightG;
          const deltaPrice = corePack.pricePln - lightPack.pricePln;
          const swapProjectedKcal = kitKcal + deltaKcal;
          suggestions.push({
            id: 'sug-swap-light-to-core',
            kind: 'core-upgrade',
            actionMode: 'swap',
            categoryBadge: 'INTELIGENTNY ZAMIENNIK · CORE 24H',
            title: 'Zamień LIGHT 12H na MILVITA CORE 24H',
            rationale: `Zamiana 1× LIGHT 12H na pełną rację dobową CORE 24H zwiększa energię zestawu o +${deltaKcal.toLocaleString('pl-PL')} kcal w jednym spójnym opakowaniu.`,
            product: corePack,
            swapFromProduct: lightPack,
            recommendedQty: 1,
            unitKcal: coreNut.kcal,
            addedKcal: deltaKcal,
            addedGrossWeightG: deltaGrossG,
            addedPricePln: deltaPrice,
            unitProteinG: coreNut.proteinG,
            unitCarbsG: coreNut.carbsG,
            unitFatG: coreNut.fatG,
            projectedKitKcal: swapProjectedKcal,
            projectedDeficitKcal: Math.max(0, safeTarget - swapProjectedKcal),
            projectedCoveragePct: Math.round((swapProjectedKcal / safeTarget) * 100),
            closesDeficit: swapProjectedKcal >= safeTarget,
          });
        } else {
          const coreQty = 1;
          const coreAddedKcal = coreNut.kcal * coreQty;
          const coreProjectedKcal = kitKcal + coreAddedKcal;
          suggestions.push({
            id: 'sug-add-core-24h',
            kind: 'core-upgrade',
            actionMode: 'add',
            categoryBadge: 'LINIA CORE 24H · PEŁNA RACJA',
            title: 'Dodaj pełną rację MILVITA CORE 24H',
            rationale: `Przy dużym niedoborze (-${safeDeficit.toLocaleString('pl-PL')} kcal) dodatkowa racja dobowa CORE 24H wnosi +${coreAddedKcal.toLocaleString('pl-PL')} kcal (3 dania główne + moduły).`,
            product: corePack,
            recommendedQty: coreQty,
            unitKcal: coreNut.kcal,
            addedKcal: coreAddedKcal,
            addedGrossWeightG: coreNut.grossWeightG,
            addedPricePln: corePack.pricePln,
            unitProteinG: coreNut.proteinG,
            unitCarbsG: coreNut.carbsG,
            unitFatG: coreNut.fatG,
            projectedKitKcal: coreProjectedKcal,
            projectedDeficitKcal: Math.max(0, safeTarget - coreProjectedKcal),
            projectedCoveragePct: Math.round((coreProjectedKcal / safeTarget) * 100),
            closesDeficit: coreProjectedKcal >= safeTarget,
          });
        }
      }
    }
  }

  // Rank: options that cleanly close the deficit first (smallest calorie overshoot when small deficit, else highest helpfulness)
  suggestions.sort((a, b) => {
    if (safeDeficit <= 392) {
      // Small deficit: Energy bar is lightest & fastest match
      if (a.kind === 'energy-bar' && b.kind !== 'energy-bar') return -1;
      if (b.kind === 'energy-bar' && a.kind !== 'energy-bar') return 1;
    } else if (safeDeficit < 900) {
      // Medium deficit (~400–899 kcal): CORE / VEGE main dish portion closes it in 1–2 pouches
      if (a.kind === 'core-portion' && b.kind !== 'core-portion') return -1;
      if (b.kind === 'core-portion' && a.kind !== 'core-portion') return 1;
    } else {
      // Large deficit (>= 900 kcal): Upgrade/full ration or CORE portion first, then Energy Bar
      if (a.kind === 'core-upgrade' || a.kind === 'vege-ration') return -1;
      if (b.kind === 'core-upgrade' || b.kind === 'vege-ration') return 1;
    }
    return b.addedKcal - a.addedKcal;
  });

  return {
    hasDeficit: true,
    deficitKcal: safeDeficit,
    targetKcal: safeTarget,
    kitKcal,
    dietFilter,
    dietFilterNote,
    suggestions,
  };
}
