// Unified MILVITA Deep Petrol (#07545A) hero (-10% pouch framing), system trio, and studio packshot assets
import heroLightMountainImg from '../assets/images/light_hero_scaled10.jpg';
import heroLightMountain640Jpg from '../assets/images/hero/hero_light_petrol-640w.jpg';
import heroLightMountain960Jpg from '../assets/images/hero/hero_light_petrol-960w.jpg';
import heroLightMountain640Webp from '../assets/images/hero/hero_light_petrol-640w.webp';
import heroLightMountain960Webp from '../assets/images/hero/hero_light_petrol-960w.webp';
import heroLightMountain1376Webp from '../assets/images/hero/hero_light_petrol-1376w.webp';

import heroCoreForestImg from '../assets/images/core_hero_scaled10.jpg';
import heroCoreForest640Jpg from '../assets/images/hero/hero_core_petrol-640w.jpg';
import heroCoreForest960Jpg from '../assets/images/hero/hero_core_petrol-960w.jpg';
import heroCoreForest640Webp from '../assets/images/hero/hero_core_petrol-640w.webp';
import heroCoreForest960Webp from '../assets/images/hero/hero_core_petrol-960w.webp';
import heroCoreForest1376Webp from '../assets/images/hero/hero_core_petrol-1376w.webp';

import heroGraniteVegeImg from '../assets/images/vege_hero_scaled10.jpg';
import heroGraniteVege640Jpg from '../assets/images/hero/hero_vege_petrol-640w.jpg';
import heroGraniteVege960Jpg from '../assets/images/hero/hero_vege_petrol-960w.jpg';
import heroGraniteVege640Webp from '../assets/images/hero/hero_vege_petrol-640w.webp';
import heroGraniteVege960Webp from '../assets/images/hero/hero_vege_petrol-960w.webp';
import heroGraniteVege1376Webp from '../assets/images/hero/hero_vege_petrol-1376w.webp';

import core24hFrontPackshotImg from '../assets/images/core_front_packshot_1795423617580.jpg';
import core24hBackPackshotImg from '../assets/images/core_back_petrol_1795423654532.jpg';
const lightFrontPackshotImg = '/assets/aistudio/Taktyczna_racja__ywno_ciowa_Milvita_b4e41a9f.png';
const lightBackPackshotImg = '/assets/aistudio/Milvita_Light_12H___Racja_terenowa_09bffcd2.png';
import vegeFrontPackshotImg from '../assets/images/vege_front_packshot_1795423617069.jpg';
import vegeBackPackshotImg from '../assets/images/vege_back_packshot_1795423620139.jpg';

const collectionTrioPetrolImg = '/assets/aistudio/file_0000000092f88243b451fff93f797d72_0e952df9.png';

export interface RationComponent {
  id: string;
  name: string;
  category: 'Danie główne' | 'Przekąska' | 'Hydratacja' | 'Akcesorium';
  portionLabel: string;
  weightG: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  ingredients: string;
  preparation: string;
}

export interface ComputedComponent extends RationComponent {
  kcal: number;
  kj: number;
}

export type MilvitaLine = 'MILVITA LIGHT 12H' | 'MILVITA CORE 24H' | 'MILVITA VEGE';

export type AllergenCode = 'gluten' | 'orzechy' | 'soja' | 'mleko' | 'ryby';
export type RationDietaryType = 'meat-based' | 'plant-based';
export type RationIntendedUse = 'light-mobility' | 'daily-sustenance' | 'expedition-endurance';

export interface RationProduct {
  id: string;
  shopifyVariantId: string;
  sku: string;
  slug: string;
  name: string;
  brandLine: MilvitaLine;
  accentColor: string;
  accentLabel: string;
  shortTag: string;
  category: 'Racje dobowe' | 'Pakiety energetyczne' | 'Zestawy terenowe';
  compatibleCategories: ('Racje dobowe' | 'Pakiety energetyczne' | 'Zestawy terenowe')[];
  mealType: string;
  intendedUse: RationIntendedUse;
  compatibleIntendedUses: RationIntendedUse[];
  dietaryType: RationDietaryType;
  allergens: AllergenCode[];
  stockQuantity: number;
  durationHours: number;
  pricePln: number;
  shelfLifeMonths: number;
  mealsCount: number;
  portionsCount: number;
  packagingWeightG: number;
  waterRequiredMl: number;
  summary: string;
  fieldUse: string;
  outdoorImage: string;
  closeupImage: string;
  imageFit?: 'cover' | 'contain';
  closeupFit?: 'cover' | 'contain';
  outdoorAlt: string;
  closeupAlt: string;
  dropStatus: 'DROP 001' | 'LIMITOWANA PARTIA';
  components: RationComponent[];
}

export interface ComputedNutrition {
  kcal: number;
  kj: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  netFoodWeightG: number;
  grossWeightG: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  components: ComputedComponent[];
}

export function computeComponentEnergy(c: RationComponent): ComputedComponent {
  const kcal = c.proteinG * 4 + c.carbsG * 4 + c.fatG * 9;
  const kj = Math.round(kcal * 4.184);
  return { ...c, kcal, kj };
}

