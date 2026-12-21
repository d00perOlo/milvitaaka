import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useReducedMotion } from 'motion/react';
import {
  COMPARABLE_RATIONS,
  ComputedNutrition,
  computeRationNutrition,
  RationProduct,
} from '../data/rations';
import {
  computeScaledNutrition,
  formatMetricWithUnit,
  formatNutrientNumber,
  MISSING_DATA_LABEL,
  NUTRITION_SERVING_SCOPES,
  NutritionServingScope,
  ScaledNutritionMetrics,
} from '../utils/nutritionMetrics';
import { RevealHeading } from './Reveal';

interface NutritionRadarChartProps {
  product: RationProduct;
  nutrition: ComputedNutrition;
  scope?: NutritionServingScope;
  onScopeChange?: (scope: NutritionServingScope) => void;
}

type ReferenceProfile = 'standard' | 'field';
type NutrientAxisKey = 'carbs' | 'protein' | 'fat' | 'fiber';

interface NutrientAxis {
  key: NutrientAxisKey;
  label: string;
  rdiGrams: number;
}

interface ComparedSeries {
  product: RationProduct;
  shortLabel: string;
  isPrimary: boolean;
  scaled: ScaledNutritionMetrics;
  axesValues: Record<
    NutrientAxisKey,
    {
      grams: number | null;
      pct: number | null;
    }
  >;
}

const REFERENCE_TARGETS: Record<
  ReferenceProfile,
  {
    label: string;
    subtitle: string;
    carbs: number;
    protein: number;
    fat: number;
    fiber: number;
  }
> = {
  standard: {
    label: 'RWS Standard (2000 kcal)',
    subtitle: 'Dzienna referencyjna wartość spożycia dla osoby dorosłej (UE 1169/2011)',
    carbs: 260,
    protein: 50,
    fat: 70,
    fiber: 25,
  },
  field: {
    label: 'Profil terenowy (3200 kcal)',
    subtitle: 'Zwiększone zapotrzebowanie przy marszu z obciążeniem i w niskich temperaturach',
    carbs: 400,
    protein: 110,
    fat: 120,
    fiber: 35,
  },
};

function getShortLineLabel(product: RationProduct): string {
  if (product.id === 'prod-energy') return 'LIGHT 12H';
  if (product.id === 'prod-24h') return 'CORE 24H';
  if (product.id === 'prod-field') return 'VEGE 12H';
  return product.brandLine;
}

