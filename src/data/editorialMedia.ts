import heroLightPetrolImg from '../assets/images/light_outdoor_hero_1795423619766.jpg';
import heroCorePetrolImg from '../assets/images/core_hero_petrol_1795423716882.jpg';
import heroVegePetrolImg from '../assets/images/vege_hero_petrol_1795423719289.jpg';
import lightContentsSnacksPetrolImg from '../assets/images/light_snacks_petrol_1795423718775.jpg';
import coreContentsPetrolImg from '../assets/images/core_contents_flatlay_1795423617854.jpg';
import vegeContentsPetrolImg from '../assets/images/vege_contents_flatlay_1795423617711.jpg';
import vegeCampMealPetrolImg from '../assets/images/vege_camp_petrol_1795423719464.jpg';
import lightContentsMainDishImg from '../assets/images/light_contents_main_dish_1795316187977.jpg';
import lightContentsSnacksImg from '../assets/images/light_contents_snacks_1795316187686.jpg';
import lightContentsDrinksImg from '../assets/images/light_contents_drinks_1795316188021.jpg';
import lightContentsAccessoriesImg from '../assets/images/light_contents_accessories_1795316187724.jpg';

export type EditorialLineCode = 'LIGHT' | 'CORE' | 'VEGE';

export interface EditorialVisualCategory {
  id: 'main-dishes' | 'snacks' | 'drinks' | 'accessories';
  categoryLabel: string;
  caption: string;
  weightHint: string;
  image: string;
  alt: string;
}

export interface EditorialProductMedia {
  lineCode: EditorialLineCode;
  lineDescriptor: string;
  dietaryBadge: string;
  editorialSubtitle: string;
  /** Ambient outdoor image showcasing the sealed pouch in nature */
  packagingNatureImage: string;
  packagingNatureAlt: string;
  /** Close-up image revealing textures, ingredients, and internal pouches */
  contentsImage: string;
  contentsAlt: string;
  /** Field preparation / served meal image */
  preparedMealImage: string;
  preparedMealAlt: string;
  /** Editorial copy for the 3-stage product experience (derived strictly from existing specs) */
  triptych: {
    packaging: {
      title: string;
      caption: string;
    };
    contents: {
      title: string;
      caption: string;
    };
    preparedMeal: {
      title: string;
      caption: string;
    };
  };
  visualContentsCategories?: EditorialVisualCategory[];
}

const DEFAULT_MEDIA: EditorialProductMedia = {
  lineCode: 'CORE',
  lineDescriptor: 'Pełna doba · 24H',
  dietaryBadge: 'Dania retortowe i przekąski',
  editorialSubtitle:
    'Kompletny zestaw posiłków retortowych, przekąsek orzechowych oraz nawodnienia na całodobowe wyjście.',
  packagingNatureImage: heroCorePetrolImg,
  packagingNatureAlt:
    'Opakowanie MILVITA CORE 24H w kolorze Deep Petrol z pomarańczowym paskiem identyfikacyjnym na wilgotnej granitowej skale pośród lasu górskiego',
  contentsImage: coreContentsPetrolImg,
  contentsAlt:
    'Zawartość MILVITA CORE 24H na naturalnym papierze — saszetki Deep Petrol z cienkim pomarańczowym paskiem, batony zbożowe i izotonik',
  preparedMealImage: lightContentsMainDishImg,
  preparedMealAlt:
    'Gotowe danie terenowe MILVITA podane w tytanowych naczyniach na biwaku górskim',
  triptych: {
    packaging: {
      title: 'Opakowanie barierowe Deep Petrol',
      caption:
        'Matowy wielowarstwowy laminat w kolorze Deep Petrol z pomarańczowym paskiem identyfikacyjnym linii CORE 24H, chroniący posiłki przed wilgocią bez konieczności chłodzenia.',
    },
    contents: {
      title: 'Zawartość i składniki',
      caption:
        'Trzy pełnowartościowe dania główne, tortille pszenne, wołowina suszona, orzechy, owoce oraz saszetki nawadniające.',
    },
    preparedMeal: {
      title: 'Gotowy posiłek w terenie',
      caption:
        'Dania ugotowane metodą retortową — gotowe do spożycia bezpośrednio z saszetki lub na ciepło po 8–10 minutach w podgrzewaczu.',
    },
  },
};