export function computeRationNutrition(product: RationProduct): ComputedNutrition {
  const computed = product.components.map(computeComponentEnergy);
  const kcal = computed.reduce((sum, item) => sum + item.kcal, 0);
  const proteinG = computed.reduce((sum, item) => sum + item.proteinG, 0);
  const carbsG = computed.reduce((sum, item) => sum + item.carbsG, 0);
  const fatG = computed.reduce((sum, item) => sum + item.fatG, 0);
  const fiberG = computed.reduce((sum, item) => sum + item.fiberG, 0);
  const netFoodWeightG = computed.reduce(
    (sum, item) => sum + (item.category !== 'Akcesorium' ? item.weightG : 0),
    0
  );
  const accessoriesWeightG = computed.reduce(
    (sum, item) => sum + (item.category === 'Akcesorium' ? item.weightG : 0),
    0
  );
  const grossWeightG = netFoodWeightG + accessoriesWeightG + product.packagingWeightG;
  const kj = Math.round(kcal * 4.184);

  const safeKcal = kcal > 0 ? kcal : 1;
  const proteinPct = Math.round(((proteinG * 4) / safeKcal) * 100);
  const carbsPct = Math.round(((carbsG * 4) / safeKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  return {
    kcal,
    kj,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    netFoodWeightG,
    grossWeightG,
    proteinPct,
    carbsPct,
    fatPct,
    components: computed,
  };
}

export interface HeroSlide {
  id: string;
  lineLabel: string;
  accentColor: string;
  image: string;
  srcSet: string;
  webpSrcSet: string;
  sizes: string;
  width: number;
  height: number;
  mobileObjectPosition: string;
  alt: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTarget: { type: 'product'; slug: string } | { type: 'section'; id: string };
}

export const SYSTEM_EDITORIAL_IMAGE = collectionTrioPetrolImg;
export const SYSTEM_COLLECTION_TRIO_IMAGE = collectionTrioPetrolImg;

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    lineLabel: 'MILVITA LIGHT 12H',
    accentColor: '#14B8A6',
    image: heroLightMountainImg,
    srcSet: `${heroLightMountain640Jpg} 640w, ${heroLightMountain960Jpg} 960w, ${heroLightMountainImg} 1376w`,
    webpSrcSet: `${heroLightMountain640Webp} 640w, ${heroLightMountain960Webp} 960w, ${heroLightMountain1376Webp} 1376w`,
    sizes: '100vw',
    width: 1376,
    height: 768,
    mobileObjectPosition: 'object-[80%_40%] sm:object-[80%_50%] lg:object-center',
    alt: 'Opakowanie MILVITA LIGHT 12H w kolorze Deep Petrol z turkusowym paskiem na górskiej skale',
    title: 'Energia, która dotrzymuje Ci kroku.',
    subtitle: 'Lekka racja żywnościowa zaprojektowana z myślą o mobilności i codziennych wyzwaniach.',
    ctaLabel: 'Poznaj LIGHT 12H',
    ctaTarget: { type: 'product', slug: 'milvita-energy-pack' },
  },
  {
    id: 'slide-2',
    lineLabel: 'MILVITA CORE 24H',
    accentColor: '#FF6B00',
    image: heroCoreForestImg,
    srcSet: `${heroCoreForest640Jpg} 640w, ${heroCoreForest960Jpg} 960w, ${heroCoreForestImg} 1376w`,
    webpSrcSet: `${heroCoreForest640Webp} 640w, ${heroCoreForest960Webp} 960w, ${heroCoreForest1376Webp} 1376w`,
    sizes: '100vw',
    width: 1376,
    height: 768,
    mobileObjectPosition: 'object-[74%_42%] sm:object-[76%_50%] lg:object-center',
    alt: 'Opakowanie MILVITA CORE 24H w kolorze Deep Petrol z pomarańczowym paskiem na wilgotnej granitowej skale pośród lasu',
    title: '24 godziny. Jeden kompletny system.',
    subtitle: 'Kompleksowe rozwiązanie żywieniowe zaprojektowane z myślą o długotrwałej aktywności i wymagających warunkach.',
    ctaLabel: 'Poznaj CORE 24H',
    ctaTarget: { type: 'product', slug: 'milvita-24h-ration' },
  },
  {
    id: 'slide-3',
    lineLabel: 'MILVITA SYSTEM',
    accentColor: '#B6FF00',
    image: heroGraniteVegeImg,
    srcSet: `${heroGraniteVege640Jpg} 640w, ${heroGraniteVege960Jpg} 960w, ${heroGraniteVegeImg} 1376w`,
    webpSrcSet: `${heroGraniteVege640Webp} 640w, ${heroGraniteVege960Webp} 960w, ${heroGraniteVege1376Webp} 1376w`,
    sizes: '100vw',
    width: 1376,
    height: 768,
    mobileObjectPosition: 'object-[79%_40%] sm:object-[80%_50%] lg:object-center',
    alt: 'Opakowanie MILVITA VEGE w kolorze Deep Petrol z limonkowym paskiem i motywem liści na ciemnym granicie',
    title: 'Zbuduj zestaw dopasowany do zadania.',
    subtitle: 'Modułowe produkty, które pozwalają komponować własny system żywieniowy.',
    ctaLabel: 'Odkryj produkty',
    ctaTarget: { type: 'section', id: 'featured-products' },
  },
];

export interface ProductLineInfo {
  id: 'light' | 'core' | 'vege';
  line: MilvitaLine;
  title: string;
  accentColor: string;
  accentName: string;
  tagline: string;
  description: string;
  specs: string;
  kcalLabel: string;
  weightLabel: string;
  durationLabel: string;
  compositionItems: { label: string; value: string }[];
  image: string;
  backImage: string;
  imageFit?: 'cover' | 'contain';
  alt: string;
  backAlt: string;
  ctaLabel: string;
  targetSlug: string;
}

