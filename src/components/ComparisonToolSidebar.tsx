import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Package,
  Plus,
  RotateCcw,
  Scale,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MilvitaCartIcon } from './MilvitaCartIcon';
import {
  ALL_COMPARISON_RATION_IDS,
  computeRationNutrition,
  MAX_COMPARISON_RATIONS,
  RATION_PRODUCTS,
  RationProduct,
} from '../data/rations';
import { getRationDietType } from './RationDietFilter';

interface ComparisonToolSidebarProps {
  isOpen: boolean;
  selectedIds: string[];
  onClose: () => void;
  onToggleRation: (productId: string) => void;
  onSetSelectedIds: (ids: string[]) => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (product: RationProduct, quantity?: number) => void;
}

function getShortRationLabel(product: RationProduct): string {
  if (product.id === 'prod-energy') return 'LIGHT 12H';
  if (product.id === 'prod-24h') return 'CORE 24H';
  if (product.id === 'prod-field') return 'VEGE';
  return product.name;
}

function formatDurationDays(hours: number): string {
  const days = hours / 24;
  if (Number.isInteger(days)) {
    return days === 1 ? '1 doba' : `${days} doby`;
  }
  return `${days.toFixed(1).replace('.', ',')} doby`;
}

interface MassCalorieChartItem {
  id: string;
  shortLabel: string;
  name: string;
  accentColor: string;
  kcal: number;
  grossWeightG: number;
}

interface MassCaloriesD3ChartProps {
  items: MassCalorieChartItem[];
  totalKcal: number;
  targetKcal: number;
  isDark: boolean;
  prefersReducedMotion: boolean;
}

const CALORIE_TARGET_PRESETS = [
  { label: '2 500 kcal', sublabel: 'Biwak', value: 2500 },
  { label: '3 500 kcal', sublabel: 'Marsz', value: 3500 },
  { label: '5 000 kcal', sublabel: 'Góry', value: 5000 },
  { label: '7 000 kcal', sublabel: 'Ekspedycja', value: 7000 },
] as const;

function MassCaloriesD3Chart({
  items,
  totalKcal,
  targetKcal,
  isDark,
  prefersReducedMotion,
}: MassCaloriesD3ChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(560);
  const [hoveredBar, setHoveredBar] = useState<{
    label: string;
    kcal: number;
    grossWeightG: number;
    coveragePct: number;
    accentColor: string;
    isTotal?: boolean;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) {
        setChartWidth(next);
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || items.length === 0) return;

    const width = Math.max(260, chartWidth);
    const height = 236;
    const isCompact = width < 420;
    const margin = {
      top: 32,
      right: 14,
      bottom: 36,
      left: isCompact ? 46 : 56,
    };
    const innerWidth = Math.max(120, width - margin.left - margin.right);
    const innerHeight = Math.max(100, height - margin.top - margin.bottom);

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

    const textColor = isDark ? '#F1EEE5' : '#242522';
    const mutedColor = isDark ? '#A3A39B' : '#77776F';
    const surfaceBg = isDark ? '#1F211E' : '#FFFFFF';
    const gridColor = isDark ? 'rgba(241,238,229,0.12)' : 'rgba(36,37,34,0.1)';
    const axisColor = isDark ? 'rgba(241,238,229,0.22)' : 'rgba(36,37,34,0.22)';

    const categories = [
      ...items.map((item) => ({
        key: item.id,
        label: item.shortLabel,
        kcal: item.kcal,
        grossWeightG: item.grossWeightG,
        accentColor: item.accentColor,
        isTotal: false,
      })),
      {
        key: 'total-sum',
        label: isCompact ? 'SUMA' : 'SUMA ZESTAWU',
        kcal: totalKcal,
        grossWeightG: items.reduce((s, i) => s + i.grossWeightG, 0),
        accentColor: totalKcal >= targetKcal ? '#14B8A6' : '#FF6B00',
        isTotal: true,
      },
    ];

    const maxDataVal = Math.max(targetKcal, totalKcal, ...items.map((i) => i.kcal), 1000);
    const yMax = maxDataVal * 1.16;

    const xScale = d3
      .scaleBand<string>()
      .domain(categories.map((c) => c.key))
      .range([0, innerWidth])
      .padding(isCompact ? 0.24 : 0.32);

    const yScale = d3.scaleLinear().domain([0, yMax]).nice().range([innerHeight, 0]);

    const root = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Horizontal dashed gridlines
    const yTicks = yScale.ticks(isCompact ? 4 : 5);
    root
      .append('g')
      .attr('class', 'd3-grid')
      .selectAll('line')
      .data(yTicks)
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', gridColor)
      .attr('stroke-dasharray', '3 3');

    // Y axis
    const yAxis = d3
      .axisLeft(yScale)
      .ticks(isCompact ? 4 : 5)
      .tickSize(0)
      .tickFormat((d) => `${Number(d).toLocaleString('pl-PL')}`);

    const yAxisGroup = root.append('g').call(yAxis);
    yAxisGroup.select('.domain').remove();
    yAxisGroup
      .selectAll('text')
      .attr('fill', mutedColor)
      .attr('font-size', isCompact ? '9px' : '10px')
      .attr('font-family', '"IBM Plex Mono", monospace')
      .attr('dx', '-6');

    // X axis
    const labelByKey = new Map(categories.map((c) => [c.key, c.label]));
    const xAxis = d3
      .axisBottom(xScale)
      .tickSize(0)
      .tickFormat((key) => labelByKey.get(key) ?? key);

    const xAxisGroup = root
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis);
    xAxisGroup.select('.domain').attr('stroke', axisColor);
    xAxisGroup
      .selectAll('text')
      .attr('fill', (key) => (key === 'total-sum' ? textColor : mutedColor))
      .attr('font-size', isCompact ? '9px' : '10px')
      .attr('font-weight', (key) => (key === 'total-sum' ? '700' : '600'))
      .attr('font-family', '"IBM Plex Mono", monospace')
      .attr('dy', '14');

    const barWidth = Math.min(68, xScale.bandwidth());
    const transitionMs = prefersReducedMotion ? 0 : 380;

    // Individual ration bars + stacked total bar
    categories.forEach((cat) => {
      const bandX = xScale(cat.key) ?? 0;
      const xPos = bandX + (xScale.bandwidth() - barWidth) / 2;

      const barGroup = root
        .append('g')
        .style('cursor', 'pointer')
        .on('mouseenter', () => {
          setHoveredBar({
            label: cat.isTotal ? 'Suma wyselekcjonowanych racji' : cat.label,
            kcal: cat.kcal,
            grossWeightG: cat.grossWeightG,
            coveragePct: targetKcal > 0 ? Math.round((cat.kcal / targetKcal) * 100) : 0,
            accentColor: cat.accentColor,
            isTotal: cat.isTotal,
          });
        })
        .on('mouseleave', () => setHoveredBar(null));

      // Transparent full-height hover column for easier mobile/desktop targeting
      barGroup
        .append('rect')
        .attr('x', xPos - 4)
        .attr('y', 0)
        .attr('width', barWidth + 8)
        .attr('height', innerHeight)
        .attr('fill', 'transparent');

      if (!cat.isTotal) {
        const targetY = yScale(cat.kcal);
        const barH = Math.max(0, innerHeight - targetY);

        const rect = barGroup
          .append('rect')
          .attr('x', xPos)
          .attr('width', barWidth)
          .attr('y', innerHeight)
          .attr('height', 0)
          .attr('fill', cat.accentColor);

        if (transitionMs > 0) {
          rect
            .transition()
            .duration(transitionMs)
            .ease(d3.easeCubicOut)
            .attr('y', targetY)
            .attr('height', barH);
        } else {
          rect.attr('y', targetY).attr('height', barH);
        }
      } else {
        // Deficit visual outline box between totalKcal and targetKcal if target is not met
        if (totalKcal < targetKcal) {
          const topTargetY = yScale(targetKcal);
          const currentSumY = yScale(totalKcal);
          const deficitH = Math.max(0, currentSumY - topTargetY);
          barGroup
            .append('rect')
            .attr('x', xPos)
            .attr('y', topTargetY)
            .attr('width', barWidth)
            .attr('height', deficitH)
            .attr('fill', isDark ? 'rgba(255,107,0,0.1)' : 'rgba(255,107,0,0.08)')
            .attr('stroke', '#FF6B00')
            .attr('stroke-width', 1)
            .attr('stroke-dasharray', '3 3');
        }

        // Stacked composition segments inside the SUMA ZESTAWU bar
        let cumulativeKcal = 0;
        items.forEach((seg, idx) => {
          const prevCumulative = cumulativeKcal;
          cumulativeKcal += seg.kcal;
          const yTop = yScale(cumulativeKcal);
          const yBottom = yScale(prevCumulative);
          const segH = Math.max(0, yBottom - yTop);

          const segRect = barGroup
            .append('rect')
            .attr('x', xPos)
            .attr('width', barWidth)
            .attr('y', innerHeight)
            .attr('height', 0)
            .attr('fill', seg.accentColor)
            .attr('stroke', surfaceBg)
            .attr('stroke-width', idx > 0 ? 1 : 0);

          if (transitionMs > 0) {
            segRect
              .transition()
              .duration(transitionMs)
              .ease(d3.easeCubicOut)
              .attr('y', yTop)
              .attr('height', segH);
          } else {
            segRect.attr('y', yTop).attr('height', segH);
          }
        });

        // Crisp border frame around the combined total bar
        const sumY = yScale(totalKcal);
        const sumH = Math.max(0, innerHeight - sumY);
        const frameRect = barGroup
          .append('rect')
          .attr('x', xPos)
          .attr('width', barWidth)
          .attr('y', innerHeight)
          .attr('height', 0)
          .attr('fill', 'none')
          .attr('stroke', textColor)
          .attr('stroke-width', 1.5);

        if (transitionMs > 0) {
          frameRect
            .transition()
            .duration(transitionMs)
            .ease(d3.easeCubicOut)
            .attr('y', sumY)
            .attr('height', sumH);
        } else {
          frameRect.attr('y', sumY).attr('height', sumH);
        }
      }

      // Value label above bar
      const labelY = Math.max(12, yScale(cat.kcal) - 7);
      barGroup
        .append('text')
        .attr('x', xPos + barWidth / 2)
        .attr('y', labelY)
        .attr('text-anchor', 'middle')
        .attr('fill', textColor)
        .attr('font-size', isCompact ? '9px' : '10px')
        .attr('font-weight', cat.isTotal ? '700' : '500')
        .attr('font-family', '"IBM Plex Mono", monospace')
        .text(`${cat.kcal.toLocaleString('pl-PL')} kcal`);
    });

    // Caloric Requirement Reference Line (drawn above bars for clear target visibility)
    const isCovered = totalKcal >= targetKcal;
    const targetLineColor = isCovered ? '#14B8A6' : '#FF6B00';
    const clampedTargetY = Math.max(4, Math.min(innerHeight, yScale(targetKcal)));

    const refGroup = root.append('g').attr('class', 'd3-target-line');

    refGroup
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', clampedTargetY)
      .attr('y2', clampedTargetY)
      .attr('stroke', targetLineColor)
      .attr('stroke-width', 1.75)
      .attr('stroke-dasharray', '5 3');

    const targetLabelText = `CEL: ${targetKcal.toLocaleString('pl-PL')} kcal`;
    const badgeWidth = Math.min(innerWidth - 8, targetLabelText.length * 6.2 + 14);
    const badgeHeight = 16;
    const badgeY = clampedTargetY > 20 ? clampedTargetY - badgeHeight - 4 : clampedTargetY + 4;

    refGroup
      .append('rect')
      .attr('x', 4)
      .attr('y', badgeY)
      .attr('width', badgeWidth)
      .attr('height', badgeHeight)
      .attr('fill', surfaceBg)
      .attr('stroke', targetLineColor)
      .attr('stroke-width', 1);

    refGroup
      .append('text')
      .attr('x', 11)
      .attr('y', badgeY + 11.5)
      .attr('fill', isCovered ? (isDark ? '#14B8A6' : '#0F766E') : '#FF6B00')
      .attr('font-size', '9.5px')
      .attr('font-weight', '700')
      .attr('font-family', '"IBM Plex Mono", monospace')
      .text(targetLabelText);
  }, [items, totalKcal, targetKcal, chartWidth, isDark, prefersReducedMotion]);

  const coveragePct = targetKcal > 0 ? Math.round((totalKcal / targetKcal) * 100) : 0;

  return (
    <div ref={containerRef} className="relative w-full">
      <svg
        ref={svgRef}
        role="img"
        aria-label={`Wykres słupkowy D3 porównujący kaloryczność wyselekcjonowanych racji. Sumaryczna energia zestawu wynosi ${totalKcal} kcal wobec założonego zapotrzebowania ${targetKcal} kcal (${coveragePct}% pokrycia).`}
        className="block w-full overflow-visible"
      />
      {hoveredBar && (
        <div className="pointer-events-none mt-1.5 flex flex-wrap items-center justify-between gap-2 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/80 dark:bg-[#171816] px-2.5 py-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
            <span
              className="inline-block h-2 w-2 shrink-0"
              style={{ backgroundColor: hoveredBar.accentColor }}
              aria-hidden="true"
            />
            {hoveredBar.label}
          </span>
          <span className="type-mono-spec text-[#77776F] dark:text-[#A3A39B]">
            <strong className="text-[#242522] dark:text-[#F1EEE5]">
              {hoveredBar.kcal.toLocaleString('pl-PL')} kcal
            </strong>{' '}
            · {hoveredBar.grossWeightG.toLocaleString('pl-PL')} g · {hoveredBar.coveragePct}% celu
          </span>
        </div>
      )}
    </div>
  );
}

