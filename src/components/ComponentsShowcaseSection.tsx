import { useMemo, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { computeComponentEnergy, RATION_PRODUCTS, RationComponent } from '../data/rations';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import { RevealHeading } from './Reveal';

interface ComponentsShowcaseSectionProps {
  onSelectProduct: (slug: string) => void;
  onInspectIngredient?: (payload: {
    componentId?: string;
    componentName: string;
    productId?: string;
  }) => void;
}

type ComponentCategory = RationComponent['category'];

interface EnrichedItem {
  component: ReturnType<typeof computeComponentEnergy>;
  productId: string;
  productSlug: string;
  productName: string;
  accentColor: string;
}

export function ComponentsShowcaseSection({
  onSelectProduct,
  onInspectIngredient,
}: ComponentsShowcaseSectionProps) {
  const categories: ComponentCategory[] = [
    'Danie główne',
    'Przekąska',
    'Hydratacja',
    'Akcesorium',
  ];
  const [activeCategory, setActiveCategory] = useState<ComponentCategory>('Danie główne');

  const categorizedItems = useMemo(() => {
    const map: Record<ComponentCategory, EnrichedItem[]> = {
      'Danie główne': [],
      'Przekąska': [],
      'Hydratacja': [],
      'Akcesorium': [],
    };
    const seenNames = new Set<string>();

    for (const product of RATION_PRODUCTS) {
      for (const comp of product.components) {
        if (seenNames.has(comp.name)) continue;
        seenNames.add(comp.name);
        map[comp.category].push({
          component: computeComponentEnergy(comp),
          productId: product.id,
          productSlug: product.slug,
          productName: product.name,
          accentColor: product.accentColor,
        });
      }
    }
    return map;
  }, []);

  const visibleItems = categorizedItems[activeCategory].slice(0, 6);

  return (
    <section
      id="components-showcase"
      className="relative overflow-hidden border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] py-16 sm:py-24 transition-colors duration-200"
    >
      <FieldManualGrain />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <RevealHeading>
          <div className="flex flex-col gap-5 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  Poznaj komponenty
                </p>
                <FieldStamp label="MOD // 04" />
              </div>
              <h2 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                Co znajduje się wewnątrz każdej racji
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Kategorie komponentów racji"
              className="flex flex-wrap gap-1.5"
            >
              {categories.map((category) => {
                const isActive = category === activeCategory;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(category)}
                    className={`min-h-[38px] px-4 py-1.5 text-xs font-medium tracking-[0.04em] border transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-transparent text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                    }`}
                  >
                    {category} ({categorizedItems[category].length})
                  </button>
                );
              })}
            </div>
          </div>
        </RevealHeading>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map(({ component, productId, productSlug, productName, accentColor }) => (
            <article
              key={component.id}
              className="flex h-full flex-col justify-between border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/55 dark:bg-[#171816] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#77776F] dark:text-[#A3A39B]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span
                      className="inline-block h-1.5 w-3 shrink-0"
                      style={{ backgroundColor: accentColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{component.portionLabel}</span>
                  </span>
                  <span className="tabular-nums font-medium text-[#242522] dark:text-[#F1EEE5] whitespace-nowrap shrink-0">
                    {component.kcal > 0 ? `${component.kcal.toLocaleString('pl-PL')} kcal` : `${component.weightG} g`}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-medium leading-snug text-[#242522] dark:text-[#F1EEE5]">
                  {onInspectIngredient ? (
                    <button
                      type="button"
                      onClick={() =>
                        onInspectIngredient({
                          componentId: component.id,
                          componentName: component.name,
                          productId,
                        })
                      }
                      className="text-left hover:underline decoration-[#242522]/35 dark:decoration-[#F1EEE5]/35 underline-offset-4 focus-visible:outline-none focus-visible:underline"
                    >
                      {component.name}
                    </button>
                  ) : (
                    component.name
                  )}
                </h3>

                <p className="mt-2.5 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B] line-clamp-2">
                  <strong className="font-semibold text-[#242522]/85 dark:text-[#F1EEE5]/85">Skład: </strong>
                  {component.ingredients}
                </p>
              </div>

              <div className="mt-5 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                    B {component.proteinG}g · W {component.carbsG}g · T {component.fatG}g
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(productSlug)}
                    className="font-medium text-[#242522] dark:text-[#F1EEE5] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                  >
                    W: {productName}
                  </button>
                </div>

                {onInspectIngredient && (
                  <button
                    type="button"
                    onClick={() =>
                      onInspectIngredient({
                        componentId: component.id,
                        componentName: component.name,
                        productId,
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#5E5E56] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                  >
                    <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Funkcja w diecie · Słownik</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