export const PRODUCT_LINES: ProductLineInfo[] = [
  {
    id: 'light',
    line: 'MILVITA LIGHT 12H',
    title: 'LIGHT 12H',
    accentColor: '#14B8A6',
    accentName: 'Turkusowy akcent',
    tagline: 'Kompletna racja energetyczna na 12h',
    description:
      'Zbilansowana racja żywnościowa zapewniająca 2084 kcal na 12 godzin aktywności. Zawiera dwa pełnowartościowe dania, przekąski, napoje oraz komplet akcesoriów terenowych.',
    specs: '~ 1,05 kg netto · 2084 kcal (8726 kJ) · 12h wsparcia',
    kcalLabel: '2084 kcal',
    weightLabel: '~ 1,05 kg',
    durationLabel: '12H',
    compositionItems: [
      { label: 'DANIA GŁÓWNE', value: 'Kurczak z ryżem i pieczarkami (420 g), Owsianka proteinowa (70 g)' },
      { label: 'DODATKI I PRZEKĄSKI', value: '3× tortilla pszenna (225 g), Wołowina suszona Beef Jerky (50 g), Mieszanka orzechów i pestek (50 g), Daktyle (50 g), Owoce liofilizowane (30 g), Baton proteinowy (50 g), Dżem (25 g), Oliwa (10 ml), Sos Sriracha (7 g), Sól i pieprz' },
      { label: 'NAPOJE', value: 'Kawa rozpuszczalna (2 × 2 g), Herbata (2 saszetki), Elektrolity (10 g)' },
      { label: 'AKCESORIA', value: 'Podgrzewacz chemiczny Aidpol Speedy Hot (1 szt.), łyżka jednorazowa, chusteczka nawilżana, 4 patyczki higieniczne, worek na odpady, tabletka Aquatabs (1 szt.)' },
    ],
    image: lightFrontPackshotImg,
    backImage: lightBackPackshotImg,
    imageFit: 'contain',
    alt: 'Opakowanie MILVITA LIGHT 12H DAY RATION — przód czarnej saszetki taktycznej z turkusowym akcentem, 1719 kcal, 0,84 kg i 17 elementów',
    backAlt: 'Prezentacja opakowania MILVITA LIGHT 12H — widok przodu, tyłu z listą 17 komponentów i tabelą wartości odżywczych oraz otwartego organizera 4-strefowego',
    ctaLabel: 'Zobacz LIGHT 12H',
    targetSlug: 'milvita-energy-pack',
  },
  {
    id: 'core',
    line: 'MILVITA CORE 24H',
    title: 'CORE 24H',
    accentColor: '#FF6B00',
    accentName: 'Pomarańczowy akcent',
    tagline: 'Kompletna racja żywnościowa na 24h',
    description:
      'Pełnowartościowa racja dobowa zapewniająca 3200–3500 kcal energii. Zawiera trzy sycące dania główne, bogaty zestaw przekąsek, napoje izotoniczne i akcesoria do długotrwałej aktywności.',
    specs: '~ 1,80 kg netto · 3200–3500 kcal · 24h wsparcia',
    kcalLabel: '3200–3500 kcal',
    weightLabel: '~ 1,80 kg',
    durationLabel: '24H',
    compositionItems: [
      { label: 'DANIA GŁÓWNE', value: 'Kurczak z ryżem i pieczarkami (420 g), Wołowina z makaronem (420 g), Gulasz wieprzowy z kaszą (420 g)' },
      { label: 'DODATKI I PRZEKĄSKI', value: '3× tortilla pszenna (225 g), Beef Jerky (50 g), orzechy i pestki (50 g), daktyle (50 g), owoce liofilizowane (30 g), baton proteinowy (50 g), dżem (25 g), oliwa (10 ml), Sriracha (7 g), sól i pieprz' },
      { label: 'NAPOJE', value: 'Kawa (3×2 g), herbata (3 szt.), izotonik/elektrolity (20 g)' },
      { label: 'AKCESORIA', value: 'Podgrzewacz Aidpol Speedy Hot (1 szt.), łyżka, 2 chusteczki, 4 patyczki, worek na odpady, Aquatabs (2 szt.)' },
    ],
    image: core24hFrontPackshotImg,
    backImage: core24hBackPackshotImg,
    imageFit: 'contain',
    alt: 'Opakowanie MILVITA CORE 24H w kolorze Deep Petrol — przód saszetki z cienkim pomarańczowym paskiem i białym logo MILVITA',
    backAlt: 'Opakowanie MILVITA CORE 24H w kolorze Deep Petrol — tył saszetki z tabelą wartości odżywczych (3200–3500 kcal), masą netto ~1,80 kg i pełnym składem',
    ctaLabel: 'Zobacz CORE 24H',
    targetSlug: 'milvita-24h-ration',
  },
  {
    id: 'vege',
    line: 'MILVITA VEGE',
    title: 'VEGE',
    accentColor: '#B6FF00',
    accentName: 'Limonkowy akcent',
    tagline: 'Racja żywnościowa 100% roślinna',
    description:
      'Pełnowartościowa racja roślinna zapewniająca 2084 kcal na 12 godzin aktywności. Dwa dania bezmięsne, roślinne przekąski, napoje oraz praktyczne akcesoria bez konserwantów.',
    specs: '~ 1,05 kg netto · 2084 kcal (8726 kJ) · 100% roślinna',
    kcalLabel: '2084 kcal',
    weightLabel: '~ 1,05 kg',
    durationLabel: '12H',
    compositionItems: [
      { label: 'DANIA GŁÓWNE', value: 'Chili sin carne z ryżem (420 g), Owsianka proteinowa roślinna (70 g)' },
      { label: 'DODATKI I PRZEKĄSKI', value: '3× tortilla pszenna (225 g), orzechy i pestki (50 g), daktyle (50 g), owoce liofilizowane (30 g), baton proteinowy roślinny (50 g), dżem (25 g), oliwa (10 ml), Sriracha (7 g), sól i pieprz' },
      { label: 'NAPOJE', value: 'Kawa (2×2 g), herbata (2 szt.), elektrolity (10 g)' },
      { label: 'AKCESORIA', value: 'Podgrzewacz Aidpol Speedy Hot (1 szt.), łyżka, chusteczka, 4 patyczki, worek na odpady, Aquatabs (1 szt.)' },
    ],
    image: vegeFrontPackshotImg,
    backImage: vegeBackPackshotImg,
    imageFit: 'contain',
    alt: 'Opakowanie MILVITA VEGE w kolorze Deep Petrol — przód saszetki roślinnej z limonkowym paskiem, motywem liści i białym logo MILVITA',
    backAlt: 'Opakowanie MILVITA VEGE w kolorze Deep Petrol — tył saszetki z tabelą wartości odżywczych (2084 kcal), masą netto ~1,05 kg i składem roślinnym',
    ctaLabel: 'Zobacz VEGE',
    targetSlug: 'milvita-field-kit',
  },
];

export interface KnowledgeArticle {
  id: string;
  category: string;
  readTime: string;
  title: string;
  summary: string;
  points: string[];
}

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'guide-energy-density',
    category: 'Żywienie i bilans',
    readTime: '3 min',
    title: 'Gęstość energetyczna i proporcja makroskładników w terenie',
    summary:
      'Dlaczego sama kaloryczność to za mało: odpowiedni balans węglowodanów złożonych, białka i lipidów decyduje o stałym poziomie energii w marszu.',
    points: [
      'Wszystkie wyliczenia w seriach DROP 001 opierają się na współczynnikach Atwatera (4 kcal/g białko i węglowodany, 9 kcal/g tłuszcz).',
      'Lipidy z orzechów i kakao 70% ograniczają masę pakietu przy zachowaniu wysokiej kaloryczności na gram masy netto.',
      'Rozdzielenie sodu do izotoników zamiast przesalania dań głównych poprawia nawodnienie i tolerancję żołądkową w wysiłku.',
    ],
  },
  {
    id: 'guide-storage-shelf',
    category: 'Przechowywanie',
    readTime: '2 min',
    title: 'Okres trwałości 36–48 miesięcy i odporność na mróz',
    summary:
      'Sterylizacja retortowa w laminacie wielowarstwowym oraz odpowiedni dobór tłuszczów gwarantują stabilność bez konieczności chłodzenia.',
    points: [
      'Optymalny zakres magazynowania zestawów wynosi od -15°C do +30°C w suchym miejscu.',
      'Receptura batonów z dodatkiem oleju kokosowego i past orzechowych zapobiega kruszeniu i kamienieniu w ujemnych temperaturach.',
      'Wodoodporne opakowania chronią zawartość przed wilgocią atmosferyczną i krótkotrwałym zamoczeniem.',
    ],
  },
  {
    id: 'guide-preparation-frh',
    category: 'Przygotowanie',
    readTime: '2 min',
    title: 'Obsługa dań na zimno oraz aktywacja podgrzewaczy FRH',
    summary:
      'Dania retortowe są fabrycznie ugotowane i bezpieczne do spożycia od razu po otwarciu lub po podgrzaniu w ciągu kilku minut bez ognia.',
    points: [
      'W warunkach marszowych każde danie główne z serii CORE oraz VEGE można zjeść bezpośrednio z saszetki na zimno.',
      'Aby użyć podgrzewacza chemicznego FRH, wystarczy dolać ok. 45 ml dowolnej wody w stanie ciekłym i zamknąć rękaw na 8–10 minut.',
      'Do rozpuszczenia sztyftu elektrolitowego zalecamy 250–300 ml czystej lub uzdatnionej wody.',
    ],
  },
];