export function NutritionRadarChart({
  product,
  nutrition,
  scope: controlledScope,
  onScopeChange,
}: NutritionRadarChartProps) {
  const [internalScope, setInternalScope] = useState<NutritionServingScope>('package');
  const [refProfile, setRefProfile] = useState<ReferenceProfile>('standard');
  const [hoveredKey, setHoveredKey] = useState<NutrientAxisKey | null>(null);
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
  const [comparedIds, setComparedIds] = useState<string[]>(() => {
    const firstPeer = COMPARABLE_RATIONS.find((r) => r.id !== product.id);
    return firstPeer ? [product.id, firstPeer.id] : [product.id];
  });

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  const svgRef = useRef<SVGSVGElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const activeScope = controlledScope ?? internalScope;
  const setScope = (next: NutritionServingScope) => {
    if (onScopeChange) {
      onScopeChange(next);
    } else {
      setInternalScope(next);
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Keep primary product pinned first when switching product pages
  useEffect(() => {
    setHoveredKey(null);
    setHoveredProductId(null);
    setComparedIds((prev) => {
      const validPrev = prev.filter((id) =>
        COMPARABLE_RATIONS.some((r) => r.id === id)
      );
      const others = validPrev.filter((id) => id !== product.id);
      if (others.length === 0) {
        const firstPeer = COMPARABLE_RATIONS.find((r) => r.id !== product.id);
        return firstPeer ? [product.id, firstPeer.id] : [product.id];
      }
      return [product.id, ...others].slice(0, 3);
    });
  }, [product.id]);

  const target = REFERENCE_TARGETS[refProfile];
  const valueDecimals = activeScope === 'package' ? 0 : 1;

  const axesMeta: NutrientAxis[] = useMemo(
    () => [
      { key: 'carbs', label: 'Węglowodany', rdiGrams: target.carbs },
      { key: 'protein', label: 'Białko', rdiGrams: target.protein },
      { key: 'fat', label: 'Tłuszcze', rdiGrams: target.fat },
      { key: 'fiber', label: 'Błonnik', rdiGrams: target.fiber },
    ],
    [target]
  );

  const comparedSeries: ComparedSeries[] = useMemo(() => {
    const activeProducts = comparedIds
      .map((id) =>
        id === product.id
          ? product
          : COMPARABLE_RATIONS.find((r) => r.id === id)
      )
      .filter((p): p is RationProduct => Boolean(p));

    const uniqueProducts = activeProducts.length > 0 ? activeProducts : [product];

    return uniqueProducts.map((item) => {
      const baseNut =
        item.id === product.id ? nutrition : computeRationNutrition(item);
      const scaled = computeScaledNutrition(item, baseNut, activeScope);

      const calcAxis = (grams: number | null, rdi: number) => ({
        grams,
        pct: grams !== null && rdi > 0 ? Math.round((grams / rdi) * 100) : null,
      });

      return {
        product: item,
        shortLabel: getShortLineLabel(item),
        isPrimary: item.id === product.id,
        scaled,
        axesValues: {
          carbs: calcAxis(scaled.carbsG, target.carbs),
          protein: calcAxis(scaled.proteinG, target.protein),
          fat: calcAxis(scaled.fatG, target.fat),
          fiber: calcAxis(scaled.fiberG, target.fiber),
        },
      };
    });
  }, [comparedIds, product, nutrition, activeScope, target]);

  const maxPct = useMemo(() => {
    const allPct = comparedSeries.flatMap((series) =>
      axesMeta.map((axis) => series.axesValues[axis.key].pct ?? 0)
    );
    const baseline = activeScope === 'package' ? 120 : 100;
    const peak = Math.max(baseline, ...allPct);
    const step = peak > 160 ? 50 : 25;
    return Math.ceil(peak / step) * step;
  }, [comparedSeries, axesMeta, activeScope]);

  const toggleProductInComparison = (id: string) => {
    if (id === product.id) return;
    setComparedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      return [...prev, id].slice(0, 3);
    });
  };

  const selectAllThree = () => {
    const peers = COMPARABLE_RATIONS.filter((r) => r.id !== product.id).map(
      (r) => r.id
    );
    setComparedIds([product.id, ...peers].slice(0, 3));
  };

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const size = 460;
    const center = size / 2;
    const radius = 116;
    const levels = 4;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${size} ${size}`);

    const g = svg
      .append('g')
      .attr('transform', `translate(${center}, ${center})`);

    const angleSlice = (Math.PI * 2) / axesMeta.length;
    const rScale = d3.scaleLinear().domain([0, maxPct]).range([0, radius]);

    const radialLine = d3
      .lineRadial<number>()
      .radius((d) => rScale(d))
      .angle((_, i) => i * angleSlice)
      .curve(d3.curveLinearClosed);

    const inkColor = isDark ? '#F1EEE5' : '#242522';
    const surfaceColor = isDark ? '#1F211E' : '#FFFFFF';
    const stoneColor = isDark ? '#A3A39B' : '#5E5E56';
    const ringFillEven = isDark
      ? 'rgba(241, 238, 229, 0.025)'
      : 'rgba(36, 37, 34, 0.02)';

    // Concentric thin grid polygons
    for (let level = 1; level <= levels; level++) {
      const levelValue = (maxPct / levels) * level;
      const ringValues = axesMeta.map(() => levelValue);

      g.append('path')
        .datum(ringValues)
        .attr('d', radialLine)
        .attr('fill', level % 2 === 0 ? ringFillEven : 'none')
        .attr('stroke', inkColor)
        .attr('stroke-opacity', isDark ? 0.16 : 0.12)
        .attr('stroke-width', 0.75);

      g.append('text')
        .attr('x', 5)
        .attr('y', -rScale(levelValue) + 11)
        .attr('fill', stoneColor)
        .style('font-family', '"IBM Plex Mono", monospace')
        .style('font-size', '9.5px')
        .text(`${Math.round(levelValue)}%`);
    }

    // 100% RWS reference dashed polygon (if within scale)
    if (maxPct >= 100) {
      const rdiValues = axesMeta.map(() => 100);
      g.append('path')
        .datum(rdiValues)
        .attr('d', radialLine)
        .attr('fill', 'none')
        .attr('stroke', stoneColor)
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '4,4')
        .attr('stroke-opacity', 0.85);
    }

    // Axis spokes & axis labels
    const primarySeries = comparedSeries[0];
    axesMeta.forEach((axis, i) => {
      const angle = i * angleSlice - Math.PI / 2;
      const x2 = Math.cos(angle) * radius;
      const y2 = Math.sin(angle) * radius;
      const isAxisHighlighted = hoveredKey === axis.key;

      g.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', x2)
        .attr('y2', y2)
        .attr('stroke', inkColor)
        .attr('stroke-opacity', isAxisHighlighted ? 0.5 : isDark ? 0.18 : 0.14)
        .attr('stroke-width', isAxisHighlighted ? 1.25 : 0.75);

      const labelRadius = radius + 20;
      const lx = Math.cos(angle) * labelRadius;
      const ly = Math.sin(angle) * labelRadius;

      const textAnchor =
        Math.abs(Math.cos(angle)) < 0.2
          ? 'middle'
          : Math.cos(angle) > 0
            ? 'start'
            : 'end';

      const dyOffset = Math.sin(angle) > 0.5 ? 10 : Math.sin(angle) < -0.5 ? -6 : 3;

      const labelGroup = g
        .append('g')
        .attr('transform', `translate(${lx}, ${ly + dyOffset})`)
        .style('cursor', 'pointer')
        .on('mouseenter', () => setHoveredKey(axis.key))
        .on('mouseleave', () => setHoveredKey(null));

      labelGroup
        .append('text')
        .attr('text-anchor', textAnchor)
        .attr('fill', inkColor)
        .style('font-family', '"Plus Jakarta Sans", sans-serif')
        .style('font-size', '11px')
        .style('font-weight', isAxisHighlighted ? '700' : '600')
        .style('text-transform', 'uppercase')
        .style('letter-spacing', '0.04em')
        .text(axis.label);

      const primaryAxis = primarySeries?.axesValues[axis.key];
      labelGroup
        .append('text')
        .attr('y', 14)
        .attr('text-anchor', textAnchor)
        .attr('fill', stoneColor)
        .style('font-family', '"IBM Plex Mono", monospace')
        .style('font-size', '10px')
        .text(
          primaryAxis?.pct !== null && primaryAxis?.pct !== undefined
            ? `${primaryAxis.pct}% RWS`
            : MISSING_DATA_LABEL
        );
    });

    // Draw polygons back-to-front so primary product sits crisp on top
    const drawOrder = [...comparedSeries].reverse();

    drawOrder.forEach((series) => {
      const isFocused =
        hoveredProductId === null
          ? series.isPrimary
          : hoveredProductId === series.product.id;
      const isDimmed =
        hoveredProductId !== null && hoveredProductId !== series.product.id;

      const dataValues = axesMeta.map(
        (axis) => series.axesValues[axis.key].pct ?? 0
      );
      const zeroValues = axesMeta.map(() => 0);

      const fillOpacity = isDimmed
        ? 0.02
        : isFocused
          ? isDark
            ? 0.22
            : 0.14
          : isDark
            ? 0.08
            : 0.05;

      const strokeOpacity = isDimmed ? 0.3 : 1;
      const strokeWidth = isFocused ? 2 : 1.5;

      const dataPath = g
        .append('path')
        .datum(prefersReducedMotion ? dataValues : zeroValues)
        .attr('d', radialLine)
        .attr('fill', series.product.accentColor)
        .attr('fill-opacity', fillOpacity)
        .attr('stroke', series.product.accentColor)
        .attr('stroke-opacity', strokeOpacity)
        .attr('stroke-width', strokeWidth);

      if (!prefersReducedMotion) {
        dataPath
          .datum(dataValues)
          .transition()
          .duration(420)
          .ease(d3.easeCubicOut)
          .attr('d', radialLine);
      }

      axesMeta.forEach((axis, i) => {
        const axisVal = series.axesValues[axis.key];
        if (axisVal.pct === null) return;
        const angle = i * angleSlice - Math.PI / 2;
        const r = rScale(axisVal.pct);
        const cx = Math.cos(angle) * r;
        const cy = Math.sin(angle) * r;
        const isVertexHovered =
          hoveredKey === axis.key && (isFocused || hoveredProductId === null);

        const node = g
          .append('circle')
          .attr('cx', prefersReducedMotion ? cx : 0)
          .attr('cy', prefersReducedMotion ? cy : 0)
          .attr('r', isVertexHovered ? 5.5 : series.isPrimary ? 4 : 3.2)
          .attr('fill', isVertexHovered ? inkColor : series.product.accentColor)
          .attr('fill-opacity', strokeOpacity)
          .attr('stroke', surfaceColor)
          .attr('stroke-width', 1.25)
          .style('cursor', 'pointer')
          .attr('tabindex', 0)
          .attr('role', 'button')
          .attr(
            'aria-label',
            `${series.shortLabel} — ${axis.label}: ${formatMetricWithUnit(axisVal.grams, 'g', valueDecimals)} (${axisVal.pct}% RWS)`
          )
          .on('mouseenter', () => {
            setHoveredKey(axis.key);
            setHoveredProductId(series.product.id);
          })
          .on('mouseleave', () => {
            setHoveredKey(null);
            setHoveredProductId(null);
          })
          .on('focus', () => {
            setHoveredKey(axis.key);
            setHoveredProductId(series.product.id);
          })
          .on('blur', () => {
            setHoveredKey(null);
            setHoveredProductId(null);
          });

        if (!prefersReducedMotion) {
          node
            .transition()
            .duration(420)
            .ease(d3.easeCubicOut)
            .attr('cx', cx)
            .attr('cy', cy);
        }
      });
    });
  }, [
    axesMeta,
    comparedSeries,
    maxPct,
    hoveredKey,
    hoveredProductId,
    prefersReducedMotion,
    isDark,
    valueDecimals,
  ]);

  const activeAxisMeta = hoveredKey
    ? axesMeta.find((a) => a.key === hoveredKey) ?? null
    : null;

  const allThreeSelected =
    comparedSeries.length === COMPARABLE_RATIONS.length;

  return (
    <section
      aria-label="Profil odżywczy i porównanie 2 lub 3 produktów"
      className="mt-14 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-12"
    >
      {/* Header + Reference & Unit Controls */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <RevealHeading>
          <div className="max-w-2xl">
            <p className="type-kicker text-[#5E5E56] dark:text-[#A3A39B]">
              PROFIL ODŻYWCZY D3 · PORÓWNANIE 2 LUB 3 PRODUKTÓW
            </p>
            <h2 className="font-condensed mt-2 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]">
              Pokrycie norm dziennych i&nbsp;zestawienie porównawcze racji
            </h2>
          </div>
        </RevealHeading>

        <div className="flex flex-wrap items-center gap-3">
          {/* Serving Scope Switcher */}
          <div
            role="group"
            aria-label="Skala przeliczenia porównania"
            className="inline-flex flex-wrap border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-0.5"
          >
            {NUTRITION_SERVING_SCOPES.map((option) => {
              const isSelected = activeScope === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setScope(option.id)}
                  aria-pressed={isSelected}
                  className={`min-h-[34px] px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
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

          {/* Reference Target Switcher */}
          <div
            role="group"
            aria-label="Dzienna norma odniesienia"
            className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-0.5"
          >
            <button
              type="button"
              onClick={() => setRefProfile('standard')}
              aria-pressed={refProfile === 'standard'}
              className={`min-h-[34px] px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                refProfile === 'standard'
                  ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                  : 'text-[#242522] dark:text-[#F1EEE5]/85 hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10'
              }`}
            >
              RWS 2000 kcal
            </button>
            <button
              type="button"
              onClick={() => setRefProfile('field')}
              aria-pressed={refProfile === 'field'}
              className={`min-h-[34px] px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                refProfile === 'field'
                  ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#FAF8F3] dark:text-[#171816]'
                  : 'text-[#242522] dark:text-[#F1EEE5]/85 hover:bg-[#242522]/8 dark:hover:bg-[#F1EEE5]/10'
              }`}
            >
              Teren 3200 kcal
            </button>
          </div>
        </div>
      </div>

      {/* Product Selector Strip for 2 or 3 Products Comparison */}
      <div className="mt-5 flex flex-col gap-3 border border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E5E56] dark:text-[#A3A39B] mr-1">
            Porównywane zestawy ({comparedSeries.length}/3):
          </span>
          {COMPARABLE_RATIONS.map((item) => {
            const isActive = comparedSeries.some((s) => s.product.id === item.id);
            const isPrimary = item.id === product.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleProductInComparison(item.id)}
                onMouseEnter={() => isActive && setHoveredProductId(item.id)}
                onMouseLeave={() => setHoveredProductId(null)}
                disabled={isPrimary}
                aria-pressed={isActive}
                title={
                  isPrimary
                    ? 'Aktualnie przeglądany produkt (bazowy)'
                    : isActive
                      ? 'Kliknij, aby ukryć z porównania'
                      : 'Kliknij, aby dodać do porównania'
                }
                className={`inline-flex min-h-[34px] items-center gap-2 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FAF8F3] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5]'
                    : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-transparent text-[#5E5E56] dark:text-[#A3A39B] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                } ${isPrimary ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0"
                  style={{
                    backgroundColor: isActive ? item.accentColor : 'transparent',
                    border: `1.5px solid ${item.accentColor}`,
                  }}
                  aria-hidden="true"
                />
                <span>{getShortLineLabel(item)}</span>
                {isPrimary && (
                  <span className="text-[10px] uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                    · Bieżący
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!allThreeSelected && (
          <button
            type="button"
            onClick={selectAllThree}
            className="min-h-[34px] self-start sm:self-auto border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
          >
            Porównaj wszystkie 3
          </button>
        )}
      </div>

      {/* Main Grid: D3 Multi-Product Radar + Multi-Product Comparison Matrix */}
      <div className="mt-4 grid grid-cols-1 gap-8 border border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#FFFFFF] dark:bg-[#1F211E] p-6 sm:p-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Thin-Line D3 Radar SVG */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-[390px]">
            <svg
              ref={svgRef}
              className="h-auto w-full overflow-visible"
              role="img"
              aria-label={`Wykres radarowy porównujący ${comparedSeries
                .map((s) => s.shortLabel)
                .join(', ')} względem ${target.label}`}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
            {comparedSeries.map((series) => (
              <button
                key={series.product.id}
                type="button"
                onMouseEnter={() => setHoveredProductId(series.product.id)}
                onMouseLeave={() => setHoveredProductId(null)}
                className="inline-flex items-center gap-2 transition-opacity hover:text-[#242522] dark:hover:text-[#F1EEE5]"
              >
                <span
                  className="inline-block w-4 border-t-2"
                  style={{ borderColor: series.product.accentColor }}
                />
                <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {series.shortLabel}
                </span>
                <span className="tabular-nums">
                  ({formatMetricWithUnit(series.scaled.kcal, 'kcal', valueDecimals)})
                </span>
              </button>
            ))}
            <span className="inline-flex items-center gap-2">
              <span className="inline-block w-4 border-t border-dashed border-[#5E5E56] dark:border-[#A3A39B]" />
              <span>100% normy dziennej</span>
            </span>
          </div>
        </div>

        {/* Right: Multi-Product Comparison Matrix Table */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          <div className="border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
                {target.label} · Skala: {NUTRITION_SERVING_SCOPES.find((s) => s.id === activeScope)?.shortLabel}
              </div>
              <p className="mt-1 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
                {target.subtitle}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#242522]/12 dark:border-[#F1EEE5]/12">
            <table className="w-full min-w-[480px] border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#FAF8F3] dark:bg-[#171816]">
                  <th className="py-3 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#5E5E56] dark:text-[#A3A39B]">
                    Parametr
                  </th>
                  {comparedSeries.map((series) => (
                    <th
                      key={series.product.id}
                      onMouseEnter={() => setHoveredProductId(series.product.id)}
                      onMouseLeave={() => setHoveredProductId(null)}
                      className="py-3 px-3.5 text-right font-semibold text-[#242522] dark:text-[#F1EEE5] whitespace-nowrap"
                    >
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <span
                          className="inline-block h-2 w-2 shrink-0"
                          style={{ backgroundColor: series.product.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{series.shortLabel}</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10">
                {/* Energy row */}
                <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-[#171816]/50">
                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold uppercase text-[#242522] dark:text-[#F1EEE5]">
                      Energia
                    </div>
                    <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      kcal / kJ
                    </div>
                  </td>
                  {comparedSeries.map((series) => (
                    <td key={series.product.id} className="py-2.5 px-3.5 text-right">
                      <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {formatMetricWithUnit(series.scaled.kcal, 'kcal', valueDecimals)}
                      </div>
                      <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                        {formatMetricWithUnit(series.scaled.kj, 'kJ', valueDecimals)}
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Energy Density row */}
                <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-[#171816]/50">
                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold uppercase text-[#242522] dark:text-[#F1EEE5]">
                      Gęstość energetyczna
                    </div>
                    <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      na 100 g żywności netto
                    </div>
                  </td>
                  {comparedSeries.map((series) => (
                    <td key={series.product.id} className="py-2.5 px-3.5 text-right">
                      <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {series.scaled.energyDensityKcalPer100g !== null
                          ? `${formatNutrientNumber(series.scaled.energyDensityKcalPer100g, 1)} kcal/100 g`
                          : MISSING_DATA_LABEL}
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Interactive Macro Rows linked to Radar Axes */}
                {axesMeta.map((axis) => {
                  const isHighlighted = hoveredKey === axis.key;
                  return (
                    <tr
                      key={axis.key}
                      onMouseEnter={() => setHoveredKey(axis.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className={`transition-colors ${
                        isHighlighted
                          ? 'bg-[#FAF8F3] dark:bg-[#171816]'
                          : 'hover:bg-[#FAF8F3]/70 dark:hover:bg-[#171816]/50'
                      }`}
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold uppercase text-[#242522] dark:text-[#F1EEE5]">
                          {axis.label}
                        </div>
                        <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                          Cel: {axis.rdiGrams} g / dzień
                        </div>
                      </td>
                      {comparedSeries.map((series) => {
                        const cell = series.axesValues[axis.key];
                        return (
                          <td
                            key={series.product.id}
                            className="py-2.5 px-3.5 text-right"
                          >
                            <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {formatMetricWithUnit(cell.grams, 'g', valueDecimals)}
                            </div>
                            <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                              {cell.pct !== null ? `${cell.pct}% RWS` : MISSING_DATA_LABEL}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}

                {/* Net & Gross Weight row */}
                <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-[#171816]/50">
                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold uppercase text-[#242522] dark:text-[#F1EEE5]">
                      Masa produktu
                    </div>
                    <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      Netto / Brutto pakietu
                    </div>
                  </td>
                  {comparedSeries.map((series) => (
                    <td key={series.product.id} className="py-2.5 px-3.5 text-right">
                      <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {formatMetricWithUnit(series.scaled.netFoodWeightG, 'g', 0)}
                      </div>
                      <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                        brutto: {formatMetricWithUnit(series.scaled.grossWeightG, 'g', 0)}
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Portions & Meals row */}
                <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-[#171816]/50">
                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold uppercase text-[#242522] dark:text-[#F1EEE5]">
                      Porcje i posiłki
                    </div>
                    <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                      Liczba porcji · średnia porcja
                    </div>
                  </td>
                  {comparedSeries.map((series) => (
                    <td key={series.product.id} className="py-2.5 px-3.5 text-right">
                      <div className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                        {series.scaled.portionsCount !== null
                          ? `${series.scaled.portionsCount} porcji`
                          : MISSING_DATA_LABEL}
                      </div>
                      <div className="text-[11px] text-[#5E5E56] dark:text-[#A3A39B]">
                        {series.scaled.portionWeightG !== null
                          ? `~${formatNutrientNumber(series.scaled.portionWeightG, 1)} g`
                          : MISSING_DATA_LABEL}
                        {' · '}
                        {series.scaled.mealsCount !== null
                          ? `${series.scaled.mealsCount} dania`
                          : MISSING_DATA_LABEL}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="min-h-[48px] border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FAF8F3] dark:bg-[#171816] p-3 text-xs text-[#5E5E56] dark:text-[#A3A39B]">
            {activeAxisMeta ? (
              <span>
                <strong className="uppercase text-[#242522] dark:text-[#F1EEE5]">
                  {activeAxisMeta.label} ({NUTRITION_SERVING_SCOPES.find((s) => s.id === activeScope)?.shortLabel}):
                </strong>{' '}
                {comparedSeries
                  .map((series) => {
                    const v = series.axesValues[activeAxisMeta.key];
                    return `${series.shortLabel}: ${formatMetricWithUnit(v.grams, 'g', valueDecimals)} (${v.pct !== null ? `${v.pct}% RWS` : MISSING_DATA_LABEL})`;
                  })
                  .join(' · ')}
              </span>
            ) : (
              <span>
                Najedź na wiersz tabeli lub punkt na wykresie, aby porównać udział składnika względem dziennej normy ({target.label}). Wszystkie braki danych w źródle oznaczono jako „{MISSING_DATA_LABEL}”.
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
