import {
  AllergenCode,
  computeComponentEnergy,
  computeRationNutrition,
  RATION_PRODUCTS,
  RationComponent,
  RationDietaryType,
  RationProduct,
} from './rations';

export type BaseRationTierId = '12h' | '24h' | '48h';
export type CustomComponentCategory = 'meals' | 'snacks' | 'drinks';

export interface BaseRationTier {
  id: BaseRationTierId;
  shortCode: '12H' | '24H' | '48H';
  title: string;
  subtitle: string;
  durationHours: number;
  basePricePln: number;
  packagingWeightG: number;
  accessoriesWeightG: number;
  accessoriesName: string;
  accessoriesIngredients: string;
  accessoriesPreparation: string;
  targetKcalMin: number;
  targetKcalMax: number;
  recommendedMeals: string;
  recommendedSnacks: string;
  recommendedDrinks: string;
  accentColor: string;
  templateProductId: string;
  shopifyVariantId: string;
}

export const BASE_RATION_TIERS: Record<BaseRationTierId, BaseRationTier> = {
  '12h': {
    id: '12h',
    shortCode: '12H',
    title: 'Baza LIGHT 12H',
    subtitle: 'Lekka saszeta na jednodniowe wyjścia, podejścia górskie i szybkie marsze.',
    durationHours: 12,
    basePricePln: 19,
    packagingWeightG: 42,
    accessoriesWeightG: 42,
    accessoriesName: 'Akcesoria terenowe LIGHT 12H',
    accessoriesIngredients:
      'Laminowana torebka barierowa (42 g), podgrzewacz bezpłomieniowy Aidpol Speedy Hot (1 szt.), łyżka terenowa (1 szt.), chusteczka nawilżana (1 szt.), patyczki higieniczne (4 szt.), worek na odpady (1 szt.), tabletka Aquatabs (1 szt.).',
    accessoriesPreparation:
      'Podgrzewacz aktywować niewielką ilością wody; 1 tabletka Aquatabs uzdatnia 1 L wody.',
    targetKcalMin: 1800,
    targetKcalMax: 2400,
    recommendedMeals: '1–2 dania',
    recommendedSnacks: '3–6 przekąsek',
    recommendedDrinks: '1–2 napoje',
    accentColor: '#14B8A6',
    templateProductId: 'prod-energy',
    shopifyVariantId: 'gid://shopify/ProductVariant/4410012002',
  },
  '24h': {
    id: '24h',
    shortCode: '24H',
    title: 'Baza CORE 24H',
    subtitle: 'Standardowa racja całodobowa na 24h samowystarczalności i pracy w terenie.',
    durationHours: 24,
    basePricePln: 26,
    packagingWeightG: 50,
    accessoriesWeightG: 75,
    accessoriesName: 'Akcesoria terenowe CORE 24H',
    accessoriesIngredients:
      'Wzmocniona torebka barierowa (50 g), podgrzewacz Aidpol Speedy Hot (2 szt.), łyżka terenowa (1 szt.), chusteczki nawilżane (2 szt.), patyczki higieniczne (4 szt.), worek na odpady (1 szt.), tabletki Aquatabs (2 szt.).',
    accessoriesPreparation:
      'Dwa podgrzewacze FRH zapewniają dwa ciepłe posiłki w trakcie doby; Aquatabs uzdatniają do 2 L wody.',
    targetKcalMin: 3000,
    targetKcalMax: 3700,
    recommendedMeals: '2–4 dania',
    recommendedSnacks: '4–8 przekąsek',
    recommendedDrinks: '2–3 napoje',
    accentColor: '#FF6B00',
    templateProductId: 'prod-24h',
    shopifyVariantId: 'gid://shopify/ProductVariant/4410024001',
  },
  '48h': {
    id: '48h',
    shortCode: '48H',
    title: 'Baza EXPEDITION 48H',
    subtitle: 'Dwudniowy moduł wyprawowy pod długie trawersy, patrole i plecaki awaryjne.',
    durationHours: 48,
    basePricePln: 44,
    packagingWeightG: 85,
    accessoriesWeightG: 135,
    accessoriesName: 'Akcesoria terenowe EXPEDITION 48H',
    accessoriesIngredients:
      'Ekspedycyjna torebka barierowa (85 g), podgrzewacz Aidpol Speedy Hot (3 szt.), łyżki terenowe (2 szt.), chusteczki nawilżane (4 szt.), worek na odpady (2 szt.), tabletki Aquatabs (4 szt.).',
    accessoriesPreparation:
      'Trzy podgrzewacze chemiczne FRH oraz zapas 4 tabletek Aquatabs na 48 godzin działania bez bazy.',
    targetKcalMin: 6000,
    targetKcalMax: 7400,
    recommendedMeals: '4–6 dań',
    recommendedSnacks: '8–14 przekąsek',
    recommendedDrinks: '3–6 napojów',
    accentColor: '#B6FF00',
    templateProductId: 'prod-24h',
    shopifyVariantId: 'gid://shopify/ProductVariant/4410024001',
  },
};