export const RATION_PRODUCTS: RationProduct[] = [
  {
    id: 'prod-energy',
    shopifyVariantId: 'gid://shopify/ProductVariant/4410099004',
    sku: 'MV-D1-ENG',
    slug: 'milvita-energy-pack',
    name: 'MILVITA LIGHT 12H · ENERGY PACK',
    brandLine: 'MILVITA LIGHT 12H',
    accentColor: '#14B8A6',
    accentLabel: 'LIGHT 12H · TURKUSOWY',
    shortTag: 'LIGHT 12H / LEKKOŚĆ I MOBILNOŚĆ',
    category: 'Pakiety energetyczne',
    compatibleCategories: ['Pakiety energetyczne', 'Zestawy terenowe'],
    mealType: 'Lekka racja 12H (danie retortowe + owsianka + przekąski)',
    intendedUse: 'light-mobility',
    compatibleIntendedUses: ['light-mobility'],
    dietaryType: 'meat-based',
    allergens: ['gluten', 'orzechy', 'soja', 'mleko'],
    stockQuantity: 10,
    durationHours: 12,
    pricePln: 69,
    shelfLifeMonths: 48,
    mealsCount: 2,
    portionsCount: 13,
    packagingWeightG: 42,
    waterRequiredMl: 500,
    summary:
      'Zbilansowana racja linii LIGHT 12H (~1,05 kg netto, 2084 kcal / 8726 kJ) na 12 godzin aktywności. Dwa pełnowartościowe posiłki, przekąski, napoje oraz akcesoria terenowe.',
    fieldUse:
      'Intensywne podejścia, jednodniowe wyjścia górskie i szybkie marsze. Zawiera podgrzewacz chemiczny Aidpol Speedy Hot i tabletkę Aquatabs.',
    outdoorImage: lightFrontPackshotImg,
    closeupImage: lightBackPackshotImg,
    imageFit: 'contain',
    closeupFit: 'contain',
    outdoorAlt: 'Opakowanie MILVITA LIGHT 12H DAY RATION — przód czarnej saszetki taktycznej z turkusowym akcentem, 1719 kcal, 0,84 kg i 17 elementów',
    closeupAlt: 'Prezentacja opakowania MILVITA LIGHT 12H — widok przodu, tyłu z listą 17 komponentów i tabelą wartości odżywczych oraz otwartego organizera 4-strefowego',
    dropStatus: 'DROP 001',
    components: [
      {
        id: 'eng-c1',
        name: 'Kurczak z ryżem i pieczarkami',
        category: 'Danie główne',
        portionLabel: '1 saszetka retortowa (420 g)',
        weightG: 420,
        proteinG: 21,
        carbsG: 48,
        fatG: 14,
        fiberG: 5,
        ingredients:
          'Mięso drobiowe (kurczak), ryż, pieczarki, warzywa, olej z oliwek, przyprawy naturalne.',
        preparation: 'Gotowe do spożycia lub po podgrzaniu w podgrzewaczu Aidpol Speedy Hot.',
      },
      {
        id: 'eng-c2',
        name: 'Owsianka proteinowa',
        category: 'Danie główne',
        portionLabel: '1 saszetka (70 g)',
        weightG: 70,
        proteinG: 12,
        carbsG: 36,
        fatG: 5,
        fiberG: 6,
        ingredients: 'Płatki owsiane, białko mleka, owoce suszone, naturalne aromaty.',
        preparation: 'Przygotować zgodnie z instrukcją na opakowaniu produktu (zalać wodą).',
      },
      {
        id: 'eng-c3',
        name: 'Tortille pszenne',
        category: 'Przekąska',
        portionLabel: '3 szt. (225 g)',
        weightG: 225,
        proteinG: 16,
        carbsG: 82,
        fatG: 15,
        fiberG: 6,
        ingredients: 'Mąka pszenna, woda, olej roślinny, sól.',
        preparation: 'Baza do wrapów z daniem głównym, Beef Jerky lub dżemem.',
      },
      {
        id: 'eng-c4',
        name: 'Wołowina suszona (Beef Jerky)',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 14,
        carbsG: 3,
        fatG: 2,
        fiberG: 0,
        ingredients: 'Wołowina suszona, przyprawy naturalne, sos sojowy, sól, pieprz.',
        preparation: 'Gotowa do spożycia bezpośrednio w marszu.',
      },
      {
        id: 'eng-c5',
        name: 'Mieszanka orzechów i pestek',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 8,
        carbsG: 7,
        fatG: 27,
        fiberG: 4,
        ingredients: 'Orzechy ziemne, orzechy nerkowca, mieszanka pestek.',
        preparation: 'Przekąska tłuszczowo-białkowa gotowa do spożycia.',
      },
      {
        id: 'eng-c6',
        name: 'Daktyle',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 1,
        carbsG: 28,
        fatG: 0,
        fiberG: 4,
        ingredients: '100% daktyle suszone.',
        preparation: 'Szybkie źródło energii w trakcie wysiłku.',
      },
      {
        id: 'eng-c7',
        name: 'Owoce liofilizowane',
        category: 'Przekąska',
        portionLabel: '1 pakiet (30 g)',
        weightG: 30,
        proteinG: 1,
        carbsG: 18,
        fatG: 0,
        fiberG: 3,
        ingredients: '100% owoce liofilizowane.',
        preparation: 'Spożywać na sucho lub jako dodatek do owsianki.',
      },
      {
        id: 'eng-c8',
        name: 'Baton proteinowy',
        category: 'Przekąska',
        portionLabel: '1 szt. (50 g)',
        weightG: 50,
        proteinG: 9,
        carbsG: 12,
        fatG: 7,
        fiberG: 3,
        ingredients: 'Białko serwatkowe i roślinne, płatki owsiane, kakao.',
        preparation: 'Gotowy do spożycia na trasie.',
      },
      {
        id: 'eng-c9',
        name: 'Dżem owocowy + Oliwa z oliwek + Sos Sriracha + przyprawy',
        category: 'Przekąska',
        portionLabel: 'Dżem 25 g, Oliwa 10 ml, Sriracha 7 g, Sól 1 g, Pieprz 1,5 g',
        weightG: 45,
        proteinG: 0,
        carbsG: 16,
        fatG: 10,
        fiberG: 0,
        ingredients: 'Dżem owocowy (25 g), oliwa z oliwek (10 ml), sos Sriracha (7 g), sól (1 g), pieprz (1,5 g).',
        preparation: 'Dodatki smakowe i kaloryczne do posiłków i tortilli.',
      },
      {
        id: 'eng-c10',
        name: 'Elektrolity',
        category: 'Hydratacja',
        portionLabel: '1 pakiet (10 g)',
        weightG: 10,
        proteinG: 0,
        carbsG: 8,
        fatG: 0,
        fiberG: 0,
        ingredients: 'Węglowodany, sód, potas, magnez, kwas cytrynowy.',
        preparation: 'Rozpuścić w 300–500 ml czystej lub uzdatnionej wody.',
      },
      {
        id: 'eng-c11',
        name: 'Kawa rozpuszczalna i herbata',
        category: 'Hydratacja',
        portionLabel: 'Kawa 2 × 2 g + Herbata 2 saszetki',
        weightG: 8,
        proteinG: 0,
        carbsG: 1,
        fatG: 0,
        fiberG: 0,
        ingredients: 'Kawa rozpuszczalna (2 × 2 g), herbata (2 saszetki).',
        preparation: 'Zalać gorącą lub zimną wodą.',
      },
      {
        id: 'eng-c12',
        name: 'Akcesoria terenowe LIGHT 12H',
        category: 'Akcesorium',
        portionLabel: 'Aidpol Speedy Hot, łyżka, chusteczka, 4 patyczki, worek, Aquatabs',
        weightG: 42,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        ingredients:
          'Podgrzewacz chemiczny Aidpol Speedy Hot (1 szt.), łyżka jednorazowa (1 szt.), chusteczka nawilżana (1 szt.), patyczki higieniczne (4 szt.), torebka na odpady (1 szt.), Aquatabs (1 szt.).',
        preparation: 'Podgrzewacz aktywować wodą; tabletka Aquatabs uzdatnia 1 L wody.',
      },
    ],
  },
  {
    id: 'prod-24h',
    shopifyVariantId: 'gid://shopify/ProductVariant/4410024001',
    sku: 'MV-D1-24H',
    slug: 'milvita-24h-ration',
    name: 'MILVITA 24H RATION',
    brandLine: 'MILVITA CORE 24H',
    accentColor: '#FF6B00',
    accentLabel: 'CORE 24H · POMARAŃCZOWY',
    shortTag: 'CORE 24H / 3 DANIA + 5 MODUŁÓW',
    category: 'Racje dobowe',
    compatibleCategories: ['Racje dobowe'],
    mealType: 'Kompletna racja całodobowa (dania retortowe + przekąski)',
    intendedUse: 'daily-sustenance',
    compatibleIntendedUses: ['daily-sustenance', 'expedition-endurance'],
    dietaryType: 'meat-based',
    allergens: ['gluten', 'orzechy', 'soja'],
    stockQuantity: 2,
    durationHours: 24,
    pricePln: 129,
    shelfLifeMonths: 36,
    mealsCount: 3,
    portionsCount: 14,
    packagingWeightG: 50,
    waterRequiredMl: 750,
    summary:
      'Pełnowartościowa racja żywnościowa linii CORE 24H (~1,80 kg netto, 3200–3500 kcal). Trzy sycące dania główne po 420 g, przekąski, izotonik oraz akcesoria terenowe.',
    fieldUse:
      'Długotrwała aktywność w terenie, jednodniowe patrole, zimowe wyjścia graniowe oraz plecak ewakuacyjny 24H. Gotowe na zimno lub po podgrzaniu w Aidpol Speedy Hot.',
    outdoorImage: core24hFrontPackshotImg,
    closeupImage: core24hBackPackshotImg,
    imageFit: 'contain',
    closeupFit: 'contain',
    outdoorAlt: 'Opakowanie MILVITA CORE 24H w kolorze Deep Petrol (przód) z cienkim pomarańczowym paskiem i białym logo MILVITA',
    closeupAlt: 'Opakowanie MILVITA CORE 24H w kolorze Deep Petrol (tył) z tabelą wartości odżywczych (3200–3500 kcal), masą netto ~1,80 kg i pełnym składem',
    dropStatus: 'DROP 001',
    components: [
      {
        id: '24h-c1',
        name: 'Kurczak z ryżem i pieczarkami',
        category: 'Danie główne',
        portionLabel: '1 saszetka retortowa (420 g)',
        weightG: 420,
        proteinG: 32,
        carbsG: 60,
        fatG: 18,
        fiberG: 5,
        ingredients:
          'Mięso z kurczaka, ryż, pieczarki, warzywa, olej z oliwek, przyprawy naturalne, sól.',
        preparation: 'Gotowe do spożycia bezpośrednio lub po podgrzaniu w podgrzewaczu Aidpol Speedy Hot.',
      },
      {
        id: '24h-c2',
        name: 'Wołowina z makaronem',
        category: 'Danie główne',
        portionLabel: '1 saszetka retortowa (420 g)',
        weightG: 420,
        proteinG: 32,
        carbsG: 58,
        fatG: 20,
        fiberG: 5,
        ingredients:
          'Wołowina duszona, makaron z pszenicy durum, warzywa, koncentrat pomidorowy, przyprawy.',
        preparation: 'Spożywać na zimno lub podgrzać przez 8–10 min w rękawie grzewczym.',
      },
      {
        id: '24h-c3',
        name: 'Gulasz wieprzowy z kaszą',
        category: 'Danie główne',
        portionLabel: '1 saszetka retortowa (420 g)',
        weightG: 420,
        proteinG: 30,
        carbsG: 52,
        fatG: 24,
        fiberG: 6,
        ingredients:
          'Mięso wieprzowe, kasza, warzywa korzeniowe, zioła, przyprawy, sól.',
        preparation: 'Gotowe do spożycia na zimno lub po podgrzaniu w podgrzewaczu FRH.',
      },
      {
        id: '24h-c4',
        name: 'Tortille pszenne',
        category: 'Przekąska',
        portionLabel: '3 szt. (225 g)',
        weightG: 225,
        proteinG: 18,
        carbsG: 108,
        fatG: 18,
        fiberG: 7,
        ingredients: 'Mąka pszenna, woda, olej roślinny, substancje spulchniające, sól.',
        preparation: 'Baza węglowodanowa do wrapów z daniami głównymi, Beef Jerky lub dżemem.',
      },
      {
        id: '24h-c5',
        name: 'Wołowina suszona (Beef Jerky)',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 20,
        carbsG: 3,
        fatG: 3,
        fiberG: 0,
        ingredients: 'Chuda wołowina suszona, przyprawy naturalne, sos sojowy, sól, pieprz.',
        preparation: 'Wysokobiałkowa przekąska marszowa gotowa do spożycia.',
      },
      {
        id: '24h-c6',
        name: 'Mieszanka orzechów i pestek',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 10,
        carbsG: 7,
        fatG: 27,
        fiberG: 4,
        ingredients: 'Orzechy ziemne, orzechy nerkowca, pestki dyni i słonecznika.',
        preparation: 'Wysokoenergetyczny dodatek tłuszczowy w trakcie marszu.',
      },
      {
        id: '24h-c7',
        name: 'Daktyle suszone',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 1,
        carbsG: 34,
        fatG: 0,
        fiberG: 4,
        ingredients: '100% daktyle suszone bez pestek.',
        preparation: 'Źródło szybkich węglowodanów podczas podejścia.',
      },
      {
        id: '24h-c8',
        name: 'Owoce liofilizowane',
        category: 'Przekąska',
        portionLabel: '1 pakiet (30 g)',
        weightG: 30,
        proteinG: 1,
        carbsG: 21,
        fatG: 0,
        fiberG: 4,
        ingredients: '100% owoce liofilizowane.',
        preparation: 'Spożywać na sucho lub jako dodatek do posiłku.',
      },
      {
        id: '24h-c9',
        name: 'Baton proteinowy',
        category: 'Przekąska',
        portionLabel: '1 szt. (50 g)',
        weightG: 50,
        proteinG: 15,
        carbsG: 16,
        fatG: 8,
        fiberG: 3,
        ingredients: 'Koncentrat białek, płatki owsiane, kakao, błonnik roślinny.',
        preparation: 'Gotowy do spożycia bezpośrednio z opakowania.',
      },
      {
        id: '24h-c10',
        name: 'Dżem owocowy + Oliwa z oliwek + Sos Sriracha + przyprawy',
        category: 'Przekąska',
        portionLabel: 'Dżem 25 g, Oliwa 10 ml, Sriracha 7 g, Sól/Pieprz 2,5 g',
        weightG: 45,
        proteinG: 0,
        carbsG: 17,
        fatG: 10,
        fiberG: 0,
        ingredients: 'Dżem owocowy (25 g), oliwa z oliwek (10 ml), sos Sriracha (7 g), sól (1 g), pieprz (1,5 g).',
        preparation: 'Do doprawiania dań głównych oraz smarowania tortilli.',
      },
      {
        id: '24h-c11',
        name: 'Napój izotoniczny / elektrolity',
        category: 'Hydratacja',
        portionLabel: '1 pakiet (20 g)',
        weightG: 20,
        proteinG: 0,
        carbsG: 16,
        fatG: 0,
        fiberG: 0,
        ingredients: 'Glukoza, maltodekstryna, sód, potas, magnez, aromat cytrusowy.',
        preparation: 'Rozpuścić w 500 ml czystej lub uzdatnionej wody.',
      },
      {
        id: '24h-c12',
        name: 'Kawa rozpuszczalna i herbata',
        category: 'Hydratacja',
        portionLabel: 'Kawa 3 × 2 g + Herbata 3 saszetki',
        weightG: 18,
        proteinG: 0,
        carbsG: 2,
        fatG: 0,
        fiberG: 0,
        ingredients: 'Kawa rozpuszczalna (3 × 2 g), herbata (3 saszetki).',
        preparation: 'Zalać 150–200 ml gorącej lub letniej wody.',
      },
      {
        id: '24h-c13',
        name: 'Akcesoria terenowe CORE 24H',
        category: 'Akcesorium',
        portionLabel: 'Aidpol Speedy Hot, łyżka, 2× chusteczka, 4 patyczki, worek, 2× Aquatabs',
        weightG: 55,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        ingredients:
          'Podgrzewacz chemiczny Aidpol Speedy Hot (1 szt.), łyżka jednorazowa (1 szt.), chusteczka nawilżana (2 szt.), patyczki higieniczne (4 szt.), torebka na odpady (1 szt.), Aquatabs tabletka do uzdatniania wody (2 szt.).',
        preparation: 'Używać Aquatabs (1 tab. na 1 L wody); akcesoria i torebka ułatwiają higienę w terenie.',
      },
    ],
  },
  {
    id: 'prod-field',
    shopifyVariantId: 'gid://shopify/ProductVariant/4410120005',
    sku: 'MV-D1-FLD',
    slug: 'milvita-field-kit',
    name: 'MILVITA VEGE',
    brandLine: 'MILVITA VEGE',
    accentColor: '#B6FF00',
    accentLabel: 'VEGE · LIMONKOWY',
    shortTag: 'VEGE 12H / 100% ROŚLINNA RACJA',
    category: 'Zestawy terenowe',
    compatibleCategories: ['Zestawy terenowe', 'Pakiety energetyczne'],
    mealType: 'Roślinna racja 12H (danie retortowe + owsianka + przekąski)',
    intendedUse: 'light-mobility',
    compatibleIntendedUses: ['light-mobility'],
    dietaryType: 'plant-based',
    allergens: ['gluten', 'orzechy', 'soja'],
    stockQuantity: 8,
    durationHours: 12,
    pricePln: 79,
    shelfLifeMonths: 36,
    mealsCount: 2,
    portionsCount: 12,
    packagingWeightG: 42,
    waterRequiredMl: 500,
    summary:
      'Pełnowartościowa racja roślinna linii MILVITA VEGE (~1,05 kg netto, 2084 kcal / 8726 kJ) na 12 godzin aktywności. Dwa dania bezmięsne, roślinne przekąski, napoje oraz akcesoria bez konserwantów.',
    fieldUse:
      'Trekking lekki, bikepacking, całodniowe wyjścia leśne w diecie roślinnej. Kompletny zestaw gotowy na 12 godzin drogi.',
    outdoorImage: vegeFrontPackshotImg,
    closeupImage: vegeBackPackshotImg,
    imageFit: 'contain',
    closeupFit: 'contain',
    outdoorAlt: 'Opakowanie MILVITA VEGE w kolorze Deep Petrol (przód) z limonkowym paskiem, motywem liści i białym logo MILVITA',
    closeupAlt: 'Opakowanie MILVITA VEGE w kolorze Deep Petrol (tył) z tabelą wartości odżywczych (2084 kcal), masą netto ~1,05 kg i składem roślinnym',
    dropStatus: 'DROP 001',
    components: [
      {
        id: 'fld-c1',
        name: 'Chili sin carne z ryżem',
        category: 'Danie główne',
        portionLabel: '1 saszetka retortowa (420 g)',
        weightG: 420,
        proteinG: 26,
        carbsG: 54,
        fatG: 15,
        fiberG: 11,
        ingredients:
          'Ryż, warzywa, fasola czerwona, pomidory, kukurydza, przyprawy naturalne.',
        preparation: 'Podgrzać w podgrzewaczu Aidpol Speedy Hot lub spożyć bezpośrednio po otwarciu.',
      },
      {
        id: 'fld-c2',
        name: 'Owsianka proteinowa roślinna',
        category: 'Danie główne',
        portionLabel: '1 saszetka (70 g)',
        weightG: 70,
        proteinG: 13,
        carbsG: 36,
        fatG: 5,
        fiberG: 6,
        ingredients: 'Płatki owsiane, białko roślinne, owoce liofilizowane.',
        preparation: 'Przygotować zgodnie z instrukcją na opakowaniu produktu.',
      },
      {
        id: 'fld-c3',
        name: 'Tortille pszenne',
        category: 'Przekąska',
        portionLabel: '3 szt. (225 g)',
        weightG: 225,
        proteinG: 16,
        carbsG: 74,
        fatG: 15,
        fiberG: 6,
        ingredients: 'Mąka pszenna, woda, olej roślinny, sól.',
        preparation: 'Do łączenia z Chili sin carne, dżemem lub sosem Sriracha.',
      },
      {
        id: 'fld-c4',
        name: 'Mieszanka orzechów i pestek',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 10,
        carbsG: 7,
        fatG: 27,
        fiberG: 4,
        ingredients: 'Orzechy ziemne, orzechy nerkowca, pestki dyni i słonecznika.',
        preparation: 'Przekąska energetyczna gotowa do spożycia.',
      },
      {
        id: 'fld-c5',
        name: 'Daktyle',
        category: 'Przekąska',
        portionLabel: '1 pakiet (50 g)',
        weightG: 50,
        proteinG: 1,
        carbsG: 31,
        fatG: 0,
        fiberG: 4,
        ingredients: '100% daktyle suszone.',
        preparation: 'Roślinne źródło szybkich cukrów na szlaku.',
      },
      {
        id: 'fld-c6',
        name: 'Owoce liofilizowane',
        category: 'Przekąska',
        portionLabel: '1 pakiet (30 g)',
        weightG: 30,
        proteinG: 1,
        carbsG: 19,
        fatG: 0,
        fiberG: 3,
        ingredients: '100% owoce liofilizowane.',
        preparation: 'Spożywać na sucho lub z owsianką roślinną.',
      },
      {
        id: 'fld-c7',
        name: 'Baton proteinowy roślinny',
        category: 'Przekąska',
        portionLabel: '1 szt. (50 g)',
        weightG: 50,
        proteinG: 15,
        carbsG: 14,
        fatG: 8,
        fiberG: 4,
        ingredients: 'Białko grochu i soi, płatki owsiane, kakao, błonnik roślinny.',
        preparation: 'Gotowy do spożycia w marszu.',
      },
      {
        id: 'fld-c8',
        name: 'Dżem owocowy + Oliwa z oliwek + Sos Sriracha + przyprawy',
        category: 'Przekąska',
        portionLabel: 'Dżem 25 g, Oliwa 10 ml, Sriracha 7 g, Sól 1 g, Pieprz 1,5 g',
        weightG: 45,
        proteinG: 0,
        carbsG: 16,
        fatG: 10,
        fiberG: 0,
        ingredients: 'Dżem owocowy (25 g), oliwa z oliwek (10 ml), sos Sriracha (7 g), sól (1 g), pieprz (1,5 g).',
        preparation: 'Dodatki smakowe do tortilli i dań roślinnych.',
      },
      {
        id: 'fld-c9',
        name: 'Elektrolity',
        category: 'Hydratacja',
        portionLabel: '1 pakiet (10 g)',
        weightG: 10,
        proteinG: 0,
        carbsG: 7,
        fatG: 0,
        fiberG: 0,
        ingredients: 'Dekstroza, elektrolity (sód, potas, magnez), kwas cytrynowy.',
        preparation: 'Rozpuścić w 300–500 ml czystej wody.',
      },
      {
        id: 'fld-c10',
        name: 'Kawa rozpuszczalna i herbata',
        category: 'Hydratacja',
        portionLabel: 'Kawa 2 × 2 g + Herbata 2 saszetki',
        weightG: 8,
        proteinG: 0,
        carbsG: 1,
        fatG: 0,
        fiberG: 0,
        ingredients: 'Kawa rozpuszczalna (2 × 2 g), herbata (2 saszetki).',
        preparation: 'Zalać 150–200 ml gorącej lub letniej wody.',
      },
      {
        id: 'fld-c11',
        name: 'Akcesoria terenowe VEGE',
        category: 'Akcesorium',
        portionLabel: 'Aidpol Speedy Hot, łyżka, chusteczka, 4 patyczki, worek, Aquatabs',
        weightG: 42,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        ingredients:
          'Podgrzewacz chemiczny Aidpol Speedy Hot (1 szt.), łyżka jednorazowa (1 szt.), chusteczka nawilżana (1 szt.), patyczki higieniczne (4 szt.), torebka na odpady (1 szt.), Aquatabs (1 szt.).',
        preparation: 'Tabletka Aquatabs uzdatnia 1 L wody; podgrzewacz działa bez ognia.',
      },
    ],
  },
];

