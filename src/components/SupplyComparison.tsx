import { useState } from 'react';
import {
  COMPARABLE_RATIONS,
  computeRationNutrition,
  RationProduct,
} from '../data/rations';
import {
  computeScaledNutrition,
  formatMetricWithUnit,
  formatNutrientNumber,
  formatWeightSummary,
  MISSING_DATA_LABEL,
  NUTRITION_SERVING_SCOPES,
  NutritionServingScope,
} from '../utils/nutritionMetrics';
import { AnimatedStat } from './AnimatedStat';
import { RevealGridItem, RevealHeading } from './Reveal';

interface SupplyComparisonProps {
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct) => void;
}

const MACRO_COLORS = {
  protein: '#14B8A6',
  carbs: '#DC2626',
  fat: '#84CC16',
} as const;

export function SupplyComparison({
  onSelectProduct,
  onAddToCart,
}: SupplyComparisonProps) {
  const [scope, setScope] = useState<NutritionServingScope>('package');
  const valueDecimals = scope === 'package' ? 0 : 1;

  const enriched = COMPARABLE_RATIONS.map((product) => {
    const nutrition = computeRationNutrition(product);
    const scaled = computeScaledNutrition(product, nutrition, scope);
    return { product, nutrition, scaled };
  });

  return (
    <section
      id="supply-comparison"
      className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3] dark:bg-[#171816] py-16 sm:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <RevealHeading>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
                ZESTAWIENIE ŻYWIENIOWE · LIGHT / CORE / VEGE
              </p>
              <h2 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                Porównanie profilu trzech linii MILVITA
              </h2>
              <p className="type-prose mt-3 max-w-xl text-sm text-[#5E5E56] dark:text-[#A3A39B]">
                Przełączaj skalę przeliczenia, aby porównać gęstość energetyczną, makroskładniki, masę pakietu oraz liczbę porcji pomiędzy wszystkimi trzema racjami.
              </p>
            </div>

            {/* Interactive Unit Basis Switcher */}
            <div
              role="group"
              aria-label="Jednostka przeliczenia porównania"
              className="inline-flex flex-wrap self-start lg:self-auto border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-0.5"
            >
              {NUTRITION_SERVING_SCOPES.map((option) => {
                const isSelected = scope === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setScope(option.id)}
                    aria-pressed={isSelected}
                    className={`min-h-[36px] px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                        : 'text-[#242522] dark:text-[#F1EEE5]/85 hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10'
                    }`}
                  >
                    {option.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </RevealHeading>

        {/* Ration Comparison Cards */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {enriched.map(({ product, scaled }, index) => {
            const densityPct =
              scaled.energyDensityKcalPer100g !== null
                ? Math.min(
                    100,
                    Math.round((scaled.energyDensityKcalPer100g / 300) * 100)
                  )
                : 0;

            return (
              <RevealGridItem key={product.id} index={index}>
                <div className="flex h-full flex-col justify-between border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]">
                  <div
                    className="h-[3px] w-full"
                    style={{ backgroundColor: product.accentColor }}
                    aria-hidden="true"
                  />
                  <div className="p-6 flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-baseline justify-between border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
                        <div className="min-w-0 pr-2">
                          <span className="type-mono-spec text-[11px] uppercase tracking-widest text-[#5E5E56] dark:text-[#A3A39B]">
                            {product.sku}
                          </span>
                          <h3 className="font-condensed mt-0.5 text-2xl font-medium text-[#242522] dark:text-[#F1EEE5] truncate">
                            {product.name}
                          </h3>
                        </div>
                        <span className="type-mono-spec text-base font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5] shrink-0">
                          {scaled.durationHours !== null
                            ? `${scaled.durationHours}H`
                            : MISSING_DATA_LABEL}
                        </span>
                      </div>

                      {/* Primary Calorie Readout */}
                      <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 py-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                            Energia · {scaled.scopeLabel}
                          </span>
                          <span className="type-mono-spec text-xs tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                            {scaled.kj !== null
                              ? `${formatNutrientNumber(scaled.kj, valueDecimals)} kJ`
                              : MISSING_DATA_LABEL}
                          </span>
                        </div>
                        <div className="font-condensed mt-1.5 text-4xl sm:text-[42px] font-medium leading-none tracking-[-0.03em] tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                          {scaled.kcal !== null ? (
                            scope === 'package' ? (
                              <AnimatedStat value={scaled.kcal} suffix=" kcal" />
                            ) : (
                              `${formatNutrientNumber(scaled.kcal, valueDecimals)} kcal`
                            )
                          ) : (
                            MISSING_DATA_LABEL
                          )}
                        </div>

                        {/* Energy Density Sub-meter */}
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[11px] tabular-nums text-[#5E5E56] dark:text-[#A3A39B]">
                            <span>Gęstość energetyczna</span>
                            <strong className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {scaled.energyDensityKcalPer100g !== null
                                ? `${formatNutrientNumber(scaled.energyDensityKcalPer100g, 1)} kcal/100 g`
                                : MISSING_DATA_LABEL}
                            </strong>
                          </div>
                          {scaled.energyDensityKcalPer100g !== null && (
                            <div className="mt-1.5 h-[2px] w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                              <div
                                className="h-full transition-all duration-500"
                                style={{
                                  width: `${densityPct}%`,
                                  backgroundColor: product.accentColor,
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Thin 3-Macro Proportion Spectrum Bar */}
                      <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 py-3">
                        <div className="flex items-center justify-between text-[11px] text-[#5E5E56] dark:text-[#A3A39B] mb-1.5">
                          <span>Rozkład energii B / W / T</span>
                          <span className="tabular-nums font-medium text-[#242522] dark:text-[#F1EEE5]">
                            {scaled.proteinPct ?? MISSING_DATA_LABEL}% /{' '}
                            {scaled.carbsPct ?? MISSING_DATA_LABEL}% /{' '}
                            {scaled.fatPct ?? MISSING_DATA_LABEL}%
                          </span>
                        </div>
                        <div className="flex h-1.5 w-full gap-0.5 bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                          {scaled.proteinPct !== null && (
                            <div
                              style={{
                                width: `${scaled.proteinPct}%`,
                                backgroundColor: MACRO_COLORS.protein,
                              }}
                            />
                          )}
                          {scaled.carbsPct !== null && (
                            <div
                              style={{
                                width: `${scaled.carbsPct}%`,
                                backgroundColor: MACRO_COLORS.carbs,
                              }}
                            />
                          )}
                          {scaled.fatPct !== null && (
                            <div
                              style={{
                                width: `${scaled.fatPct}%`,
                                backgroundColor: MACRO_COLORS.fat,
                              }}
                            />
                          )}
                        </div>
                      </div>

                      {/* Spec rows */}
                      <dl className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 text-xs tabular-nums">
                        <div className="flex items-center justify-between py-2.5">
                          <dt className="inline-flex items-center gap-1.5 text-[#5E5E56] dark:text-[#A3A39B]">
                            <span
                              className="inline-block h-2 w-2 shrink-0"
                              style={{ backgroundColor: MACRO_COLORS.protein }}
                              aria-hidden="true"
                            />
                            Białko
                          </dt>
                          <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                            {formatMetricWithUnit(scaled.proteinG, 'g', valueDecimals)} (
                            {scaled.proteinPct !== null
                              ? `${scaled.proteinPct}%`
                              : MISSING_DATA_LABEL}
                            )
                          </dd>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <dt className="inline-flex items-center gap-1.5 text-[#5E5E56] dark:text-[#A3A39B]">
                            <span
                              className="inline-block h-2 w-2 shrink-0"
                              style={{ backgroundColor: MACRO_COLORS.carbs }}
                              aria-hidden="true"
                            />
                            Węglowodany
                          </dt>
                          <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                            {formatMetricWithUnit(scaled.carbsG, 'g', valueDecimals)} (
                            {scaled.carbsPct !== null
                              ? `${scaled.carbsPct}%`
                              : MISSING_DATA_LABEL}
                            )
                          </dd>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <dt className="inline-flex items-center gap-1.5 text-[#5E5E56] dark:text-[#A3A39B]">
                            <span
                              className="inline-block h-2 w-2 shrink-0"
                              style={{ backgroundColor: MACRO_COLORS.fat }}
                              aria-hidden="true"
                            />
                            Tłuszcze
                          </dt>
                          <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                            {formatMetricWithUnit(scaled.fatG, 'g', valueDecimals)} (
                            {scaled.fatPct !== null
                              ? `${scaled.fatPct}%`
                              : MISSING_DATA_LABEL}
                            )
                          </dd>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <dt className="text-[#5E5E56] dark:text-[#A3A39B]">
                            Masa żywności netto
                          </dt>
                          <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                            {formatWeightSummary(scaled.netFoodWeightG)}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <dt className="text-[#5E5E56] dark:text-[#A3A39B]">
                            Masa pakietu brutto
                          </dt>
                          <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                            {formatWeightSummary(scaled.grossWeightG)}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <dt className="text-[#5E5E56] dark:text-[#A3A39B]">
                            Dania / Porcje
                          </dt>
                          <dd className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                            {scaled.mealsCount !== null
                              ? `${scaled.mealsCount} dania`
                              : MISSING_DATA_LABEL}
                            {' · '}
                            {scaled.portionsCount !== null
                              ? `${scaled.portionsCount} porcji`
                              : MISSING_DATA_LABEL}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4">
                      <span className="text-base font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                        {product.pricePln} PLN
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product.slug)}
                          className="min-h-[40px] px-3 py-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
                        >
                          Szczegóły
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          className="min-h-[40px] px-3.5 py-2 bg-[#242522] dark:bg-[#F1EEE5] text-xs font-semibold uppercase tracking-wider text-[#FAF8F3] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
                        >
                          Dodaj
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </RevealGridItem>
            );
          })}
        </div>

        <p className="mt-6 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
          UWAGA TECHNICZNA: Dane kaloryczne i makroskładniki dla zestawów DROP 001 wynikają bezpośrednio z sumy zawartych komponentów i przeliczników Atwatera. Ewentualne niepełne pola oznaczono jako „{MISSING_DATA_LABEL}”.
        </p>
      </div>
    </section>
  );
}
