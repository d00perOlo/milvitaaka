import {
  computeRationNutrition,
  FIELD_TESTS,
  RATION_PRODUCTS,
  RationProduct,
  SYSTEM_EDITORIAL_IMAGE,
} from '../data/rations';
import { FAQ_ITEMS } from '../components/FAQSection';

export type SeoRouteState =
  | { view: 'home' }
  | { view: 'shop' }
  | { view: 'builder' }
  | { view: 'my-kit' }
  | { view: 'testing' }
  | { view: 'about' }
  | { view: 'product'; slug: string }
  | { view: 'manual'; slug: string };

export interface SeoMetadataPayload {
  title: string;
  description: string;
  ogType: 'website' | 'product' | 'article';
  canonicalUrl: string;
  imageUrl: string;
  imageAlt: string;
  productMeta?: {
    priceAmount: string;
    priceCurrency: string;
    availability: 'in stock' | 'out of stock';
    brand: string;
    retailerItemId: string;
  };
  jsonLd: Record<string, unknown>;
}

const SITE_NAME = 'MILVITA';
const DEFAULT_ALT = 'MILVITA — System modułowych racji terenowych LIGHT 12H, CORE 24H i VEGE';

interface HomeSectionSeoEntry {
  title: string;
  description: string;
}

const HOME_SECTION_SEO: Record<string, HomeSectionSeoEntry> = {
  'milvita-system': {
    title: 'System MILVITA — Modułowe racje polowe DROP 001',
    description:
      'Poznaj architekturę żywienia MILVITA: standaryzowane porcje, czytelne etykiety i pełna kontrola bilansu energetycznego w terenie.',
  },
  'product-lines': {
    title: 'Linie MILVITA: LIGHT 12H, CORE 24H i VEGE',
    description:
      'Porównaj trzy racje terenowe MILVITA — lekki pakiet LIGHT 12H, zestaw dobowy CORE 24H oraz w 100% roślinny wariant VEGE.',
  },
  'why-milvita': {
    title: 'Dlaczego MILVITA — Czysty skład i niska masa',
    description:
      'Sprawdź standard MILVITA: krótkie etykiety składników, sterylizacja retortowa o trwałości do 48 miesięcy i wysoka gęstość kaloryczna.',
  },
  'featured-products': {
    title: 'Katalog racji terenowych MILVITA DROP 001',
    description:
      'Wybierz jedną z trzech racji MILVITA: LIGHT 12H, CORE 24H lub roślinną VEGE. Porównuj cenę za 100 g, kaloryczność i masę netto oraz zamów online.',
  },
  'components-showcase': {
    title: 'Komponenty racji MILVITA — Dania, przekąski, FRH',
    description:
      'Zobacz zawartość modułów MILVITA: dania retortowe, bloki energetyczne, izotoniki i bezpłomieniowe podgrzewacze FRH gotowe w kilka minut.',
  },
  'system-workspace': {
    title: 'Planer ekwipunku i porównywarka racji MILVITA',
    description:
      'Dobierz rację terenową w finderze, porównaj gęstość kcal/100g na wykresie oraz oblicz wagę i zapas energii dla wielodniowej wyprawy.',
  },
  'knowledge-guides': {
    title: 'Wiedza i testy polowe MILVITA — Poradniki terenowe',
    description:
      'Przeczytaj poradniki o gęstości energetycznej, aktywacji podgrzewaczy FRH oraz przechowywaniu racji w warunkach zimowych i wysokogórskich.',
  },
  'faq-section': {
    title: 'FAQ MILVITA — Trwałość, woda i podgrzewanie FRH',
    description:
      'Odpowiedzi na pytania o termin przydatności do 48 mies., użycie bez ognia, podgrzewacze FRH na mrozie oraz wyliczenia makroskładników.',
  },
  'next-drop-section': {
    title: 'Lista premierowa MILVITA DROP 001 — Powiadomienia',
    description:
      'Zapisz się na powiadomienia o nowej partii racji terenowych MILVITA DROP 001, aktualizacjach receptur oraz dostępności zestawów polowych.',
  },
};

function toAbsoluteUrl(assetPath: string, origin: string): string {
  try {
    return new URL(assetPath, origin).href;
  } catch {
    return assetPath;
  }
}