export const BASE_RATION_TIER_LIST: BaseRationTier[] = [
  BASE_RATION_TIERS['12h'],
  BASE_RATION_TIERS['24h'],
  BASE_RATION_TIERS['48h'],
];

export interface CustomRationCatalogItem extends RationComponent {
  catalogCategory: CustomComponentCategory;
  dietaryType: RationDietaryType;
  allergens: AllergenCode[];
  pricePln: number;
  waterRequiredMl: number;
  kcal: number;
  kj: number;
  maxQtyPerRation: number;
}

interface RawCatalogSeed extends RationComponent {
  catalogCategory: CustomComponentCategory;
  dietaryType: RationDietaryType;
  allergens: AllergenCode[];
  pricePln: number;
  waterRequiredMl: number;
  maxQtyPerRation: number;
}

const RAW_CUSTOM_CATALOG: RawCatalogSeed[] = [
  // === DANIA GŁÓWNE (MEALS) ===
  {
    id: 'byor-meal-chicken',
    name: 'Kurczak z ryżem i pieczarkami',
    category: 'Danie główne',
    catalogCategory: 'meals',
    dietaryType: 'meat-based',
    allergens: [],
    portionLabel: '1 saszetka retortowa (420 g)',
    weightG: 420,
    proteinG: 32,
    carbsG: 60,
    fatG: 18,
    fiberG: 5,
    pricePln: 24,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients:
      'Mięso z kurczaka, ryż, pieczarki, warzywa, olej z oliwek, przyprawy naturalne, sól.',
    preparation: 'Gotowe do spożycia na zimno lub po podgrzaniu w podgrzewaczu Aidpol Speedy Hot.',
  },
  {
    id: 'byor-meal-beef',
    name: 'Wołowina z makaronem',
    category: 'Danie główne',
    catalogCategory: 'meals',
    dietaryType: 'meat-based',
    allergens: ['gluten'],
    portionLabel: '1 saszetka retortowa (420 g)',
    weightG: 420,
    proteinG: 32,
    carbsG: 58,
    fatG: 20,
    fiberG: 5,
    pricePln: 26,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients:
      'Wołowina duszona, makaron z pszenicy durum, warzywa, koncentrat pomidorowy, przyprawy.',
    preparation: 'Spożywać na zimno lub podgrzać przez 8–10 min w rękawie grzewczym.',
  },
  {
    id: 'byor-meal-pork',
    name: 'Gulasz wieprzowy z kaszą',
    category: 'Danie główne',
    catalogCategory: 'meals',
    dietaryType: 'meat-based',
    allergens: ['gluten'],
    portionLabel: '1 saszetka retortowa (420 g)',
    weightG: 420,
    proteinG: 30,
    carbsG: 52,
    fatG: 24,
    fiberG: 6,
    pricePln: 25,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: 'Mięso wieprzowe, kasza, warzywa korzeniowe, zioła, przyprawy, sól.',
    preparation: 'Gotowe do spożycia na zimno lub po podgrzaniu w podgrzewaczu FRH.',
  },
  {
    id: 'byor-meal-chili',
    name: 'Chili sin carne z ryżem',
    category: 'Danie główne',
    catalogCategory: 'meals',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: '1 saszetka retortowa (420 g)',
    weightG: 420,
    proteinG: 26,
    carbsG: 54,
    fatG: 15,
    fiberG: 11,
    pricePln: 24,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: 'Ryż, warzywa, fasola czerwona, pomidory, kukurydza, przyprawy naturalne.',
    preparation: 'Podgrzać w podgrzewaczu Aidpol Speedy Hot lub spożyć bezpośrednio po otwarciu.',
  },
  {
    id: 'byor-meal-oat-whey',
    name: 'Owsianka proteinowa',
    category: 'Danie główne',
    catalogCategory: 'meals',
    dietaryType: 'meat-based',
    allergens: ['gluten', 'mleko'],
    portionLabel: '1 saszetka (70 g)',
    weightG: 70,
    proteinG: 12,
    carbsG: 36,
    fatG: 5,
    fiberG: 6,
    pricePln: 11,
    waterRequiredMl: 180,
    maxQtyPerRation: 6,
    ingredients: 'Płatki owsiane, białko mleka, owoce suszone, naturalne aromaty.',
    preparation: 'Zalać ok. 180 ml gorącej lub zimnej wody i odczekać 3–5 minut.',
  },
  {
    id: 'byor-meal-oat-vege',
    name: 'Owsianka proteinowa roślinna',
    category: 'Danie główne',
    catalogCategory: 'meals',
    dietaryType: 'plant-based',
    allergens: ['gluten'],
    portionLabel: '1 saszetka (70 g)',
    weightG: 70,
    proteinG: 13,
    carbsG: 36,
    fatG: 5,
    fiberG: 6,
    pricePln: 12,
    waterRequiredMl: 180,
    maxQtyPerRation: 6,
    ingredients: 'Płatki owsiane, białko roślinne, owoce liofilizowane.',
    preparation: 'Zalać ok. 180 ml gorącej lub zimnej wody i odczekać 3–5 minut.',
  },

  // === PRZEKĄSKI I DODATKI (SNACKS) ===
  {
    id: 'byor-snack-tortilla',
    name: 'Tortille pszenne (3 szt.)',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'plant-based',
    allergens: ['gluten'],
    portionLabel: '1 pakiet / 3 szt. (225 g)',
    weightG: 225,
    proteinG: 18,
    carbsG: 108,
    fatG: 18,
    fiberG: 7,
    pricePln: 9,
    waterRequiredMl: 0,
    maxQtyPerRation: 4,
    ingredients: 'Mąka pszenna, woda, olej roślinny, substancje spulchniające, sól.',
    preparation: 'Baza węglowodanowa do wrapów z daniami głównymi, Beef Jerky lub dżemem.',
  },
  {
    id: 'byor-snack-jerky',
    name: 'Wołowina suszona (Beef Jerky)',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'meat-based',
    allergens: ['soja'],
    portionLabel: '1 pakiet (50 g)',
    weightG: 50,
    proteinG: 20,
    carbsG: 3,
    fatG: 3,
    fiberG: 0,
    pricePln: 19,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: 'Chuda wołowina suszona, przyprawy naturalne, sos sojowy, sól, pieprz.',
    preparation: 'Wysokobiałkowa przekąska marszowa gotowa do spożycia.',
  },
  {
    id: 'byor-snack-nuts',
    name: 'Mieszanka orzechów i pestek',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'plant-based',
    allergens: ['orzechy'],
    portionLabel: '1 pakiet (50 g)',
    weightG: 50,
    proteinG: 10,
    carbsG: 7,
    fatG: 27,
    fiberG: 4,
    pricePln: 11,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: 'Orzechy ziemne, orzechy nerkowca, pestki dyni i słonecznika.',
    preparation: 'Wysokoenergetyczny dodatek tłuszczowy w trakcie marszu.',
  },
  {
    id: 'byor-snack-dates',
    name: 'Daktyle suszone',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: '1 pakiet (50 g)',
    weightG: 50,
    proteinG: 1,
    carbsG: 34,
    fatG: 0,
    fiberG: 4,
    pricePln: 7,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: '100% daktyle suszone bez pestek.',
    preparation: 'Źródło szybkich węglowodanów podczas podejścia.',
  },
  {
    id: 'byor-snack-fruit',
    name: 'Owoce liofilizowane',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: '1 pakiet (30 g)',
    weightG: 30,
    proteinG: 1,
    carbsG: 21,
    fatG: 0,
    fiberG: 4,
    pricePln: 12,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: '100% owoce liofilizowane.',
    preparation: 'Spożywać na sucho lub jako dodatek do owsianki.',
  },
  {
    id: 'byor-snack-bar-whey',
    name: 'Baton proteinowy',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'meat-based',
    allergens: ['gluten', 'mleko'],
    portionLabel: '1 szt. (50 g)',
    weightG: 50,
    proteinG: 15,
    carbsG: 16,
    fatG: 8,
    fiberG: 3,
    pricePln: 10,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: 'Koncentrat białek, płatki owsiane, kakao, błonnik roślinny.',
    preparation: 'Gotowy do spożycia bezpośrednio z opakowania.',
  },
  {
    id: 'byor-snack-bar-vege',
    name: 'Baton proteinowy roślinny',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'plant-based',
    allergens: ['gluten', 'soja'],
    portionLabel: '1 szt. (50 g)',
    weightG: 50,
    proteinG: 15,
    carbsG: 14,
    fatG: 8,
    fiberG: 4,
    pricePln: 11,
    waterRequiredMl: 0,
    maxQtyPerRation: 6,
    ingredients: 'Białko grochu i soi, płatki owsiane, kakao, błonnik roślinny.',
    preparation: 'Gotowy do spożycia w marszu.',
  },
  {
    id: 'byor-snack-condiments',
    name: 'Pakiet dodatków (Dżem + Oliwa + Sriracha + przyprawy)',
    category: 'Przekąska',
    catalogCategory: 'snacks',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: 'Dżem 25 g, Oliwa 10 ml, Sriracha 7 g, Sól/Pieprz 2,5 g',
    weightG: 45,
    proteinG: 0,
    carbsG: 17,
    fatG: 10,
    fiberG: 0,
    pricePln: 9,
    waterRequiredMl: 0,
    maxQtyPerRation: 4,
    ingredients:
      'Dżem owocowy (25 g), oliwa z oliwek (10 ml), sos Sriracha (7 g), sól (1 g), pieprz (1,5 g).',
    preparation: 'Do doprawiania dań głównych oraz smarowania tortilli.',
  },

  // === NAPOJE I HYDRATACJA (DRINKS) ===
  {
    id: 'byor-drink-iso',
    name: 'Napój izotoniczny / elektrolity (20 g)',
    category: 'Hydratacja',
    catalogCategory: 'drinks',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: '1 pakiet (20 g)',
    weightG: 20,
    proteinG: 0,
    carbsG: 16,
    fatG: 0,
    fiberG: 0,
    pricePln: 7,
    waterRequiredMl: 500,
    maxQtyPerRation: 6,
    ingredients: 'Glukoza, maltodekstryna, sód, potas, magnez, aromat cytrusowy.',
    preparation: 'Rozpuścić w 500 ml czystej lub uzdatnionej wody.',
  },
  {
    id: 'byor-drink-elec',
    name: 'Elektrolity lekkie (10 g)',
    category: 'Hydratacja',
    catalogCategory: 'drinks',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: '1 pakiet (10 g)',
    weightG: 10,
    proteinG: 0,
    carbsG: 8,
    fatG: 0,
    fiberG: 0,
    pricePln: 5,
    waterRequiredMl: 400,
    maxQtyPerRation: 6,
    ingredients: 'Węglowodany, sód, potas, magnez, kwas cytrynowy.',
    preparation: 'Rozpuścić w 300–500 ml czystej lub uzdatnionej wody.',
  },
  {
    id: 'byor-drink-coffee-2',
    name: 'Kawa rozpuszczalna i herbata (2+2)',
    category: 'Hydratacja',
    catalogCategory: 'drinks',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: 'Kawa 2 × 2 g + Herbata 2 saszetki (8 g)',
    weightG: 8,
    proteinG: 0,
    carbsG: 1,
    fatG: 0,
    fiberG: 0,
    pricePln: 6,
    waterRequiredMl: 400,
    maxQtyPerRation: 4,
    ingredients: 'Kawa rozpuszczalna (2 × 2 g), herbata (2 saszetki).',
    preparation: 'Zalać 150–200 ml gorącej lub letniej wody.',
  },
  {
    id: 'byor-drink-coffee-3',
    name: 'Ekspedycyjny zestaw kawy i herbaty (3+3)',
    category: 'Hydratacja',
    catalogCategory: 'drinks',
    dietaryType: 'plant-based',
    allergens: [],
    portionLabel: 'Kawa 3 × 2 g + Herbata 3 saszetki (18 g)',
    weightG: 18,
    proteinG: 0,
    carbsG: 2,
    fatG: 0,
    fiberG: 0,
    pricePln: 9,
    waterRequiredMl: 600,
    maxQtyPerRation: 4,
    ingredients: 'Kawa rozpuszczalna (3 × 2 g), herbata (3 saszetki).',
    preparation: 'Zalać 150–200 ml gorącej lub letniej wody.',
  },
];

