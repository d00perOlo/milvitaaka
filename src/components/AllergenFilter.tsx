import { Ban, ShieldCheck } from 'lucide-react';
import { AllergenCode } from '../data/rations';

export interface AllergenFilterOption {
  code: AllergenCode;
  label: string;
  freeLabel: string;
}

export const ALLERGEN_FILTER_OPTIONS: AllergenFilterOption[] = [
  { code: 'gluten', label: 'Gluten', freeLabel: 'Bez glutenu' },
  { code: 'orzechy', label: 'Orzechy', freeLabel: 'Bez orzechów' },
  { code: 'soja', label: 'Soja', freeLabel: 'Bez soi' },
  { code: 'mleko', label: 'Mleko / laktoza', freeLabel: 'Bez mleka' },
  { code: 'ryby', label: 'Ryby', freeLabel: 'Bez ryb' },
];

export const ALLERGEN_DISPLAY_LABELS: Record<AllergenCode, string> = {
  gluten: 'gluten',
  orzechy: 'orzechy',
  soja: 'soja',
  mleko: 'mleko / laktoza',
  ryby: 'ryby',
};

export function hasExcludedAllergen(
  itemAllergens: AllergenCode[],
  excludedAllergens: AllergenCode[]
): boolean {
  if (excludedAllergens.length === 0 || itemAllergens.length === 0) return false;
  return itemAllergens.some((code) => excludedAllergens.includes(code));
}

export function getConflictingAllergens(
  itemAllergens: AllergenCode[],
  excludedAllergens: AllergenCode[]
): AllergenCode[] {
  if (excludedAllergens.length === 0 || itemAllergens.length === 0) return [];
  return itemAllergens.filter((code) => excludedAllergens.includes(code));
}

export function formatAllergenList(allergens: AllergenCode[]): string {
  return allergens.map((code) => ALLERGEN_DISPLAY_LABELS[code] ?? code).join(', ');
}

export function toggleAllergenSelection(
  current: AllergenCode[],
  code: AllergenCode
): AllergenCode[] {
  return current.includes(code)
    ? current.filter((item) => item !== code)
    : [...current, code];
}

export function computeAllergenExclusionCounts<T>(
  items: T[],
  getAllergens: (item: T) => AllergenCode[],
  activeExcluded: AllergenCode[]
): Record<AllergenCode, number> {
  const counts = {} as Record<AllergenCode, number>;
  for (const { code } of ALLERGEN_FILTER_OPTIONS) {
    const simulatedExcluded = activeExcluded.includes(code)
      ? activeExcluded
      : [...activeExcluded, code];
    counts[code] = items.filter(
      (item) => !hasExcludedAllergen(getAllergens(item), simulatedExcluded)
    ).length;
  }
  return counts;
}

interface AllergenExclusionFilterProps {
  excludedAllergens: AllergenCode[];
  onToggle: (code: AllergenCode) => void;
  onClear: () => void;
  counts?: Partial<Record<AllergenCode, number>>;
  label?: string;
  compact?: boolean;
  ariaLabel?: string;
}

export function AllergenExclusionFilter({
  excludedAllergens,
  onToggle,
  onClear,
  counts,
  label = 'Wyklucz alergeny:',
  compact = false,
  ariaLabel = 'Filtrowanie przez wykluczenie alergenów',
}: AllergenExclusionFilterProps) {
  const hasActive = excludedAllergens.length > 0;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B] whitespace-nowrap">
        {label}
      </span>

      {ALLERGEN_FILTER_OPTIONS.map(({ code, freeLabel }) => {
        const isActive = excludedAllergens.includes(code);
        const count = counts?.[code];

        return (
          <button
            key={code}
            type="button"
            aria-pressed={isActive}
            onClick={() => onToggle(code)}
            className={`inline-flex ${
              compact ? 'min-h-[34px] px-2.5 py-1' : 'min-h-[38px] px-3 py-1.5'
            } items-center gap-1.5 border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] ${
              isActive
                ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
            }`}
          >
            {isActive ? (
              <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-[#77776F] dark:text-[#A3A39B]"
                aria-hidden="true"
              />
            )}
            <span>{freeLabel}</span>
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

      {hasActive && (
        <button
          type="button"
          onClick={onClear}
          className="ml-1 min-h-[34px] px-1.5 text-[11px] font-medium text-[#5E5E56] dark:text-[#A3A39B] underline underline-offset-4 hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors whitespace-nowrap"
        >
          Wyczyść ({excludedAllergens.length})
        </button>
      )}
    </div>
  );
}
