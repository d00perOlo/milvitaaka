import { useState, type KeyboardEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PRODUCT_LINES, type ProductLineInfo } from '../data/rations';
import { getEditorialProductMedia } from '../data/editorialMedia';
import { RevealGridItem, RevealHeading } from './Reveal';

interface ProductLinesSectionProps {
  onSelectProduct: (slug: string) => void;
}

type LineId = ProductLineInfo['id'];
type EditorialAngle = 'packaging' | 'contents' | 'label';

const LINE_TO_PRODUCT_ID: Record<LineId, string> = {
  light: 'prod-energy',
  core: 'prod-24h',
  vege: 'prod-field',
};

const LINE_EDITORIAL_META: Record<
  LineId,
  {
    index: string;
    lineCode: 'LIGHT' | 'CORE' | 'VEGE';
    subtitle: string;
    tags: readonly string[];
  }
> = {
  light: {
    index: '01',
    lineCode: 'LIGHT',
    subtitle: 'Lekka mobilność · 12H',
    tags: ['LIGHT', '12H', '2084 kcal'],
  },
  core: {
    index: '02',
    lineCode: 'CORE',
    subtitle: 'Pełna doba · 24H',
    tags: ['CORE', '24H', '3200–3500 kcal'],
  },
  vege: {
    index: '03',
    lineCode: 'VEGE',
    subtitle: '100% roślinna · 12H',
    tags: ['VEGE', 'Roślinna', '2084 kcal'],
  },
};