export const CUSTOM_RATION_COMPONENTS: CustomRationCatalogItem[] = RAW_CUSTOM_CATALOG.map((item) => {
  const energy = computeComponentEnergy(item);
  return {
    ...item,
    kcal: energy.kcal,
    kj: energy.kj,
  };
});

export interface CustomRationPreset {
  id: string;
  label: string;
  tierId: BaseRationTierId;
  dietLabel: string;
  quantities: Record<string, number>;
}

export const CUSTOM_RATION_PRESETS: Record<BaseRationTierId, CustomRationPreset[]> = {
  '12h': [
    {
      id: 'preset-12h-balanced',
      label: 'Standard LIGHT 12H',
      tierId: '12h',
      dietLabel: 'Mięsno-roślinny',
      quantities: {
        'byor-meal-chicken': 1,
        'byor-meal-oat-whey': 1,
        'byor-snack-tortilla': 1,
        'byor-snack-jerky': 1,
        'byor-snack-nuts': 1,
        'byor-snack-dates': 1,
        'byor-snack-bar-whey': 1,
        'byor-drink-elec': 1,
        'byor-drink-coffee-2': 1,
      },
    },
    {
      id: 'preset-12h-vege',
      label: 'LIGHT 12H 100% Roślinny',
      tierId: '12h',
      dietLabel: 'Roślinny',
      quantities: {
        'byor-meal-chili': 1,
        'byor-meal-oat-vege': 1,
        'byor-snack-tortilla': 1,
        'byor-snack-nuts': 1,
        'byor-snack-dates': 1,
        'byor-snack-fruit': 1,
        'byor-snack-bar-vege': 1,
        'byor-snack-condiments': 1,
        'byor-drink-elec': 1,
        'byor-drink-coffee-2': 1,
      },
    },
  ],
  '24h': [
    {
      id: 'preset-24h-core',
      label: 'Klasyczny CORE 24H',
      tierId: '24h',
      dietLabel: 'Mięsno-roślinny',
      quantities: {
        'byor-meal-chicken': 1,
        'byor-meal-beef': 1,
        'byor-meal-pork': 1,
        'byor-snack-tortilla': 1,
        'byor-snack-jerky': 1,
        'byor-snack-nuts': 1,
        'byor-snack-dates': 1,
        'byor-snack-fruit': 1,
        'byor-snack-bar-whey': 1,
        'byor-snack-condiments': 1,
        'byor-drink-iso': 1,
        'byor-drink-coffee-3': 1,
      },
    },
    {
      id: 'preset-24h-vege',
      label: 'CORE 24H 100% Roślinny',
      tierId: '24h',
      dietLabel: 'Roślinny',
      quantities: {
        'byor-meal-chili': 2,
        'byor-meal-oat-vege': 2,
        'byor-snack-tortilla': 1,
        'byor-snack-nuts': 2,
        'byor-snack-dates': 1,
        'byor-snack-fruit': 1,
        'byor-snack-bar-vege': 2,
        'byor-snack-condiments': 1,
        'byor-drink-iso': 2,
        'byor-drink-coffee-3': 1,
      },
    },
  ],
  '48h': [
    {
      id: 'preset-48h-expedition',
      label: 'Ekspedycja 48H',
      tierId: '48h',
      dietLabel: 'Mięsno-roślinny',
      quantities: {
        'byor-meal-chicken': 2,
        'byor-meal-beef': 2,
        'byor-meal-pork': 2,
        'byor-meal-oat-whey': 2,
        'byor-snack-tortilla': 2,
        'byor-snack-jerky': 2,
        'byor-snack-nuts': 2,
        'byor-snack-dates': 2,
        'byor-snack-fruit': 2,
        'byor-snack-bar-whey': 2,
        'byor-snack-condiments': 2,
        'byor-drink-iso': 2,
        'byor-drink-coffee-3': 1,
      },
    },
    {
      id: 'preset-48h-vege',
      label: 'Ekspedycja 48H Roślinna',
      tierId: '48h',
      dietLabel: 'Roślinny',
      quantities: {
        'byor-meal-chili': 4,
        'byor-meal-oat-vege': 4,
        'byor-snack-tortilla': 2,
        'byor-snack-nuts': 3,
        'byor-snack-dates': 2,
        'byor-snack-fruit': 2,
        'byor-snack-bar-vege': 4,
        'byor-snack-condiments': 2,
        'byor-drink-iso': 3,
        'byor-drink-coffee-3': 2,
      },
    },
  ],
};