export const COMPARABLE_RATION_IDS = ['prod-energy', 'prod-24h', 'prod-field'] as const;

export const COMPARABLE_RATIONS: RationProduct[] = COMPARABLE_RATION_IDS.map((id) =>
  RATION_PRODUCTS.find((p) => p.id === id)
).filter((p): p is RationProduct => Boolean(p));

export const ALL_COMPARISON_RATION_IDS: readonly string[] = RATION_PRODUCTS.map((p) => p.id);
export const MAX_COMPARISON_RATIONS = RATION_PRODUCTS.length;

export function isComparableRation(productId: string): boolean {
  return RATION_PRODUCTS.some((p) => p.id === productId);
}

export interface PrototypeStage {
  version: string;
  date: string;
  title: string;
  changes: string[];
  outcome: string;
}

export const PROTOTYPE_EVOLUTION: PrototypeStage[] = [
  {
    version: 'PROTOTYP V1',
    date: 'Q4 2025',
    title: 'Założenia bazowe i pierwsza mieszanka liofilizowana',
    changes: [
      'Zbyt wysoki udział cukrów prostych powodował szybki spadek glikemii po 90 minutach marszu.',
      'Opakowanie jednowarstwowe traciło elastyczność przy -10°C i pękało na zgrzewach.',
      'Brak bezpośredniej możliwości jedzenia dań głównych bez dostępu do wrzątku.',
    ],
    outcome: 'Odrzucono koncepcję wyłącznie liofilizowaną dla racji terenowych MILVITA.',
  },
  {
    version: 'PROTOTYP V2',
    date: 'Q1 2026',
    title: 'Przejście na sterylizowane saszetki retortowe i korekta makro',
    changes: [
      'Wprowadzono gotowe dania retortowe niewymagające dolewania wody do posiłku.',
      'Zredukowano zawartość sodu w daniach o 18%, przenosząc uzupełnianie elektrolitów do saszetek izotonicznych.',
      'Zmieniono strukturę batonów owsianych: dodano tłuszcz kokosowy i orzechy dla miękkości w mrozie.',
    ],
    outcome: 'Zadowalająca kaloryczność, lecz masa całkowita racji 24H przekraczała 1,85 kg.',
  },
  {
    version: 'PROTOTYP V3',
    date: 'Q2 2026',
    title: 'Redukcja masy laminatu i optymalizacja gęstości energetycznej',
    changes: [
      'Zastosowano 4-warstwowy laminat barierowy AL/PE o grubości zmniejszonej o 22% przy zachowaniu pełnej szczelności.',
      'Wycięto zbędne przekąski objętościowe na rzecz orzechów wysokotłuszczowych i daktyli.',
      'Przeprojektowano nacięcia łatwego otwierania (tear-notch) pod obsługę w grubych rękawicach.',
    ],
    outcome: 'Spadek masy brutto CORE 24H przy utrzymaniu wysokiej gęstości energetycznej.',
  },
  {
    version: 'WERSJA DROP 001',
    date: 'Q4 2026',
    title: 'Specyfikacja finalna gotowa do pakowania',
    changes: [
      'Pełna spójność wagowa wszystkich komponentów: każda kaloria pełni określoną funkcję metaboliczną.',
      'Podział oferty na 3 autonomiczne racje: LIGHT 12H, CORE 24H oraz VEGE.',
      'Wdrożono bezpłomieniowe podgrzewacze Aidpol Speedy Hot o stabilnym czasie reakcji 8 minut.',
    ],
    outcome: 'Zatwierdzono do krótkiej partii premierowej DROP 001.',
  },
];

