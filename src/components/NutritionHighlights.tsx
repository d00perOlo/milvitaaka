import {
  Dumbbell,
  Flame,
  Leaf,
  ShieldCheck,
  Wheat,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  ComputedNutrition,
  computeRationNutrition,
  RATION_PRODUCTS,
  RationProduct,
} from '../data/rations';

export interface NutritionHighlightItem {
  id: string;
  label: string;
  metric: string;
  title: string;
  iconKey: 'leaf' | 'protein' | 'energy' | 'shelf' | 'flame' | 'fiber';
}

const HIGHLIGHT_ICONS: Record<NutritionHighlightItem['iconKey'], LucideIcon> = {
  leaf: Leaf,
  protein: Dumbbell,
  energy: Zap,
  shelf: ShieldCheck,
  flame: Flame,
  fiber: Wheat,
};

export function buildNutritionHighlights(
  product: RationProduct,
  nutrition?: ComputedNutrition
): [NutritionHighlightItem, NutritionHighlightItem, NutritionHighlightItem] {
  const datasetProduct = RATION_PRODUCTS.find((item) => item.id === product.id) ?? product;
  const stats = nutrition ?? computeRationNutrition(datasetProduct);

  const kcalPer100g =
    stats.netFoodWeightG > 0
      ? Math.round((stats.kcal / stats.netFoodWeightG) * 100)
      : 0;

  // Slot 1: Dietary / Protein Core Highlight
  const primaryTrait: NutritionHighlightItem =
    datasetProduct.dietaryType === 'plant-based'
      ? {
          id: 'vegan-option',
          label: 'Vegan Option',
          metric: `100% roślinna · ${stats.fiberG} g błonnika`,
          title: `Racja 100% roślinna zawierająca ${stats.fiberG} g błonnika pokarmowego`,
          iconKey: 'leaf',
        }
      : {
          id: 'high-protein',
          label: 'High Protein',
          metric:
            stats.proteinG >= 140 || stats.proteinPct >= 18
              ? `${stats.proteinG} g białka (${stats.proteinPct}%)`
              : `${stats.proteinG} g białka · ${stats.fiberG} g błonnika`,
          title: `Wysoka zawartość białka: ${stats.proteinG} g w pakiecie (${stats.proteinPct}% energii)`,
          iconKey: 'protein',
        };

  // Slot 2: Caloric Density / Field Autonomy Highlight
  const secondaryTrait: NutritionHighlightItem =
    datasetProduct.durationHours >= 24
      ? {
          id: 'field-autonomy',
          label: `${datasetProduct.durationHours}H Sustenance`,
          metric: `${stats.kcal.toLocaleString('pl-PL')} kcal · ${kcalPer100g} kcal/100g`,
          title: `Pełnowartościowe wsparcie ${datasetProduct.durationHours}H (${stats.kcal.toLocaleString('pl-PL')} kcal)`,
          iconKey: 'flame',
        }
      : {
          id: 'energy-dense',
          label: 'Energy Dense',
          metric: `${kcalPer100g} kcal/100g · ${datasetProduct.durationHours}h`,
          title: `Gęstość energetyczna ${kcalPer100g} kcal na 100 g netto żywności`,
          iconKey: 'energy',
        };

  // Slot 3: Shelf Stability from RATION_PRODUCTS.shelfLifeMonths
  const tertiaryTrait: NutritionHighlightItem = {
    id: 'shelf-stable',
    label: 'Shelf Stable',
    metric: `${datasetProduct.shelfLifeMonths} mies. trwałości`,
    title: `Trwałość magazynowa ${datasetProduct.shelfLifeMonths} miesięcy bez chłodzenia`,
    iconKey: 'shelf',
  };

  return [primaryTrait, secondaryTrait, tertiaryTrait];
}