export interface CustomBuilderSummary {
  tier: BaseRationTier;
  selectedEntries: {
    item: CustomRationCatalogItem;
    quantity: number;
    subtotalKcal: number;
    subtotalKj: number;
    subtotalWeightG: number;
    subtotalPricePln: number;
  }[];
  mealsQty: number;
  snacksQty: number;
  drinksQty: number;
  totalUnits: number;
  totalKcal: number;
  totalKj: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  netFoodWeightG: number;
  grossWeightG: number;
  kcalPer100gNet: number | null;
  waterRequiredMl: number;
  componentsPricePln: number;
  totalPricePln: number;
  dietaryType: RationDietaryType;
  allergens: AllergenCode[];
}

export function computeCustomBuilderSummary(
  tierId: BaseRationTierId,
  quantities: Record<string, number>
): CustomBuilderSummary {
  const tier = BASE_RATION_TIERS[tierId];
  const selectedEntries = CUSTOM_RATION_COMPONENTS.map((item) => {
    const quantity = Math.max(0, Math.floor(quantities[item.id] ?? 0));
    return {
      item,
      quantity,
      subtotalKcal: item.kcal * quantity,
      subtotalKj: item.kj * quantity,
      subtotalWeightG: item.weightG * quantity,
      subtotalPricePln: item.pricePln * quantity,
    };
  }).filter((entry) => entry.quantity > 0);

  let mealsQty = 0;
  let snacksQty = 0;
  let drinksQty = 0;
  let totalKcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let fiberG = 0;
  let netFoodWeightG = 0;
  let waterRequiredMl = 0;
  let componentsPricePln = 0;
  let hasNonPlantBased = false;
  const allergenSet = new Set<AllergenCode>();

  for (const entry of selectedEntries) {
    const { item, quantity } = entry;
    if (item.catalogCategory === 'meals') mealsQty += quantity;
    if (item.catalogCategory === 'snacks') snacksQty += quantity;
    if (item.catalogCategory === 'drinks') drinksQty += quantity;

    totalKcal += entry.subtotalKcal;
    proteinG += item.proteinG * quantity;
    carbsG += item.carbsG * quantity;
    fatG += item.fatG * quantity;
    fiberG += item.fiberG * quantity;
    netFoodWeightG += entry.subtotalWeightG;
    waterRequiredMl += item.waterRequiredMl * quantity;
    componentsPricePln += entry.subtotalPricePln;

    if (item.dietaryType === 'meat-based') {
      hasNonPlantBased = true;
    }
    for (const code of item.allergens) {
      allergenSet.add(code);
    }
  }

  const totalKj = Math.round(totalKcal * 4.184);
  const safeKcal = totalKcal > 0 ? totalKcal : 1;
  const proteinPct = totalKcal > 0 ? Math.round(((proteinG * 4) / safeKcal) * 100) : 0;
  const carbsPct = totalKcal > 0 ? Math.round(((carbsG * 4) / safeKcal) * 100) : 0;
  const fatPct = totalKcal > 0 ? Math.max(0, 100 - proteinPct - carbsPct) : 0;

  const grossWeightG =
    netFoodWeightG + (selectedEntries.length > 0 ? tier.accessoriesWeightG + tier.packagingWeightG : 0);
  const kcalPer100gNet =
    netFoodWeightG > 0 ? Math.round((totalKcal / netFoodWeightG) * 1000) / 10 : null;

  return {
    tier,
    selectedEntries,
    mealsQty,
    snacksQty,
    drinksQty,
    totalUnits: mealsQty + snacksQty + drinksQty,
    totalKcal,
    totalKj,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    proteinPct,
    carbsPct,
    fatPct,
    netFoodWeightG,
    grossWeightG,
    kcalPer100gNet,
    waterRequiredMl,
    componentsPricePln,
    totalPricePln: tier.basePricePln + componentsPricePln,
    dietaryType:
      selectedEntries.length > 0 && !hasNonPlantBased ? 'plant-based' : 'meat-based',
    allergens: Array.from(allergenSet),
  };
}