export function ComparisonToolSidebar({
  isOpen,
  selectedIds,
  onClose,
  onToggleRation,
  onSetSelectedIds,
  onSelectProduct,
  onAddToCart,
}: ComparisonToolSidebarProps) {
  const prefersReducedMotion = useReducedMotion();
  const [densityBasis, setDensityBasis] = useState<'gross' | 'net'>('gross');
  const [targetKcal, setTargetKcal] = useState<number>(3500);
  const [targetKcalInput, setTargetKcalInput] = useState<string>('3500');
  const [survivalDailyKcal, setSurvivalDailyKcal] = useState<number>(2500);
  const [survivalDailyKcalInput, setSurvivalDailyKcalInput] = useState<string>('2500');
  const [macroRingBasis, setMacroRingBasis] = useState<'energy' | 'mass'>('energy');
  const [activeMacroIndex, setActiveMacroIndex] = useState<number | null>(null);
  const [expandAllContents, setExpandAllContents] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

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

  const comparedItems = useMemo(() => {
    return selectedIds
      .map((id) => RATION_PRODUCTS.find((p) => p.id === id))
      .filter((p): p is RationProduct => Boolean(p))
      .slice(0, MAX_COMPARISON_RATIONS)
      .map((product) => {
        const nut = computeRationNutrition(product);
        const grossWeightKg = nut.grossWeightG / 1000;
        const netWeightKg = nut.netFoodWeightG / 1000;
        const kcalPerKg = grossWeightKg > 0 ? Math.round(nut.kcal / grossWeightKg) : 0;
        const netKcalPerKg = netWeightKg > 0 ? Math.round(nut.kcal / netWeightKg) : 0;
        const kcalPer100g = nut.grossWeightG > 0 ? Math.round((nut.kcal / nut.grossWeightG) * 100) : 0;
        const netKcalPer100g =
          nut.netFoodWeightG > 0 ? Math.round((nut.kcal / nut.netFoodWeightG) * 100) : 0;
        const overheadG = Math.max(0, nut.grossWeightG - nut.netFoodWeightG);
        const pricePer1000Kcal = nut.kcal > 0 ? Math.round((product.pricePln / nut.kcal) * 1000) : 0;
        const dietType = getRationDietType(product);
        return {
          product,
          nut,
          grossWeightKg,
          netWeightKg,
          kcalPerKg,
          netKcalPerKg,
          kcalPer100g,
          netKcalPer100g,
          overheadG,
          pricePer1000Kcal,
          dietType,
        };
      });
  }, [selectedIds]);

  const densityChartData = useMemo(() => {
    return comparedItems.map((item) => ({
      id: item.product.id,
      shortLabel: getShortRationLabel(item.product),
      name: item.product.name,
      brandLine: item.product.brandLine,
      accentColor: item.product.accentColor,
      grossKcalPer100g: item.kcalPer100g,
      netKcalPer100g: item.netKcalPer100g,
      densityValue: densityBasis === 'gross' ? item.kcalPer100g : item.netKcalPer100g,
      totalKcal: item.nut.kcal,
      grossWeightKg: item.grossWeightKg,
      netWeightKg: item.netWeightKg,
      durationHours: item.product.durationHours,
    }));
  }, [comparedItems, densityBasis]);

  const avgDensity = useMemo(() => {
    if (densityChartData.length === 0) return 0;
    const sum = densityChartData.reduce((acc, d) => acc + d.densityValue, 0);
    return Math.round(sum / densityChartData.length);
  }, [densityChartData]);

  const topDensityEntry = useMemo(() => {
    if (densityChartData.length === 0) return null;
    return [...densityChartData].sort((a, b) => b.densityValue - a.densityValue)[0];
  }, [densityChartData]);

  const leaders = useMemo(() => {
    if (comparedItems.length < 2) {
      return {
        longestDurationId: null,
        lightestGrossId: null,
        highestDensityId: null,
        highestKcalId: null,
        highestProteinId: null,
        lowestPricePer1000Id: null,
        maxDensity: Math.max(1, ...comparedItems.map((c) => c.kcalPerKg)),
      };
    }

    const longestDuration = [...comparedItems].sort(
      (a, b) => b.product.durationHours - a.product.durationHours
    )[0];
    const lightest = [...comparedItems].sort((a, b) => a.nut.grossWeightG - b.nut.grossWeightG)[0];
    const densest = [...comparedItems].sort((a, b) => b.kcalPerKg - a.kcalPerKg)[0];
    const highestKcal = [...comparedItems].sort((a, b) => b.nut.kcal - a.nut.kcal)[0];
    const highestProtein = [...comparedItems].sort((a, b) => b.nut.proteinG - a.nut.proteinG)[0];
    const bestValue = [...comparedItems].sort((a, b) => a.pricePer1000Kcal - b.pricePer1000Kcal)[0];

    return {
      longestDurationId: longestDuration?.product.id ?? null,
      lightestGrossId: lightest?.product.id ?? null,
      highestDensityId: densest?.product.id ?? null,
      highestKcalId: highestKcal?.product.id ?? null,
      highestProteinId: highestProtein?.product.id ?? null,
      lowestPricePer1000Id: bestValue?.product.id ?? null,
      maxDensity: Math.max(1, densest?.kcalPerKg ?? 1),
    };
  }, [comparedItems]);

  const massAnalysis = useMemo(() => {
    if (comparedItems.length === 0) {
      return null;
    }

    const totalGrossG = comparedItems.reduce((sum, item) => sum + item.nut.grossWeightG, 0);
    const totalNetFoodG = comparedItems.reduce((sum, item) => sum + item.nut.netFoodWeightG, 0);
    const totalOverheadG = comparedItems.reduce((sum, item) => sum + item.overheadG, 0);
    const totalDurationHours = comparedItems.reduce(
      (sum, item) => sum + item.product.durationHours,
      0
    );
    const totalKcal = comparedItems.reduce((sum, item) => sum + item.nut.kcal, 0);

    const grossValues = comparedItems.map((item) => item.nut.grossWeightG);
    const minGrossG = Math.min(...grossValues);
    const maxGrossG = Math.max(1, ...grossValues);
    const deltaGrossG = Math.max(0, maxGrossG - minGrossG);

    const items = comparedItems.map((item) => {
      const grossWeightG = item.nut.grossWeightG;
      const netFoodWeightG = item.nut.netFoodWeightG;
      const overheadG = item.overheadG;
      const shareOfTotalPct = totalGrossG > 0 ? (grossWeightG / totalGrossG) * 100 : 0;
      const barWidthPct = (grossWeightG / maxGrossG) * 100;
      const netWithinBarPct = grossWeightG > 0 ? (netFoodWeightG / grossWeightG) * 100 : 100;
      const deltaFromLightestG = grossWeightG - minGrossG;
      const gramsPer1000Kcal =
        item.nut.kcal > 0 ? Math.round((grossWeightG / item.nut.kcal) * 1000) : 0;

      return {
        id: item.product.id,
        shortLabel: getShortRationLabel(item.product),
        name: item.product.name,
        accentColor: item.product.accentColor,
        durationHours: item.product.durationHours,
        kcal: item.nut.kcal,
        grossWeightG,
        grossWeightKg: item.grossWeightKg,
        netFoodWeightG,
        overheadG,
        shareOfTotalPct,
        barWidthPct,
        netWithinBarPct,
        deltaFromLightestG,
        gramsPer1000Kcal,
      };
    });

    return {
      totalGrossG,
      totalGrossKg: totalGrossG / 1000,
      totalNetFoodG,
      totalOverheadG,
      totalDurationHours,
      totalKcal,
      minGrossG,
      maxGrossG,
      deltaGrossG,
      combinedKcalPerKg: totalGrossG > 0 ? Math.round((totalKcal / totalGrossG) * 1000) : 0,
      pack10KgSharePct: (totalGrossG / 10000) * 100,
      items,
    };
  }, [comparedItems]);

  const nutritionAnalysis = useMemo(() => {
    if (comparedItems.length === 0) {
      return null;
    }

    const totalProteinG = comparedItems.reduce((sum, item) => sum + item.nut.proteinG, 0);
    const totalFatG = comparedItems.reduce((sum, item) => sum + item.nut.fatG, 0);
    const totalCarbsG = comparedItems.reduce((sum, item) => sum + item.nut.carbsG, 0);
    const totalFiberG = comparedItems.reduce((sum, item) => sum + item.nut.fiberG, 0);
    const totalKcal = comparedItems.reduce((sum, item) => sum + item.nut.kcal, 0);
    const totalMacroG = totalProteinG + totalFatG + totalCarbsG;

    const proteinKcal = totalProteinG * 4;
    const fatKcal = totalFatG * 9;
    const carbsKcal = totalCarbsG * 4;
    const totalMacroKcal = proteinKcal + fatKcal + carbsKcal;

    const proteinEnergyPct =
      totalMacroKcal > 0 ? Math.round((proteinKcal / totalMacroKcal) * 100) : 0;
    const fatEnergyPct = totalMacroKcal > 0 ? Math.round((fatKcal / totalMacroKcal) * 100) : 0;
    const carbsEnergyPct =
      totalMacroKcal > 0 ? Math.max(0, 100 - proteinEnergyPct - fatEnergyPct) : 0;

    const proteinMassPct = totalMacroG > 0 ? (totalProteinG / totalMacroG) * 100 : 0;
    const fatMassPct = totalMacroG > 0 ? (totalFatG / totalMacroG) * 100 : 0;
    const carbsMassPct = totalMacroG > 0 ? (totalCarbsG / totalMacroG) * 100 : 0;

    const proteinMassIntPct = totalMacroG > 0 ? Math.round(proteinMassPct) : 0;
    const fatMassIntPct = totalMacroG > 0 ? Math.round(fatMassPct) : 0;
    const carbsMassIntPct =
      totalMacroG > 0 ? Math.max(0, 100 - proteinMassIntPct - fatMassIntPct) : 0;

    const items = comparedItems.map((item) => {
      const macroG = item.nut.proteinG + item.nut.fatG + item.nut.carbsG;
      return {
        id: item.product.id,
        shortLabel: getShortRationLabel(item.product),
        accentColor: item.product.accentColor,
        proteinG: item.nut.proteinG,
        fatG: item.nut.fatG,
        carbsG: item.nut.carbsG,
        fiberG: item.nut.fiberG,
        macroG,
        proteinPct: item.nut.proteinPct,
        fatPct: item.nut.fatPct,
        carbsPct: item.nut.carbsPct,
        proteinSharePct: totalProteinG > 0 ? Math.round((item.nut.proteinG / totalProteinG) * 100) : 0,
        fatSharePct: totalFatG > 0 ? Math.round((item.nut.fatG / totalFatG) * 100) : 0,
        carbsSharePct: totalCarbsG > 0 ? Math.round((item.nut.carbsG / totalCarbsG) * 100) : 0,
      };
    });

    return {
      totalProteinG,
      totalFatG,
      totalCarbsG,
      totalFiberG,
      totalMacroG,
      totalKcal,
      proteinKcal,
      fatKcal,
      carbsKcal,
      totalMacroKcal,
      proteinEnergyPct,
      fatEnergyPct,
      carbsEnergyPct,
      proteinMassPct,
      fatMassPct,
      carbsMassPct,
      proteinMassIntPct,
      fatMassIntPct,
      carbsMassIntPct,
      items,
    };
  }, [comparedItems]);

  const macroRingData = useMemo(() => {
    if (!nutritionAnalysis) return [];
    return [
      {
        key: 'protein' as const,
        name: 'Białko',
        shortName: 'BIAŁKO',
        value:
          macroRingBasis === 'energy'
            ? nutritionAnalysis.proteinEnergyPct
            : Number(nutritionAnalysis.proteinMassPct.toFixed(1)),
        pctLabel:
          macroRingBasis === 'energy'
            ? `${nutritionAnalysis.proteinEnergyPct}%`
            : `${nutritionAnalysis.proteinMassPct.toFixed(1).replace('.', ',')}%`,
        energyPct: nutritionAnalysis.proteinEnergyPct,
        massPct: nutritionAnalysis.proteinMassPct,
        grams: nutritionAnalysis.totalProteinG,
        kcal: nutritionAnalysis.proteinKcal,
        color: '#14B8A6',
        subLabel: '4 kcal / 1 g · regeneracja i siła mięśniowa',
      },
      {
        key: 'fat' as const,
        name: 'Tłuszcze',
        shortName: 'TŁUSZCZE',
        value:
          macroRingBasis === 'energy'
            ? nutritionAnalysis.fatEnergyPct
            : Number(nutritionAnalysis.fatMassPct.toFixed(1)),
        pctLabel:
          macroRingBasis === 'energy'
            ? `${nutritionAnalysis.fatEnergyPct}%`
            : `${nutritionAnalysis.fatMassPct.toFixed(1).replace('.', ',')}%`,
        energyPct: nutritionAnalysis.fatEnergyPct,
        massPct: nutritionAnalysis.fatMassPct,
        grams: nutritionAnalysis.totalFatG,
        kcal: nutritionAnalysis.fatKcal,
        color: '#84CC16',
        subLabel: '9 kcal / 1 g · rezerwa długodystansowa',
      },
      {
        key: 'carbs' as const,
        name: 'Węglowodany',
        shortName: 'WĘGLOWODANY',
        value:
          macroRingBasis === 'energy'
            ? nutritionAnalysis.carbsEnergyPct
            : Number(nutritionAnalysis.carbsMassPct.toFixed(1)),
        pctLabel:
          macroRingBasis === 'energy'
            ? `${nutritionAnalysis.carbsEnergyPct}%`
            : `${nutritionAnalysis.carbsMassPct.toFixed(1).replace('.', ',')}%`,
        energyPct: nutritionAnalysis.carbsEnergyPct,
        massPct: nutritionAnalysis.carbsMassPct,
        grams: nutritionAnalysis.totalCarbsG,
        kcal: nutritionAnalysis.carbsKcal,
        color: '#DC2626',
        subLabel: '4 kcal / 1 g · szybkie paliwo marszowe',
      },
    ];
  }, [nutritionAnalysis, macroRingBasis]);

  const survivalAnalysis = useMemo(() => {
    if (comparedItems.length === 0) {
      return null;
    }

    const dailyRequirement = Math.max(1000, survivalDailyKcal);
    const totalKcal = comparedItems.reduce((sum, item) => sum + item.nut.kcal, 0);
    const fullDays = Math.floor(totalKcal / dailyRequirement);
    const exactDays = totalKcal / dailyRequirement;
    const remainderKcal = totalKcal - fullDays * dailyRequirement;
    const remainderPct = Math.round((remainderKcal / dailyRequirement) * 100);
    const totalSurvivalHours = Math.round(exactDays * 24);
    const kcalNeededForNextFullDay =
      remainderKcal === 0 && fullDays > 0 ? 0 : Math.max(0, dailyRequirement - remainderKcal);

    const formatFullDaysLabel = (days: number): string => {
      if (days === 1) return '1 pełny dzień';
      const mod10 = days % 10;
      const mod100 = days % 100;
      if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
        return `${days} pełne dni`;
      }
      return `${days} pełnych dni`;
    };

    const maxVisualDays = Math.min(14, Math.max(1, fullDays + (remainderKcal > 0 ? 1 : 0)));
    const daySlots = Array.from({ length: maxVisualDays }, (_, index) => {
      const dayNum = index + 1;
      if (dayNum <= fullDays) {
        return {
          dayNum,
          fillPct: 100,
          kcal: dailyRequirement,
          isFull: true,
        };
      }
      return {
        dayNum,
        fillPct: remainderPct,
        kcal: remainderKcal,
        isFull: false,
      };
    });

    const items = comparedItems.map((item) => ({
      id: item.product.id,
      shortLabel: getShortRationLabel(item.product),
      accentColor: item.product.accentColor,
      kcal: item.nut.kcal,
      daysExact: item.nut.kcal / dailyRequirement,
    }));

    return {
      dailyRequirement,
      totalKcal,
      fullDays,
      fullDaysLabel: formatFullDaysLabel(fullDays),
      exactDays,
      remainderKcal,
      remainderPct,
      totalSurvivalHours,
      kcalNeededForNextFullDay,
      daySlots,
      hiddenExtraFullDays: Math.max(0, fullDays - maxVisualDays),
      items,
    };
  }, [comparedItems, survivalDailyKcal]);

  const drawerWidthClass = 'max-w-4xl';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-[#171816]/75 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Porównywarka racji — zestawienie techniczne MILVITA"
        >
          <motion.aside
            initial={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`font-archivo flex h-full w-full ${drawerWidthClass} flex-col border-l border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] transition-[max-width] duration-200`}
          >
            {/* Sidebar Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] px-5 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Porównywarka racji ·{' '}
                    <span className="type-mono-spec">
                      {comparedItems.length}/{MAX_COMPARISON_RATIONS}
                    </span>{' '}
                    wybrane
                  </span>
                </div>
                <h2 className="mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight text-[#242522] dark:text-[#F1EEE5] truncate">
                  Porównanie specyfikacji, kaloryczności i zawartości racji
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij porównywarkę racji"
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {/* Multi-Select Ration Matrix (All 3 Rations: LIGHT 12H, CORE 24H, VEGE) */}
              <section
                aria-label="Wybór racji MILVITA do porównania (2 lub 3 pozycje)"
                className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5]">
                      Wybierz 2 lub 3 racje do zestawienia
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                      Pełna oferta DROP 001: <span className="type-mono-spec">LIGHT 12H · CORE 24H · VEGE</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSetSelectedIds([...ALL_COMPARISON_RATION_IDS])}
                      className="inline-flex items-center gap-1 border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Wszystkie (<span className="type-mono-spec">{MAX_COMPARISON_RATIONS}</span>)
                    </button>
                    {selectedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onSetSelectedIds([])}
                        className="inline-flex items-center gap-1 border border-[#242522]/20 dark:border-[#F1EEE5]/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                        Wyczyść
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {RATION_PRODUCTS.map((product) => {
                    const isSelected = selectedIds.includes(product.id);
                    const nut = computeRationNutrition(product);
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => onToggleRation(product.id)}
                        aria-pressed={isSelected}
                        className={`flex items-center justify-between gap-2 border p-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                            : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#F1EEE5]/50 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider opacity-80">
                            <span
                              className="inline-block h-2 w-2 shrink-0"
                              style={{ backgroundColor: product.accentColor }}
                              aria-hidden="true"
                            />
                            <span className="type-mono-spec truncate">
                              {product.durationHours}H
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs font-semibold truncate">
                            {getShortRationLabel(product)}
                          </div>
                          <div className="type-mono-spec text-[10px] opacity-75">
                            {nut.kcal.toLocaleString('pl-PL')} kcal ·{' '}
                            {(nut.grossWeightG / 1000).toFixed(2)} kg
                          </div>
                        </div>
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center border text-[10px] ${
                            isSelected
                              ? 'border-[#F1EEE5]/40 dark:border-[#171816]/40 bg-[#F1EEE5]/15 dark:bg-[#171816]/15'
                              : 'border-[#242522]/20 dark:border-[#F1EEE5]/20'
                          }`}
                        >
                          {isSelected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {comparedItems.length === 1 && (
                  <p className="mt-2.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                    Zaznacz jeszcze przynajmniej jedną rację powyżej, aby włączyć porównanie liderów parametrów dla 2 lub więcej zestawów.
                  </p>
                )}
              </section>

              {/* Empty Prompt or Full Comparison Chart + Tabular Matrix */}
              {comparedItems.length === 0 ? (
                <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-8 text-center">
                  <ArrowLeftRight className="mx-auto h-6 w-6 text-[#77776F] dark:text-[#A3A39B]" />
                  <h3 className="mt-3 text-xl font-semibold text-[#242522] dark:text-[#F1EEE5]">
                    Wybierz dwie lub więcej racji MILVITA
                  </h3>
                  <p className="mt-1.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
                    Porównaj obok siebie czas działania, wartość energetyczną w kcal i kJ, białko, węglowodany, tłuszcze, wagę całkowitą oraz pełną listę zawartości.
                  </p>
                </div>
              ) : (
                <>
                  {/* Energy Density Visual Comparison Chart (Recharts) */}
                  <section
                    aria-label="Wykres porównawczy gęstości energetycznej kcal/100g"
                    className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4"
                  >
                    <div className="flex flex-col gap-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                          <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Wydajność energetyczna ·{' '}
                            <span className="type-mono-spec">kcal / 100 g</span>
                          </span>
                        </div>
                        {topDensityEntry && (
                          <p className="mt-1 text-xs text-[#242522] dark:text-[#F1EEE5]">
                            Najwyższa gęstość dla długich misji:{' '}
                            <strong className="font-semibold">{topDensityEntry.name}</strong>{' '}
                            <span className="type-mono-spec text-[#77776F] dark:text-[#A3A39B]">
                              ({topDensityEntry.densityValue} kcal / 100 g)
                            </span>
                          </p>
                        )}
                      </div>

                      <div
                        role="group"
                        aria-label="Podstawa kalkulacji gęstości energetycznej"
                        className="inline-flex border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/50 dark:bg-[#171816] p-0.5 self-start sm:self-auto"
                      >
                        <button
                          type="button"
                          onClick={() => setDensityBasis('gross')}
                          aria-pressed={densityBasis === 'gross'}
                          className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                            densityBasis === 'gross'
                              ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                              : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                          }`}
                        >
                          Brutto (plecak)
                        </button>
                        <button
                          type="button"
                          onClick={() => setDensityBasis('net')}
                          aria-pressed={densityBasis === 'net'}
                          className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                            densityBasis === 'net'
                              ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                              : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                          }`}
                        >
                          Netto (żywność)
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart
                          data={densityChartData}
                          margin={{ top: 22, right: 16, left: -12, bottom: 4 }}
                          barCategoryGap="24%"
                        >
                          <CartesianGrid
                            vertical={false}
                            strokeDasharray="3 3"
                            stroke={isDark ? 'rgba(241,238,229,0.12)' : 'rgba(36,37,34,0.1)'}
                          />
                          <XAxis
                            dataKey="shortLabel"
                            axisLine={{
                              stroke: isDark ? 'rgba(241,238,229,0.2)' : 'rgba(36,37,34,0.2)',
                            }}
                            tickLine={false}
                            tick={{
                              fill: isDark ? '#F1EEE5' : '#242522',
                              fontSize: 10,
                              fontWeight: 600,
                              fontFamily: '"IBM Plex Mono", monospace',
                            }}
                          />
                          <YAxis
                            domain={[0, 260]}
                            axisLine={false}
                            tickLine={false}
                            tick={{
                              fill: isDark ? '#A3A39B' : '#77776F',
                              fontSize: 10,
                              fontFamily: '"IBM Plex Mono", monospace',
                            }}
                            tickFormatter={(val: number) => `${val}`}
                          />
                          {densityChartData.length > 1 && avgDensity > 0 && (
                            <ReferenceLine
                              y={avgDensity}
                              stroke={isDark ? 'rgba(241,238,229,0.35)' : 'rgba(36,37,34,0.3)'}
                              strokeDasharray="4 4"
                            />
                          )}
                          <Tooltip
                            cursor={{
                              fill: isDark ? 'rgba(241,238,229,0.06)' : 'rgba(36,37,34,0.04)',
                            }}
                            content={({ active, payload }) => {
                              if (!active || !payload || !payload.length) return null;
                              const entry = payload[0].payload as (typeof densityChartData)[number];
                              return (
                                <div className="border border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2.5 text-[11px] shadow-md">
                                  <div className="flex items-center gap-1.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    <span
                                      className="inline-block h-2 w-2 shrink-0"
                                      style={{ backgroundColor: entry.accentColor }}
                                      aria-hidden="true"
                                    />
                                    <span>{entry.name}</span>
                                  </div>
                                  <div className="type-mono-spec mt-1.5 space-y-0.5 text-[#77776F] dark:text-[#A3A39B]">
                                    <div>
                                      Brutto:{' '}
                                      <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                        {entry.grossKcalPer100g} kcal/100g
                                      </strong>
                                    </div>
                                    <div>
                                      Netto:{' '}
                                      <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                        {entry.netKcalPer100g} kcal/100g
                                      </strong>
                                    </div>
                                    <div>
                                      {entry.totalKcal.toLocaleString('pl-PL')} kcal ·{' '}
                                      {entry.grossWeightKg.toFixed(2)} kg · {entry.durationHours}h
                                    </div>
                                  </div>
                                </div>
                              );
                            }}
                          />
                          <Bar
                            dataKey="densityValue"
                            maxBarSize={64}
                            radius={[0, 0, 0, 0]}
                            isAnimationActive={!prefersReducedMotion}
                            animationDuration={450}
                          >
                            {densityChartData.map((entry) => (
                              <Cell key={entry.id} fill={entry.accentColor} />
                            ))}
                            <LabelList
                              dataKey="densityValue"
                              position="top"
                              formatter={(value: unknown) => `${value} kcal/100g`}
                              style={{
                                fill: isDark ? '#F1EEE5' : '#242522',
                                fontSize: 10,
                                fontWeight: 500,
                                fontFamily: '"IBM Plex Mono", monospace',
                              }}
                            />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {densityChartData.length > 1 && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-2 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                        <span>
                          Średnia wybranych racji:{' '}
                          <span className="type-mono-spec">{avgDensity} kcal / 100 g</span> (linia przerywana)
                        </span>
                        <span>
                          {densityBasis === 'gross'
                            ? 'Kalkulacja wg pełnej wagi przenoszonej w plecaku'
                            : 'Kalkulacja wg samej masy netto posiłków'}
                        </span>
                      </div>
                    )}
                  </section>

                  {/* Mass Analysis & Equipment Load Planning */}
                  {massAnalysis && (
                    <section
                      aria-label="Analiza masy — porównanie i suma masy wyselekcjonowanych racji"
                      className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4"
                    >
                      <div className="flex flex-col gap-2 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                            <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Analiza masy</span>
                          </div>
                          <h3 className="mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            Sumaryczne obciążenie ekwipunku i porównanie gramatury (g)
                          </h3>
                        </div>
                        <div className="type-mono-spec self-start border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/60 dark:bg-[#171816] px-2.5 py-1 text-[10px] font-medium text-[#242522] dark:text-[#F1EEE5] sm:self-auto">
                          {massAnalysis.items.length}{' '}
                          {massAnalysis.items.length === 1
                            ? 'racja'
                            : massAnalysis.items.length < 5
                              ? 'racje'
                              : 'racji'}{' '}
                          · {massAnalysis.totalDurationHours} h ·{' '}
                          {massAnalysis.totalKcal.toLocaleString('pl-PL')} kcal
                        </div>
                      </div>

                      {/* Combined Weight KPI Cards */}
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                            Sumaryczna masa całkowita
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              {massAnalysis.totalGrossG.toLocaleString('pl-PL')} g
                            </span>
                            <span className="type-mono-spec text-xs text-[#77776F] dark:text-[#A3A39B]">
                              ({massAnalysis.totalGrossKg.toFixed(2).replace('.', ',')} kg)
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            {massAnalysis.pack10KgSharePct.toFixed(1).replace('.', ',')}% limitu plecaka 10 kg
                          </div>
                        </div>

                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                            Żywność netto vs opakowanie
                          </div>
                          <div className="mt-1 flex items-baseline gap-1.5">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              {massAnalysis.totalNetFoodG.toLocaleString('pl-PL')} g
                            </span>
                            <span className="type-mono-spec text-xs text-[#77776F] dark:text-[#A3A39B]">
                              netto
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            +{massAnalysis.totalOverheadG.toLocaleString('pl-PL')} g saszetki i akcesoria
                          </div>
                        </div>

                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                            {massAnalysis.items.length >= 2
                              ? 'Rozpiętość wagi (min–maks)'
                              : 'Obciążenie na 1000 kcal'}
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              {massAnalysis.items.length >= 2
                                ? `Δ ${massAnalysis.deltaGrossG.toLocaleString('pl-PL')} g`
                                : `${massAnalysis.items[0].gramsPer1000Kcal.toLocaleString('pl-PL')} g`}
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            Śr. gęstość zestawu:{' '}
                            {massAnalysis.combinedKcalPerKg.toLocaleString('pl-PL')} kcal/kg
                          </div>
                        </div>
                      </div>

                      {/* Combined Load Distribution Bar */}
                      {massAnalysis.items.length >= 2 && (
                        <div className="mt-3.5">
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            <span className="uppercase tracking-[0.1em] font-semibold">
                              Udział w sumarycznym ciężarze zestawu
                            </span>
                            <span className="type-mono-spec">
                              Suma: {massAnalysis.totalGrossG.toLocaleString('pl-PL')} g (100%)
                            </span>
                          </div>
                          <div
                            className="flex h-2.5 w-full overflow-hidden border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816]"
                            role="img"
                            aria-label={`Rozkład masy całkowitej ${massAnalysis.totalGrossG} g między wyselekcjonowanymi racjami`}
                          >
                            {massAnalysis.items.map((item) => (
                              <div
                                key={item.id}
                                style={{
                                  width: `${item.shareOfTotalPct}%`,
                                  backgroundColor: item.accentColor,
                                }}
                                title={`${item.shortLabel}: ${item.grossWeightG} g (${item.shareOfTotalPct.toFixed(1)}%)`}
                                className="h-full border-r border-[#FFFFFF]/60 dark:border-[#171816]/60 last:border-r-0 transition-all duration-300"
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Per-Ration Gross Weight Comparison Rows */}
                      <div className="mt-4 space-y-3">
                        {massAnalysis.items.map((item) => {
                          const isLightest =
                            massAnalysis.items.length >= 2 && item.deltaFromLightestG === 0;
                          return (
                            <div
                              key={item.id}
                              className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5]/25 dark:bg-[#171816]/55 p-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="inline-block h-2.5 w-2.5 shrink-0"
                                    style={{ backgroundColor: item.accentColor }}
                                    aria-hidden="true"
                                  />
                                  <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {item.shortLabel}
                                  </span>
                                  {isLightest && (
                                    <span className="border border-[#14B8A6]/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                                      Najlżejsza
                                    </span>
                                  )}
                                  {!isLightest && massAnalysis.items.length >= 2 && (
                                    <span className="type-mono-spec text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                      +{item.deltaFromLightestG.toLocaleString('pl-PL')} g
                                    </span>
                                  )}
                                </div>

                                <div className="type-mono-spec flex items-baseline gap-2 tabular-nums">
                                  <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {item.grossWeightG.toLocaleString('pl-PL')} g
                                  </span>
                                  <span className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                    ({item.grossWeightKg.toFixed(2).replace('.', ',')} kg ·{' '}
                                    {item.shareOfTotalPct.toFixed(1).replace('.', ',')}% sumy)
                                  </span>
                                </div>
                              </div>

                              <div className="mt-2 h-2 w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                                <div
                                  style={{ width: `${item.barWidthPct}%` }}
                                  className="flex h-full transition-all duration-300"
                                >
                                  <div
                                    style={{
                                      width: `${item.netWithinBarPct}%`,
                                      backgroundColor: item.accentColor,
                                    }}
                                    className="h-full"
                                    title={`Żywność netto: ${item.netFoodWeightG} g`}
                                  />
                                  <div
                                    style={{ width: `${100 - item.netWithinBarPct}%` }}
                                    className="h-full bg-[#242522]/30 dark:bg-[#F1EEE5]/30"
                                    title={`Opakowanie i akcesoria: ${item.overheadG} g`}
                                  />
                                </div>
                              </div>

                              <div className="type-mono-spec mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                <span>
                                  {item.netFoodWeightG.toLocaleString('pl-PL')} g netto +{' '}
                                  {item.overheadG.toLocaleString('pl-PL')} g opak./akc.
                                </span>
                                <span>
                                  {item.gramsPer1000Kcal.toLocaleString('pl-PL')} g / 1000 kcal
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-2.5 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                        <span className="inline-flex items-center gap-3">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="inline-block h-2 w-2 bg-[#14B8A6]"
                              aria-hidden="true"
                            />
                            Kolor wariantu = żywność netto (g)
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="inline-block h-2 w-2 bg-[#242522]/30 dark:bg-[#F1EEE5]/30"
                              aria-hidden="true"
                            />
                            Opakowanie i akcesoria (g)
                          </span>
                        </span>
                        <span>
                          Wszystkie wartości liczone wg realnej masy brutto ekwipunku
                        </span>
                      </div>

                      {/* D3 Bar Chart: Total Caloric Comparison vs Target Requirement */}
                      {(() => {
                        const safeTarget = Math.max(500, targetKcal);
                        const coveragePct = Math.round(
                          (massAnalysis.totalKcal / safeTarget) * 100
                        );
                        const deltaKcal = massAnalysis.totalKcal - safeTarget;
                        const isCovered = deltaKcal >= 0;

                        return (
                          <div className="mt-4 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 pt-4">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div>
                                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                                  <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>Pokrycie zapotrzebowania energetycznego (D3)</span>
                                </div>
                                <p className="mt-1 text-xs text-[#242522] dark:text-[#F1EEE5]">
                                  Porównanie kaloryczności poszczególnych racji i sumy zestawu wobec celu:{' '}
                                  <strong className="type-mono-spec font-semibold">
                                    {safeTarget.toLocaleString('pl-PL')} kcal
                                  </strong>
                                </p>
                              </div>

                              <div
                                className={`type-mono-spec self-start border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider sm:self-auto ${
                                  isCovered
                                    ? 'border-[#14B8A6]/60 bg-[#14B8A6]/10 text-[#0F766E] dark:text-[#14B8A6]'
                                    : 'border-[#FF6B00]/60 bg-[#FF6B00]/10 text-[#C2410C] dark:text-[#FF8533]'
                                }`}
                              >
                                {isCovered
                                  ? `Pokryto ${coveragePct}% (+${deltaKcal.toLocaleString('pl-PL')} kcal)`
                                  : `Pokryto ${coveragePct}% (brakuje ${Math.abs(deltaKcal).toLocaleString('pl-PL')} kcal)`}
                              </div>
                            </div>

                            {/* Target Requirement Controls */}
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5]/40 dark:bg-[#171816] p-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
                                  Cel (kcal):
                                </span>
                                {CALORIE_TARGET_PRESETS.map((preset) => {
                                  const active = targetKcal === preset.value;
                                  return (
                                    <button
                                      key={preset.value}
                                      type="button"
                                      onClick={() => {
                                        setTargetKcal(preset.value);
                                        setTargetKcalInput(String(preset.value));
                                      }}
                                      aria-pressed={active}
                                      className={`border px-2 py-1 text-[10px] font-semibold transition-colors ${
                                        active
                                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                                          : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                                      }`}
                                    >
                                      <span className="type-mono-spec">{preset.label}</span>
                                      <span className="ml-1 opacity-70 font-normal hidden sm:inline">
                                        · {preset.sublabel}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>

                              <label className="flex items-center gap-1.5 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                <span className="uppercase tracking-[0.08em] font-semibold">
                                  Własny:
                                </span>
                                <input
                                  type="number"
                                  min={500}
                                  max={20000}
                                  step={100}
                                  value={targetKcalInput}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setTargetKcalInput(raw);
                                    const parsed = Number(raw);
                                    if (raw.trim() !== '' && !Number.isNaN(parsed) && parsed >= 500) {
                                      setTargetKcal(Math.min(20000, Math.round(parsed)));
                                    }
                                  }}
                                  onBlur={() => {
                                    const parsed = Number(targetKcalInput);
                                    const clamped = Number.isNaN(parsed)
                                      ? 3500
                                      : Math.max(500, Math.min(20000, Math.round(parsed)));
                                    setTargetKcal(clamped);
                                    setTargetKcalInput(String(clamped));
                                  }}
                                  aria-label="Założone zapotrzebowanie energetyczne w kcal"
                                  className="type-mono-spec w-20 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-2 py-1 text-right text-[11px] font-semibold text-[#242522] dark:text-[#F1EEE5] focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                                />
                                <span className="type-mono-spec">kcal</span>
                              </label>
                            </div>

                            {/* D3 Bar Chart Container */}
                            <div className="mt-3 border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] p-3">
                              <MassCaloriesD3Chart
                                items={massAnalysis.items}
                                totalKcal={massAnalysis.totalKcal}
                                targetKcal={safeTarget}
                                isDark={isDark}
                                prefersReducedMotion={Boolean(prefersReducedMotion)}
                              />
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#242522]/8 dark:border-[#F1EEE5]/8 pt-2 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                <span className="inline-flex items-center gap-2">
                                  <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    Słupek <strong className="text-[#242522] dark:text-[#F1EEE5]">SUMA ZESTAWU</strong> sumuje energię wybranych racji ({massAnalysis.totalKcal.toLocaleString('pl-PL')} kcal)
                                  </span>
                                </span>
                                <span className="type-mono-spec">
                                  {isCovered
                                    ? 'Zestaw pokrywa założony bilans'
                                    : 'Wybierz dodatkową rację lub zmień wariant'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </section>
                  )}

                  {/* Nutritional Analysis: Combined Protein, Fat & Carbohydrates */}
                  {nutritionAnalysis && (
                    <section
                      aria-label="Analiza składników odżywczych — sumaryczne białko, tłuszcze i węglowodany"
                      className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4"
                    >
                      <div className="flex flex-col gap-2 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                            <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Analiza składników odżywczych</span>
                          </div>
                          <h3 className="mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            Sumaryczna zawartość białka, tłuszczów i węglowodanów
                          </h3>
                        </div>
                        <div className="type-mono-spec self-start border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/60 dark:bg-[#171816] px-2.5 py-1 text-[10px] font-medium text-[#242522] dark:text-[#F1EEE5] sm:self-auto">
                          {nutritionAnalysis.items.length}{' '}
                          {nutritionAnalysis.items.length === 1
                            ? 'racja'
                            : nutritionAnalysis.items.length < 5
                              ? 'racje'
                              : 'racji'}{' '}
                          · {nutritionAnalysis.totalMacroG.toLocaleString('pl-PL')} g makro · błonnik{' '}
                          {nutritionAnalysis.totalFiberG.toLocaleString('pl-PL')} g
                        </div>
                      </div>

                      {/* Combined Macronutrient KPI Cards */}
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                              <span
                                className="inline-block h-2 w-2 bg-[#14B8A6]"
                                aria-hidden="true"
                              />
                              Białko (suma)
                            </span>
                            <span className="type-mono-spec text-[10px] font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                              {nutritionAnalysis.proteinEnergyPct}% kcal
                            </span>
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              {nutritionAnalysis.totalProteinG.toLocaleString('pl-PL')} g
                            </span>
                            <span className="type-mono-spec text-xs text-[#77776F] dark:text-[#A3A39B]">
                              ({nutritionAnalysis.proteinKcal.toLocaleString('pl-PL')} kcal)
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            {nutritionAnalysis.proteinMassPct.toFixed(1).replace('.', ',')}% masy makroskładników
                          </div>
                        </div>

                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                              <span
                                className="inline-block h-2 w-2 bg-[#84CC16]"
                                aria-hidden="true"
                              />
                              Tłuszcze (suma)
                            </span>
                            <span className="type-mono-spec text-[10px] font-semibold text-[#4D7C0F] dark:text-[#84CC16]">
                              {nutritionAnalysis.fatEnergyPct}% kcal
                            </span>
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              {nutritionAnalysis.totalFatG.toLocaleString('pl-PL')} g
                            </span>
                            <span className="type-mono-spec text-xs text-[#77776F] dark:text-[#A3A39B]">
                              ({nutritionAnalysis.fatKcal.toLocaleString('pl-PL')} kcal)
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            {nutritionAnalysis.fatMassPct.toFixed(1).replace('.', ',')}% masy makroskładników
                          </div>
                        </div>

                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                              <span
                                className="inline-block h-2 w-2 bg-[#DC2626]"
                                aria-hidden="true"
                              />
                              Węglowodany (suma)
                            </span>
                            <span className="type-mono-spec text-[10px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
                              {nutritionAnalysis.carbsEnergyPct}% kcal
                            </span>
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              {nutritionAnalysis.totalCarbsG.toLocaleString('pl-PL')} g
                            </span>
                            <span className="type-mono-spec text-xs text-[#77776F] dark:text-[#A3A39B]">
                              ({nutritionAnalysis.carbsKcal.toLocaleString('pl-PL')} kcal)
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            {nutritionAnalysis.carbsMassPct.toFixed(1).replace('.', ',')}% masy · +
                            {nutritionAnalysis.totalFiberG.toLocaleString('pl-PL')} g błonnika
                          </div>
                        </div>
                      </div>

                      {/* Recharts Donut Chart: Macro Percentage Distribution */}
                      {macroRingData.length > 0 && (() => {
                        const activeMacro =
                          activeMacroIndex !== null ? macroRingData[activeMacroIndex] : null;
                        return (
                          <div className="mt-4 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/35 dark:bg-[#171816]/80 p-3.5">
                            <div className="flex flex-col gap-2 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                                  Rozkład procentowy makroskładników (wykres pierścieniowy)
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                  {macroRingBasis === 'energy'
                                    ? 'Proporcje energetyczne (kcal) z białek, tłuszczów i węglowodanów dla całego zestawu'
                                    : 'Proporcje wagowe (g) makroskładników dla całego zestawu'}
                                </div>
                              </div>
                              <div
                                className="inline-flex self-start border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] sm:self-auto"
                                role="group"
                                aria-label="Podstawa wykresu pierścieniowego makroskładników"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMacroRingBasis('energy');
                                    setActiveMacroIndex(null);
                                  }}
                                  className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                                    macroRingBasis === 'energy'
                                      ? 'bg-[#242522] text-[#FFFFFF] dark:bg-[#F1EEE5] dark:text-[#171816]'
                                      : 'text-[#77776F] hover:text-[#242522] dark:text-[#A3A39B] dark:hover:text-[#F1EEE5]'
                                  }`}
                                >
                                  Energia (% kcal)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMacroRingBasis('mass');
                                    setActiveMacroIndex(null);
                                  }}
                                  className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                                    macroRingBasis === 'mass'
                                      ? 'bg-[#242522] text-[#FFFFFF] dark:bg-[#F1EEE5] dark:text-[#171816]'
                                      : 'text-[#77776F] hover:text-[#242522] dark:text-[#A3A39B] dark:hover:text-[#F1EEE5]'
                                  }`}
                                >
                                  Masa (% g)
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-1 items-center gap-4 md:grid-cols-12">
                              {/* Left: Recharts PieChart Donut */}
                              <div className="md:col-span-5 flex flex-col items-center justify-center">
                                <div className="relative h-[220px] w-full max-w-[240px]">
                                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                                    <PieChart>
                                      <Pie
                                        data={macroRingData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        innerRadius="58%"
                                        outerRadius="86%"
                                        paddingAngle={2.5}
                                        startAngle={90}
                                        endAngle={-270}
                                        stroke="none"
                                        isAnimationActive={!prefersReducedMotion}
                                        onMouseEnter={(_, index) => setActiveMacroIndex(index)}
                                        onMouseLeave={() => setActiveMacroIndex(null)}
                                        onClick={(_, index) =>
                                          setActiveMacroIndex((prev) =>
                                            prev === index ? null : index
                                          )
                                        }
                                        style={{ cursor: 'pointer', outline: 'none' }}
                                      >
                                        {macroRingData.map((entry, idx) => (
                                          <Cell
                                            key={entry.key}
                                            fill={entry.color}
                                            fillOpacity={
                                              activeMacroIndex === null || activeMacroIndex === idx
                                                ? 1
                                                : 0.28
                                            }
                                            style={{
                                              transition: 'fill-opacity 180ms ease',
                                              outline: 'none',
                                            }}
                                          />
                                        ))}
                                      </Pie>
                                      <Tooltip
                                        content={({ active, payload }) => {
                                          if (!active || !payload || !payload.length) return null;
                                          const item = payload[0]?.payload as
                                            | (typeof macroRingData)[number]
                                            | undefined;
                                          if (!item) return null;
                                          return (
                                            <div
                                              className={`border px-3 py-2 shadow-sm ${
                                                isDark
                                                  ? 'border-[#F1EEE5]/20 bg-[#171816] text-[#F1EEE5]'
                                                  : 'border-[#242522]/20 bg-[#FFFFFF] text-[#242522]'
                                              }`}
                                            >
                                              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider">
                                                <span
                                                  className="inline-block h-2 w-2"
                                                  style={{ backgroundColor: item.color }}
                                                />
                                                <span>{item.name}</span>
                                              </div>
                                              <div className="type-mono-spec mt-1 text-sm font-semibold tabular-nums">
                                                {item.pctLabel}{' '}
                                                <span className="text-[11px] font-normal text-[#77776F] dark:text-[#A3A39B]">
                                                  ({item.grams.toLocaleString('pl-PL')} g ·{' '}
                                                  {item.kcal.toLocaleString('pl-PL')} kcal)
                                                </span>
                                              </div>
                                            </div>
                                          );
                                        }}
                                      />
                                    </PieChart>
                                  </ResponsiveContainer>

                                  {/* Center Readout inside the ring */}
                                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                                    {activeMacro ? (
                                      <>
                                        <span
                                          className="type-mono-spec text-[9px] font-semibold uppercase tracking-[0.14em]"
                                          style={{ color: activeMacro.color }}
                                        >
                                          {activeMacro.shortName}
                                        </span>
                                        <span className="type-mono-spec mt-0.5 text-2xl font-semibold leading-none tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                                          {activeMacro.pctLabel}
                                        </span>
                                        <span className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                          {activeMacro.grams.toLocaleString('pl-PL')} g ·{' '}
                                          {activeMacro.kcal.toLocaleString('pl-PL')} kcal
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                                          {macroRingBasis === 'energy' ? 'ENERGIA B/T/W' : 'MASA B/T/W'}
                                        </span>
                                        <span className="type-mono-spec mt-0.5 text-xl font-semibold leading-none tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                                          {macroRingBasis === 'energy'
                                            ? `${nutritionAnalysis.totalMacroKcal.toLocaleString('pl-PL')}`
                                            : `${nutritionAnalysis.totalMacroG.toLocaleString('pl-PL')}`}
                                        </span>
                                        <span className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                          {macroRingBasis === 'energy' ? 'kcal z makro' : 'g łącznie'}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Right: Interactive Macro Ring Legend */}
                              <div className="md:col-span-7 space-y-2">
                                {macroRingData.map((slice, idx) => {
                                  const isHighlighted = activeMacroIndex === idx;
                                  const isDimmed =
                                    activeMacroIndex !== null && activeMacroIndex !== idx;
                                  return (
                                    <button
                                      key={slice.key}
                                      type="button"
                                      onMouseEnter={() => setActiveMacroIndex(idx)}
                                      onMouseLeave={() => setActiveMacroIndex(null)}
                                      onClick={() =>
                                        setActiveMacroIndex((prev) => (prev === idx ? null : idx))
                                      }
                                      className={`w-full border p-2.5 text-left transition-all ${
                                        isHighlighted
                                          ? 'border-[#242522]/45 dark:border-[#F1EEE5]/45 bg-[#FFFFFF] dark:bg-[#1F211E]'
                                          : 'border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF]/70 dark:bg-[#1F211E]/60 hover:border-[#242522]/30 dark:hover:border-[#F1EEE5]/30'
                                      } ${isDimmed ? 'opacity-55' : 'opacity-100'}`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span
                                            className="inline-block h-2.5 w-2.5 shrink-0"
                                            style={{ backgroundColor: slice.color }}
                                            aria-hidden="true"
                                          />
                                          <span className="text-xs font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                            {slice.name}
                                          </span>
                                        </div>
                                        <div className="type-mono-spec flex items-baseline gap-2 shrink-0 tabular-nums">
                                          <span className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                            {slice.grams.toLocaleString('pl-PL')} g ·{' '}
                                            {slice.kcal.toLocaleString('pl-PL')} kcal
                                          </span>
                                          <span className="text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                            {slice.pctLabel}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="mt-2 h-1.5 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                                        <div
                                          className="h-full transition-all duration-300"
                                          style={{
                                            width: `${Math.min(100, Math.max(2, slice.value))}%`,
                                            backgroundColor: slice.color,
                                          }}
                                        />
                                      </div>

                                      <div className="type-mono-spec mt-1 flex items-center justify-between text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                        <span>{slice.subLabel}</span>
                                        <span>
                                          {macroRingBasis === 'energy'
                                            ? `${slice.massPct.toFixed(1).replace('.', ',')}% masy`
                                            : `${slice.energyPct}% energii`}
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}

                                <div className="type-mono-spec flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                  <span>
                                    Kliknij lub najedź na segment pierścienia, aby wyizolować makroskładnik.
                                  </span>
                                  <span>
                                    Atwater: 4 kcal/g (B, W) · 9 kcal/g (T)
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Per-Ration Breakdown Contribution */}
                      {nutritionAnalysis.items.length > 0 && (
                        <div className="mt-3.5 space-y-2">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
                            Wkład poszczególnych racji w sumaryczną pulę makroskładników
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {nutritionAnalysis.items.map((item) => (
                              <div
                                key={item.id}
                                className="border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5]/25 dark:bg-[#171816]/55 p-2.5 text-[11px]"
                              >
                                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#242522]/8 dark:border-[#F1EEE5]/8">
                                  <span className="flex items-center gap-1.5 font-semibold text-[#242522] dark:text-[#F1EEE5] truncate">
                                    <span
                                      className="inline-block h-2 w-2 shrink-0"
                                      style={{ backgroundColor: item.accentColor }}
                                      aria-hidden="true"
                                    />
                                    {item.shortLabel}
                                  </span>
                                  <span className="type-mono-spec text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                    {item.macroG} g makro
                                  </span>
                                </div>
                                <div className="type-mono-spec mt-1.5 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[#77776F] dark:text-[#A3A39B]">Białko</span>
                                    <span className="text-[#242522] dark:text-[#F1EEE5]">
                                      <strong>{item.proteinG} g</strong>{' '}
                                      <span className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                        ({item.proteinSharePct}%)
                                      </span>
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[#77776F] dark:text-[#A3A39B]">Tłuszcze</span>
                                    <span className="text-[#242522] dark:text-[#F1EEE5]">
                                      <strong>{item.fatG} g</strong>{' '}
                                      <span className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                        ({item.fatSharePct}%)
                                      </span>
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[#77776F] dark:text-[#A3A39B]">Węglowodany</span>
                                    <span className="text-[#242522] dark:text-[#F1EEE5]">
                                      <strong>{item.carbsG} g</strong>{' '}
                                      <span className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                        ({item.carbsSharePct}%)
                                      </span>
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {/* Survival Days Calculator (default 2500 kcal/day) */}
                  {survivalAnalysis && (
                    <section
                      aria-label="Kalkulator Dni przetrwania — na ile pełnych dni wystarczy wybrany zestaw"
                      className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4"
                    >
                      <div className="flex flex-col gap-2 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Dni przetrwania</span>
                          </div>
                          <h3 className="mt-1 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            Czas samowystarczalności wybranego zestawu przy normie dobowej
                          </h3>
                        </div>
                        <div className="type-mono-spec self-start border border-[#14B8A6]/50 bg-[#14B8A6]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6] sm:self-auto">
                          Norma: {survivalAnalysis.dailyRequirement.toLocaleString('pl-PL')} kcal / dobę
                        </div>
                      </div>

                      {/* Main KPI Cards */}
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#242522] dark:bg-[#F1EEE5] p-3 text-[#F1EEE5] dark:text-[#171816]">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-75">
                            Pełne dni przetrwania
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-2xl font-semibold tabular-nums">
                              {survivalAnalysis.fullDaysLabel}
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] opacity-80">
                            Dokładnie {survivalAnalysis.exactDays.toFixed(2).replace('.', ',')} doby (~
                            {survivalAnalysis.totalSurvivalHours} h)
                          </div>
                        </div>

                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                            Sumaryczna pula energii
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              {survivalAnalysis.totalKcal.toLocaleString('pl-PL')} kcal
                            </span>
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            ÷ {survivalAnalysis.dailyRequirement.toLocaleString('pl-PL')} kcal/doba
                          </div>
                        </div>

                        <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                            Nadwyżka po pełnych dniach
                          </div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="type-mono-spec text-xl font-semibold tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                              +{survivalAnalysis.remainderKcal.toLocaleString('pl-PL')} kcal
                            </span>
                            {survivalAnalysis.remainderKcal > 0 && (
                              <span className="type-mono-spec text-xs text-[#77776F] dark:text-[#A3A39B]">
                                ({survivalAnalysis.remainderPct}% dnia)
                              </span>
                            )}
                          </div>
                          <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            {survivalAnalysis.kcalNeededForNextFullDay > 0
                              ? `Do ${survivalAnalysis.fullDays + 1}. pełnego dnia brakuje ${survivalAnalysis.kcalNeededForNextFullDay.toLocaleString('pl-PL')} kcal`
                              : 'Równe pokrycie pełnych dób'}
                          </div>
                        </div>
                      </div>

                      {/* Daily Requirement Preset & Input Bar */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5]/40 dark:bg-[#171816] p-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#77776F] dark:text-[#A3A39B]">
                            Zapotrzebowanie dobowe:
                          </span>
                          {[
                            { value: 2500, label: '2 500 kcal', tag: 'Standard' },
                            { value: 2000, label: '2 000 kcal', tag: 'Oszczędnie' },
                            { value: 3500, label: '3 500 kcal', tag: 'Marsz' },
                          ].map((opt) => {
                            const active = survivalDailyKcal === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setSurvivalDailyKcal(opt.value);
                                  setSurvivalDailyKcalInput(String(opt.value));
                                }}
                                aria-pressed={active}
                                className={`border px-2 py-1 text-[10px] font-semibold transition-colors ${
                                  active
                                    ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                                    : 'border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                                }`}
                              >
                                <span className="type-mono-spec">{opt.label}</span>
                                <span className="ml-1 opacity-70 font-normal hidden sm:inline">
                                  · {opt.tag}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <label className="flex items-center gap-1.5 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                          <span className="uppercase tracking-[0.08em] font-semibold">
                            Własne:
                          </span>
                          <input
                            type="number"
                            min={1000}
                            max={10000}
                            step={100}
                            value={survivalDailyKcalInput}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setSurvivalDailyKcalInput(raw);
                              const parsed = Number(raw);
                              if (raw.trim() !== '' && !Number.isNaN(parsed) && parsed >= 1000) {
                                setSurvivalDailyKcal(Math.min(10000, Math.round(parsed)));
                              }
                            }}
                            onBlur={() => {
                              const parsed = Number(survivalDailyKcalInput);
                              const clamped = Number.isNaN(parsed)
                                ? 2500
                                : Math.max(1000, Math.min(10000, Math.round(parsed)));
                              setSurvivalDailyKcal(clamped);
                              setSurvivalDailyKcalInput(String(clamped));
                            }}
                            aria-label="Dzienne zapotrzebowanie kaloryczne w kalkulatorze Dni przetrwania"
                            className="type-mono-spec w-20 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-2 py-1 text-right text-[11px] font-semibold text-[#242522] dark:text-[#F1EEE5] focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                          />
                          <span className="type-mono-spec">kcal/d</span>
                        </label>
                      </div>

                      {/* Day-by-Day Timeline Visualization */}
                      <div className="mt-3.5">
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                          <span className="uppercase tracking-[0.1em] font-semibold">
                            Rozkład pokrycia na kolejne dni (1 blok ={' '}
                            {survivalAnalysis.dailyRequirement.toLocaleString('pl-PL')} kcal)
                          </span>
                          <span className="type-mono-spec">
                            {survivalAnalysis.fullDaysLabel}
                            {survivalAnalysis.remainderKcal > 0
                              ? ` + ${survivalAnalysis.remainderPct}% kolejnego dnia`
                              : ''}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {survivalAnalysis.daySlots.map((slot) => (
                            <div
                              key={slot.dayNum}
                              className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/30 dark:bg-[#171816]/60 p-2"
                            >
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5]">
                                  Dzień {slot.dayNum}
                                </span>
                                <span
                                  className={`type-mono-spec font-semibold ${
                                    slot.isFull
                                      ? 'text-[#0F766E] dark:text-[#14B8A6]'
                                      : 'text-[#C2410C] dark:text-[#FF8533]'
                                  }`}
                                >
                                  {slot.fillPct}%
                                </span>
                              </div>
                              <div className="mt-1.5 h-2 w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                                <div
                                  style={{
                                    width: `${slot.fillPct}%`,
                                    backgroundColor: slot.isFull ? '#14B8A6' : '#FF6B00',
                                  }}
                                  className="h-full transition-all duration-300"
                                />
                              </div>
                              <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                {slot.kcal.toLocaleString('pl-PL')} /{' '}
                                {survivalAnalysis.dailyRequirement.toLocaleString('pl-PL')} kcal
                              </div>
                            </div>
                          ))}
                        </div>

                        {survivalAnalysis.hiddenExtraFullDays > 0 && (
                          <div className="type-mono-spec mt-2 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                            + {survivalAnalysis.hiddenExtraFullDays} kolejnych pełnych dni zapasu
                          </div>
                        )}
                      </div>

                      {/* Per-Ration Contribution to Survival Days */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-2.5 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          {survivalAnalysis.items.map((item) => (
                            <span key={item.id} className="inline-flex items-center gap-1.5">
                              <span
                                className="inline-block h-2 w-2 shrink-0"
                                style={{ backgroundColor: item.accentColor }}
                                aria-hidden="true"
                              />
                              <span>
                                <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                  {item.shortLabel}:
                                </strong>{' '}
                                <span className="type-mono-spec">
                                  {item.daysExact.toFixed(2).replace('.', ',')} doby
                                </span>
                              </span>
                            </span>
                          ))}
                        </span>
                        <span className="type-mono-spec">
                          Łącznie: {survivalAnalysis.exactDays.toFixed(2).replace('.', ',')} doby
                        </span>
                      </div>
                    </section>
                  )}

                  {/* Primary Side-by-Side Tabular Specification Matrix */}
                  <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] overflow-x-auto">
                    <table className="w-full min-w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 align-top">
                          <th className="sticky left-0 z-10 w-[124px] min-w-[124px] sm:w-[170px] sm:min-w-[170px] p-2.5 sm:p-3.5 bg-[#F1EEE5] dark:bg-[#171816] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B] border-r border-[#242522]/12 dark:border-[#F1EEE5]/12">
                            Specyfikacja techniczna
                          </th>
                          {comparedItems.map(({ product }) => (
                            <th
                              key={product.id}
                              className="min-w-[155px] sm:min-w-[175px] p-2.5 sm:p-3.5 border-l border-[#242522]/12 dark:border-[#F1EEE5]/12 align-top font-normal"
                            >
                              <div
                                className="h-1 w-full mb-2.5"
                                style={{ backgroundColor: product.accentColor }}
                                aria-hidden="true"
                              />
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onSelectProduct(product.slug);
                                  }}
                                  className="flex items-center gap-2 text-left group min-w-0"
                                >
                                  <img
                                    src={product.outdoorImage}
                                    alt={product.outdoorAlt}
                                    referrerPolicy="no-referrer"
                                    className={`h-11 w-11 shrink-0 border border-[#242522]/12 dark:border-[#F1EEE5]/15 ${
                                      product.imageFit === 'contain'
                                        ? 'bg-[#FFFFFF] object-contain p-0.5'
                                        : 'object-cover'
                                    }`}
                                  />
                                  <div className="min-w-0">
                                    <div className="type-mono-spec text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B] truncate">
                                      {product.sku}
                                    </div>
                                    <div className="text-sm font-semibold text-[#242522] dark:text-[#F1EEE5] group-hover:underline truncate">
                                      {product.name}
                                    </div>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onToggleRation(product.id)}
                                  aria-label={`Usuń ${product.name} z porównania`}
                                  className="p-1 text-[#77776F] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors shrink-0"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10">
                        {/* Section 1: Duration */}
                        <tr className="bg-[#F1EEE5]/45 dark:bg-[#171816]/60">
                          <td
                            colSpan={comparedItems.length + 1}
                            className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              Czas trwania i autonomia w terenie
                            </span>
                          </td>
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Całkowity czas trwania
                          </td>
                          {comparedItems.map(({ product }) => {
                            const isLongest = leaders.longestDurationId === product.id;
                            return (
                              <td
                                key={product.id}
                                className={`p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 ${
                                  isLongest ? 'bg-[#14B8A6]/6 dark:bg-[#14B8A6]/10' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="type-mono-spec text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {product.durationHours} h
                                  </span>
                                  <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                    {formatDurationDays(product.durationHours)}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                  <span className="type-mono-spec">
                                    {product.mealsCount} dania · {product.portionsCount} porcji
                                  </span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>

                        {/* Section 2: Energy Value (kcal & kJ) */}
                        <tr className="bg-[#F1EEE5]/45 dark:bg-[#171816]/60">
                          <td
                            colSpan={comparedItems.length + 1}
                            className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                              Wartość energetyczna (kcal i kJ)
                            </span>
                          </td>
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Energia całkowita (kcal / kJ)
                          </td>
                          {comparedItems.map(({ product, nut }) => {
                            const isBest = leaders.highestKcalId === product.id;
                            return (
                              <td
                                key={product.id}
                                className={`p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 ${
                                  isBest ? 'bg-[#84CC16]/10 dark:bg-[#84CC16]/12' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {nut.kcal.toLocaleString('pl-PL')} kcal
                                  </span>
                                  {isBest && (
                                    <span className="border border-[#84CC16]/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#4D7C0F] dark:text-[#84CC16]">
                                      Maks. energia
                                    </span>
                                  )}
                                </div>
                                <div className="type-mono-spec mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                  {nut.kj.toLocaleString('pl-PL')} kJ
                                </div>
                              </td>
                            );
                          })}
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Gęstość energetyczna
                          </td>
                          {comparedItems.map(({ product, kcalPerKg, netKcalPerKg, kcalPer100g }) => {
                            const isBest = leaders.highestDensityId === product.id;
                            const densityPct = Math.round((kcalPerKg / leaders.maxDensity) * 100);
                            return (
                              <td
                                key={product.id}
                                className={`p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 ${
                                  isBest ? 'bg-[#14B8A6]/8 dark:bg-[#14B8A6]/12' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {kcalPerKg.toLocaleString('pl-PL')} kcal/kg
                                  </span>
                                  {isBest && (
                                    <span className="border border-[#14B8A6]/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                                      Najgęstsza
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1.5 h-1.5 w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                                  <div
                                    style={{
                                      width: `${densityPct}%`,
                                      backgroundColor: product.accentColor,
                                    }}
                                    className="h-full transition-all duration-300"
                                  />
                                </div>
                                <div className="type-mono-spec mt-1 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                  {kcalPer100g} kcal/100g · {netKcalPerKg.toLocaleString('pl-PL')} netto
                                </div>
                              </td>
                            );
                          })}
                        </tr>

                        {/* Section 3: Macronutrients */}
                        <tr className="bg-[#F1EEE5]/45 dark:bg-[#171816]/60">
                          <td
                            colSpan={comparedItems.length + 1}
                            className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]"
                          >
                            Białko, Węglowodany i Tłuszcze
                          </td>
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Udział energii makro (B / W / T)
                          </td>
                          {comparedItems.map(({ product, nut }) => (
                            <td
                              key={product.id}
                              className="p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10"
                            >
                              <div
                                className="flex h-2.5 w-full overflow-hidden bg-[#242522]/10 dark:bg-[#F1EEE5]/10"
                                aria-label={`Makroskładniki ${product.name}: Białko ${nut.proteinPct}%, Węglowodany ${nut.carbsPct}%, Tłuszcze ${nut.fatPct}%`}
                              >
                                <div
                                  style={{ width: `${nut.proteinPct}%`, backgroundColor: '#14B8A6' }}
                                  title={`Białko ${nut.proteinPct}%`}
                                />
                                <div
                                  style={{ width: `${nut.carbsPct}%`, backgroundColor: '#DC2626' }}
                                  title={`Węglowodany ${nut.carbsPct}%`}
                                />
                                <div
                                  style={{ width: `${nut.fatPct}%`, backgroundColor: '#84CC16' }}
                                  title={`Tłuszcze ${nut.fatPct}%`}
                                />
                              </div>
                              <div className="type-mono-spec mt-1.5 flex items-center justify-between text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-1.5 w-1.5 bg-[#14B8A6]" aria-hidden="true" />
                                  B {nut.proteinPct}%
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-1.5 w-1.5 bg-[#DC2626]" aria-hidden="true" />
                                  W {nut.carbsPct}%
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-1.5 w-1.5 bg-[#84CC16]" aria-hidden="true" />
                                  T {nut.fatPct}%
                                </span>
                              </div>
                            </td>
                          ))}
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Zawartość makroskładników
                          </td>
                          {comparedItems.map(({ product, nut }) => {
                            const isTopProtein = leaders.highestProteinId === product.id;
                            return (
                              <td
                                key={product.id}
                                className="p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[#77776F] dark:text-[#A3A39B]">Białko</span>
                                  <span className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {nut.proteinG} g
                                    {isTopProtein && (
                                      <span className="ml-1 text-[9px] uppercase text-[#0F766E] dark:text-[#14B8A6]">
                                        TOP
                                      </span>
                                    )}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[#77776F] dark:text-[#A3A39B]">Węglowodany</span>
                                  <span className="type-mono-spec font-medium text-[#242522] dark:text-[#F1EEE5]">
                                    {nut.carbsG} g
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[#77776F] dark:text-[#A3A39B]">Tłuszcze</span>
                                  <span className="type-mono-spec font-medium text-[#242522] dark:text-[#F1EEE5]">
                                    {nut.fatG} g
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 border-t border-[#242522]/8 dark:border-[#F1EEE5]/8 pt-1">
                                  <span className="text-[#77776F] dark:text-[#A3A39B]">Błonnik</span>
                                  <span className="type-mono-spec font-medium text-[#242522] dark:text-[#F1EEE5]">
                                    {nut.fiberG} g
                                  </span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>

                        {/* Section 4: Weight */}
                        <tr className="bg-[#F1EEE5]/45 dark:bg-[#171816]/60">
                          <td
                            colSpan={comparedItems.length + 1}
                            className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                              Waga całkowita i obciążenie plecaka
                            </span>
                          </td>
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Waga całkowita (brutto)
                          </td>
                          {comparedItems.map(({ product, nut, grossWeightKg }) => {
                            const isBest = leaders.lightestGrossId === product.id;
                            return (
                              <td
                                key={product.id}
                                className={`p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 ${
                                  isBest ? 'bg-[#14B8A6]/8 dark:bg-[#14B8A6]/12' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="type-mono-spec font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {grossWeightKg.toFixed(2)} kg
                                  </span>
                                  {isBest && (
                                    <span className="border border-[#14B8A6]/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                                      Najlżejsza
                                    </span>
                                  )}
                                </div>
                                <div className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                  {nut.grossWeightG} g brutto
                                </div>
                              </td>
                            );
                          })}
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Masa netto żywności / Opak.
                          </td>
                          {comparedItems.map(({ product, nut, netWeightKg, overheadG }) => (
                            <td
                              key={product.id}
                              className="p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 text-[#242522] dark:text-[#F1EEE5]"
                            >
                              <div className="type-mono-spec font-medium">
                                {netWeightKg.toFixed(2)} kg ({nut.netFoodWeightG} g)
                              </div>
                              <div className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                +{overheadG} g opak./akcesoria
                              </div>
                            </td>
                          ))}
                        </tr>

                        {/* Section 5: List of Contents */}
                        <tr className="bg-[#F1EEE5]/45 dark:bg-[#171816]/60">
                          <td
                            colSpan={comparedItems.length + 1}
                            className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5">
                                <Package className="h-3.5 w-3.5" aria-hidden="true" />
                                Lista zawartości i modułów składowych
                              </span>
                              <button
                                type="button"
                                onClick={() => setExpandAllContents((prev) => !prev)}
                                className="inline-flex items-center gap-1 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                              >
                                {expandAllContents ? (
                                  <>
                                    <ChevronUp className="h-3 w-3" />
                                    Zwiń listy
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="h-3 w-3" />
                                    Rozwiń pełne listy
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>

                        <tr className="align-top">
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            <div>Elementy w zestawie</div>
                            <div className="mt-1 text-[10px] font-normal text-[#77776F] dark:text-[#A3A39B]">
                              Wszystkie pozycje z gramaturą (g)
                            </div>
                          </td>
                          {comparedItems.map(({ product }) => {
                            const visibleParts = expandAllContents
                              ? product.components
                              : product.components.slice(0, 6);
                            const remainingCount = Math.max(
                              0,
                              product.components.length - visibleParts.length
                            );
                            return (
                              <td
                                key={product.id}
                                className="p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 align-top"
                              >
                                <div className="type-mono-spec mb-2 text-[10px] uppercase text-[#77776F] dark:text-[#A3A39B]">
                                  {product.components.length} pozycji w pakiecie
                                </div>
                                <ul className="space-y-1.5 text-[11px] leading-snug">
                                  {visibleParts.map((comp) => (
                                    <li
                                      key={comp.id}
                                      className="flex items-start justify-between gap-2 border-b border-[#242522]/6 dark:border-[#F1EEE5]/6 pb-1 last:border-b-0 last:pb-0"
                                    >
                                      <span className="text-[#242522] dark:text-[#F1EEE5]">
                                        {comp.name}
                                      </span>
                                      <span className="type-mono-spec shrink-0 text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                        {comp.weightG}g
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                {remainingCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setExpandAllContents(true)}
                                    className="mt-2 type-mono-spec text-[10px] font-medium text-[#242522] dark:text-[#F1EEE5] underline underline-offset-2 hover:opacity-75"
                                  >
                                    +{remainingCount} więcej pozycji
                                  </button>
                                )}
                              </td>
                            );
                          })}
                        </tr>

                        {/* Section 6: Operational Profile & Price */}
                        <tr className="bg-[#F1EEE5]/45 dark:bg-[#171816]/60">
                          <td
                            colSpan={comparedItems.length + 1}
                            className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]"
                          >
                            Trwałość, woda i cena
                          </td>
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Dieta / Trwałość / Woda
                          </td>
                          {comparedItems.map(({ product, dietType }) => (
                            <td
                              key={product.id}
                              className="p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10 space-y-0.5 text-[#242522] dark:text-[#F1EEE5]"
                            >
                              <div className="font-medium">
                                {dietType === 'plant-based' ? '100% Plant-based' : 'Meat-based'}
                              </div>
                              <div className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                {product.shelfLifeMonths} mies. · {product.waterRequiredMl} ml wody
                              </div>
                            </td>
                          ))}
                        </tr>

                        <tr>
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#FFFFFF] dark:bg-[#1F211E] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Cena / Koszt 1000 kcal
                          </td>
                          {comparedItems.map(({ product, pricePer1000Kcal }) => {
                            const isBestValue = leaders.lowestPricePer1000Id === product.id;
                            return (
                              <td
                                key={product.id}
                                className="p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10"
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="type-mono-spec font-semibold text-sm text-[#242522] dark:text-[#F1EEE5]">
                                    {product.pricePln} PLN
                                  </span>
                                  {isBestValue && (
                                    <span className="border border-[#14B8A6]/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                                      Najtaniej/kcal
                                    </span>
                                  )}
                                </div>
                                <div className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                  {pricePer1000Kcal} PLN / 1000 kcal
                                </div>
                              </td>
                            );
                          })}
                        </tr>

                        {/* Action Row */}
                        <tr className="bg-[#F1EEE5]/35 dark:bg-[#171816]/40">
                          <td className="sticky left-0 z-10 p-2.5 sm:p-3.5 bg-[#F1EEE5] dark:bg-[#171816] border-r border-[#242522]/10 dark:border-[#F1EEE5]/10 font-medium text-[#77776F] dark:text-[#A3A39B]">
                            Zakup i szczegóły
                          </td>
                          {comparedItems.map(({ product }) => (
                            <td
                              key={product.id}
                              className="p-2.5 sm:p-3.5 border-l border-[#242522]/10 dark:border-[#F1EEE5]/10"
                            >
                              <div className="flex flex-col gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onAddToCart(product, 1)}
                                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 bg-[#242522] dark:bg-[#F1EEE5] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
                                >
                                  <MilvitaCartIcon
                                    count={1}
                                    inverted
                                    animateOnChange={false}
                                    className="h-3.5 w-3.5"
                                  />
                                  Dodaj do koszyka
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onSelectProduct(product.slug);
                                  }}
                                  className="inline-flex min-h-[34px] items-center justify-center border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3 py-1 text-[11px] font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                                >
                                  Pełna specyfikacja
                                </button>
                              </div>
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 sm:px-5 py-3.5">
              <span className="text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                Wybrano{' '}
                <span className="type-mono-spec font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {comparedItems.length}/{MAX_COMPARISON_RATIONS}
                </span>{' '}
                zestawów · Specyfikacja MILVITA DROP 001
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
              >
                Zamknij porównanie
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
