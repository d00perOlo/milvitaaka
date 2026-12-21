import {
  computeComponentEnergy,
  RATION_PRODUCTS,
  RationComponent,
  RationProduct,
} from './rations';

export type RationComponentCategory = RationComponent['category'];

export interface GlossaryFieldProfile {
  slug: string;
  canonicalName: string;
  category: RationComponentCategory;
  groupHeading: string;
  fieldRoleLabel: string;
  fieldTimingHint: string;
  fieldFunctionSummary: string;
  physiologicalMechanism: string;
  fieldHandlingTip: string;
  matchIds: string[];
  matchNames: string[];
}

export interface IngredientOccurrence {
  productId: string;
  productSlug: string;
  productName: string;
  brandLine: RationProduct['brandLine'];
  accentColor: string;
  component: RationComponent & { kcal: number; kj: number };
  kcalPer100g: number | null;
  macroEnergyShare: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
}

export interface IngredientGlossaryEntry {
  slug: string;
  canonicalName: string;
  category: RationComponentCategory;
  groupHeading: string;
  fieldRoleLabel: string;
  fieldTimingHint: string;
  fieldFunctionSummary: string;
  physiologicalMechanism: string;
  fieldHandlingTip: string;
  occurrences: IngredientOccurrence[];
}

const GROUP_HEADING_BY_CATEGORY: Record<RationComponentCategory, string> = {
  'Danie główne': 'DANIA GŁÓWNE',
  Przekąska: 'DODATKI I PRZEKĄSKI',
  Hydratacja: 'NAPOJE',
  Akcesorium: 'AKCESORIA',
};