export function buildCustomRationProduct(
  tierId: BaseRationTierId,
  quantities: Record<string, number>,
  customLabel?: string
): RationProduct {
  const summary = computeCustomBuilderSummary(tierId, quantities);
  const tier = summary.tier;

  const template =
    RATION_PRODUCTS.find((p) => p.id === tier.templateProductId) || RATION_PRODUCTS[1];

  const signatureParts = summary.selectedEntries.map((e) => `${e.item.id}x${e.quantity}`);
  const signatureString = `${tierId}-${signatureParts.join('_') || 'empty'}`;
  let hash = 0;
  for (let i = 0; i < signatureString.length; i += 1) {
    hash = (hash * 31 + signatureString.charCodeAt(i)) >>> 0;
  }
  const configCode = hash.toString(36).toUpperCase().slice(0, 5);
  const id = `custom-byor-${tierId}-${configCode}`;

  const cleanLabel = customLabel?.trim();
  const name = cleanLabel
    ? `${cleanLabel} (${tier.shortCode})`
    : `RACJA WŁASNA ${tier.shortCode} · #${configCode}`;

  const components: RationComponent[] = summary.selectedEntries.map((entry) => {
    const { item, quantity } = entry;
    return {
      id: `${id}-${item.id}`,
      name: quantity > 1 ? `${quantity}× ${item.name}` : item.name,
      category: item.category,
      portionLabel:
        quantity > 1 ? `${quantity} × ${item.portionLabel}` : item.portionLabel,
      weightG: item.weightG * quantity,
      proteinG: item.proteinG * quantity,
      carbsG: item.carbsG * quantity,
      fatG: item.fatG * quantity,
      fiberG: item.fiberG * quantity,
      ingredients: item.ingredients,
      preparation: item.preparation,
    };
  });

  components.push({
    id: `${id}-acc`,
    name: tier.accessoriesName,
    category: 'Akcesorium',
    portionLabel: `Pakiet bazowy ${tier.shortCode} (${tier.accessoriesWeightG} g)`,
    weightG: tier.accessoriesWeightG,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    ingredients: tier.accessoriesIngredients,
    preparation: tier.accessoriesPreparation,
  });

  const product: RationProduct = {
    id,
    shopifyVariantId: tier.shopifyVariantId,
    sku: `MV-BYOR-${tier.shortCode}-${configCode}`,
    slug: template.slug,
    name,
    brandLine:
      summary.dietaryType === 'plant-based'
        ? 'MILVITA VEGE'
        : tierId === '12h'
          ? 'MILVITA LIGHT 12H'
          : 'MILVITA CORE 24H',
    accentColor: summary.dietaryType === 'plant-based' ? '#B6FF00' : tier.accentColor,
    accentLabel: `KONFIGURACJA WŁASNA · ${tier.shortCode}`,
    shortTag: `${tier.shortCode} CUSTOM / ${summary.mealsQty} DANIA + ${summary.snacksQty} PRZEK.`,
    category: tierId === '12h' ? 'Pakiety energetyczne' : 'Racje dobowe',
    compatibleCategories: ['Racje dobowe', 'Pakiety energetyczne', 'Zestawy terenowe'],
    mealType: `Własna kompozycja ${tier.shortCode} (${summary.totalUnits} modułów żywnościowych)`,
    intendedUse:
      tierId === '12h'
        ? 'light-mobility'
        : tierId === '48h'
          ? 'expedition-endurance'
          : 'daily-sustenance',
    compatibleIntendedUses: ['light-mobility', 'daily-sustenance', 'expedition-endurance'],
    dietaryType: summary.dietaryType,
    allergens: summary.allergens,
    stockQuantity: 10,
    durationHours: tier.durationHours,
    pricePln: summary.totalPricePln,
    shelfLifeMonths: 36,
    mealsCount: summary.mealsQty,
    portionsCount: summary.totalUnits,
    packagingWeightG: tier.packagingWeightG,
    waterRequiredMl: summary.waterRequiredMl,
    summary: `Własna konfiguracja ${tier.shortCode}: ${summary.selectedEntries
      .map((e) => `${e.quantity}× ${e.item.name}`)
      .join(', ')}.`,
    fieldUse: `${tier.subtitle} Złożono w konfiguratorze MILVITA Build Your Own Ration.`,
    outdoorImage:
      summary.dietaryType === 'plant-based' && tierId !== '48h'
        ? (RATION_PRODUCTS.find((p) => p.id === 'prod-field')?.outdoorImage ?? template.outdoorImage)
        : template.outdoorImage,
    closeupImage: template.closeupImage,
    imageFit: 'contain',
    closeupFit: 'contain',
    outdoorAlt: `${name} — konfiguracja własna MILVITA ${tier.shortCode}`,
    closeupAlt: template.closeupAlt,
    dropStatus: 'DROP 001',
    components,
  };

  // Sanity guarantee against zero nutrition mismatch
  computeRationNutrition(product);
  return product;
}
