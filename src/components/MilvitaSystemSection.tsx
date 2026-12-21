import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { SYSTEM_COLLECTION_TRIO_IMAGE } from '../data/rations';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import {
  LightboxGalleryItem,
  ProductGalleryLightbox,
} from './ProductGalleryLightbox';
import { RevealHeading } from './Reveal';
import { TopographicBackground } from './TopographicBackground';

interface MilvitaSystemSectionProps {
  onExploreShop: () => void;
  onJumpToTools: () => void;
}

const TRIO_LIGHTBOX_ITEMS: LightboxGalleryItem[] = [
  {
    key: 'system-trio',
    indexLabel: '01',
    title: 'Trzy linie. Jeden system żywienia.',
    subtitle: 'LIGHT 12H · CORE 24H · VEGE',
    src: SYSTEM_COLLECTION_TRIO_IMAGE,
    alt: 'Trzy linie racji żywnościowych MILVITA w jednolitym systemie opakowań Deep Petrol (#07545A): LIGHT 12H, CORE 24H oraz VEGE',
  },
];

export function MilvitaSystemSection({
  onExploreShop,
  onJumpToTools,
}: MilvitaSystemSectionProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const pillars = [
    {
      index: '01',
      title: 'Jedna architektura opakowania Deep Petrol',
      text: 'Spójny matowy kolor bazowy Deep Petrol (#07545A), białe logo MILVITA i subtelne linie topograficzne. Każda linia produktowa wyróżnia się wyłącznie cienkim paskiem identyfikacyjnym.',
    },
    {
      index: '02',
      title: 'Modułowe komponowanie zapasu',
      text: 'Posiłki, przekąski i\u00A0napoje, które można łączyć według własnych potrzeb, planowanego czasu aktywności i\u00A0wymagań energetycznych.',
    },
    {
      index: '03',
      title: 'Precyzyjny bilans energetyczny',
      text: 'Kontrola masy, kaloryczności i\u00A0makroskładników na podstawie danych składników. Każdy element racji ma określoną funkcję w\u00A0całym zestawie.',
    },
  ];

  return (
    <section
      id="milvita-system"
      className="relative overflow-hidden border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] py-16 sm:py-24 transition-colors duration-200"
    >
      <FieldManualGrain />
      <TopographicBackground variant="light" />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <RevealHeading>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  MILVITA SYSTEM
                </p>
                <FieldStamp label="LOT 001" />
              </div>
              <h2 className="type-display-section mt-3 text-[#242522] dark:text-[#F1EEE5]">
                Nowoczesne żywienie terenowe zaprojektowane jak precyzyjny ekwipunek.
              </h2>
            </RevealHeading>

            <p className="type-prose mt-5 text-[#77776F] dark:text-[#A3A39B]">
              Żywienie w&nbsp;terenie nie powinno być przypadkowe. MILVITA projektuje racje jako przemyślany system: od wartości energetycznej i&nbsp;masy produktów po skład, funkcjonalność i&nbsp;gotowość do spożycia.
            </p>

            <dl className="mt-8 space-y-5 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-6">
              {pillars.map((item) => (
                <div key={item.index} className="grid grid-cols-[2.25rem_1fr] gap-3">
                  <dt className="type-mono-spec text-xs font-medium text-[#77776F] dark:text-[#A3A39B] pt-0.5">
                    {item.index}
                  </dt>
                  <dd>
                    <div className="text-base font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {item.title}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                      {item.text}
                    </p>
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onExploreShop}
                className="w-full sm:w-auto min-h-[44px] bg-[#242522] dark:bg-[#F1EEE5] px-5 sm:px-6 py-3 text-center text-xs font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] transition-opacity hover:opacity-85 whitespace-normal sm:whitespace-nowrap shrink-0"
              >
                Przeglądaj wszystkie produkty
              </button>
              <button
                type="button"
                onClick={onJumpToTools}
                className="w-full sm:w-auto min-h-[44px] border border-[#242522]/30 dark:border-[#F1EEE5]/30 px-5 sm:px-6 py-3 text-center text-xs font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5] transition-colors hover:border-[#242522] dark:hover:border-[#F1EEE5] whitespace-normal sm:whitespace-nowrap shrink-0"
              >
                Skomponuj własny zestaw
              </button>
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-6">
            <figure className="overflow-hidden border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5] dark:bg-[#171816]">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Powiększ zdjęcie kolekcji MILVITA LIGHT 12H, CORE 24H i VEGE w Lightboxie"
                className="group relative block aspect-[3/2] w-full overflow-hidden bg-[#06181A] text-left cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
              >
                <img
                  src={SYSTEM_COLLECTION_TRIO_IMAGE}
                  alt="Trzy linie racji żywnościowych MILVITA w jednolitym systemie opakowań Deep Petrol (#07545A): LIGHT 12H, CORE 24H oraz VEGE"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain object-center brightness-[1.02] contrast-[1.02] transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center border border-[#FAF8F3]/35 bg-[#171816]/75 text-[#FAF8F3] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </span>
              </button>
              <figcaption className="flex flex-col gap-1 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 px-4 py-3 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                <span className="text-[#242522]/85 dark:text-[#F1EEE5]/85">
                  Trzy linie. Jeden system żywienia.
                </span>
                <span className="type-mono-spec uppercase">
                  LIGHT 12H · CORE 24H · VEGE
                </span>
              </figcaption>
            </figure>
          </div>
        </div>
      </div>

      <ProductGalleryLightbox
        isOpen={lightboxOpen}
        items={TRIO_LIGHTBOX_ITEMS}
        activeIndex={0}
        onChangeIndex={() => {}}
        onClose={() => setLightboxOpen(false)}
      />
    </section>
  );
}