const GLOSSARY_PROFILES: GlossaryFieldProfile[] = [
  {
    slug: 'kurczak-z-ryzem-i-pieczarkami',
    canonicalName: 'Kurczak z ryżem i pieczarkami',
    category: 'Danie główne',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Danie główne'],
    fieldRoleLabel: 'Główne danie regeneracyjne (białko + skrobia)',
    fieldTimingHint: 'Główny postój dzienny lub kolacja biwakowa',
    fieldFunctionSummary:
      'Dostarcza pełnowartościowego białka drobiowego do odbudowy włókien mięśniowych oraz łatwostrawnych węglowodanów z ryżu przy umiarkowanym udziale tłuszczu.',
    physiologicalMechanism:
      'Połączenie białka o wysokiej wartości biologicznej ze skrobią ryżową ogranicza obciążenie układu pokarmowego i pozwala utrzymać stabilną glikemię po długotrwałym podejściu.',
    fieldHandlingTip:
      'Można spożyć na zimno w marszu lub podgrzać w 8–10 min w rękawie Aidpol Speedy Hot; dodatek soli i Srirachy z zestawu wzmacnia smak na wysokości.',
    matchIds: ['eng-c1', '24h-c1'],
    matchNames: ['Kurczak z ryżem i pieczarkami'],
  },
  {
    slug: 'owsianka-proteinowa',
    canonicalName: 'Owsianka proteinowa',
    category: 'Danie główne',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Danie główne'],
    fieldRoleLabel: 'Śniadanie bazowe o niskim indeksie glikemicznym',
    fieldTimingHint: 'Start dnia · 30–45 min przed wyjściem na szlak',
    fieldFunctionSummary:
      'Łączy płatki owsiane bogate w beta-glukany z koncentratem białka mlecznego, zapewniając równomierne uwalnianie energii przez pierwsze godziny marszu.',
    physiologicalMechanism:
      'Błonnik rozpuszczalny spowalnia opróżnianie żołądka i stabilizuje poziom cukru we krwi, a 12 g białka hamuje poranny katabolizm mięśniowy.',
    fieldHandlingTip:
      'Zalać ciepłą lub zimną wodą; w trakcie postoju można wzbogacić owocami liofilizowanymi lub dżemem z pakietu dodatków.',
    matchIds: ['eng-c2'],
    matchNames: ['Owsianka proteinowa'],
  },
  {
    slug: 'owsianka-proteinowa-roslinna',
    canonicalName: 'Owsianka proteinowa roślinna',
    category: 'Danie główne',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Danie główne'],
    fieldRoleLabel: 'Roślinne śniadanie startowe (owies + białko roślinne)',
    fieldTimingHint: 'Start dnia · śniadanie przed podejściem',
    fieldFunctionSummary:
      'Wersja w 100% bezmleczna oparta na owsie i izolacie białek roślinnych, dająca długotrwałą sytość bez ciężkości w żołądku podczas intensywnego ruchu.',
    physiologicalMechanism:
      'Węglowodany złożone z owsa zapewniają stały dopływ glukozy do mięśni i mózgu, a 6 g błonnika wspiera perystaltykę w warunkach ograniczonej podaży świeżych warzyw.',
    fieldHandlingTip:
      'Po nawodnieniu odczekać 3–5 min do napęcznienia płatków; owoce liofilizowane z zestawu VEGE dobrze uzupełniają profil antyoksydacyjny.',
    matchIds: ['fld-c2'],
    matchNames: ['Owsianka proteinowa roślinna'],
  },
  {
    slug: 'wolowina-z-makaronem',
    canonicalName: 'Wołowina z makaronem',
    category: 'Danie główne',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Danie główne'],
    fieldRoleLabel: 'Wysokoenergetyczne danie wytrzymałościowe',
    fieldTimingHint: 'Popołudnie lub wieczór po wysokim wydatku kalorycznym',
    fieldFunctionSummary:
      'Pełna porcja 420 g o najwyższej w serii podaży białka wołowego (32 g) oraz makaronu z pszenicy durum do odbudowy glikogenu mięśniowego.',
    physiologicalMechanism:
      'Czerwone mięso dostarcza żelaza hemowego i kreatyny wspierających transport tlenu i pracę mięśni, a makaron durum uwalnia energię wolniej niż zwykła mąka.',
    fieldHandlingTip:
      'Przy niskich temperaturach podgrzać w FRH (8–10 min), co zwiększa komfort termiczny i subiektywną regenerację.',
    matchIds: ['24h-c2'],
    matchNames: ['Wołowina z makaronem'],
  },
  {
    slug: 'gulasz-wieprzowy-z-kasza',
    canonicalName: 'Gulasz wieprzowy z kaszą',
    category: 'Danie główne',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Danie główne'],
    fieldRoleLabel: 'Posiłek termogenny na chłód i nocny biwak',
    fieldTimingHint: 'Kolacja przed snem lub postój w chłodnym wietrze',
    fieldFunctionSummary:
      'Najbardziej kaloryczne i lipidowe danie główne w zestawie CORE 24H (24 g tłuszczu, 544 kcal), zaprojektowane pod utrzymanie ciepłoty ciała.',
    physiologicalMechanism:
      'Wyższa zawartość tłuszczu i białka w połączeniu z kaszą wydłuża trawienie w trakcie snu lub długiego postoju, wspierając termogenezę poposiłkową.',
    fieldHandlingTip:
      'Idealne jako ostatni ciepły posiłek dnia; można połączyć z 1–2 tortillami dla zwiększenia objętości porcji.',
    matchIds: ['24h-c3'],
    matchNames: ['Gulasz wieprzowy z kaszą'],
  },
  {
    slug: 'chili-sin-carne-z-ryzem',
    canonicalName: 'Chili sin carne z ryżem',
    category: 'Danie główne',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Danie główne'],
    fieldRoleLabel: 'Kompletne danie strączkowo-zbożowe 100% roślinne',
    fieldTimingHint: 'Główny postój obiadowy lub kolacja w terenie',
    fieldFunctionSummary:
      'Komplementarne zestawienie białek czerwonej fasoli i ryżu (26 g białka, 11 g błonnika) pokrywające zapotrzebowanie na aminokwasy egzogenne bez składników odzwierzęcych.',
    physiologicalMechanism:
      'Strączki dostarczają złożonych węglowodanów, potasu i aż 11 g błonnika w jednej porcji, stabilizując energię na wiele godzin bez wahań glukozy.',
    fieldHandlingTip:
      'Świetnie sprawdza się jako nadzienie do tortilli pszennych z dodatkiem oliwy i sosu Sriracha.',
    matchIds: ['fld-c1'],
    matchNames: ['Chili sin carne z ryżem'],
  },
  {
    slug: 'tortille-pszenne',
    canonicalName: 'Tortille pszenne',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Kompaktowa baza węglowodanowa i nośnik posiłku',
    fieldTimingHint: 'W marszu z przekąskami lub jako wrap do dania głównego',
    fieldFunctionSummary:
      'Płaskie placki pszenne o bardzo wysokiej gęstości pakowania w plecaku — zastępują kruszące się pieczywo i dostarczają największej pojedynczej puli węglowodanów w racji.',
    physiologicalMechanism:
      'Umożliwiają łączenie węglowodanów złożonych z tłuszczami (oliwa) i białkiem (Beef Jerky, dania główne), co zwalnia tempo wchłaniania i oszczędza sztućce.',
    fieldHandlingTip:
      'Odporne na zgniatanie i mróz; zwiń z dżemem jako słodki deser lub z daniem głównym zamiast nabierania łyżką.',
    matchIds: ['eng-c3', '24h-c4', 'fld-c3'],
    matchNames: ['Tortille pszenne'],
  },
  {
    slug: 'wolowina-suszona-beef-jerky',
    canonicalName: 'Wołowina suszona (Beef Jerky)',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Skoncentrowany blok białka i sodu w marszu',
    fieldTimingHint: 'Co 2–3 godziny marszu lub po stromym podejściu',
    fieldFunctionSummary:
      'Suszone chude mięso wołowe o ekstremalnie korzystnym stosunku białka do masy (14–20 g białka w zaledwie 50 g produktu) bez potrzeby podgrzewania.',
    physiologicalMechanism:
      'Dostarcza szybko dostępnych aminokwasów rozgałęzionych i sodu wspierającego retencję płynów podczas intensywnego pocenia bez obciążania żołądka tłuszczem.',
    fieldHandlingTip:
      'Długie żucie pobudza ślinianki i poprawia poczucie sytości w marszu; po otwarciu zużyj w ciągu jednego etapu marszowego.',
    matchIds: ['eng-c4', '24h-c5'],
    matchNames: ['Wołowina suszona (Beef Jerky)'],
  },
  {
    slug: 'mieszanka-orzechow-i-pestek',
    canonicalName: 'Mieszanka orzechów i pestek',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Skondensowany magazyn energii lipidowej (~6 kcal/g)',
    fieldTimingHint: 'Krótkie przerwy w marszu lub przy niskich temperaturach',
    fieldFunctionSummary:
      'Najwyższa gęstość kaloryczna na gram masy wśród wszystkich składników stałych (ok. 303–311 kcal w 50 g) dzięki przewadze zdrowych kwasów tłuszczowych.',
    physiologicalMechanism:
      'Tłuszcze nienasycone dostarczają ok. 9 kcal/g przy niskiej masie własnej i stopniowym uwalnianiu energii tlenowej, kluczowej przy wielogodzinnym wysiłku o niskiej i średniej intensywności.',
    fieldHandlingTip:
      'Nie zamarzają na kamień i nie topią się w upale — pewne paliwo rezerwowe w każdych warunkach pogodowych.',
    matchIds: ['eng-c5', '24h-c6', 'fld-c4'],
    matchNames: ['Mieszanka orzechów i pestek'],
  },
  {
    slug: 'daktyle-suszone',
    canonicalName: 'Daktyle suszone',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Naturalny booster glukozowo-fruktozowy',
    fieldTimingHint: 'Przed stromym podejściem lub w chwilach spadku mocy',
    fieldFunctionSummary:
      'Naturalne suszone owoce dostarczające łatwo przyswajalnych węglowodanów prostych, potasu i błonnika bez syntetycznych syropów glukozowych.',
    physiologicalMechanism:
      'Połączenie glukozy i fruktozy wykorzystuje dwa niezależne szlaki wchłaniania jelitowego, szybko podnosząc dostępność cukru dla pracujących mięśni i ośrodkowego układu nerwowego.',
    fieldHandlingTip:
      'W ujemnych temperaturach trzymaj saszetkę w wewnętrznej kieszeni kurtki, aby zachować miękkość przed zjedzeniem.',
    matchIds: ['eng-c6', '24h-c7', 'fld-c5'],
    matchNames: ['Daktyle', 'Daktyle suszone'],
  },
  {
    slug: 'owoce-liofilizowane',
    canonicalName: 'Owoce liofilizowane',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Ultralekki zastrzyk witamin, smaku i węglowodanów',
    fieldTimingHint: 'Jako dodatek do owsianki lub przekąska na postoju',
    fieldFunctionSummary:
      'Owoce pozbawione wody metodą sublimacji ważą tylko 30 g przy zachowaniu witamin, polifenoli i intensywnego smaku przełamującego monotonię diety polowej.',
    physiologicalMechanism:
      'Sublimacja chroni termolabilne mikroskładniki i antyoksydanty neutralizujące stres oksydacyjny wywołany długim wysiłkiem w górach lub słońcu.',
    fieldHandlingTip:
      'Jedz na sucho jako chrupiącą przekąskę albo dosyp do owsianki; bardzo wrażliwe na wilgoć — zamknij opakowanie po otwarciu.',
    matchIds: ['eng-c7', '24h-c8', 'fld-c6'],
    matchNames: ['Owoce liofilizowane'],
  },
  {
    slug: 'baton-proteinowy',
    canonicalName: 'Baton proteinowy',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Poręczna racja białkowo-węglowodanowa do ręki',
    fieldTimingHint: 'Bezpośrednio w marszu lub tuż po zakończeniu etapu',
    fieldFunctionSummary:
      'Łączy białko serwatkowe i roślinne z płatkami owsianymi oraz kakao, dając zbalansowany profil makroskładników w kieszonkowym formacie 50 g.',
    physiologicalMechanism:
      'Kombinacja szybszego białka i węglowodanów owsianych ogranicza rozpad tkanki mięśniowej w trakcie długiego dnia i wspiera regenerację powysiłkową.',
    fieldHandlingTip:
      'Można jeść bez zatrzymywania marszu jedną ręką; w mrozie zachowuje jadalną konsystencję dzięki udziałowi tłuszczów.',
    matchIds: ['eng-c8', '24h-c9'],
    matchNames: ['Baton proteinowy'],
  },
  {
    slug: 'baton-proteinowy-roslinny',
    canonicalName: 'Baton proteinowy roślinny',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Kieszonkowe białko grochu i soi dla diety VEGE',
    fieldTimingHint: 'W trakcie marszu lub jako szybka regeneracja po podejściu',
    fieldFunctionSummary:
      'Roślinna alternatywa o podwyższonej zawartości białka (15 g w 50 g) łącząca izolaty grochu i soi z owsem i błonnikiem pokarmowym.',
    physiologicalMechanism:
      'Mieszanka białka strączkowego i zbożowego uzupełnia profil aminokwasowy, a obecność błonnika i kakao spowalnia wchłanianie energii bez nagłego zjazdu cukru.',
    fieldHandlingTip:
      'Idealny na krótkie postoje techniczne; popij kilkoma łykami wody z elektrolitami dla lepszego przyswojenia białka.',
    matchIds: ['fld-c7'],
    matchNames: ['Baton proteinowy roślinny'],
  },
  {
    slug: 'dodatki-dzem-oliwa-sriracha-przyprawy',
    canonicalName: 'Dżem owocowy + Oliwa z oliwek + Sos Sriracha + przyprawy',
    category: 'Przekąska',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Przekąska'],
    fieldRoleLabel: 'Moduł kaloryczno-smakowy i korekta sodu',
    fieldTimingHint: 'Do dopasowania smaku dań głównych i tortilli',
    fieldFunctionSummary:
      'Moduł łączący czystą energię tłuszczową (10 ml oliwy z oliwek = ~90 kcal), szybkie cukry z dżemu oraz kapsaicynę i sól przywracające apetyt w zmęczeniu.',
    physiologicalMechanism:
      'Oliwa z oliwek podnosi gęstość kaloryczną dania głównego bez zwiększania objętości posiłku, a kapsaicyna ze Srirachy i przyprawy stymulują łaknienie przy zmęczeniu terenowym.',
    fieldHandlingTip:
      'Dolej oliwę do dania po podgrzaniu, aby zachować pełnię wartości tłuszczów roślinnych; sól dawkuj według potliwości.',
    matchIds: ['eng-c9', '24h-c10', 'fld-c8'],
    matchNames: ['Dżem owocowy + Oliwa z oliwek + Sos Sriracha + przyprawy'],
  },
  {
    slug: 'elektrolity-izotonik',
    canonicalName: 'Elektrolity / Napój izotoniczny',
    category: 'Hydratacja',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Hydratacja'],
    fieldRoleLabel: 'Regulacja ciśnienia osmotycznego i uzupełnianie jonów',
    fieldTimingHint: 'Popijać małymi porcjami w trakcie całego wysiłku',
    fieldFunctionSummary:
      'Mieszanka sodu, potasu, magnezu oraz lekkich węglowodanów przyspieszająca wchłanianie wody w jelicie cienkim i przeciwdziałająca skurczom mięśniowym.',
    physiologicalMechanism:
      'Sód i glukoza współdziałają w kotransporterze SGLT1, zwiększając tempo retencji wody znacznie powyżej samej wody czystej, przy jednoczesnym odciążeniu żołądka.',
    fieldHandlingTip:
      'Rozpuść saszetkę w 300–500 ml czystej lub uzdatnionej tabletką Aquatabs wody; stosuj szczególnie podczas pocenia i w upale lub mroźnym suchym powietrzu.',
    matchIds: ['eng-c10', '24h-c11', 'fld-c9'],
    matchNames: ['Elektrolity', 'Napój izotoniczny / elektrolity'],
  },
  {
    slug: 'kawa-rozpuszczalna-i-herbata',
    canonicalName: 'Kawa rozpuszczalna i herbata',
    category: 'Hydratacja',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Hydratacja'],
    fieldRoleLabel: 'Wsparcie czujności, termika i rytuał regeneracji',
    fieldTimingHint: 'Poranny start (kawa) oraz wyciszenie na postoju (herbata)',
    fieldFunctionSummary:
      'Lekkie saszetki napojowe dostarczające kofeiny do podtrzymania koncentracji w długim marszu oraz ciepłego płynu budującego morale i komfort termiczny.',
    physiologicalMechanism:
      'Kofeina blokuje receptory adenozynowe, obniżając subiektywne odczucie zmęczenia i poprawiając mobilizację kwasów tłuszczowych w marszu; polifenole herbaty wspierają nawodnienie.',
    fieldHandlingTip:
      'Kawa rozpuszczalna rozpuszcza się również w zimnej wodzie w awaryjnej sytuacji bez palnika; unikaj kofeiny na 4–6 h przed snem.',
    matchIds: ['eng-c11', '24h-c12', 'fld-c10'],
    matchNames: ['Kawa rozpuszczalna i herbata'],
  },
  {
    slug: 'akcesoria-terenowe',
    canonicalName: 'Akcesoria terenowe (FRH, Aquatabs, higiena)',
    category: 'Akcesorium',
    groupHeading: GROUP_HEADING_BY_CATEGORY['Akcesorium'],
    fieldRoleLabel: 'Autonomia przygotowania posiłku, wody i higieny',
    fieldTimingHint: 'Bezpieczne przygotowanie wody oraz gorącego dania w polu',
    fieldFunctionSummary:
      'Zestaw krytycznych narzędzi logistycznych (bezpłomieniowy podgrzewacz Aidpol Speedy Hot, tabletki Aquatabs, łyżka, chusteczka, patyczki i worek na odpady) działających bez kuchenki ani ognia.',
    physiologicalMechanism:
      'Choć nie dostarcza kalorii (0 kcal), podgrzewacz zmniejsza koszt termoregulacji organizmu przez podanie ciepłego posiłku, a Aquatabs chroni przed patogenami wody naturalnej.',
    fieldHandlingTip:
      'Do podgrzewacza FRH dolej ~45 ml dowolnej wody w stanie ciekłym i zamknij rękaw na 8–10 min; 1 tabletka Aquatabs uzdatnia 1 L klarownej wody w 30 min.',
    matchIds: ['eng-c12', '24h-c13', 'fld-c11'],
    matchNames: [
      'Akcesoria terenowe LIGHT 12H',
      'Akcesoria terenowe CORE 24H',
      'Akcesoria terenowe VEGE',
    ],
  },
];

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildOccurrence(
  product: RationProduct,
  comp: RationComponent
): IngredientOccurrence {
  const energy = computeComponentEnergy(comp);
  const kcalPer100g =
    comp.weightG > 0 && energy.kcal > 0
      ? Math.round((energy.kcal / comp.weightG) * 100)
      : comp.weightG > 0 && energy.kcal === 0
        ? 0
        : null;

  const pKcal = comp.proteinG * 4;
  const cKcal = comp.carbsG * 4;
  const fKcal = comp.fatG * 9;
  const macroSum = pKcal + cKcal + fKcal;

  const macroEnergyShare =
    macroSum > 0
      ? {
          proteinPct: Math.round((pKcal / macroSum) * 100),
          carbsPct: Math.round((cKcal / macroSum) * 100),
          fatPct: Math.max(
            0,
            100 - Math.round((pKcal / macroSum) * 100) - Math.round((cKcal / macroSum) * 100)
          ),
        }
      : { proteinPct: 0, carbsPct: 0, fatPct: 0 };

  return {
    productId: product.id,
    productSlug: product.slug,
    productName: product.name,
    brandLine: product.brandLine,
    accentColor: product.accentColor,
    component: energy,
    kcalPer100g,
    macroEnergyShare,
  };
}