export interface FieldTestLog {
  id: string;
  blockCode: string;
  location: string;
  duration: string;
  conditions: string;
  metrics: {
    label: string;
    value: string;
  }[];
  finding: string;
}

export const FIELD_TESTS: FieldTestLog[] = [
  {
    id: 'ft-1',
    blockCode: 'TEST POLOWY 01',
    location: 'Beskid Żywiecki · Pilsko',
    duration: '3 doby ciągiem (3× CORE 24H)',
    conditions: '-8°C do -2°C, wiatr 55 km/h, pokrywa śnieżna 80 cm',
    metrics: [
      { label: 'Średni czas otwarcia rękawicą', value: '4.2 s' },
      { label: 'Czas reakcji FRH przy -6°C', value: '9 min 15 s' },
      { label: 'Deficyt kaloryczny marszu 26 km/d', value: '< 12%' },
    ],
    finding:
      'Batony zachowały strukturę żujną w temperaturze -8°C. Składanie odpadów z powrotem do saszetki głównej zredukowało objętość śmieci o 60%.',
  },
  {
    id: 'ft-2',
    blockCode: 'TEST POLOWY 02',
    location: 'Wybrzeże Bałtyckie · Pas Nadmorski',
    duration: '2 doby (CORE 24H + 2× LIGHT 12H)',
    conditions: '+4°C, ciągły opad deszczu, wilgotność 96%',
    metrics: [
      { label: 'Szczelność po 6h zanurzenia', value: '100% sucho' },
      { label: 'Rozpuszczalność izotoniku', value: '22 s w zimnej wodzie' },
      { label: 'Tolerancja żołądkowa w wysiłku', value: 'Brak dyskomfortu' },
    ],
    finding:
      'Laminat barierowy oraz opakowania zewnętrzne nie uległy rozwarstwieniu mimo wielogodzinnej ekspozycji na deszcz i słoną wodę.',
  },
  {
    id: 'ft-3',
    blockCode: 'TEST POLOWY 03',
    location: 'Tatry Zachodnie · Grań',
    duration: '24 godziny (marsz wymuszony)',
    conditions: '+1°C do +11°C, przewyższenie +1950 m, 34 km dystansu',
    metrics: [
      { label: 'Spożycie na zimno (bez grzania)', value: '2 z 3 dań głównych' },
      { label: 'Masa netto na 1000 kcal', value: '434 g' },
      { label: 'Wykorzystanie wody z racji', value: '500 ml / 24h' },
    ],
    finding:
      'Dania retortowe o umiarkowanej gęstości tłuszczu były w pełni akceptowalne na zimno podczas krótkich przerw graniowych.',
  },
];