export function ProductLinesSection({ onSelectProduct }: ProductLinesSectionProps) {
  const [angles, setAngles] = useState<Record<LineId, EditorialAngle>>({
    light: 'packaging',
    core: 'packaging',
    vege: 'packaging',
  });

  const setLineAngle = (id: LineId, angle: EditorialAngle) => {
    setAngles((prev) => (prev[id] === angle ? prev : { ...prev, [id]: angle }));
  };

  const setAllAngles = (angle: EditorialAngle) => {
    setAngles({ light: angle, core: angle, vege: angle });
  };

  const activeGlobalAngle: EditorialAngle | null =
    angles.light === angles.core && angles.core === angles.vege ? angles.light : null;

  const handleStageKeyDown = (e: KeyboardEvent<HTMLDivElement>, slug: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectProduct(slug);
    }
  };

  return (
    <section
      id="product-lines"
      aria-labelledby="product-lines-heading"
      className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3] dark:bg-[#171816] py-20 sm:py-28 transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <RevealHeading>
          <div className="flex flex-col gap-6 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-10 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                Kolekcja linii żywieniowych
              </p>
              <h2
                id="product-lines-heading"
                className="type-display-section mt-3 text-[#242522] dark:text-[#F1EEE5]"
              >
                Trzy linie. Przemyślana kuchnia w drodze.
              </h2>
              <p className="type-prose mt-4 text-sm sm:text-base text-[#5E5E56] dark:text-[#A3A39B]">
                Każda linia powstała z myślą o innym rytmie aktywności — od lekkiego podejścia po całodobowe przejście. Przełączaj ujęcia, aby zobaczyć opakowanie, strukturę składników i pełną tabelę odżywczą.
              </p>
            </div>

            {/* Global Editorial View Switcher */}
            <div
              role="group"
              aria-label="Widok wszystkich linii produktów"
              className="inline-flex flex-wrap self-start lg:self-end border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-1"
            >
              {(
                [
                  { id: 'packaging', label: 'Opakowanie' },
                  { id: 'contents', label: 'Składniki w kadrze' },
                  { id: 'label', label: 'Etykieta tył' },
                ] as const
              ).map((tab) => {
                const isActive = activeGlobalAngle === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAllAngles(tab.id)}
                    aria-pressed={isActive}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                        : 'text-[#5E5E56] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </RevealHeading>

        {/* Asymmetric Editorial Showcase Rows */}
        <div className="divide-y divide-[#242522]/12 dark:divide-[#F1EEE5]/12">
          {PRODUCT_LINES.map((item, idx) => {
            const meta = LINE_EDITORIAL_META[item.id];
            const media = getEditorialProductMedia(LINE_TO_PRODUCT_ID[item.id]);
            const activeAngle = angles[item.id];
            const isReversed = idx % 2 === 1;

            const activeVisual =
              activeAngle === 'packaging'
                ? {
                    src: item.image,
                    alt: item.alt,
                    fit: 'contain' as const,
                    caption: '01 · Opakowanie frontowe',
                  }
                : activeAngle === 'contents'
                  ? {
                      src: media.contentsImage,
                      alt: media.contentsAlt,
                      fit: 'cover' as const,
                      caption: '02 · Składniki i zawartość',
                    }
                  : {
                      src: item.backImage,
                      alt: item.backAlt,
                      fit: 'contain' as const,
                      caption: '03 · Tabela wartości odżywczych i skład',
                    };

            return (
              <RevealGridItem key={item.id} index={idx}>
                <article className="py-14 sm:py-20">
                  <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12 lg:items-center">
                    {/* Large Asymmetric Visual Stage (7 cols) */}
                    <div
                      className={`lg:col-span-7 ${
                        isReversed ? 'lg:order-2' : 'lg:order-1'
                      }`}
                    >
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-stretch">
                        {/* Primary Photograph (9 of 12 subcols on sm+) */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelectProduct(item.targetSlug)}
                          onKeyDown={(e) => handleStageKeyDown(e, item.targetSlug)}
                          aria-label={`${item.line} (${activeVisual.caption}) — otwórz kartę produktu`}
                          className={`group relative sm:col-span-9 aspect-[4/3] w-full overflow-hidden border border-[#242522]/10 dark:border-[#F1EEE5]/12 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] ${
                            activeVisual.fit === 'contain'
                              ? 'bg-[#FAF8F3] dark:bg-[#F1EEE5]/95'
                              : 'bg-[#F1EEE5] dark:bg-[#1F211E]'
                          }`}
                        >
                          <img
                            src={activeVisual.src}
                            alt={activeVisual.alt}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className={`h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.025] ${
                              activeVisual.fit === 'contain'
                                ? 'object-contain p-5 sm:p-8'
                                : 'object-cover'
                            }`}
                          />
                          <div
                            className="absolute inset-x-0 top-0 h-[3px]"
                            style={{ backgroundColor: item.accentColor }}
                            aria-hidden="true"
                          />
                        </div>

                        {/* Secondary Editorial Detail Thumbnails (3 of 12 subcols) */}
                        <div className="sm:col-span-3 grid grid-cols-3 sm:grid-cols-1 gap-2.5">
                          {(
                            [
                              {
                                id: 'packaging' as const,
                                label: 'Opakowanie',
                                src: item.image,
                                alt: item.alt,
                                contain: true,
                              },
                              {
                                id: 'contents' as const,
                                label: 'Zawartość',
                                src: media.contentsImage,
                                alt: media.contentsAlt,
                                contain: false,
                              },
                              {
                                id: 'label' as const,
                                label: 'Etykieta',
                                src: item.backImage,
                                alt: item.backAlt,
                                contain: true,
                              },
                            ] as const
                          ).map((thumb) => {
                            const selected = activeAngle === thumb.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setLineAngle(item.id, thumb.id)}
                                aria-pressed={selected}
                                className={`group/thumb relative flex flex-col justify-between overflow-hidden border text-left transition-colors ${
                                  selected
                                    ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E]'
                                    : 'border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF]/70 dark:bg-[#1F211E]/70 opacity-75 hover:opacity-100 hover:border-[#242522]/40 dark:hover:border-[#F1EEE5]/40'
                                }`}
                              >
                                <div
                                  className={`aspect-[4/3] w-full overflow-hidden ${
                                    thumb.contain
                                      ? 'bg-[#FAF8F3] dark:bg-[#F1EEE5]/95'
                                      : 'bg-[#F1EEE5] dark:bg-[#171816]'
                                  }`}
                                >
                                  <img
                                    src={thumb.src}
                                    alt={thumb.alt}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className={`h-full w-full transition-transform duration-300 group-hover/thumb:scale-[1.04] ${
                                      thumb.contain ? 'object-contain p-1.5' : 'object-cover'
                                    }`}
                                  />
                                </div>
                                <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#242522] dark:text-[#F1EEE5] truncate">
                                  {thumb.label}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                        <span>{activeVisual.caption}</span>
                        <span className="tabular-nums">{media.packagingNatureAlt.split('—')[0]}</span>
                      </div>
                    </div>

                    {/* Editorial Narrative & Specification Column (5 cols) */}
                    <div
                      className={`lg:col-span-5 ${
                        isReversed ? 'lg:order-1' : 'lg:order-2'
                      }`}
                    >
                      {/* Distinct Line Mark: LIGHT / CORE / VEGE */}
                      <div className="flex items-center justify-between gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
                        <div className="inline-flex items-center gap-2.5">
                          <span
                            className="inline-block h-3 w-3 shrink-0"
                            style={{ backgroundColor: item.accentColor }}
                            aria-hidden="true"
                          />
                          <span className="font-condensed text-sm font-semibold tracking-[0.14em] uppercase text-[#242522] dark:text-[#F1EEE5]">
                            {meta.lineCode}
                          </span>
                          <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                            {meta.subtitle}
                          </span>
                        </div>
                        <span className="type-mono-spec text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                          {meta.index}.
                        </span>
                      </div>

                      <h3 className="font-condensed mt-5 text-3xl sm:text-4xl font-medium leading-[1.06] tracking-[-0.02em] text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]">
                        {item.line}
                      </h3>

                      <p className="mt-2.5 text-base font-medium text-[#242522]/90 dark:text-[#F1EEE5]/90">
                        {item.tagline}
                      </p>

                      <p className="type-prose mt-3.5 text-sm leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                        {item.description}
                      </p>

                      {/* Spacious Hairline Nutrition & Weight Metrics */}
                      <dl className="mt-6 grid grid-cols-3 border-y border-[#242522]/12 dark:border-[#F1EEE5]/12 py-4 text-xs tabular-nums">
                        <div className="pr-3">
                          <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                            Energia
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {item.kcalLabel}
                          </dd>
                        </div>
                        <div className="border-l border-[#242522]/12 dark:border-[#F1EEE5]/12 px-3">
                          <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                            Masa netto
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {item.weightLabel}
                          </dd>
                        </div>
                        <div className="border-l border-[#242522]/12 dark:border-[#F1EEE5]/12 pl-3">
                          <dt className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                            Czas wsparcia
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {item.durationLabel}
                          </dd>
                        </div>
                      </dl>

                      {/* Culinary Contents Breakdown */}
                      <div className="mt-6 space-y-3">
                        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5]">
                          Kluczowe elementy zestawu
                        </div>
                        <ul className="space-y-3 text-xs sm:text-[13px] leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                          {item.compositionItems.map((comp) => (
                            <li
                              key={comp.label}
                              className="border-t border-[#242522]/8 dark:border-[#F1EEE5]/8 pt-2.5 first:border-t-0 first:pt-0"
                            >
                              <strong className="block font-bold uppercase tracking-[0.06em] text-[11px] text-[#242522] dark:text-[#F1EEE5] mb-1">
                                {comp.label}
                              </strong>
                              <span>{comp.value}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Single Clean Editorial CTA */}
                      <div className="mt-7 flex items-center justify-end border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-5">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(item.targetSlug)}
                          className="group/cta inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2.5 bg-[#242522] dark:bg-[#F1EEE5] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F3] dark:text-[#171816] transition-opacity duration-200 hover:opacity-85 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
                        >
                          <span>{item.ctaLabel}</span>
                          <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </RevealGridItem>
            );
          })}
        </div>
      </div>
    </section>
  );
}
