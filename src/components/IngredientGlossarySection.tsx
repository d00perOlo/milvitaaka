import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Clock,
  Compass,
  Flame,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  findGlossaryEntryByComponent,
  INGREDIENT_GLOSSARY,
  IngredientGlossaryEntry,
  IngredientOccurrence,
  RationComponentCategory,
} from '../data/ingredientGlossary';
import { FieldStamp } from './FieldManualPrimitives';

export interface IngredientGlossarySelectionRequest {
  componentId?: string;
  componentName: string;
  productId?: string;
  nonce: number;
}

interface IngredientGlossarySectionProps {
  externalRequest?: IngredientGlossarySelectionRequest | null;
  onOpenProduct?: (slug: string) => void;
}

type CategoryFilter = 'Wszystkie' | RationComponentCategory;

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'Wszystkie', label: 'Wszystkie' },
  { id: 'Danie główne', label: 'Dania główne' },
  { id: 'Przekąska', label: 'Dodatki i przekąski' },
  { id: 'Hydratacja', label: 'Napoje' },
  { id: 'Akcesorium', label: 'Akcesoria' },
];

export function IngredientGlossarySection({
  externalRequest,
  onOpenProduct,
}: IngredientGlossarySectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('Wszystkie');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>(
    INGREDIENT_GLOSSARY[0]?.slug ?? ''
  );
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [highlightedFromProduct, setHighlightedFromProduct] = useState(false);
  const dossierRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!externalRequest) return;
    const matched = findGlossaryEntryByComponent(
      externalRequest.componentName,
      externalRequest.componentId
    );
    if (!matched) return;

    setCategoryFilter('Wszystkie');
    setSearchQuery('');
    setSelectedSlug(matched.slug);

    if (
      externalRequest.productId &&
      matched.occurrences.some((occ) => occ.productId === externalRequest.productId)
    ) {
      setSelectedProductId(externalRequest.productId);
    } else {
      setSelectedProductId(matched.occurrences[0]?.productId ?? null);
    }

    setHighlightedFromProduct(true);
    const timer = window.setTimeout(() => setHighlightedFromProduct(false), 2200);
    return () => window.clearTimeout(timer);
  }, [externalRequest]);

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return INGREDIENT_GLOSSARY.filter((entry) => {
      if (categoryFilter !== 'Wszystkie' && entry.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return (
        entry.canonicalName.toLowerCase().includes(query) ||
        entry.fieldRoleLabel.toLowerCase().includes(query) ||
        entry.fieldFunctionSummary.toLowerCase().includes(query) ||
        entry.occurrences.some(
          (occ) =>
            occ.component.ingredients.toLowerCase().includes(query) ||
            occ.brandLine.toLowerCase().includes(query)
        )
      );
    });
  }, [categoryFilter, searchQuery]);

  const activeEntry: IngredientGlossaryEntry | undefined = useMemo(() => {
    return (
      filteredEntries.find((e) => e.slug === selectedSlug) ??
      INGREDIENT_GLOSSARY.find((e) => e.slug === selectedSlug) ??
      filteredEntries[0] ??
      INGREDIENT_GLOSSARY[0]
    );
  }, [filteredEntries, selectedSlug]);

  const activeOccurrence: IngredientOccurrence | undefined = useMemo(() => {
    if (!activeEntry) return undefined;
    if (selectedProductId) {
      const exact = activeEntry.occurrences.find(
        (occ) => occ.productId === selectedProductId
      );
      if (exact) return exact;
    }
    return activeEntry.occurrences[0];
  }, [activeEntry, selectedProductId]);

  const handleSelectEntry = (entry: IngredientGlossaryEntry) => {
    setSelectedSlug(entry.slug);
    setSelectedProductId(entry.occurrences[0]?.productId ?? null);
    setHighlightedFromProduct(false);
    if (window.innerWidth < 1024 && dossierRef.current) {
      dossierRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  if (!activeEntry || !activeOccurrence) return null;

  const comp = activeOccurrence.component;
  const macroTotal =
    activeOccurrence.macroEnergyShare.proteinPct +
    activeOccurrence.macroEnergyShare.carbsPct +
    activeOccurrence.macroEnergyShare.fatPct;

  return (
    <div
      id="ingredient-glossary"
      aria-labelledby="ingredient-glossary-heading"
      className="mt-12 scroll-mt-20 border border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#F1EEE5]/45 dark:bg-[#171816]/75 p-5 sm:p-8"
    >
      {/* Glossary Header */}
      <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
              Interaktywny słownik składników · Wiedza
            </p>
            <FieldStamp label="GLOSSARY // 17" />
          </div>
          <h3
            id="ingredient-glossary-heading"
            className="font-condensed mt-2 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]"
          >
            Wartość odżywcza i funkcja każdego składnika w diecie polowej
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
            Kliknij dowolny składnik z listy poniżej lub bezpośrednio w karcie produktu, aby sprawdzić jego dokładny bilans kaloryczny, profil makroskładników i zadanie fizjologiczne w terenie.
          </p>
        </div>

        <div className="type-mono-spec text-xs text-[#5E5E56] dark:text-[#A3A39B] tabular-nums shrink-0">
          {filteredEntries.length} z {INGREDIENT_GLOSSARY.length} pozycji słownika
        </div>
      </div>

      {/* Category Filters & Search Input */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filtruj składniki według grupy"
          className="flex flex-wrap gap-1.5"
        >
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === 'Wszystkie'
                ? INGREDIENT_GLOSSARY.length
                : INGREDIENT_GLOSSARY.filter((e) => e.category === tab.id).length;
            const isSelected = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[36px] border px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  isSelected
                    ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                    : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FAF8F3] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#5E5E56] dark:text-[#A3A39B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Szukaj składnika lub roli..."
            aria-label="Szukaj składnika w słowniku"
            className="min-h-[38px] w-full border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FAF8F3] dark:bg-[#171816] py-1.5 pr-8 pl-9 text-xs text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#5E5E56]/70 dark:placeholder:text-[#A3A39B]/70 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Wyczyść wyszukiwanie"
              className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-[#5E5E56] hover:text-[#242522] dark:text-[#A3A39B] dark:hover:text-[#F1EEE5]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Master-Detail Interactive Split (on mobile Dossier renders first so clicked ingredient is visible immediately) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Right/Top Detail Dossier (7 cols on lg) */}
        <div
          id="ingredient-glossary-dossier"
          ref={dossierRef}
          tabIndex={-1}
          aria-live="polite"
          className={`order-1 lg:order-2 lg:col-span-7 border bg-[#FAF8F3] dark:bg-[#171816] transition-all duration-300 ${
            highlightedFromProduct
              ? 'border-[#242522] dark:border-[#F1EEE5] ring-2 ring-[#242522]/25 dark:ring-[#F1EEE5]/25'
              : 'border-[#242522]/15 dark:border-[#F1EEE5]/15'
          }`}
        >
          {/* Top accent line for active ration */}
          <div
            className="h-[3px] w-full"
            style={{ backgroundColor: activeOccurrence.accentColor }}
            aria-hidden="true"
          />

          <div className="p-5 sm:p-7">
            {/* Context strip & Ration Line Variants Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B]">
                  <BookOpen className="h-3.5 w-3.5 text-[#242522] dark:text-[#F1EEE5]" aria-hidden="true" />
                  <span>{activeEntry.groupHeading}</span>
                  {highlightedFromProduct && (
                    <span className="inline-flex items-center gap-1 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-2 py-0.5 text-[10px] font-semibold text-[#242522] dark:text-[#F1EEE5]">
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                      Wybrano z karty produktu
                    </span>
                  )}
                </div>
                <h4 className="font-condensed mt-2 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]">
                  {activeEntry.canonicalName}
                </h4>
                <p className="mt-1 text-xs font-medium text-[#5E5E56] dark:text-[#A3A39B]">
                  {activeEntry.fieldRoleLabel}
                </p>
              </div>

              {/* Variant tabs across MILVITA lines */}
              <div className="flex flex-col items-start sm:items-end gap-1.5">
                <span className="type-mono-spec text-[10px] uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                  Występowanie w liniach ({activeEntry.occurrences.length})
                </span>
                <div
                  role="group"
                  aria-label="Wybierz wariant w racji MILVITA"
                  className="flex flex-wrap gap-1.5"
                >
                  {activeEntry.occurrences.map((occ) => {
                    const isSelectedOcc = occ.productId === activeOccurrence.productId;
                    return (
                      <button
                        key={`${occ.productId}-${occ.component.id}`}
                        type="button"
                        aria-pressed={isSelectedOcc}
                        onClick={() => setSelectedProductId(occ.productId)}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                          isSelectedOcc
                            ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                            : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                        }`}
                      >
                        <span
                          className="inline-block h-2 w-2 shrink-0"
                          style={{ backgroundColor: occ.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{occ.brandLine.replace('MILVITA ', '')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Nutritional Telemetry Panel */}
            <div className="mt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h5 className="type-kicker text-[11px] font-bold text-[#242522] dark:text-[#F1EEE5]">
                  Wartość odżywcza ({activeOccurrence.brandLine})
                </h5>
                <span className="type-mono-spec text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                  {comp.portionLabel}
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-px border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#242522]/15 dark:bg-[#F1EEE5]/15 sm:grid-cols-4 tabular-nums">
                <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
                  <dt className="text-[10px] font-medium uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                    Energia porcji
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {comp.kcal.toLocaleString('pl-PL')} kcal
                  </dd>
                  <dd className="type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
                    {comp.kj.toLocaleString('pl-PL')} kJ
                  </dd>
                </div>

                <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
                  <dt className="text-[10px] font-medium uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                    Masa i gęstość
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {comp.weightG} g
                  </dd>
                  <dd className="type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
                    {activeOccurrence.kcalPer100g !== null
                      ? `${activeOccurrence.kcalPer100g} kcal / 100 g`
                      : 'Akcesorium'}
                  </dd>
                </div>

                <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
                  <dt className="text-[10px] font-medium uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                    Białko / Węglowodany
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {comp.proteinG} g / {comp.carbsG} g
                  </dd>
                  <dd className="type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
                    B {activeOccurrence.macroEnergyShare.proteinPct}% · W{' '}
                    {activeOccurrence.macroEnergyShare.carbsPct}% kcal
                  </dd>
                </div>

                <div className="bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
                  <dt className="text-[10px] font-medium uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                    Tłuszcze / Błonnik
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    {comp.fatG} g / {comp.fiberG} g
                  </dd>
                  <dd className="type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B]">
                    T {activeOccurrence.macroEnergyShare.fatPct}% kcal
                  </dd>
                </div>
              </dl>

              {/* Energy Proportion Bar */}
              {macroTotal > 0 && (
                <div className="mt-3">
                  <div
                    className="flex h-2 w-full overflow-hidden border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E]"
                    aria-label={`Udział kalorii: białko ${activeOccurrence.macroEnergyShare.proteinPct}%, węglowodany ${activeOccurrence.macroEnergyShare.carbsPct}%, tłuszcze ${activeOccurrence.macroEnergyShare.fatPct}%`}
                  >
                    {activeOccurrence.macroEnergyShare.proteinPct > 0 && (
                      <div
                        style={{ width: `${activeOccurrence.macroEnergyShare.proteinPct}%` }}
                        className="bg-[#242522] dark:bg-[#F1EEE5]"
                        title={`Białko: ${activeOccurrence.macroEnergyShare.proteinPct}%`}
                      />
                    )}
                    {activeOccurrence.macroEnergyShare.carbsPct > 0 && (
                      <div
                        style={{ width: `${activeOccurrence.macroEnergyShare.carbsPct}%` }}
                        className="bg-[#14B8A6]"
                        title={`Węglowodany: ${activeOccurrence.macroEnergyShare.carbsPct}%`}
                      />
                    )}
                    {activeOccurrence.macroEnergyShare.fatPct > 0 && (
                      <div
                        style={{ width: `${activeOccurrence.macroEnergyShare.fatPct}%` }}
                        className="bg-[#D97706]"
                        title={`Tłuszcze: ${activeOccurrence.macroEnergyShare.fatPct}%`}
                      />
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5E5E56] dark:text-[#A3A39B] tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2 w-2 bg-[#242522] dark:bg-[#F1EEE5]" aria-hidden="true" />
                      Białko {activeOccurrence.macroEnergyShare.proteinPct}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2 w-2 bg-[#14B8A6]" aria-hidden="true" />
                      Węglowodany {activeOccurrence.macroEnergyShare.carbsPct}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2 w-2 bg-[#D97706]" aria-hidden="true" />
                      Tłuszcze {activeOccurrence.macroEnergyShare.fatPct}%
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Function in Field Diet Dossier */}
            <div className="mt-6 space-y-3 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5]">
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Funkcja w diecie polowej</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                    <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Zadanie żywieniowe</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                    {activeEntry.fieldFunctionSummary}
                  </p>
                </div>

                <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                    <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Fizjologia w wysiłku</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                    {activeEntry.physiologicalMechanism}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Optymalny moment użycia</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                    {activeEntry.fieldTimingHint}
                  </p>
                </div>

                <div className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                    Wskazówka terenowa
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                    {activeEntry.fieldHandlingTip}
                  </p>
                </div>
              </div>
            </div>

            {/* Source Ingredients & Product Card Link */}
            <div className="mt-5 flex flex-col gap-3 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="text-xs leading-relaxed text-[#5E5E56] dark:text-[#A3A39B]">
                <div>
                  <strong className="font-semibold uppercase text-[10px] tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                    Skład surowcowy:{' '}
                  </strong>
                  {comp.ingredients}
                </div>
                <div className="mt-1">
                  <strong className="font-semibold uppercase text-[10px] tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                    Przygotowanie:{' '}
                  </strong>
                  {comp.preparation}
                </div>
              </div>

              {onOpenProduct && (
                <button
                  type="button"
                  onClick={() => onOpenProduct(activeOccurrence.productSlug)}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5] transition-colors hover:border-[#242522] dark:hover:border-[#F1EEE5] whitespace-nowrap"
                >
                  <span>Otwórz {activeOccurrence.brandLine.replace('MILVITA ', '')}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Left/Bottom Selectable Ingredient Directory (5 cols on lg) */}
        <div className="order-2 lg:order-1 lg:col-span-5">
          {filteredEntries.length === 0 ? (
            <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3] dark:bg-[#171816] p-6 text-center">
              <p className="text-sm font-medium text-[#242522] dark:text-[#F1EEE5]">
                Brak składnika pasującego do „{searchQuery}”
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('Wszystkie');
                  setSearchQuery('');
                }}
                className="mt-3 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]"
              >
                Pokaż wszystkie składniki
              </button>
            </div>
          ) : (
            <div
              role="listbox"
              aria-label="Lista składników systemu MILVITA"
              className="max-h-[340px] lg:max-h-[560px] overflow-y-auto divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FAF8F3] dark:bg-[#171816]"
            >
              {filteredEntries.map((entry) => {
                const isSelected = activeEntry.slug === entry.slug;
                const kcalValues = entry.occurrences.map((o) => o.component.kcal);
                const minKcal = Math.min(...kcalValues);
                const maxKcal = Math.max(...kcalValues);
                const kcalRangeLabel =
                  minKcal === maxKcal
                    ? `${minKcal.toLocaleString('pl-PL')} kcal`
                    : `${minKcal.toLocaleString('pl-PL')}–${maxKcal.toLocaleString('pl-PL')} kcal`;

                return (
                  <button
                    key={entry.slug}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectEntry(entry)}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                        : 'bg-transparent text-[#242522] dark:text-[#F1EEE5] hover:bg-[#FFFFFF] dark:hover:bg-[#1F211E]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-[10px] font-bold uppercase tracking-[0.11em] ${
                          isSelected
                            ? 'text-[#FAF8F3]/75 dark:text-[#171816]/75'
                            : 'text-[#5E5E56] dark:text-[#A3A39B]'
                        }`}
                      >
                        {entry.groupHeading}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold leading-snug">
                        {entry.canonicalName}
                      </div>
                      <div
                        className={`mt-1 text-xs line-clamp-1 ${
                          isSelected
                            ? 'text-[#FAF8F3]/80 dark:text-[#171816]/80'
                            : 'text-[#5E5E56] dark:text-[#A3A39B]'
                        }`}
                      >
                        {entry.fieldRoleLabel}
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <div className="type-mono-spec text-xs font-semibold">
                        {kcalRangeLabel}
                      </div>
                      <div
                        className={`mt-1 flex items-center justify-end gap-1 ${
                          isSelected
                            ? 'text-[#FAF8F3]/75 dark:text-[#171816]/75'
                            : 'text-[#5E5E56] dark:text-[#A3A39B]'
                        }`}
                      >
                        {entry.occurrences.map((occ) => (
                          <span
                            key={occ.productId}
                            className="inline-block h-2 w-2"
                            style={{ backgroundColor: occ.accentColor }}
                            title={occ.brandLine}
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