export function buildCardNutritionBadges(
  product: RationProduct,
  nutrition?: ComputedNutrition
): NutritionHighlightItem[] {
  const datasetProduct = RATION_PRODUCTS.find((item) => item.id === product.id) ?? product;
  const stats = nutrition ?? computeRationNutrition(datasetProduct);
  const kcalPer100g =
    stats.netFoodWeightG > 0
      ? Math.round((stats.kcal / stats.netFoodWeightG) * 100)
      : 0;

  const badges: NutritionHighlightItem[] = [];

  if (!datasetProduct.allergens.includes('gluten')) {
    badges.push({
      id: 'gluten-free',
      label: 'Gluten Free',
      metric: '0g glutenu',
      title: 'Produkt bez składników zawierających gluten',
      iconKey: 'shelf',
    });
  }

  if (datasetProduct.dietaryType === 'plant-based') {
    badges.push({
      id: 'plant-based',
      label: 'Plant-Based',
      metric: '100%',
      title: 'Formuła w 100% roślinna bez składników odzwierzęcych',
      iconKey: 'leaf',
    });
  }

  if (stats.proteinG >= 75 || stats.proteinPct >= 15) {
    badges.push({
      id: 'high-protein',
      label: 'High Protein',
      metric: `${stats.proteinG} g`,
      title: `Wysoka zawartość białka: ${stats.proteinG} g (${stats.proteinPct}% kcal)`,
      iconKey: 'protein',
    });
  }

  if (stats.fiberG >= 25) {
    badges.push({
      id: 'high-fiber',
      label: 'High Fiber',
      metric: `${stats.fiberG} g`,
      title: `Wysoka zawartość błonnika: ${stats.fiberG} g w racji`,
      iconKey: 'fiber',
    });
  }

  if (kcalPer100g >= 200 || stats.kcal >= 3000) {
    badges.push({
      id: 'energy-dense',
      label: datasetProduct.durationHours >= 24 ? '24H Fuel' : 'Energy Dense',
      metric: `${kcalPer100g} kcal/100g`,
      title: `Gęstość energetyczna ${kcalPer100g} kcal na 100 g netto żywności`,
      iconKey: 'flame',
    });
  }

  if (badges.length < 3) {
    badges.push({
      id: 'shelf-stable',
      label: 'Shelf Stable',
      metric: `${datasetProduct.shelfLifeMonths}M`,
      title: `Trwałość ${datasetProduct.shelfLifeMonths} miesięcy bez chłodzenia`,
      iconKey: 'shelf',
    });
  }

  return badges.slice(0, 3);
}

interface NutritionCardBadgesProps {
  product: RationProduct;
  nutrition: ComputedNutrition;
}

export function NutritionCardBadges({
  product,
  nutrition,
}: NutritionCardBadgesProps) {
  const badges = buildCardNutritionBadges(product, nutrition);
  if (badges.length === 0) return null;

  return (
    <ul
      aria-label={`Wyróżniki żywieniowe produktu ${product.name}`}
      className="mt-4 flex flex-wrap items-center gap-1.5"
    >
      {badges.map((badge) => {
        const Icon = HIGHLIGHT_ICONS[badge.iconKey];
        const isDietary = badge.id === 'plant-based' || badge.id === 'gluten-free';
        return (
          <li
            key={badge.id}
            title={badge.title}
            className="inline-flex items-center gap-1.5 border border-[#242522]/14 dark:border-[#F1EEE5]/16 bg-[#FAF8F3] dark:bg-[#171816] px-2 py-1 text-[10px] leading-none"
          >
            <Icon
              className="h-3 w-3 shrink-0 text-[#242522] dark:text-[#F1EEE5]"
              style={
                isDietary && product.accentColor
                  ? { color: product.accentColor === '#F1EEE5' ? undefined : product.accentColor }
                  : undefined
              }
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="font-semibold uppercase tracking-[0.07em] text-[#242522] dark:text-[#F1EEE5] whitespace-nowrap">
              {badge.label}
            </span>
            <span
              className="type-mono-spec text-[10px] text-[#5E5E56] dark:text-[#A3A39B] tabular-nums whitespace-nowrap"
            >
              {badge.metric}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

interface NutritionHighlightsProps {
  product: RationProduct;
  nutrition: ComputedNutrition;
}

export function NutritionHighlights({ product, nutrition }: NutritionHighlightsProps) {
  const highlights = buildNutritionHighlights(product, nutrition);

  return (
    <section
      aria-label="Nutrition Highlights"
      className="mt-4"
    >
      <p className="type-kicker text-[10px] text-[#77776F] dark:text-[#A3A39B]">
        Nutrition Highlights
      </p>
      <div className="mt-2 grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
        {highlights.map((item) => {
          const Icon = HIGHLIGHT_ICONS[item.iconKey];
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/55 dark:bg-[#171816] p-2.5 transition-colors"
            >
              <div className="flex items-center gap-1.5 text-[#242522] dark:text-[#F1EEE5]">
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] leading-tight">
                  {item.label}
                </span>
              </div>
              <span className="mt-1.5 text-[10px] font-medium tabular-nums leading-snug text-[#77776F] dark:text-[#A3A39B]">
                {item.metric}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
