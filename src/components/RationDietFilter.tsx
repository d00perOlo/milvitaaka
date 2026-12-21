import { Leaf, Layers, Utensils } from 'lucide-react';
import { RationProduct } from '../data/rations';

export type RationDietFilterValue = 'all' | 'meat-based' | 'plant-based';

const MEAT_INGREDIENT_REGEX =
  /wołowin|kurczak|drób|drobiow|indyk|boczek|łosoś|mięso|jerky/i;

export function getRationDietType(product: RationProduct): 'meat-based' | 'plant-based' {
  if (product.brandLine === 'MILVITA VEGE') return 'plant-based';
  const containsMeat = product.components.some(
    (comp) =>
      MEAT_INGREDIENT_REGEX.test(comp.name) || MEAT_INGREDIENT_REGEX.test(comp.ingredients)
  );
  return containsMeat ? 'meat-based' : 'plant-based';
}

interface RationDietFilterProps {
  value: RationDietFilterValue;
  onChange: (next: RationDietFilterValue) => void;
  counts?: {
    all: number;
    meatBased: number;
    plantBased: number;
  };
  label?: string;
  compact?: boolean;
}

export function RationDietFilter({
  value,
  onChange,
  counts,
  label: groupLabel = 'Preferencja diety:',
  compact = false,
}: RationDietFilterProps) {
  const options: {
    key: RationDietFilterValue;
    label: string;
    count?: number;
    Icon: typeof Layers;
    accentColor?: string;
  }[] = [
    {
      key: 'all',
      label: 'Wszystkie',
      count: counts?.all,
      Icon: Layers,
    },
    {
      key: 'meat-based',
      label: 'Mięsne',
      count: counts?.meatBased,
      Icon: Utensils,
      accentColor: '#DC2626',
    },
    {
      key: 'plant-based',
      label: 'Roślinne',
      count: counts?.plantBased,
      Icon: Leaf,
      accentColor: '#84CC16',
    },
  ];

  return (
    <div
      role="group"
      aria-label="Filtrowanie według preferencji dietetycznych"
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B] whitespace-nowrap">
        {groupLabel}
      </span>
      {options.map(({ key, label, count, Icon, accentColor }) => {
        const isActive = value === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(key)}
            className={`inline-flex ${
              compact ? 'min-h-[34px] px-2.5 py-1' : 'min-h-[38px] px-3.5 py-1.5'
            } items-center gap-2 border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] ${
              isActive
                ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
            }`}
          >
            {accentColor && (
              <span
                className="inline-block h-2 w-2 shrink-0"
                style={{ backgroundColor: accentColor }}
                aria-hidden="true"
              />
            )}
            <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
            <span>{label}</span>
            {typeof count === 'number' && (
              <span
                className={`type-mono-spec text-[10px] tabular-nums ${
                  isActive ? 'opacity-80' : 'text-[#77776F] dark:text-[#A3A39B]'
                }`}
              >
                ({count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