function buildCanonicalUrl(route: SeoRouteState): string {
  if (typeof window === 'undefined') return '';
  const base = `${window.location.origin}${window.location.pathname}`;
  if (route.view === 'shop') return `${base}#/sklep`;
  if (route.view === 'builder') return `${base}#/buduj-racje`;
  if (route.view === 'my-kit') return `${base}#/my-kit`;
  if (route.view === 'testing') return `${base}#/testy`;
  if (route.view === 'about') return `${base}#/o-marce`;
  if (route.view === 'product') return `${base}#/produkt/${route.slug}`;
  if (route.view === 'manual') return `${base}#/instrukcja/${route.slug}`;
  return base;
}

function fitTitleLength(primary: string, fallback: string): string {
  if (primary.length <= 60) return primary;
  if (fallback.length <= 60) return fallback;
  return `${primary.slice(0, 57).trimEnd()}...`;
}

function fitDescriptionLength(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= 160) return normalized;
  const sliced = normalized.slice(0, 157);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[.,;:–—\s]+$/, '')}...`;
}

export function resolveRouteSeo(
  route: SeoRouteState,
  selectedProduct: RationProduct | null,
  activeSectionId: string | null = null
): SeoMetadataPayload {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://milvita.pl';
  const canonicalUrl = buildCanonicalUrl(route);
  const baseSiteUrl = canonicalUrl ? canonicalUrl.split('#')[0] : `${origin}/`;
  const defaultImage = toAbsoluteUrl(SYSTEM_EDITORIAL_IMAGE, origin);

  if (route.view === 'product' && selectedProduct) {
    const nut = computeRationNutrition(selectedProduct);
    const netKg = (nut.netFoodWeightG / 1000).toFixed(2);
    const title = fitTitleLength(
      `${selectedProduct.name} — Specyfikacja i skład`,
      `${selectedProduct.name} | MILVITA`
    );
    const longDesc = `${selectedProduct.name}: ${nut.kcal} kcal, ${netKg} kg netto, ${selectedProduct.durationHours}h wsparcia (${selectedProduct.pricePln} PLN). Sprawdź pełny skład, alergeny i zamów online.`;
    const compactDesc = `${selectedProduct.name}: ${nut.kcal} kcal, ${netKg} kg netto, ${selectedProduct.durationHours}h wsparcia (${selectedProduct.pricePln} PLN). Sprawdź skład i zamów DROP 001.`;
    const description = fitDescriptionLength(longDesc.length <= 160 ? longDesc : compactDesc);

    return {
      title,
      description,
      ogType: 'product',
      canonicalUrl,
      imageUrl: toAbsoluteUrl(selectedProduct.outdoorImage, origin),
      imageAlt: selectedProduct.outdoorAlt,
      productMeta: {
        priceAmount: String(selectedProduct.pricePln),
        priceCurrency: 'PLN',
        availability: selectedProduct.stockQuantity > 0 ? 'in stock' : 'out of stock',
        brand: SITE_NAME,
        retailerItemId: selectedProduct.sku,
      },
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Product',
            name: selectedProduct.name,
            sku: selectedProduct.sku,
            category: selectedProduct.category,
            description,
            image: [
              toAbsoluteUrl(selectedProduct.outdoorImage, origin),
              toAbsoluteUrl(selectedProduct.closeupImage, origin),
            ],
            brand: {
              '@type': 'Brand',
              name: SITE_NAME,
            },
            nutrition: {
              '@type': 'NutritionInformation',
              calories: `${nut.kcal} kcal`,
              proteinContent: `${nut.proteinG} g`,
              carbohydrateContent: `${nut.carbsG} g`,
              fatContent: `${nut.fatG} g`,
              fiberContent: `${nut.fiberG} g`,
            },
            offers: {
              '@type': 'Offer',
              url: canonicalUrl,
              priceCurrency: 'PLN',
              price: selectedProduct.pricePln,
              availability:
                selectedProduct.stockQuantity > 0
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: baseSiteUrl,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Catalog',
                item: `${baseSiteUrl}#/sklep`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: selectedProduct.name,
                item: canonicalUrl || `${origin}/#/produkt/${selectedProduct.slug}`,
              },
            ],
          },
        ],
      },
    };
  }

  if (route.view === 'manual' && selectedProduct) {
    const title = fitTitleLength(
      `Instrukcja polowa: ${selectedProduct.brandLine} — Przygotowanie FRH`,
      `Instrukcja obsługi ${selectedProduct.brandLine}`
    );
    const description = fitDescriptionLength(
      `Instrukcja przygotowania ${selectedProduct.name}: aktywacja podgrzewacza FRH, uzdatnianie ${selectedProduct.waterRequiredMl} ml wody, przechowywanie i alergeny.`
    );

    return {
      title,
      description,
      ogType: 'article',
      canonicalUrl,
      imageUrl: toAbsoluteUrl(selectedProduct.closeupImage, origin),
      imageAlt: selectedProduct.closeupAlt,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: `Instrukcja przygotowania ${selectedProduct.name}`,
        description,
        image: toAbsoluteUrl(selectedProduct.closeupImage, origin),
        totalTime: 'PT10M',
        step: selectedProduct.components.slice(0, 4).map((comp, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: comp.name,
          text: comp.preparation,
        })),
      },
    };
  }

  if (route.view === 'shop') {
    const title = fitTitleLength(
      'Sklep MILVITA DROP 001 — Racje LIGHT 12H, CORE 24H i VEGE',
      'Sklep MILVITA DROP 001 — Katalog racji terenowych'
    );
    const description = fitDescriptionLength(
      'Przeglądaj katalog racji terenowych MILVITA DROP 001. Filtruj zestawy mięsne i roślinne, porównuj kaloryczność oraz wagę i zamów online z szybką wysyłką.'
    );

    return {
      title,
      description,
      ogType: 'website',
      canonicalUrl,
      imageUrl: defaultImage,
      imageAlt: DEFAULT_ALT,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: 'pl',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: RATION_PRODUCTS.map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: item.name,
            url: `${baseSiteUrl}#/produkt/${item.slug}`,
          })),
        },
      },
    };
  }

  if (route.view === 'testing') {
    const title = fitTitleLength(
      'Testy terenowe MILVITA — Raporty polowe i prototypy',
      'Testy terenowe MILVITA — Raporty polowe'
    );
    const description = fitDescriptionLength(
      'Sprawdź raporty z zimowych i górskich testów terenowych MILVITA w Beskidach, Tatrach i nad Bałtykiem. Poznaj ewolucję receptur od V1 do DROP 001.'
    );

    return {
      title,
      description,
      ogType: 'article',
      canonicalUrl,
      imageUrl: defaultImage,
      imageAlt: DEFAULT_ALT,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        headline: title,
        description,
        image: defaultImage,
        url: canonicalUrl,
        inLanguage: 'pl',
        about: FIELD_TESTS.map((ft) => `${ft.blockCode}: ${ft.location} (${ft.duration})`),
      },
    };
  }

  if (route.view === 'builder') {
    const title = fitTitleLength(
      'Buduj własną rację MILVITA — Konfigurator 12H, 24H i 48H',
      'Konfigurator racji MILVITA — Build Your Own Ration'
    );
    const description = fitDescriptionLength(
      'Skomponuj własną rację żywnościową MILVITA (12H, 24H lub 48H). Wybierz dania, przekąski i napoje, kontrolując na żywo kcal, makroskładniki, wagę oraz cenę.'
    );

    return {
      title,
      description,
      ogType: 'website',
      canonicalUrl,
      imageUrl: defaultImage,
      imageAlt: DEFAULT_ALT,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: 'pl',
      },
    };
  }

  if (route.view === 'my-kit') {
    const title = fitTitleLength(
      'My Kit — Zapisane racje terenowe MILVITA',
      'My Kit MILVITA — Zapisane racje'
    );
    const description = fitDescriptionLength(
      'Przeglądaj zapisane racje terenowe MILVITA w widoku My Kit. Sprawdź sumaryczną kaloryczność, wagę ekwipunku i dodaj zestaw do koszyka online.'
    );

    return {
      title,
      description,
      ogType: 'website',
      canonicalUrl,
      imageUrl: defaultImage,
      imageAlt: DEFAULT_ALT,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: 'pl',
      },
    };
  }

  if (route.view === 'about') {
    const title = fitTitleLength(
      'O marce MILVITA — Filozofia systemu żywienia polowego',
      'O marce MILVITA — System żywienia polowego'
    );
    const description = fitDescriptionLength(
      'Poznaj założenia projektowe systemu MILVITA: przejrzysty skład, niska masa ekwipunku, bilans makroskładników i niezawodność racji terenowych DROP 001.'
    );

    return {
      title,
      description,
      ogType: 'website',
      canonicalUrl,
      imageUrl: defaultImage,
      imageAlt: DEFAULT_ALT,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: 'pl',
        mainEntity: {
          '@type': 'Organization',
          name: SITE_NAME,
          email: 'kontakt@milvita.pl',
          url: baseSiteUrl,
        },
      },
    };
  }

  // Default: Home view (supports dynamic section-level SERP snippets when scrolling main sections)
  const sectionSeo = activeSectionId ? HOME_SECTION_SEO[activeSectionId] : undefined;
  const homeTitle = fitTitleLength(
    sectionSeo?.title ?? 'MILVITA — Modułowe racje terenowe LIGHT, CORE i VEGE',
    'MILVITA — Modułowe racje terenowe'
  );
  const homeDescription = fitDescriptionLength(
    sectionSeo?.description ??
      'Odkryj modułowe racje żywnościowe MILVITA: LIGHT 12H, CORE 24H i roślinną VEGE. Sprawdź makroskładniki, gęstość kcal i skompletuj zestaw DROP 001.'
  );

  return {
    title: homeTitle,
    description: homeDescription,
    ogType: 'website',
    canonicalUrl,
    imageUrl: defaultImage,
    imageAlt: DEFAULT_ALT,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: SITE_NAME,
          url: baseSiteUrl,
          inLanguage: 'pl',
        },
        {
          '@type': 'Store',
          name: 'MILVITA — Modułowe racje terenowe LIGHT, CORE i VEGE',
          description: homeDescription,
          url: baseSiteUrl,
          image: defaultImage,
          currenciesAccepted: 'PLN',
          priceRange: '69–129 PLN',
          inLanguage: 'pl',
        },
        {
          '@type': 'FAQPage',
          mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    },
  };
}

