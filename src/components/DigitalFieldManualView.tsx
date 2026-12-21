import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Droplets,
  Flame,
  Snowflake,
  Thermometer,
} from 'lucide-react';
import { computeRationNutrition, RationProduct } from '../data/rations';
import { buildFieldManualUrl, RationQrSvg } from './RationQrManualCard';
import { RevealHeading } from './Reveal';

interface DigitalFieldManualViewProps {
  product: RationProduct;
  onBackToProduct: (slug: string) => void;
  onBackToShop: () => void;
}

export function DigitalFieldManualView({
  product,
  onBackToProduct,
  onBackToShop,
}: DigitalFieldManualViewProps) {
  const [copied, setCopied] = useState(false);
  const nutrition = useMemo(() => computeRationNutrition(product), [product]);
  const manualUrl = useMemo(() => buildFieldManualUrl(product.slug), [product.slug]);

  const hasFrhHeater = product.components.some((c) =>
    c.ingredients.toLowerCase().includes('speedy hot')
  );
  const hasWaterPurification = product.components.some((c) =>
    c.ingredients.toLowerCase().includes('aquatabs')
  );
  const isNoCookPack = product.mealsCount === 0;

  const scheduleRows = useMemo(() => {
    if (product.id === 'prod-field') {
      return [
        {
          window: '00H – 04H · Start i etap poranny',
          items:
            'Owsianka proteinowa roślinna (70 g) + kawa rozpuszczalna oraz porcja orzechów i daktyli.',
        },
        {
          window: '04H – 08H · Wysiłek główny',
          items:
            'Chili sin carne z ryżem (420 g, na ciepło w podgrzewaczu Aidpol Speedy Hot lub na zimno) z tortillami i Srirachą + elektrolity w 250 ml wody.',
        },
        {
          window: '08H – 12H · Zejście i regeneracja',
          items:
            'Baton proteinowy roślinny (50 g), owoce liofilizowane (30 g), herbata oraz tortilla z dżemem.',
        },
      ];
    }
    if (product.durationHours <= 12) {
      return [
        {
          window: '00H – 04H · Start i podejście',
          items:
            'Owsianka proteinowa (70 g) + kawa rozpuszczalna i mieszanka orzechów z pestkami (50 g).',
        },
        {
          window: '04H – 08H · Wysiłek główny',
          items:
            'Kurczak z ryżem i pieczarkami (420 g, na ciepło w Aidpol Speedy Hot lub na zimno) z tortillami i Srirachą + elektrolity w 250 ml wody.',
        },
        {
          window: '08H – 12H · Zejście i rezerwa',
          items:
            'Wołowina suszona Beef Jerky (50 g), baton proteinowy (50 g), daktyle (50 g) i owoce liofilizowane.',
        },
      ];
    }
    return [
      {
        window: '00H – 06H · Rozpoczęcie dnia',
        items:
          '1× tortilla z dżemem, daktylami i orzechami + kawa liofilizowana w 150 ml wody.',
      },
      {
        window: '06H – 14H · Marsz główny',
        items:
          'Kurczak z ryżem i pieczarkami (420 g, w Aidpol Speedy Hot lub na zimno) + izotonik (250 ml wody) + Beef Jerky.',
      },
      {
        window: '14H – 20H · Drugie okno wysiłkowe',
        items:
          'Wołowina z makaronem (420 g) z sosem Sriracha i oliwą + baton proteinowy i owoce liofilizowane.',
      },
      {
        window: '20H – 24H · Regeneracja nocna',
        items:
          'Gulasz wieprzowy z kaszą (420 g) z tortillą + druga porcja elektrolitów i ciepła herbata.',
      },
    ];
  }, [product.id, product.durationHours]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(manualUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] pb-20 transition-colors duration-200">
      <div className="mx-auto max-w-5xl px-5 pt-8 sm:px-6">
        {/* Breadcrumb Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onBackToProduct(product.slug)}
              className="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:opacity-70 transition-opacity"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Powrót do produktu</span>
            </button>
            <button
              type="button"
              onClick={onBackToShop}
              className="text-xs text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
            >
              Katalog główny
            </button>
          </div>

          <div className="type-mono-spec text-xs text-[#77776F] dark:text-[#A3A39B]">
            <span>CYFROWA INSTRUKCJA POLOWA</span>
            <span className="mx-2">/</span>
            <span>{product.sku}</span>
          </div>
        </div>

        {/* Manual Hero Card */}
        <header className="mt-8 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]">
          <div
            className="h-1.5 w-full"
            style={{ backgroundColor: product.accentColor }}
            aria-hidden="true"
          />
          <div className="grid grid-cols-1 gap-6 p-6 sm:p-8 md:grid-cols-12 md:items-center">
            <div className="md:col-span-8">
              <RevealHeading>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                  <span
                    className="inline-block h-2 w-2 shrink-0"
                    style={{ backgroundColor: product.accentColor }}
                    aria-hidden="true"
                  />
                  <span>
                    Digital Field Manual · {product.brandLine} · {product.sku}
                  </span>
                </div>
                <h1 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                  {product.name} — Instrukcja przygotowania i&nbsp;przechowywania
                </h1>
              </RevealHeading>

              <p className="type-prose mt-3 text-sm text-[#77776F] dark:text-[#A3A39B]">
                {product.summary} Poniższa dokumentacja terenowa określa bezpieczne metody
                spożycia, podgrzewania, przygotowania napojów oraz warunki magazynowania dla
                partii {product.dropStatus}.
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4 text-xs tabular-nums sm:grid-cols-4">
                <div>
                  <dt className="text-[10px] uppercase text-[#77776F] dark:text-[#A3A39B]">
                    Autonomia
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold">{product.durationHours} godzin</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-[#77776F] dark:text-[#A3A39B]">
                    Wymagana woda
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold">{product.waterRequiredMl} ml</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-[#77776F] dark:text-[#A3A39B]">
                    Trwałość
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold">
                    {product.shelfLifeMonths} miesięcy
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-[#77776F] dark:text-[#A3A39B]">
                    Energia / Brutto
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold">
                    {nutrition.kcal.toLocaleString('pl-PL')} kcal ·{' '}
                    {(nutrition.grossWeightG / 1000).toFixed(2)} kg
                  </dd>
                </div>
              </dl>
            </div>

            {/* Embedded QR Badge for verification / sharing */}
            <div className="md:col-span-4 flex flex-col items-start md:items-end justify-between border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-5 md:border-t-0 md:border-l md:pl-6 md:pt-0">
              <div className="border border-[#242522]/20 bg-[#FFFFFF] p-2.5">
                <RationQrSvg
                  value={manualUrl}
                  size={120}
                  label={`Kod QR instrukcji polowej ${product.sku}`}
                />
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3 py-1.5 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
                    <span>Skopiowano adres instrukcji</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kopiuj adres QR</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* SECTION 01: PREPARATION PROTOCOLS */}
        <section className="mt-10">
          <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
            <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
              01 · Procedura przygotowania
            </p>
            <h2 className="mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
              Sposób użycia posiłków i&nbsp;nawodnienia w&nbsp;terenie
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Protocol Card 1: Cold / Immediate */}
            <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                <Snowflake className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                <span>Spożycie na zimno (RTE)</span>
              </div>
              <h3 className="mt-2 text-lg font-medium text-[#242522] dark:text-[#F1EEE5]">
                {isNoCookPack
                  ? '100% gotowe bez wody i podgrzewania'
                  : 'Bezpośrednio z saszetki bez ognia'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                {isNoCookPack
                  ? 'Wszystkie batony, tabliczka kakao 70% i tabletki glukozowe są gotowe do zjedzenia w ruchu, nawet przy silnym mrozie i wietrze.'
                  : 'Każde danie główne zostało poddane sterylizacji termicznej. W warunkach szybkiego marszu lub braku czasu otwórz saszetkę przy bocznym nacięciu (tear-notch) i jedz na zimno.'}
              </p>
            </div>

            {/* Protocol Card 2: Heating */}
            <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                <Flame className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                <span>
                  {hasFrhHeater
                    ? 'Podgrzewacz FRH (bez ognia)'
                    : isNoCookPack
                      ? 'Stabilność termiczna'
                      : 'Podgrzewanie w naczyniu'}
                </span>
              </div>
              <h3 className="mt-2 text-lg font-medium text-[#242522] dark:text-[#F1EEE5]">
                {hasFrhHeater
                  ? 'Ciepły posiłek w 8–10 minut'
                  : isNoCookPack
                    ? 'Receptura mrozoodporna'
                    : 'Kąpiel wodna lub menażka'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                {hasFrhHeater
                  ? 'Wsuń zamkniętą saszetkę z daniem do rękawa FRH, dolej 45 ml dowolnej wody w stanie ciekłym, zagnij górną krawędź i oprzyj pod kątem. Unikaj wdychania pary przy otwieraniu.'
                  : isNoCookPack
                    ? 'Olej rzepakowy i pasta orzechowa utrzymują żujną konsystencję do -20°C; czekolada 70% nie topi się w kieszeni do +38°C.'
                    : 'Zanurz zamkniętą saszetkę na 6–8 minut w gorącej wodzie lub przełóż zawartość bezpośrednio do garnka turystycznego i podgrzej na małym płomieniu.'}
              </p>
            </div>

            {/* Protocol Card 3: Hydration & Water */}
            <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                <Droplets className="h-4 w-4 text-[#84CC16]" aria-hidden="true" />
                <span>Nawodnienie i woda</span>
              </div>
              <h3 className="mt-2 text-lg font-medium text-[#242522] dark:text-[#F1EEE5]">
                Bilans płynów: {product.waterRequiredMl} ml
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                {hasWaterPurification
                  ? 'Przed rozpuszczeniem izotoniku użyj dołączonych tabletek NaDCC: 1 tabletka na 1 litr wody, odczekaj minimum 30 minut przed spożyciem. Izotonik rozpuszczaj w 250–300 ml wody.'
                  : 'Rozpuść 1 saszetkę lub sztyft elektrolitowy w 250–300 ml czystej lub uzdatnionej wody i wstrząsaj przez ok. 20 sekund. Kawę lub espresso zalej 100–150 ml wody.'}
              </p>
            </div>
          </div>

          {/* Component-by-component exact preparation list */}
          <div className="mt-6 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E]">
            <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
              Wykaz przygotowania poszczególnych komponentów ({nutrition.components.length} pozycji)
            </div>
            <div className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10">
              {nutrition.components.map((comp, idx) => (
                <div
                  key={comp.id}
                  className="grid grid-cols-1 gap-2 px-5 py-3.5 text-xs md:grid-cols-12 md:items-center"
                >
                  <div className="md:col-span-5">
                    <span className="font-mono text-[11px] text-[#77776F] dark:text-[#A3A39B] mr-2">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {comp.name}
                    </span>
                    <span className="ml-2 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                      · {comp.portionLabel}
                    </span>
                  </div>
                  <div className="md:col-span-7 text-[#77776F] dark:text-[#A3A39B]">
                    {comp.preparation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 02: STORAGE & HANDLING */}
        <section className="mt-10">
          <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
            <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
              02 · Magazynowanie i opakowanie
            </p>
            <h2 className="mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
              Warunki przechowywania i&nbsp;gospodarka odpadami
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                <Thermometer className="h-4 w-4 text-[#242522] dark:text-[#F1EEE5]" aria-hidden="true" />
                <span>Zakres temperatur i trwałość</span>
              </div>
              <dl className="mt-3 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 text-xs tabular-nums">
                <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <dt className="text-[#77776F] dark:text-[#A3A39B]">Temperatura przechowywania</dt>
                  <dd className="font-semibold sm:text-right">-15°C do +30°C</dd>
                </div>
                <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <dt className="text-[#77776F] dark:text-[#A3A39B]">Okres przydatności</dt>
                  <dd className="font-semibold sm:text-right">{product.shelfLifeMonths} miesięcy od daty pakowania</dd>
                </div>
                <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <dt className="text-[#77776F] dark:text-[#A3A39B]">Bariera laminatu</dt>
                  <dd className="font-semibold sm:text-right">Wielowarstwowy AL/PE (wilgoć, UV, tlen)</dd>
                </div>
              </dl>
            </div>

            <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-5">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                Zasady terenowe i utylizacja odpadów
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                <li>
                  • Nie spożywaj dań z saszetek widocznie spuchniętych, przebitych lub rozwarstwionych na zgrzewie.
                </li>
                <li>
                  • Po zjedzeniu posiłku zroluj pustą saszetkę wzdłuż osi i schowaj ją z powrotem do głównego worka zbiorczego — ogranicza to objętość śmieci o ok. 60%.
                </li>
                {hasFrhHeater && (
                  <li>
                    • Zużyty podgrzewacz FRH po całkowitym ostygnięciu (min. 20 min) zabezpiecz w osobnym woreczku przed schowaniem do plecaka.
                  </li>
                )}
              </ul>
            </div>
          </div>
        </section>

        {/* SECTION 03: RECOMMENDED CONSUMPTION TIMELINE */}
        <section className="mt-10">
          <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
            <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
              03 · Harmonogram terenowy
            </p>
            <h2 className="mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
              Rekomendowany rozkład posiłków ({product.durationHours}H)
            </h2>
          </div>

          <div className="mt-5 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E]">
            {scheduleRows.map((row) => (
              <div
                key={row.window}
                className="grid grid-cols-1 gap-2 px-5 py-4 text-xs sm:grid-cols-12 sm:items-baseline"
              >
                <div className="sm:col-span-4 font-mono font-semibold text-[#242522] dark:text-[#F1EEE5] tabular-nums">
                  {row.window}
                </div>
                <div className="sm:col-span-8 leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                  {row.items}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