export const INGREDIENT_GLOSSARY: IngredientGlossaryEntry[] = GLOSSARY_PROFILES.map(
  (profile) => {
    const occurrences: IngredientOccurrence[] = [];

    for (const product of RATION_PRODUCTS) {
      for (const comp of product.components) {
        const idMatches = profile.matchIds.includes(comp.id);
        const nameMatches = profile.matchNames.some(
          (n) => normalizeKey(n) === normalizeKey(comp.name)
        );
        if (idMatches || nameMatches) {
          occurrences.push(buildOccurrence(product, comp));
        }
      }
    }

    return {
      slug: profile.slug,
      canonicalName: profile.canonicalName,
      category: profile.category,
      groupHeading: profile.groupHeading,
      fieldRoleLabel: profile.fieldRoleLabel,
      fieldTimingHint: profile.fieldTimingHint,
      fieldFunctionSummary: profile.fieldFunctionSummary,
      physiologicalMechanism: profile.physiologicalMechanism,
      fieldHandlingTip: profile.fieldHandlingTip,
      occurrences,
    };
  }
).filter((entry) => entry.occurrences.length > 0);

export function findGlossaryEntryByComponent(
  componentNameOrId: string,
  componentId?: string
): IngredientGlossaryEntry | null {
  if (componentId) {
    const byId = INGREDIENT_GLOSSARY.find((entry) =>
      entry.occurrences.some((occ) => occ.component.id === componentId)
    );
    if (byId) return byId;
  }

  const normalizedQuery = normalizeKey(componentNameOrId);
  if (!normalizedQuery) return null;

  const exactSlugOrName = INGREDIENT_GLOSSARY.find(
    (entry) =>
      entry.slug === componentNameOrId ||
      normalizeKey(entry.canonicalName) === normalizedQuery ||
      entry.occurrences.some((occ) => normalizeKey(occ.component.name) === normalizedQuery)
  );
  if (exactSlugOrName) return exactSlugOrName;

  const partialMatch = INGREDIENT_GLOSSARY.find(
    (entry) =>
      normalizeKey(entry.canonicalName).includes(normalizedQuery) ||
      normalizedQuery.includes(normalizeKey(entry.canonicalName)) ||
      entry.occurrences.some(
        (occ) =>
          normalizeKey(occ.component.name).includes(normalizedQuery) ||
          normalizedQuery.includes(normalizeKey(occ.component.name))
      )
  );
  return partialMatch ?? null;
}
