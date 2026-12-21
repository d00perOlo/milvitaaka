import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Plus,
  Zap,
} from 'lucide-react';
import {
  KitEnergySuggestion,
  KitEnergySuggestionPlan,
} from '../utils/kitEnergySuggestions';
import { RationDietFilter, RationDietFilterValue } from './RationDietFilter';
import { RevealScaleItem } from './Reveal';

interface KitSmartSubstitutionsProps {
  plan: KitEnergySuggestionPlan;
  dietFilter: RationDietFilterValue;
  onDietFilterChange: (next: RationDietFilterValue) => void;
  onApplySuggestion: (suggestion: KitEnergySuggestion) => void;
  onSelectProduct: (slug: string) => void;
}

export function KitSmartSubstitutions({
  plan,
  dietFilter,
  onDietFilterChange,
  onApplySuggestion,
  onSelectProduct,
}: KitSmartSubstitutionsProps) {
  const [recentAppliedId, setRecentAppliedId] = useState<string | null>(null);

  const handleApply = (suggestion: KitEnergySuggestion) => {
    onApplySuggestion(suggestion);
    setRecentAppliedId(suggestion.id);
    window.setTimeout(() => {
      setRecentAppliedId((curr) => (curr === suggestion.id ? null : curr));
    }, 1600);
  };

  return (
    <section
      aria-label="Sugestie inteligentnych zamienników energetycznych dla My Kit"
      className="mt-8 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
    >
      {/* Header + Diet Filter */}
      <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            <Zap className="h-3.5 w-3.5 shrink-0 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
            <span>Inteligentne zamienniki i uzupełnienia energii</span>
            {plan.hasDeficit && (
              <>
                <span aria-hidden="true">·</span>
                <span className="type-mono-spec text-[#B91C1C] dark:text-[#F87171]">
                  Deficyt -{plan.deficitKcal.toLocaleString('pl-PL')} kcal
                </span>
              </>
            )}
          </div>

          <h2 className="font-condensed mt-1 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5]">
            {plan.hasDeficit
              ? 'Propozycje uzupełnienia brakującej energii'
              : 'Bilans energetyczny My Kit zabezpieczony'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B] max-w-2xl">
            {plan.dietFilterNote}
          </p>
        </div>

        <div className="shrink-0">
          <RationDietFilter value={dietFilter} onChange={onDietFilterChange} />
        </div>
      </div>

      {/* Body */}
      {!plan.hasDeficit ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3 bg-[#FAF8F3]/75 dark:bg-[#171816]/60 px-5 py-4 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <div className="flex items-start gap-2.5 text-[#242522] dark:text-[#F1EEE5]">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#14B8A6]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              <strong>Brak niedoboru energii:</strong> zestaw dostarcza{' '}
              <span className="type-mono-spec font-semibold">
                {plan.kitKcal.toLocaleString('pl-PL')} kcal
              </span>{' '}
              przy zapotrzebowaniu{' '}
              <span className="type-mono-spec font-semibold">
                {plan.targetKcal.toLocaleString('pl-PL')} kcal
              </span>
              . Jeśli zwiększysz intensywność lub długość wyprawy, system automatycznie zaproponuje{' '}
              <strong>Energy Bar</strong> lub dodatkową porcję dopasowaną do wybranego filtra diety.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-5 sm:p-6 bg-[#FAF8F3]/60 dark:bg-[#171816]/45">
          <div
            className={`grid grid-cols-1 gap-4 ${
              plan.suggestions.length >= 3
                ? 'lg:grid-cols-3'
                : 'md:grid-cols-2'
            }`}
          >
            {plan.suggestions.map((suggestion, idx) => {
              const isJustApplied = recentAppliedId === suggestion.id;
              const isSwap = suggestion.actionMode === 'swap';

              return (
                <RevealScaleItem
                  key={suggestion.id}
                  index={idx}
                  initialScale={0.97}
                  yOffset={14}
                  className="flex h-full flex-col justify-between border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
                >
                  <div>
                    {/* Top accent bar */}
                    <div
                      className="h-[3px] w-full"
                      style={{ backgroundColor: suggestion.product.accentColor }}
                      aria-hidden="true"
                    />

                    <div className="p-4 sm:p-5">
                      {/* Unboxed metadata line */}
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                          <span
                            className="inline-block h-2 w-2 shrink-0"
                            style={{ backgroundColor: suggestion.product.accentColor }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{suggestion.categoryBadge}</span>
                        </span>
                        <span className="type-mono-spec shrink-0 text-[#242522] dark:text-[#F1EEE5]">
                          {suggestion.product.dietaryType === 'plant-based'
                            ? 'ROŚLINNE'
                            : 'MIĘSNE / CORE'}
                        </span>
                      </div>

                      {/* Thumbnail + Title */}
                      <div className="mt-3 flex items-start gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FAF8F3] dark:bg-[#171816]">
                          <img
                            src={suggestion.product.outdoorImage}
                            alt={suggestion.product.outdoorAlt}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className={`h-full w-full ${
                              suggestion.product.imageFit === 'contain'
                                ? 'object-contain p-1.5'
                                : 'object-cover'
                            }`}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-condensed text-lg font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]">
                            {suggestion.title}
                          </h3>
                          <p className="mt-0.5 text-[11px] font-medium text-[#77776F] dark:text-[#A3A39B] truncate">
                            {suggestion.product.name}
                          </p>
                        </div>
                      </div>

                      {/* Energy Boost & Projected Coverage */}
                      <div className="mt-4 grid grid-cols-2 gap-3 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 py-3 tabular-nums">
                        <div>
                          <div className="text-[10px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                            Bilans po dodaniu
                          </div>
                          <div className="font-condensed mt-0.5 text-2xl font-medium leading-none text-[#0F766E] dark:text-[#14B8A6]">
                            +{suggestion.addedKcal.toLocaleString('pl-PL')} kcal
                          </div>
                          <div className="mt-1 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                            {isSwap
                              ? `Zamiana 1:1 (z ${suggestion.unitKcal.toLocaleString('pl-PL')} kcal)`
                              : `${suggestion.recommendedQty}× po ${suggestion.unitKcal.toLocaleString('pl-PL')} kcal`}
                          </div>
                        </div>

                        <div className="border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 pl-3">
                          <div className="text-[10px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                            Pokrycie wyprawy
                          </div>
                          <div className="font-condensed mt-0.5 text-2xl font-medium leading-none text-[#242522] dark:text-[#F1EEE5]">
                            {suggestion.projectedCoveragePct}%
                          </div>
                          <div className="mt-1 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                            {suggestion.closesDeficit
                              ? 'Zamyka cały niedobór'
                              : `Pozostanie -${suggestion.projectedDeficitKcal.toLocaleString('pl-PL')} kcal`}
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                        {suggestion.rationale}
                      </p>
                    </div>
                  </div>

                  {/* Specs Footer + Actions */}
                  <div className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3]/75 dark:bg-[#171816]/60 px-4 py-3.5 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] type-mono-spec text-[#77776F] dark:text-[#A3A39B]">
                      <span>
                        B {suggestion.unitProteinG}g · W {suggestion.unitCarbsG}g · T{' '}
                        {suggestion.unitFatG}g
                      </span>
                      <span>
                        {suggestion.addedGrossWeightG >= 0 ? '+' : ''}
                        {suggestion.addedGrossWeightG} g ·{' '}
                        {suggestion.addedPricePln >= 0 ? '+' : ''}
                        {suggestion.addedPricePln} PLN
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApply(suggestion)}
                        className="flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 bg-[#242522] dark:bg-[#F1EEE5] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FAF8F3] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
                      >
                        {isJustApplied ? (
                          <>
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Dodano do My Kit</span>
                          </>
                        ) : isSwap ? (
                          <>
                            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Zamień w My Kit</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Dodaj +{suggestion.recommendedQty}× do My Kit</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(suggestion.product.slug)}
                        aria-label={`Zobacz szczegóły linii ${suggestion.product.brandLine}`}
                        className="inline-flex min-h-[40px] items-center justify-center border border-[#242522]/22 dark:border-[#F1EEE5]/22 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </RevealScaleItem>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