function upsertMetaTag(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(attr: 'name' | 'property', key: string): void {
  const el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (el) {
    el.remove();
  }
}

function upsertCanonicalLink(href: string): void {
  if (!href) return;
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertStructuredData(jsonLd: Record<string, unknown>): void {
  const scriptId = 'milvita-structured-data';
  let script = document.getElementById(scriptId) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(jsonLd);
}

export function applyDocumentSeo(
  route: SeoRouteState,
  selectedProduct: RationProduct | null,
  activeSectionId: string | null = null
): void {
  if (typeof document === 'undefined') return;
  const seo = resolveRouteSeo(route, selectedProduct, activeSectionId);

  document.title = seo.title;

  upsertMetaTag('name', 'description', seo.description);
  upsertMetaTag('name', 'robots', 'index, follow');

  upsertMetaTag('property', 'og:type', seo.ogType);
  upsertMetaTag('property', 'og:site_name', SITE_NAME);
  upsertMetaTag('property', 'og:locale', 'pl_PL');
  upsertMetaTag('property', 'og:title', seo.title);
  upsertMetaTag('property', 'og:description', seo.description);
  upsertMetaTag('property', 'og:url', seo.canonicalUrl);
  upsertMetaTag('property', 'og:image', seo.imageUrl);
  upsertMetaTag('property', 'og:image:alt', seo.imageAlt);

  if (seo.productMeta) {
    upsertMetaTag('property', 'product:price:amount', seo.productMeta.priceAmount);
    upsertMetaTag('property', 'product:price:currency', seo.productMeta.priceCurrency);
    upsertMetaTag('property', 'product:availability', seo.productMeta.availability);
    upsertMetaTag('property', 'product:brand', seo.productMeta.brand);
    upsertMetaTag('property', 'product:retailer_item_id', seo.productMeta.retailerItemId);
  } else {
    removeMetaTag('property', 'product:price:amount');
    removeMetaTag('property', 'product:price:currency');
    removeMetaTag('property', 'product:availability');
    removeMetaTag('property', 'product:brand');
    removeMetaTag('property', 'product:retailer_item_id');
  }

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', seo.title);
  upsertMetaTag('name', 'twitter:description', seo.description);
  upsertMetaTag('name', 'twitter:image', seo.imageUrl);
  upsertMetaTag('name', 'twitter:image:alt', seo.imageAlt);

  upsertCanonicalLink(seo.canonicalUrl);
  upsertStructuredData(seo.jsonLd);
}
