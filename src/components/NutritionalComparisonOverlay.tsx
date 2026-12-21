import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Check, Plus, Scale, X } from 'lucide-react';
import {
  COMPARABLE_RATIONS,
  computeRationNutrition,
  RationProduct,
} from '../data/rations';
import { getRationDietType } from './RationDietFilter';

interface NutritionalComparisonOverlayProps {
  isOpen: boolean;
  selectedProductIds: string[];
  onToggleProductId: (productId: string) => void;
  onSelectIds: (ids: string[]) => void;
  onClose: () => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct) => void;
}

export function NutritionalComparisonOverlay({
  isOpen,
  selectedProductIds,
  onToggleProductId,
  onSelectIds,
  onClose,
  onSelectProduct,
  onAddToCart,
}: NutritionalComparisonOverlayProps) {
  const prefersReducedMotion = useReducedMotion();
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const rows = useMemo(() => {
    const selected = COMPARABLE_RATIONS.filter((p) => selectedProductIds.includes(p.id));
    return selected.map((product) => {
      const nut = computeRationNutrition(product);
      const diet = getRationDietType(product);
      const kcalPerKg =
        nut.netFoodWeightG > 0 ? Math.round(nut.kcal / (nut.netFoodWeightG / 1000)) : 0;
      return {
        product,
        nut,
        diet,
        kcalPerKg,
      };
    });
  }, [selectedProductIds]);

  const leaders = useMemo(() => {
    if (rows.length < 2) {
      return {
        maxKcal: -1,
        maxProtein: -1,
        maxFat: -1,
        maxDensity: -1,
        minWeight: -1,
      };
    }
    return {
      maxKcal: Math.max(...rows.map((r) => r.nut.kcal)),
      maxProtein: Math.max(...rows.map((r) => r.nut.proteinG)),
      maxFat: Math.max(...rows.map((r) => r.nut.fatG)),
      maxDensity: Math.max(...rows.map((r) => r.kcalPerKg)),
      minWeight: Math.min(...rows.map((r) => r.nut.netFoodWeightG)),
    };
  }, [rows]);

  const handleQuickAdd = (product: RationProduct) => {
    onAddToCart(product);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1100);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Nutritional Comparison — porównanie wartości odżywczych racji"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171816]/75 p-3 sm:p-6 backdrop-blur-[3px]"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-5xl flex-col border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] shadow-2xl"
          >
            {/* Overlay Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] px-5 py-4 sm:px-6">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                  <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Nutritional Comparison · DROP 001</span>
                </div>
                <h2 className="font-condensed mt-1 text-2xl sm:text-[28px] font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]">
                  Porównanie kaloryczności i makroskładników ({rows.length})
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij tabelę porównania"
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Product Selection Strip */}
            <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/60 dark:bg-[#171816] px-5 py-3 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Wybierz pozycje do tabeli:
                </span>
                <div className="flex items-center gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onSelectIds(COMPARABLE_RATIONS.map((p) => p.id))}
                    className="font-medium text-[#242522] dark:text-[#F1EEE5] underline underline-offset-4 hover:opacity-75"
                  >
                    Wszystkie ({COMPARABLE_RATIONS.length})
                  </button>
                  {selectedProductIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onSelectIds([])}
                      className="text-[#77776F] dark:text-[#A3A39B] underline underline-offset-4 hover:text-[#242522] dark:hover:text-[#F1EEE5]"
                    >
                      Wyczyść
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {COMPARABLE_RATIONS.map((p) => {
                  const isChecked = selectedProductIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={isChecked}
                      onClick={() => onToggleProductId(p.id)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        isChecked
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                          : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5]/80 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                      }`}
                    >
                      <span
                        className="inline-block h-2 w-2 shrink-0"
                        style={{ backgroundColor: p.accentColor }}
                        aria-hidden="true"
                      />
                      <span>{p.name}</span>
                      {isChecked && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Table Container */}
            <div className="flex-1 overflow-auto px-5 py-4 sm:px-6">
              {rows.length === 0 ? (
                <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-8 text-center">
                  <p className="text-sm font-medium text-[#242522] dark:text-[#F1EEE5]">
                    Wybierz co najmniej jedną rację z paska powyżej, aby wyświetlić tabelę porównania.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]">
                  <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#242522] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F1EEE5]">
                        <th className="sticky left-0 z-10 bg-[#242522] p-3">Racja / Linia</th>
                        <th className="p-3 text-right">Energia (kcal)</th>
                        <th className="p-3 text-right">Białko</th>
                        <th className="p-3 text-right">Tłuszcz</th>
                        <th className="p-3 text-right">Węglowodany</th>
                        <th className="p-3 text-right">Waga netto / Gęstość</th>
                        <th className="p-3 text-right">Cena / Akcja</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 tabular-nums">
                      {rows.map(({ product, nut, diet, kcalPerKg }) => {
                        const isTopKcal = rows.length > 1 && nut.kcal === leaders.maxKcal;
                        const isTopProtein = rows.length > 1 && nut.proteinG === leaders.maxProtein;
                        const isTopFat = rows.length > 1 && nut.fatG === leaders.maxFat;
                        const isTopDensity = rows.length > 1 && kcalPerKg === leaders.maxDensity;
                        const isAdded = addedId === product.id;

                        return (
                          <tr
                            key={product.id}
                            className="hover:bg-[#F1EEE5]/45 dark:hover:bg-[#171816]/45 transition-colors"
                          >
                            {/* Product & Line */}
                            <td className="sticky left-0 z-10 bg-[#FFFFFF] dark:bg-[#1F211E] p-3 align-middle border-r border-[#242522]/8 dark:border-[#F1EEE5]/8">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="inline-block h-7 w-1 shrink-0"
                                  style={{ backgroundColor: product.accentColor }}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onSelectProduct(product.slug);
                                    }}
                                    className="font-condensed text-base font-medium text-[#242522] dark:text-[#F1EEE5] hover:underline text-left block truncate"
                                  >
                                    {product.name}
                                  </button>
                                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                    <span>{product.durationHours}H</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{diet === 'plant-based' ? 'Plant-based' : 'Meat-based'}</span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Kcal */}
                            <td className="p-3 text-right align-middle">
                              <div className="font-condensed text-base font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {nut.kcal.toLocaleString('pl-PL')} kcal
                              </div>
                              <div className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                {nut.kj.toLocaleString('pl-PL')} kJ
                                {isTopKcal && (
                                  <span className="ml-1.5 font-semibold text-[#14B8A6]">
                                    · MAX
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Protein */}
                            <td className="p-3 text-right align-middle">
                              <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {nut.proteinG} g
                              </div>
                              <div className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                {nut.proteinPct}% kcal
                                {isTopProtein && (
                                  <span className="ml-1 font-semibold text-[#14B8A6]">· MAX</span>
                                )}
                              </div>
                            </td>

                            {/* Fat */}
                            <td className="p-3 text-right align-middle">
                              <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {nut.fatG} g
                              </div>
                              <div className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                {nut.fatPct}% kcal
                                {isTopFat && (
                                  <span className="ml-1 font-semibold text-[#84CC16]">· MAX</span>
                                )}
                              </div>
                            </td>

                            {/* Carbs */}
                            <td className="p-3 text-right align-middle">
                              <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {nut.carbsG} g
                              </div>
                              <div className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                {nut.carbsPct}% kcal · błonnik {nut.fiberG} g
                              </div>
                            </td>

                            {/* Net weight & energy density */}
                            <td className="p-3 text-right align-middle">
                              <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {(nut.netFoodWeightG / 1000).toFixed(2)} kg
                              </div>
                              <div className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                {kcalPerKg.toLocaleString('pl-PL')} kcal/kg
                                {isTopDensity && (
                                  <span className="ml-1 font-semibold text-[#14B8A6]">· TOP</span>
                                )}
                              </div>
                            </td>

                            {/* Price & Actions */}
                            <td className="p-3 text-right align-middle">
                              <div className="flex items-center justify-end gap-1.5">
                                <span className="mr-1 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                  {product.pricePln} PLN
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQuickAdd(product)}
                                  title={`Dodaj ${product.name} do koszyka`}
                                  className={`inline-flex min-h-[30px] items-center gap-1 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                                    isAdded
                                      ? 'bg-[#77776F] text-[#FFFFFF]'
                                      : 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85'
                                  }`}
                                >
                                  {isAdded ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Plus className="h-3 w-3" />
                                  )}
                                  <span>{isAdded ? 'Dodano' : 'Dodaj'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onSelectProduct(product.slug);
                                  }}
                                  aria-label={`Otwórz specyfikację ${product.name}`}
                                  className="inline-flex h-[30px] w-[30px] items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                                >
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer Note */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] px-5 py-3 text-[11px] text-[#77776F] dark:text-[#A3A39B] sm:px-6">
              <span>
                Wartości odżywcze wyliczone wg współczynników Atwatera · zaznacz „Porównaj” na kartach w katalogu, aby dostosować zestawienie.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:opacity-75"
              >
                Zamknij
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