export const EDITORIAL_MEDIA_BY_PRODUCT_ID: Record<string, EditorialProductMedia> = {
  'prod-energy': {
    lineCode: 'LIGHT',
    lineDescriptor: 'Lekka mobilność · 12H',
    dietaryBadge: 'Danie główne + owsianka',
    editorialSubtitle:
      'Kompaktowa racja zaprojektowana z myślą o szybkim tempie marszu, lekkim plecaku i stałym dopływie energii przez 12 godzin.',
    packagingNatureImage: heroLightPetrolImg,
    packagingNatureAlt:
      'Opakowanie MILVITA LIGHT 12H w kolorze Deep Petrol z turkusowym paskiem na górskiej skale',
    contentsImage: lightContentsSnacksPetrolImg,
    contentsAlt:
      'Zbliżenie na naturalne składniki linii LIGHT 12H: batony zbożowo-orzechowe z sezamem, orzechy, daktyle, tortille oraz moduł Deep Petrol',
    preparedMealImage: lightContentsMainDishImg,
    preparedMealAlt:
      'Zestaw posiłków MILVITA LIGHT 12H podany w tytanowych miskach na biwaku górskim',
    triptych: {
      packaging: {
        title: 'Opakowanie barierowe LIGHT',
        caption:
          'Wodoodporna matowa saszetka Deep Petrol o masie własnej 42 g z czytelnym turkusowym paskiem linii LIGHT 12H i zamknięciem strunowym.',
      },
      contents: {
        title: 'Zawartość i naturalne składniki',
        caption:
          'Kurczak z ryżem i pieczarkami (420 g), owsianka proteinowa (70 g), tortille, orzechy, daktyle, owoce liofilizowane i elektrolity.',
      },
      preparedMeal: {
        title: 'Gotowy posiłek w drodze',
        caption:
          'Połącz ciepłe danie z podgrzewacza Aidpol Speedy Hot z tortillami pszennymi i oliwą z oliwek lub zjedz pełnowartościową owsiankę.',
      },
    },
    visualContentsCategories: [
      {
        id: 'main-dishes',
        categoryLabel: 'DANIA GŁÓWNE',
        caption: 'Kurczak z ryżem i pieczarkami (420 g) oraz owsianka proteinowa (70 g).',
        weightHint: '2 posiłki · 490 g',
        image: lightContentsMainDishImg,
        alt: 'DANIA GŁÓWNE MILVITA LIGHT 12H: kurczak z ryżem i pieczarkami oraz owsianka proteinowa podane w terenie',
      },
      {
        id: 'snacks',
        categoryLabel: 'PRZEKĄSKI',
        caption: 'Tortille, wołowina suszona, orzechy, daktyle, baton proteinowy, owoce i dodatki.',
        weightHint: '7 pozycji · 500 g',
        image: lightContentsSnacksImg,
        alt: 'PRZEKĄSKI MILVITA LIGHT 12H: tortille pszenne, Beef Jerky, orzechy z pestkami, daktyle, owoce liofilizowane, baton proteinowy i dodatki',
      },
      {
        id: 'drinks',
        categoryLabel: 'NAPOJE',
        caption: 'Kawa rozpuszczalna (2 × 2 g), herbata (2 szt.) oraz saszetka elektrolitów (10 g).',
        weightHint: '3 elementy · 18 g',
        image: lightContentsDrinksImg,
        alt: 'NAPOJE MILVITA LIGHT 12H: saszetki kawy, torebki herbaty oraz elektrolity przy kubku terenowym',
      },
      {
        id: 'accessories',
        categoryLabel: 'AKCESORIA',
        caption: 'Podgrzewacz Aidpol Speedy Hot, łyżka, chusteczka, 4 patyczki, worek i Aquatabs.',
        weightHint: '6 elementów · 42 g',
        image: lightContentsAccessoriesImg,
        alt: 'AKCESORIA MILVITA LIGHT 12H: podgrzewacz chemiczny, łyżka terenowa, chusteczka nawilżana, patyczki higieniczne, worek na odpady i tabletka Aquatabs',
      },
    ],
  },
  'prod-24h': DEFAULT_MEDIA,
  'prod-field': {
    lineCode: 'VEGE',
    lineDescriptor: '100% roślinna · 12H',
    dietaryBadge: 'Formuła w pełni roślinna',
    editorialSubtitle:
      'Kuchnia wyprawowa w pełni oparta na białku roślinnym, roślinach strączkowych, orzechach i owocach bez konserwantów.',
    packagingNatureImage: heroVegePetrolImg,
    packagingNatureAlt:
      'Opakowanie MILVITA VEGE w kolorze Deep Petrol z limonkowym paskiem i motywem liści na surowym granicie wysokogórskim',
    contentsImage: vegeContentsPetrolImg,
    contentsAlt:
      'Zawartość racji MILVITA VEGE na surowym lnie: saszetki Deep Petrol z limonkowym paskiem, mieszanka migdałów, pestek dyni i żurawiny, elektrolity i espresso',
    preparedMealImage: vegeCampMealPetrolImg,
    preparedMealAlt:
      'Opakowanie MILVITA VEGE Deep Petrol obok ciepłego posiłku roślinnego i kubka herbaty w leśnym obozie',
    triptych: {
      packaging: {
        title: 'Opakowanie barierowe VEGE',
        caption:
          'Szczelny pakiet Deep Petrol o masie opakowania 42 g z wyraźnym limonkowym paskiem i subtelnym motywem liści serii roślinnej VEGE.',
      },
      contents: {
        title: 'Zawartość 100% roślinna',
        caption:
          'Chili sin carne z ryżem (420 g), roślinna owsianka proteinowa (70 g), mieszanka orzechów i pestek, daktyle oraz baton roślinny.',
      },
      preparedMeal: {
        title: 'Ciepły posiłek pod gołym niebem',
        caption:
          'Podgrzej Chili sin carne w rękawie Aidpol Speedy Hot lub na palniku, dodaj sos Sriracha i podaj z tortillami pszennymi.',
      },
    },
  },
  'kit-addon-energy-bar-core': {
    lineCode: 'CORE',
    lineDescriptor: 'Moduł energetyczny · Energy Bar',
    dietaryBadge: 'Baton proteinowo-energetyczny',
    editorialSubtitle:
      'Skoncentrowane źródło energii marszowej (196 kcal / 50 g) z linii MILVITA CORE do szybkiego uzupełnienia deficytu.',
    packagingNatureImage: lightContentsSnacksPetrolImg,
    packagingNatureAlt: 'Batony energetyczno-proteinowe MILVITA w systemie Deep Petrol na naturalnym tle',
    contentsImage: lightContentsSnacksPetrolImg,
    contentsAlt: 'Zbliżenie na strukturę batonów zbożowo-orzechowych i proteinowych MILVITA',
    preparedMealImage: lightContentsMainDishImg,
    preparedMealAlt: 'Moduł przekąskowy MILVITA gotowy do bezpośredniego spożycia w marszu',
    triptych: DEFAULT_MEDIA.triptych,
  },
  'kit-addon-energy-bar-vege': {
    lineCode: 'VEGE',
    lineDescriptor: 'Moduł roślinny · Energy Bar',
    dietaryBadge: '100% roślinny Energy Bar',
    editorialSubtitle:
      'Roślinny baton energetyczno-proteinowy (188 kcal / 50 g) oparty na białku grochu i soi oraz płatkach owsianych.',
    packagingNatureImage: vegeContentsPetrolImg,
    packagingNatureAlt: 'Roślinne komponenty MILVITA VEGE w systemie Deep Petrol',
    contentsImage: vegeContentsPetrolImg,
    contentsAlt: 'Naturalne roślinne komponenty przekąskowe MILVITA VEGE',
    preparedMealImage: vegeCampMealPetrolImg,
    preparedMealAlt: 'Przekąska roślinna MILVITA VEGE w warunkach terenowych',
    triptych: DEFAULT_MEDIA.triptych,
  },
  'kit-addon-core-portion': {
    ...DEFAULT_MEDIA,
    lineDescriptor: 'Dodatkowa porcja · CORE 24H',
    dietaryBadge: 'Danie główne retortowe 420 g',
    editorialSubtitle:
      'Pełnowartościowa porcja dania głównego z linii MILVITA CORE 24H (540 kcal) do szybkiego zamknięcia luki kalorycznej.',
  },
  'kit-addon-vege-portion': {
    lineCode: 'VEGE',
    lineDescriptor: 'Dodatkowa porcja · VEGE',
    dietaryBadge: 'Danie główne roślinne 420 g',
    editorialSubtitle:
      'Pełnowartościowa porcja roślinna Chili sin carne z ryżem (455 kcal / 420 g) z linii MILVITA VEGE.',
    packagingNatureImage: heroVegePetrolImg,
    packagingNatureAlt: 'Moduł roślinny MILVITA VEGE Deep Petrol na granitowej skale',
    contentsImage: vegeContentsPetrolImg,
    contentsAlt: 'Składniki roślinnego dania głównego Chili sin carne MILVITA VEGE',
    preparedMealImage: vegeCampMealPetrolImg,
    preparedMealAlt: 'Gotowe roślinne danie terenowe MILVITA VEGE',
    triptych: DEFAULT_MEDIA.triptych,
  },
};

export function getEditorialProductMedia(productId: string): EditorialProductMedia {
  return EDITORIAL_MEDIA_BY_PRODUCT_ID[productId] ?? DEFAULT_MEDIA;
}
