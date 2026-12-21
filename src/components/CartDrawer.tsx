import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Flame,
  Gauge,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { MilvitaCartIcon } from './MilvitaCartIcon';
import {
  AllergenCode,
  COMPARABLE_RATIONS,
  computeRationNutrition,
  RATION_PRODUCTS,
  RationProduct,
} from '../data/rations';
import { getRationDietType, RationDietFilterValue } from './RationDietFilter';
import {
  ALLERGEN_LABELS,
  applyCartSubstitution,
  evaluateCartSubstitutions,
  SubstitutionAnalysis,
} from '../utils/substitutionEngine';

function RollingNumber({
  value,
  initialValue,
  suffix = '',
  decimals = 0,
}: {
  value: number;
  initialValue?: number;
  suffix?: string;
  decimals?: number;
}) {
  const prefersReducedMotion = useReducedMotion();
  const factor = Math.pow(10, decimals);
  const normalize = (n: number) => Math.round(n * factor) / factor;

  const startFrom = initialValue !== undefined ? normalize(initialValue) : normalize(value);
  const target = normalize(value);

  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReducedMotion ? target : startFrom
  );
  const proxyRef = useRef<{ val: number }>({
    val: prefersReducedMotion ? target : startFrom,
  });
  const prevTargetRef = useRef<number>(prefersReducedMotion ? target : startFrom);
  const scrollContainerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const previousTarget = prevTargetRef.current;
    prevTargetRef.current = target;

    if (prefersReducedMotion || proxyRef.current.val === target) {
      gsap.killTweensOf(proxyRef.current);
      if (scrollContainerRef.current) {
        gsap.killTweensOf(scrollContainerRef.current);
      }
      proxyRef.current.val = target;
      setDisplayValue(target);
      return;
    }

    const direction = target >= previousTarget ? 1 : -1;

    if (scrollContainerRef.current && target !== previousTarget) {
      gsap.fromTo(
        scrollContainerRef.current,
        { y: direction * 6, opacity: 0.68 },
        {
          y: 0,
          opacity: 1,
          duration: 0.3,
          ease: 'power2.out',
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        }
      );
    }

    const tween = gsap.to(proxyRef.current, {
      val: target,
      duration: 0.48,
      ease: 'power3.out',
      overwrite: 'auto',
      onUpdate: () => {
        setDisplayValue(normalize(proxyRef.current.val));
      },
      onComplete: () => {
        proxyRef.current.val = target;
        setDisplayValue(target);
      },
    });

    return () => {
      tween.kill();
    };
  }, [target, decimals, prefersReducedMotion]);

  const formatted = displayValue.toLocaleString('pl-PL', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className="inline-flex overflow-hidden align-bottom tabular-nums" aria-hidden="true">
      <span ref={scrollContainerRef} className="inline-block will-change-transform">
        {formatted}
        {suffix}
      </span>
    </span>
  );
}

export interface CartItem {
  product: RationProduct;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onReplaceItem?: (
    originalProductId: string,
    replacementProduct: RationProduct,
    quantity: number
  ) => void;
  onClearCart: () => void;
  onAddToCart?: (product: RationProduct, quantity?: number) => void;
  onAddKitToCart?: (entries: { product: RationProduct; quantity: number }[]) => void;
  onSelectProduct?: (slug: string) => void;
  onExploreShop?: () => void;
  sessionViewedSlugs?: string[];
  sessionDietPreference?: RationDietFilterValue;
}

interface ConfirmedOrder {
  orderNumber: string;
  shopifyCheckoutId: string;
  totalPln: number;
  shippingPln: number;
  subtotalPln: number;
  customer: {
    fullName: string;
    email: string;
  };
}

interface NutritionalTotals {
  kcal: number;
  kj: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  days: number;
  weightKg: number;
  netWeightKg: number;
}

export function CartDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onReplaceItem,
  onClearCart,
  onAddToCart,
  onAddKitToCart,
  onSelectProduct,
  onExploreShop,
  sessionViewedSlugs = [],
  sessionDietPreference = 'all',
}: CartDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [shippingMethod, setShippingMethod] = useState<'inpost' | 'courier' | 'pickup'>('inpost');
  const [loadLimitKg, setLoadLimitKg] = useState<number>(10);
  const [fieldActivity, setFieldActivity] = useState<'fast-light' | 'trek' | 'expedition'>('trek');

  const [excludedAllergens, setExcludedAllergens] = useState<AllergenCode[]>([]);
  const [substitutedMap, setSubstitutedMap] = useState<Record<string, string>>({});
  const [substitutionChecking, setSubstitutionChecking] = useState(false);
  const [substitutionError, setSubstitutionError] = useState('');
  const [substitutionNotice, setSubstitutionNotice] = useState<{
    originalName: string;
    replacementName: string;
    improvementPct: number;
  } | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const subtotalPln = items.reduce(
    (sum, item) => sum + item.product.pricePln * item.quantity,
    0
  );
  const totalCartUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  const {
    totalKcal,
    totalKj,
    totalProteinG,
    totalCarbsG,
    totalFatG,
    totalWeightG,
    totalNetWeightG,
  } = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        const nut = computeRationNutrition(item.product);
        acc.totalKcal += nut.kcal * item.quantity;
        acc.totalKj += nut.kj * item.quantity;
        acc.totalProteinG += nut.proteinG * item.quantity;
        acc.totalCarbsG += nut.carbsG * item.quantity;
        acc.totalFatG += nut.fatG * item.quantity;
        acc.totalWeightG += nut.grossWeightG * item.quantity;
        acc.totalNetWeightG += nut.netFoodWeightG * item.quantity;
        return acc;
      },
      {
        totalKcal: 0,
        totalKj: 0,
        totalProteinG: 0,
        totalCarbsG: 0,
        totalFatG: 0,
        totalWeightG: 0,
        totalNetWeightG: 0,
      }
    );
  }, [items]);

  const totalWeightKg = totalWeightG / 1000;
  const totalNetWeightKg = totalNetWeightG / 1000;
  const expeditionDays = Math.round((totalKcal / 3200) * 10) / 10;

  const currentTotals: NutritionalTotals = useMemo(
    () => ({
      kcal: totalKcal,
      kj: totalKj,
      proteinG: Math.round(totalProteinG),
      carbsG: Math.round(totalCarbsG),
      fatG: Math.round(totalFatG),
      days: expeditionDays,
      weightKg: totalWeightKg,
      netWeightKg: totalNetWeightKg,
    }),
    [totalKcal, totalKj, totalProteinG, totalCarbsG, totalFatG, expeditionDays, totalWeightKg, totalNetWeightKg]
  );

  const [closedTotals, setClosedTotals] = useState<NutritionalTotals>(() => currentTotals);
  const wasOpenRef = useRef<boolean>(isOpen);
  const latestOpenTotalsRef = useRef<NutritionalTotals>(currentTotals);

  const [kcalDelta, setKcalDelta] = useState<number | null>(null);
  const [weightDeltaKg, setWeightDeltaKg] = useState<number | null>(null);
  const lastObservedKcalRef = useRef<number>(totalKcal);
  const lastObservedWeightKgRef = useRef<number>(totalWeightKg);
  const kcalCounterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen && wasOpenRef.current) {
      setClosedTotals(latestOpenTotalsRef.current);
      setKcalDelta(null);
      setWeightDeltaKg(null);
    } else if (isOpen) {
      if (!wasOpenRef.current && totalKcal !== closedTotals.kcal) {
        const diff = totalKcal - closedTotals.kcal;
        if (diff !== 0) {
          setKcalDelta(diff);
        }
      }
      if (!wasOpenRef.current && Math.abs(totalWeightKg - closedTotals.weightKg) >= 0.005) {
        setWeightDeltaKg(Math.round((totalWeightKg - closedTotals.weightKg) * 100) / 100);
      }
      latestOpenTotalsRef.current = currentTotals;
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, currentTotals, totalKcal, totalWeightKg, closedTotals.kcal, closedTotals.weightKg]);

  useEffect(() => {
    if (!isOpen) {
      lastObservedKcalRef.current = closedTotals.kcal;
      lastObservedWeightKgRef.current = closedTotals.weightKg;
      return;
    }
    const diff = totalKcal - lastObservedKcalRef.current;
    if (diff !== 0) {
      setKcalDelta(diff);
      lastObservedKcalRef.current = totalKcal;
      if (!prefersReducedMotion && kcalCounterRef.current) {
        gsap.fromTo(
          kcalCounterRef.current,
          { scale: 1.025, opacity: 0.85 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.36,
            ease: 'power2.out',
            transformOrigin: 'left center',
            clearProps: 'transform,opacity',
          }
        );
      }
    }

    const weightDiff = Math.round((totalWeightKg - lastObservedWeightKgRef.current) * 100) / 100;
    if (Math.abs(weightDiff) >= 0.01) {
      setWeightDeltaKg(weightDiff);
      lastObservedWeightKgRef.current = totalWeightKg;
    }
  }, [isOpen, totalKcal, totalWeightKg, closedTotals.kcal, closedTotals.weightKg, prefersReducedMotion]);

  useEffect(() => {
    if (kcalDelta === null) return;
    const timer = window.setTimeout(() => setKcalDelta(null), 2200);
    return () => window.clearTimeout(timer);
  }, [kcalDelta]);

  useEffect(() => {
    if (weightDeltaKg === null) return;
    const timer = window.setTimeout(() => setWeightDeltaKg(null), 2200);
    return () => window.clearTimeout(timer);
  }, [weightDeltaKg]);

  // Session-aware Empty Cart suggestions (Starter Kits + Popular / Recently Viewed Rations)
  const sessionSuggestions = useMemo(() => {
    const byId = Object.fromEntries(RATION_PRODUCTS.map((p) => [p.id, p]));
    const viewedProducts = sessionViewedSlugs
      .map((slug) => RATION_PRODUCTS.find((p) => p.slug === slug))
      .filter((p): p is RationProduct => Boolean(p));

    const inferredVegeFocus =
      sessionDietPreference === 'plant-based' ||
      (sessionDietPreference === 'all' &&
        viewedProducts.length > 0 &&
        viewedProducts[0].brandLine === 'MILVITA VEGE');

    const core24 = byId['prod-24h'] ?? RATION_PRODUCTS[0];
    const light12 = byId['prod-energy'] ?? RATION_PRODUCTS[0];
    const vege = byId['prod-field'] ?? RATION_PRODUCTS[0];

    const rawKits = inferredVegeFocus
      ? [
          {
            id: 'starter-vege-24h',
            title: 'Starter Kit · Roślinne 24H (2× VEGE)',
            badge:
              sessionDietPreference === 'plant-based'
                ? 'Dopasowano do filtra Plant-based'
                : 'Dopasowano do sesji VEGE',
            description:
              'W 100% roślinny zestaw na 24 godziny aktywności: dwa pełne pakiety MILVITA VEGE (łącznie 4168 kcal) z podgrzewaczami i akcesoriami.',
            entries: [
              { product: vege, quantity: 2 },
            ],
          },
          {
            id: 'starter-trio-drop001',
            title: 'Starter Kit · Pełne Trio Drop 001',
            badge: 'Darmowa dostawa',
            description:
              'Zestaw poznawczy wszystkich trzech racji: LIGHT 12H, CORE 24H oraz VEGE na pełne przetestowanie systemu.',
            entries: [
              { product: core24, quantity: 1 },
              { product: vege, quantity: 1 },
              { product: light12, quantity: 1 },
            ],
          },
        ]
      : [
          {
            id: 'starter-core-light',
            title: 'Starter Kit · Wyjście 36H',
            badge:
              sessionDietPreference === 'meat-based'
                ? 'Dopasowano do filtra Meat-based'
                : 'Najczęstszy wybór na start',
            description:
              'Kompletna dobowa racja CORE 24H z podgrzewaczami Aidpol Speedy Hot oraz lekki pakiet marszowy LIGHT 12H.',
            entries: [
              { product: core24, quantity: 1 },
              { product: light12, quantity: 1 },
            ],
          },
          {
            id: 'starter-trio-drop001',
            title: 'Starter Kit · Pełne Trio Drop 001',
            badge: 'Darmowa dostawa (≥ 250 PLN)',
            description:
              'Po jednej racji z każdej linii MILVITA (LIGHT 12H + CORE 24H + VEGE) w jednej przesyłce bez kosztów dostawy.',
            entries: [
              { product: core24, quantity: 1 },
              { product: vege, quantity: 1 },
              { product: light12, quantity: 1 },
            ],
          },
        ];

    const starterKits = rawKits.map((kit) => {
      const totals = kit.entries.reduce(
        (acc, entry) => {
          const nut = computeRationNutrition(entry.product);
          acc.kcal += nut.kcal * entry.quantity;
          acc.grossG += nut.grossWeightG * entry.quantity;
          acc.pricePln += entry.product.pricePln * entry.quantity;
          return acc;
        },
        { kcal: 0, grossG: 0, pricePln: 0 }
      );
      return { ...kit, ...totals };
    });

    // Rank individual quick-add products using viewed history + diet preference + core popularity
    const popularityRank: Record<string, number> = {
      'prod-24h': 3,
      'prod-energy': 2,
      'prod-field': 1,
    };

    const scoredProducts = RATION_PRODUCTS.map((product) => {
      const viewedIndex = sessionViewedSlugs.indexOf(product.slug);
      const isRecentlyViewed = viewedIndex !== -1;
      const matchesDiet =
        sessionDietPreference !== 'all' &&
        getRationDietType(product) === sessionDietPreference;

      let score = popularityRank[product.id] ?? 0;
      if (isRecentlyViewed) score += 20 - viewedIndex * 2;
      if (matchesDiet) score += 8;

      const reason = isRecentlyViewed
        ? 'Ostatnio przeglądane'
        : matchesDiet
          ? sessionDietPreference === 'plant-based'
            ? 'Plant-based'
            : 'Meat-based'
          : 'Popularne w Drop 001';

      return { product, score, reason };
    })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    return {
      viewedProducts,
      starterKits,
      recommendedProducts: scoredProducts,
      inferredVegeFocus,
    };
  }, [sessionViewedSlugs, sessionDietPreference]);

  const handleResetClose = () => {
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleResetClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, step]);

  const FIELD_ACTIVITIES = useMemo(
    () => [
      {
        id: 'fast-light' as const,
        label: 'Fast & Light',
        limitKg: 6,
        desc: 'Szybkie podejścia i biegi górskie · priorytet lekkości (limit 6 kg)',
      },
      {
        id: 'trek' as const,
        label: 'Standard Trek',
        limitKg: 10,
        desc: 'Całodniowy marsz i biwak · standardowy limit taktyczny 10 kg',
      },
      {
        id: 'expedition' as const,
        label: 'Ekspedycja wielodniowa',
        limitKg: 15,
        desc: 'Wielodobowy trawers · podniesiony limit zapasu do 15 kg',
      },
    ],
    []
  );

  const activeFieldProfile = useMemo(
    () => FIELD_ACTIVITIES.find((a) => a.id === fieldActivity) ?? FIELD_ACTIVITIES[1],
    [FIELD_ACTIVITIES, fieldActivity]
  );

  const handleSelectFieldActivity = (activityId: 'fast-light' | 'trek' | 'expedition') => {
    setFieldActivity(activityId);
    const match = FIELD_ACTIVITIES.find((a) => a.id === activityId);
    if (match) {
      setLoadLimitKg(match.limitKg);
    }
  };

  const isOverLoadLimit = totalWeightKg > loadLimitKg;
  const isOverTenKgBenchmark = totalWeightKg > 10;
  const overweightKg = Math.max(0, totalWeightKg - loadLimitKg);
  const remainingHeadroomKg = Math.max(0, loadLimitKg - totalWeightKg);
  const loadProgressPct = Math.min(100, Math.round((totalWeightKg / loadLimitKg) * 100));
  const tenKgMarkerPct = Math.min(100, Math.round((10 / loadLimitKg) * 100));
  const kcalPerKg = totalWeightKg > 0 ? Math.round(totalKcal / totalWeightKg) : 0;
  const kcalPer100g = totalWeightG > 0 ? Math.round((totalKcal / totalWeightG) * 100) : 0;
  const netKcalPerKg = totalNetWeightKg > 0 ? Math.round(totalKcal / totalNetWeightKg) : 0;
  const overheadWeightPct =
    totalWeightG > 0
      ? Math.max(0, Math.round(((totalWeightG - totalNetWeightG) / totalWeightG) * 100))
      : 0;

  const catalogDensityStats = useMemo(() => {
    const entries = COMPARABLE_RATIONS.map((p) => {
      const nut = computeRationNutrition(p);
      return {
        id: p.id,
        name: p.name,
        density: nut.grossWeightG > 0 ? Math.round(nut.kcal / (nut.grossWeightG / 1000)) : 0,
      };
    }).sort((a, b) => b.density - a.density);

    const maxDensity = entries[0]?.density ?? 2600;
    const minDensity = entries[entries.length - 1]?.density ?? 1750;
    const avgDensity = Math.round(
      entries.reduce((sum, e) => sum + e.density, 0) / Math.max(1, entries.length)
    );
    return { entries, maxDensity, minDensity, avgDensity };
  }, []);

  const rankedCartItems = useMemo(() => {
    return items
      .map(({ product, quantity }) => {
        const nut = computeRationNutrition(product);
        const itemKcalPerKg =
          nut.grossWeightG > 0 ? Math.round(nut.kcal / (nut.grossWeightG / 1000)) : 0;
        const itemTotalWeightKg = (nut.grossWeightG * quantity) / 1000;
        const shareOfTotalWeightPct =
          totalWeightG > 0
            ? Math.round(((nut.grossWeightG * quantity) / totalWeightG) * 100)
            : 0;
        return {
          product,
          quantity,
          itemKcalPerKg,
          itemTotalWeightKg,
          shareOfTotalWeightPct,
        };
      })
      .sort((a, b) => b.itemKcalPerKg - a.itemKcalPerKg);
  }, [items, totalWeightG]);

  const heaviestCartItem = useMemo(() => {
    if (rankedCartItems.length === 0) return null;
    return [...rankedCartItems].sort((a, b) => b.itemTotalWeightKg - a.itemTotalWeightKg)[0];
  }, [rankedCartItems]);

  const loadEfficiency = useMemo(() => {
    const floor = Math.min(1550, Math.round(catalogDensityStats.minDensity * 0.88));
    const ceil = Math.max(2550, catalogDensityStats.maxDensity);
    const normalizedDensity =
      kcalPerKg <= 0 ? 0 : Math.max(0, Math.min(1, (kcalPerKg - floor) / Math.max(1, ceil - floor)));

    // 1. Energy Density Score (0-40)
    const densityScore = Math.round(14 + normalizedDensity * 26);

    // 2. Load Margin vs Active Limit & 10kg Benchmark (0-35)
    let loadMarginScore = 35;
    if (isOverLoadLimit) {
      loadMarginScore = Math.max(4, 22 - Math.round(overweightKg * 7));
    } else if (loadProgressPct > 88) {
      loadMarginScore = 28;
    } else if (isOverTenKgBenchmark) {
      loadMarginScore = 24;
    }

    // 3. Activity Fit & Low Overhead Score (0-25)
    const lowOverheadPts = Math.max(6, 15 - Math.round(overheadWeightPct * 0.7));
    let activityFitPts = 10;
    if (fieldActivity === 'fast-light') {
      activityFitPts = totalWeightKg <= 4.5 ? 10 : totalWeightKg <= 6 ? 7 : 2;
    } else if (fieldActivity === 'trek') {
      activityFitPts = totalWeightKg <= 10 && totalKcal >= 2000 ? 10 : totalWeightKg <= 10 ? 8 : 3;
    } else {
      activityFitPts = totalKcal >= 6000 && totalWeightKg <= 15 ? 10 : totalWeightKg <= 15 ? 7 : 3;
    }

    const gearEfficiencyScore =
      totalWeightKg <= 0
        ? 0
        : Math.max(12, Math.min(99, densityScore + loadMarginScore + lowOverheadPts + activityFitPts));

    const catalogRank =
      catalogDensityStats.entries.filter((entry) => entry.density > kcalPerKg).length + 1;
    const deltaVsAvg = kcalPerKg - catalogDensityStats.avgDensity;

    let optimizationTip =
      'Zestaw mieści się w bezpiecznym zakresie obciążenia — optymalny stosunek kalorii do wagi.';
    if (isOverLoadLimit) {
      optimizationTip = `Przekroczono limit ${loadLimitKg} kg o ${overweightKg.toFixed(2)} kg. Zmniejsz liczbę najcięższych pakietów lub zamień część na moduł LIGHT 12H / VEGE.`;
    } else if (isOverTenKgBenchmark) {
      optimizationTip = `W trybie ekspedycyjnym masa przekracza bazowy limit 10 kg (+${(totalWeightKg - 10).toFixed(2)} kg) — rozważ podział ładunku na 2 osoby.`;
    } else if (fieldActivity === 'fast-light' && totalWeightKg > 3.5) {
      optimizationTip =
        'Dla aktywności Fast & Light najlepiej sprawdza się łączna masa racji do 3,5 kg oparta o LIGHT 12H lub VEGE.';
    } else if (remainingHeadroomKg >= 1.5 && totalKcal < 3200) {
      optimizationTip = `Masz jeszcze ${remainingHeadroomKg.toFixed(2)} kg zapasu do limitu ${loadLimitKg} kg — możesz bezpiecznie dołożyć dodatkowy moduł energetyczny.`;
    }

    if (gearEfficiencyScore >= 84 && !isOverLoadLimit) {
      return {
        score: gearEfficiencyScore,
        tier: 'Klasa S',
        label: 'Maksymalna wydajność ładunku',
        accentColor: '#14B8A6',
        densityScore,
        loadMarginScore,
        activityFitPts: lowOverheadPts + activityFitPts,
        catalogRank,
        deltaVsAvg,
        optimizationTip,
      };
    }
    if (gearEfficiencyScore >= 70 && !isOverLoadLimit) {
      return {
        score: gearEfficiencyScore,
        tier: 'Klasa A',
        label: 'Wysoka efektywność terenowa',
        accentColor: '#84CC16',
        densityScore,
        loadMarginScore,
        activityFitPts: lowOverheadPts + activityFitPts,
        catalogRank,
        deltaVsAvg,
        optimizationTip,
      };
    }
    if (gearEfficiencyScore >= 54 && !isOverLoadLimit) {
      return {
        score: gearEfficiencyScore,
        tier: 'Klasa B',
        label: 'Zrównoważony profil marszowy',
        accentColor: '#242522',
        densityScore,
        loadMarginScore,
        activityFitPts: lowOverheadPts + activityFitPts,
        catalogRank,
        deltaVsAvg,
        optimizationTip,
      };
    }
    return {
      score: gearEfficiencyScore,
      tier: isOverLoadLimit ? 'Przeciążenie' : 'Klasa C',
      label: isOverLoadLimit ? 'Przekroczony limit wagi' : 'Profil objętościowy (cięższy)',
      accentColor: '#DC2626',
      densityScore,
      loadMarginScore,
      activityFitPts: lowOverheadPts + activityFitPts,
      catalogRank,
      deltaVsAvg,
      optimizationTip,
    };
  }, [
    kcalPerKg,
    catalogDensityStats,
    isOverLoadLimit,
    isOverTenKgBenchmark,
    overweightKg,
    loadProgressPct,
    overheadWeightPct,
    fieldActivity,
    totalWeightKg,
    totalKcal,
    loadLimitKg,
    remainingHeadroomKg,
  ]);

  const macroKcalSum =
    totalProteinG * 4 + totalCarbsG * 4 + totalFatG * 9 || 1;
  const proteinSharePct = Math.round(((totalProteinG * 4) / macroKcalSum) * 100);
  const carbsSharePct = Math.round(((totalCarbsG * 4) / macroKcalSum) * 100);
  const fatSharePct = Math.max(0, 100 - proteinSharePct - carbsSharePct);

  const substitutionReport = useMemo(() => {
    const alreadySubstitutedProductIds = Object.values(substitutedMap);
    return evaluateCartSubstitutions(items, {
      catalog: RATION_PRODUCTS,
      alreadySubstitutedProductIds,
      excludedAllergens,
      dietaryPreference: sessionDietPreference,
    });
  }, [items, substitutedMap, excludedAllergens, sessionDietPreference]);

  const substitutionIssueSignature = substitutionReport.issues
    .map((issue) => `${issue.originalProduct.id}:${issue.requestedQuantity}`)
    .join('|');

  useEffect(() => {
    if (!isOpen || substitutionReport.issues.length === 0 || prefersReducedMotion) {
      setSubstitutionChecking(false);
      return;
    }
    setSubstitutionChecking(true);
    const timer = window.setTimeout(() => setSubstitutionChecking(false), 180);
    return () => window.clearTimeout(timer);
  }, [isOpen, substitutionIssueSignature, excludedAllergens, prefersReducedMotion, substitutionReport.issues.length]);

  useEffect(() => {
    if (!substitutionNotice) return;
    const timer = window.setTimeout(() => setSubstitutionNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [substitutionNotice]);

  useEffect(() => {
    if (items.length === 0) {
      setSubstitutedMap({});
      setSubstitutionError('');
    }
  }, [items.length]);

  const handleToggleAllergenExclusion = (allergen: AllergenCode) => {
    setSubstitutionError('');
    setExcludedAllergens((prev) =>
      prev.includes(allergen) ? prev.filter((a) => a !== allergen) : [...prev, allergen]
    );
  };

  const handleConfirmSubstitution = (analysis: SubstitutionAnalysis) => {
    const rec = analysis.recommendation;
    if (!rec) {
      setSubstitutionError('Brak zatwierdzonego zamiennika do zastosowania.');
      return;
    }
    if (rec.product.stockQuantity < analysis.requestedQuantity) {
      setSubstitutionError(
        `Niewystarczający stan magazynowy produktu ${rec.product.name} (${rec.product.stockQuantity} szt.).`
      );
      return;
    }
    // Prevent duplicate substitutions of the same original item or duplicating an active cart product
    if (
      substitutedMap[analysis.originalProduct.id] === rec.product.id ||
      items.some(
        (entry) =>
          entry.product.id === rec.product.id && entry.product.id !== analysis.originalProduct.id
      )
    ) {
      setSubstitutionError('Ten zamiennik znajduje się już w koszyku.');
      return;
    }

    setSubstitutionError('');
    if (onReplaceItem) {
      onReplaceItem(analysis.originalProduct.id, rec.product, analysis.requestedQuantity);
    } else {
      const updated = applyCartSubstitution(
        items,
        analysis.originalProduct.id,
        rec.product,
        analysis.requestedQuantity
      );
      onRemoveItem(analysis.originalProduct.id);
      const nextEntry = updated.find((entry) => entry.product.id === rec.product.id);
      if (nextEntry && onAddToCart) {
        onAddToCart(nextEntry.product, nextEntry.quantity);
      }
    }

    setSubstitutedMap((prev) => ({
      ...prev,
      [analysis.originalProduct.id]: rec.product.id,
    }));
    setSubstitutionNotice({
      originalName: analysis.originalProduct.name,
      replacementName: rec.product.name,
      improvementPct: rec.energyDensityImprovementPct,
    });
  };

  const handleRemoveUnavailable = (productId: string) => {
    setSubstitutionError('');
    onRemoveItem(productId);
  };

  const freeShippingThreshold = 250;
  const shippingCost =
    shippingMethod === 'pickup'
      ? 0
      : subtotalPln >= freeShippingThreshold
        ? 0
        : shippingMethod === 'courier'
          ? 22
          : 16;

  const totalPln = subtotalPln + shippingCost;
  const freeShippingProgress = Math.min(100, Math.round((subtotalPln / freeShippingThreshold) * 100));

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (substitutionReport.hasBlockingIssues) {
      setErrorMsg('Zastąp lub usuń niedostępne produkty przed finalizacją zamówienia.');
      setStep('cart');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/shopify/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { fullName, email, phone, address, city, postalCode },
          shippingMethod,
          items: items.map((item) => ({
            variantId: item.product.shopifyVariantId,
            sku: item.product.sku,
            title: item.product.name,
            quantity: item.quantity,
            unitPricePln: item.product.pricePln,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Wystąpił błąd podczas finalizacji zamówienia.');
        setSubmitting(false);
        return;
      }
      setConfirmedOrder(data);
      setStep('confirmed');
      onClearCart();
    } catch {
      setErrorMsg('Brak połączenia z bramką Shopify Checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleResetClose}
          className="fixed inset-0 z-50 flex justify-end bg-[#171816]/75 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Koszyk i kasa Shopify MILVITA"
        >
          <motion.div
            initial={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-lg flex-col border-l border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 sm:px-5 py-4">
              <div className="flex items-center gap-2.5">
                {step === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => setStep('cart')}
                    aria-label="Wróć do koszyka"
                    className="p-1.5 hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816]">
                    <MilvitaCartIcon
                      count={totalCartUnits}
                      className="h-[18px] w-[18px] text-[#242522] dark:text-[#F1EEE5]"
                    />
                  </div>
                  <div>
                    <h2 className="font-condensed text-xl font-medium tracking-tight">
                      {step === 'cart'
                        ? 'Twój koszyk'
                        : step === 'checkout'
                          ? 'Shopify Checkout — Drop 001'
                          : 'Zamówienie potwierdzone'}
                    </h2>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                      MILVITA / STOREFRONT CHECKOUT
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetClose}
                aria-label="Zamknij koszyk"
                className="flex h-10 w-10 items-center justify-center border border-[#242522]/20 dark:border-[#F1EEE5]/20 hover:border-[#242522] dark:hover:border-[#F1EEE5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 sm:py-5">
              {step === 'cart' && (
                <AnimatePresence mode="wait" initial={false}>
                  {items.length === 0 ? (
                    <motion.div
                      key="cart-empty"
                      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-6 pb-4"
                    >
                      {/* Engaging Session-Aware Header */}
                      <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-5">
                        <div className="flex items-start gap-3.5">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5] dark:bg-[#171816]">
                            <MilvitaCartIcon
                              count={0}
                              animateOnChange={false}
                              className="h-5 w-5 text-[#242522] dark:text-[#F1EEE5]"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                              Koszyk jest pusty
                            </p>
                            <h3 className="font-condensed mt-0.5 text-2xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]">
                              Skompletuj pierwszy zestaw terenowy
                            </h3>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                              {sessionSuggestions.viewedProducts.length > 0
                                ? `Na podstawie przeglądanych w tej sesji modułów (${sessionSuggestions.viewedProducts
                                    .slice(0, 2)
                                    .map((p) => p.name)
                                    .join(', ')}) dobraliśmy gotowe Starter Kity i szybkie propozycje.`
                                : sessionDietPreference === 'plant-based'
                                  ? 'Aktywny filtr Plant-based — poniżej czekają bezmięsne zestawy startowe oraz rekomendowane moduły.'
                                  : sessionDietPreference === 'meat-based'
                                    ? 'Aktywny filtr Meat-based — poniżej czekają zestawy wysokokaloryczne CORE oraz popularne racje.'
                                    : 'Dodaj gotowy Starter Kit jednym kliknięciem lub wybierz najpopularniejszą rację z premierowej partii DROP 001.'}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Starter Kits Section */}
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-2.5">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]">
                            <Package className="h-3.5 w-3.5" />
                            Starter Kity · 1 kliknięcie
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                            Gotowe kombinacje
                          </span>
                        </div>

                        <div className="space-y-3">
                          {sessionSuggestions.starterKits.map((kit) => (
                            <div
                              key={kit.id}
                              className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                                    <Sparkles className="h-3 w-3 shrink-0" />
                                    {kit.badge}
                                  </span>
                                  <h4 className="font-condensed mt-1 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                                    {kit.title}
                                  </h4>
                                </div>
                                <div className="text-right tabular-nums shrink-0">
                                  <div className="text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                    {kit.pricePln} PLN
                                  </div>
                                  <div className="text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                                    {kit.kcal.toLocaleString('pl-PL')} kcal ·{' '}
                                    {(kit.grossG / 1000).toFixed(2)} kg
                                  </div>
                                </div>
                              </div>

                              <p className="mt-1.5 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                                {kit.description}
                              </p>

                              {/* Included module strips */}
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {kit.entries.map((entry) => (
                                  <span
                                    key={entry.product.id}
                                    className="inline-flex items-center gap-1.5 border border-[#242522]/12 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/60 dark:bg-[#171816] px-2 py-1 text-[10px] font-medium text-[#242522] dark:text-[#F1EEE5]"
                                  >
                                    <span
                                      className="inline-block h-2 w-2 shrink-0"
                                      style={{ backgroundColor: entry.product.accentColor }}
                                      aria-hidden="true"
                                    />
                                    {entry.quantity}× {entry.product.brandLine}
                                  </span>
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  if (onAddKitToCart) {
                                    onAddKitToCart(kit.entries);
                                  } else if (onAddToCart) {
                                    kit.entries.forEach((e) =>
                                      onAddToCart(e.product, e.quantity)
                                    );
                                  }
                                }}
                                className="mt-3.5 flex min-h-[40px] w-full items-center justify-between gap-2 text-left bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
                              >
                                <span>Dodaj Starter Kit do koszyka</span>
                                <Plus className="h-3.5 w-3.5 shrink-0" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Popular / Recently Viewed Rations Section */}
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-2.5">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5]">
                            {sessionSuggestions.viewedProducts.length > 0
                              ? 'Polecane i ostatnio przeglądane'
                              : 'Najpopularniejsze w Drop 001'}
                          </span>
                        </div>

                        <ul className="divide-y divide-[#242522]/12 dark:divide-[#F1EEE5]/12 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]">
                          {sessionSuggestions.recommendedProducts.map(({ product, reason }) => {
                            const nut = computeRationNutrition(product);
                            return (
                              <li key={product.id} className="flex items-center gap-3 p-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onSelectProduct?.(product.slug);
                                  }}
                                  aria-label={`Zobacz szczegóły ${product.name}`}
                                  className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
                                >
                                  <img
                                    src={product.outdoorImage}
                                    alt={product.outdoorAlt}
                                    referrerPolicy="no-referrer"
                                    className={`h-16 w-20 border border-[#242522]/12 dark:border-[#F1EEE5]/15 ${
                                      product.imageFit === 'contain'
                                        ? 'bg-[#FFFFFF] object-contain p-0.5'
                                        : 'object-cover'
                                    }`}
                                  />
                                </button>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                    <span
                                      className="inline-block h-1.5 w-2.5 shrink-0"
                                      style={{ backgroundColor: product.accentColor }}
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">{reason}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onSelectProduct?.(product.slug);
                                    }}
                                    className="font-condensed mt-0.5 block w-full truncate text-left text-base font-medium text-[#242522] dark:text-[#F1EEE5] hover:underline"
                                  >
                                    {product.name}
                                  </button>
                                  <div className="text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                                    {nut.kcal.toLocaleString('pl-PL')} kcal ·{' '}
                                    {(nut.grossWeightG / 1000).toFixed(2)} kg ·{' '}
                                    <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                      {product.pricePln} PLN
                                    </strong>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onAddToCart?.(product, 1)}
                                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] hover:bg-[#242522] hover:text-[#F1EEE5] dark:hover:border-[#F1EEE5] dark:hover:bg-[#F1EEE5] dark:hover:text-[#171816] transition-colors"
                                >
                                  <Plus className="h-3 w-3" />
                                  <span>Dodaj</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      {onExploreShop && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onExploreShop();
                          }}
                          className="flex min-h-[42px] w-full items-center justify-between border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
                        >
                          <span>Przeglądaj pełny katalog ({RATION_PRODUCTS.length} pozycji)</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <LayoutGroup id="cart-drawer-layout">
                      <motion.div
                        key="cart-filled"
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-4"
                      >
                      {/* Post-substitution confirmation banner */}
                      <AnimatePresence initial={false}>
                        {substitutionNotice && (
                          <motion.div
                            key="substitution-confirmed-banner"
                            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                            role="status"
                            className="flex items-start justify-between gap-3 border border-[#14B8A6]/45 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5 text-xs"
                          >
                            <div className="flex items-start gap-2.5">
                              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" aria-hidden="true" />
                              <div>
                                <p className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                  Zastosowano zamiennik MILVITA
                                </p>
                                <p className="mt-0.5 text-[#77776F] dark:text-[#A3A39B]">
                                  {substitutionNotice.originalName} →{' '}
                                  <strong className="text-[#242522] dark:text-[#F1EEE5]">
                                    {substitutionNotice.replacementName}
                                  </strong>{' '}
                                  (+{substitutionNotice.improvementPct.toFixed(1)}% kcal/100 g)
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSubstitutionNotice(null)}
                              aria-label="Ukryj powiadomienie"
                              className="p-1 text-[#77776F] hover:text-[#242522] dark:hover:text-[#F1EEE5]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* MILVITA SMART ALTERNATIVE Panel */}
                      {substitutionReport.issues.length > 0 && (
                        <section
                          aria-label="MILVITA Smart Alternative"
                          aria-live="polite"
                          className="border border-[#242522] dark:border-[#F1EEE5]/35 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3">
                            <div>
                              <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#DC2626] dark:text-amber-300">
                                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>MILVITA SMART ALTERNATIVE</span>
                              </div>
                              <p className="mt-1 text-xs text-[#77776F] dark:text-[#A3A39B]">
                                Wykryto brak lub niewystarczający stan magazynowy. Dobrano wariant dostępny o wyższej gęstości energetycznej (kcal/100 g).
                              </p>
                            </div>
                            <span className="type-mono-spec text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                              {substitutionReport.issues.length}{' '}
                              {substitutionReport.issues.length === 1 ? 'pozycja' : 'pozycje'}
                            </span>
                          </div>

                          {/* Allergen exclusion filter controls */}
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Wykluczenia alergenowe (opcjonalne)</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Wyklucz alergeny">
                              {(Object.keys(ALLERGEN_LABELS) as AllergenCode[]).map((code) => {
                                const active = excludedAllergens.includes(code);
                                return (
                                  <button
                                    key={code}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => handleToggleAllergenExclusion(code)}
                                    className={`min-h-[30px] border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                      active
                                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                                        : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#F1EEE5]/50 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                                    }`}
                                  >
                                    Bez: {ALLERGEN_LABELS[code]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {substitutionError && (
                            <div
                              role="alert"
                              className="border border-[#DC2626]/40 bg-[#DC2626]/10 p-2.5 text-xs text-[#DC2626] dark:text-red-300"
                            >
                              {substitutionError}
                            </div>
                          )}

                          {substitutionChecking ? (
                            <div className="flex items-center gap-2.5 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/55 dark:bg-[#171816] p-3.5 text-xs text-[#77776F] dark:text-[#A3A39B]">
                              <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                              <span>Analiza RATION_PRODUCTS, alergenów i gęstości energetycznej...</span>
                            </div>
                          ) : (
                            <div className="space-y-3.5">
                              {substitutionReport.issues.map((issue) => {
                                const rec = issue.recommendation;
                                const isThumbFailed = rec ? Boolean(failedThumbIds[rec.product.id]) : false;

                                return (
                                  <div
                                    key={issue.originalProduct.id}
                                    className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/45 dark:bg-[#171816] p-3.5 space-y-3"
                                  >
                                    {/* Original unavailable product & status */}
                                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-2.5">
                                      <div className="min-w-0">
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                                          Produkt niedostępny
                                        </p>
                                        <p className="font-condensed text-base font-medium text-[#242522] dark:text-[#F1EEE5] truncate">
                                          {issue.originalProduct.name}
                                        </p>
                                        {issue.originalEnergyDensityPer100g !== null && (
                                          <p className="text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                                            Baza: {issue.originalEnergyDensityPer100g.toLocaleString('pl-PL', {
                                              minimumFractionDigits: 1,
                                              maximumFractionDigits: 1,
                                            })}{' '}
                                            kcal/100 g · Zamówiono: {issue.requestedQuantity} szt.
                                          </p>
                                        )}
                                      </div>
                                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#DC2626] dark:text-amber-300 tabular-nums shrink-0">
                                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        {issue.status === 'out-of-stock'
                                          ? 'Out of stock (0 szt.)'
                                          : `Insufficient stock (${issue.availableStock} z ${issue.requestedQuantity} szt.)`}
                                      </span>
                                    </div>

                                    {rec ? (
                                      <>
                                        {/* Recommended alternative card */}
                                        <div className="flex gap-3">
                                          {!isThumbFailed ? (
                                            <img
                                              src={rec.product.outdoorImage}
                                              alt={rec.product.outdoorAlt}
                                              referrerPolicy="no-referrer"
                                              onError={() =>
                                                setFailedThumbIds((prev) => ({
                                                  ...prev,
                                                  [rec.product.id]: true,
                                                }))
                                              }
                                              className={`h-20 w-20 shrink-0 border border-[#242522]/15 dark:border-[#F1EEE5]/15 ${
                                                rec.product.imageFit === 'contain'
                                                  ? 'bg-[#FFFFFF] object-contain p-1'
                                                  : 'object-cover'
                                              }`}
                                            />
                                          ) : (
                                            <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-1 text-center">
                                              <Package className="h-5 w-5 text-[#77776F]" aria-hidden="true" />
                                              <span className="mt-1 text-[9px] text-[#77776F] line-clamp-1">
                                                {rec.product.brandLine}
                                              </span>
                                            </div>
                                          )}

                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  onClose();
                                                  onSelectProduct?.(rec.product.slug);
                                                }}
                                                className="font-condensed text-lg font-medium leading-tight text-left text-[#242522] dark:text-[#F1EEE5] hover:underline truncate"
                                              >
                                                {rec.product.name}
                                              </button>
                                              <span className="text-xs font-semibold tabular-nums text-[#14B8A6] shrink-0">
                                                +{rec.energyDensityImprovementPct.toFixed(1)}% kcal/100 g
                                              </span>
                                            </div>
                                            <p className="mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                                              {rec.compatibilityNotes.join(' · ')} · Magazyn:{' '}
                                              <strong className="text-[#242522] dark:text-[#F1EEE5] tabular-nums">
                                                {rec.product.stockQuantity} szt.
                                              </strong>
                                            </p>
                                          </div>
                                        </div>

                                        {/* 4-cell tabular nutrition & price comparison */}
                                        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 py-2.5 text-[11px] tabular-nums">
                                          <div>
                                            <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                              Gęstość
                                            </dt>
                                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                              {rec.energyDensityPer100g.toLocaleString('pl-PL', {
                                                minimumFractionDigits: 1,
                                                maximumFractionDigits: 1,
                                              })}{' '}
                                              kcal/100 g
                                            </dd>
                                          </div>
                                          <div>
                                            <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                              Kalorie
                                            </dt>
                                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                              {rec.totalCalories.toLocaleString('pl-PL')} kcal
                                            </dd>
                                          </div>
                                          <div>
                                            <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                              Masa netto
                                            </dt>
                                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                              {(rec.netWeightG / 1000).toFixed(2)} kg
                                            </dd>
                                          </div>
                                          <div>
                                            <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                                              Cena
                                            </dt>
                                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                              {rec.pricePln} PLN
                                            </dd>
                                          </div>
                                        </dl>

                                        {/* Explicit customer confirmation actions */}
                                        <div className="flex flex-wrap items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => handleConfirmSubstitution(issue)}
                                            className="min-h-[40px] flex-1 bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap"
                                          >
                                            Replace product
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveUnavailable(issue.originalProduct.id)}
                                            className="min-h-[40px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3.5 py-2 text-xs font-medium uppercase tracking-[0.08em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap"
                                          >
                                            Remove product
                                          </button>
                                        </div>
                                      </>
                                    ) : (
                                      /* No suitable alternative available state */
                                      <div className="space-y-3">
                                        <p className="text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                                          {issue.noAlternativeMessage}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveUnavailable(issue.originalProduct.id)}
                                            className="min-h-[40px] bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap"
                                          >
                                            Remove product
                                          </button>
                                          {issue.availableStock > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onUpdateQuantity(
                                                  issue.originalProduct.id,
                                                  issue.availableStock
                                                )
                                              }
                                              className="min-h-[40px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3.5 py-2 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap tabular-nums"
                                            >
                                              Ustaw dostępną ilość ({issue.availableStock} szt.)
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </section>
                      )}

                      {/* Cumulative Kcal Live Counter */}
                      <div className="border border-[#242522] dark:border-[#F1EEE5]/20 bg-[#242522] dark:bg-[#1F211E] p-4 text-[#F1EEE5]">
                        <span className="sr-only" aria-live="polite">
                          Cumulative Kcal: {totalKcal.toLocaleString('pl-PL')} kcal ({totalKj.toLocaleString('pl-PL')} kJ)
                        </span>

                        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F1EEE5]/75">
                          <span className="inline-flex items-center gap-1.5">
                            <Flame className="h-3.5 w-3.5 shrink-0" />
                            Cumulative Kcal
                            <AnimatePresence mode="wait">
                              {kcalDelta !== null && kcalDelta !== 0 && (
                                <motion.span
                                  key={`${totalKcal}-${kcalDelta}`}
                                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 3 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                  className={`ml-1 tabular-nums ${
                                    kcalDelta > 0 ? 'text-[#84CC16]' : 'text-amber-300'
                                  }`}
                                >
                                  {kcalDelta > 0 ? '+' : ''}
                                  {kcalDelta.toLocaleString('pl-PL')} kcal
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </span>
                          <span className="type-mono-spec tabular-nums">
                            <RollingNumber
                              value={totalKj}
                              initialValue={closedTotals.kj}
                              suffix=" kJ"
                            />
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <div
                            ref={kcalCounterRef}
                            className="font-condensed text-3xl sm:text-4xl font-medium leading-none tracking-[-0.02em] text-[#FFFFFF]"
                          >
                            <RollingNumber
                              value={totalKcal}
                              initialValue={closedTotals.kcal}
                              suffix=" kcal"
                            />
                          </div>
                          <span className="text-[11px] text-[#F1EEE5]/75 tabular-nums whitespace-nowrap">
                            ~
                            <RollingNumber
                              value={expeditionDays}
                              initialValue={closedTotals.days}
                              decimals={1}
                            />{' '}
                            doby marszu (3200 kcal/d)
                          </span>
                        </div>

                        {/* Macro proportion hairline bar */}
                        <div
                          className="mt-3 flex h-1 w-full overflow-hidden bg-[#F1EEE5]/15"
                          aria-hidden="true"
                        >
                          <div
                            style={{ width: `${proteinSharePct}%` }}
                            className="h-full bg-[#FFFFFF] transition-all duration-300"
                          />
                          <div
                            style={{ width: `${carbsSharePct}%` }}
                            className="h-full bg-[#A3A39B] transition-all duration-300"
                          />
                          <div
                            style={{ width: `${fatSharePct}%` }}
                            className="h-full bg-[#575852] transition-all duration-300"
                          />
                        </div>

                        {/* Real-time macro load breakdown */}
                        <div className="mt-3 grid grid-cols-1 min-[380px]:grid-cols-3 divide-y min-[380px]:divide-y-0 min-[380px]:divide-x divide-[#F1EEE5]/15 border-t border-[#F1EEE5]/15 pt-2.5 text-[11px] tabular-nums">
                          <div className="py-1.5 first:pt-0 min-[380px]:py-0 min-[380px]:pr-2">
                            <div className="text-[10px] uppercase tracking-[0.12em] text-[#F1EEE5]/65">
                              Białko ({proteinSharePct}%)
                            </div>
                            <div className="mt-0.5 font-medium text-[#FFFFFF]">
                              <RollingNumber
                                value={Math.round(totalProteinG)}
                                initialValue={closedTotals.proteinG}
                                suffix=" g"
                              />
                            </div>
                          </div>
                          <div className="py-1.5 min-[380px]:py-0 min-[380px]:px-2">
                            <div className="text-[10px] uppercase tracking-[0.12em] text-[#F1EEE5]/65">
                              Węglowodany ({carbsSharePct}%)
                            </div>
                            <div className="mt-0.5 font-medium text-[#FFFFFF]">
                              <RollingNumber
                                value={Math.round(totalCarbsG)}
                                initialValue={closedTotals.carbsG}
                                suffix=" g"
                              />
                            </div>
                          </div>
                          <div className="py-1.5 last:pb-0 min-[380px]:py-0 min-[380px]:pl-2">
                            <div className="text-[10px] uppercase tracking-[0.12em] text-[#F1EEE5]/65">
                              Tłuszcze ({fatSharePct}%)
                            </div>
                            <div className="mt-0.5 font-medium text-[#FFFFFF]">
                              <RollingNumber
                                value={Math.round(totalFatG)}
                                initialValue={closedTotals.fatG}
                                suffix=" g"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Free shipping progress */}
                      <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-3.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#242522] dark:text-[#F1EEE5]">
                            {subtotalPln >= freeShippingThreshold
                              ? 'Darmowa dostawa odblokowana'
                              : `Do darmowej dostawy brakuje ${freeShippingThreshold - subtotalPln} PLN`}
                          </span>
                          <span className="tabular-nums font-medium">{freeShippingProgress}%</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full bg-[#242522]/12 dark:bg-[#F1EEE5]/12">
                          <div
                            style={{ width: `${freeShippingProgress}%` }}
                            className="h-full bg-[#242522] dark:bg-[#F1EEE5] transition-all duration-300"
                          />
                        </div>
                      </div>

                      {/* Load Efficiency Dashboard (Total Weight + Visual Gear Efficiency + 10kg Load Limit) */}
                      <motion.section
                        layout={prefersReducedMotion ? false : 'position'}
                        transition={{
                          layout: { type: 'spring', stiffness: 420, damping: 36 },
                        }}
                        aria-label="Load Efficiency Dashboard"
                        className={`border p-4 transition-colors ${
                          isOverLoadLimit
                            ? 'border-amber-700/70 bg-amber-500/10 text-amber-950 dark:border-amber-400/60 dark:bg-amber-500/12 dark:text-amber-100'
                            : 'border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E]'
                        }`}
                      >
                        {/* Dashboard Header & Gear Efficiency Rating Gauge */}
                        <div className="flex items-start justify-between gap-3 border-b border-[#242522]/10 dark:border-[#F1EEE5]/10 pb-3.5">
                          <div className="min-w-0">
                            <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
                              <Gauge className="h-3.5 w-3.5 shrink-0" />
                              <span>Load Efficiency · Gear Efficiency</span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-baseline gap-2">
                              <span
                                className="inline-block h-2 w-3 shrink-0"
                                style={{ backgroundColor: loadEfficiency.accentColor }}
                                aria-hidden="true"
                              />
                              <span className="font-condensed text-lg font-medium text-[#242522] dark:text-[#F1EEE5]">
                                {loadEfficiency.tier} · {loadEfficiency.label}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                              <RollingNumber value={kcalPerKg} suffix=" kcal/kg" /> ·{' '}
                              <RollingNumber value={kcalPer100g} suffix=" kcal/100g" />
                            </p>
                          </div>

                          {/* Visual Gear Efficiency Score Ring */}
                          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                            <svg
                              viewBox="0 0 64 64"
                              className="h-16 w-16 -rotate-90"
                              aria-hidden="true"
                            >
                              <circle
                                cx="32"
                                cy="32"
                                r="26"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="5"
                                className="text-[#242522]/10 dark:text-[#F1EEE5]/10"
                              />
                              <circle
                                cx="32"
                                cy="32"
                                r="26"
                                fill="none"
                                stroke={loadEfficiency.accentColor}
                                strokeWidth="5"
                                strokeDasharray={2 * Math.PI * 26}
                                strokeDashoffset={
                                  2 * Math.PI * 26 * (1 - loadEfficiency.score / 100)
                                }
                                strokeLinecap="butt"
                                className="transition-all duration-500 ease-out"
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
                              <span className="font-condensed text-lg font-semibold leading-none text-[#242522] dark:text-[#F1EEE5]">
                                <RollingNumber value={loadEfficiency.score} />
                              </span>
                              <span className="text-[8px] uppercase tracking-widest text-[#77776F] dark:text-[#A3A39B]">
                                / 100
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Field Activity Selector */}
                        <div className="mt-3">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                            <span className="inline-flex items-center gap-1">
                              <Compass className="h-3 w-3 shrink-0" />
                              Profil aktywności terenowej
                            </span>
                            <span className="tabular-nums">Limit: {loadLimitKg} kg</span>
                          </div>
                          <div className="mt-1.5 grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5">
                            {FIELD_ACTIVITIES.map((act) => {
                              const isSelected = fieldActivity === act.id && loadLimitKg === act.limitKg;
                              return (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={() => handleSelectFieldActivity(act.id)}
                                  className={`min-h-[36px] border px-2 py-1.5 text-left transition-colors ${
                                    isSelected
                                      ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                                      : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#F1EEE5]/45 dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                                  }`}
                                >
                                  <div className="text-[10px] font-semibold uppercase tracking-wider leading-tight">
                                    {act.label}
                                  </div>
                                  <div
                                    className={`text-[10px] tabular-nums ${
                                      isSelected
                                        ? 'text-[#F1EEE5]/80 dark:text-[#171816]/80'
                                        : 'text-[#77776F] dark:text-[#A3A39B]'
                                    }`}
                                  >
                                    limit {act.limitKg} kg
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                          <p className="mt-1.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                            {activeFieldProfile.desc}
                          </p>
                        </div>

                        {/* Total Weight & 10kg Load Limit Bar */}
                        <div
                          role={isOverLoadLimit ? 'alert' : undefined}
                          className="mt-3.5 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {isOverLoadLimit ? (
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                              ) : (
                                <Scale className="h-3.5 w-3.5 shrink-0 text-[#77776F] dark:text-[#A3A39B]" />
                              )}
                              <span>
                                Masa całkowita:{' '}
                                <RollingNumber
                                  value={totalWeightKg}
                                  initialValue={closedTotals.weightKg}
                                  decimals={2}
                                  suffix=" kg"
                                />
                              </span>
                              <AnimatePresence mode="wait">
                                {weightDeltaKg !== null && weightDeltaKg !== 0 && (
                                  <motion.span
                                    key={`${totalWeightKg.toFixed(2)}-${weightDeltaKg}`}
                                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 3 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                    className={`text-[10px] font-semibold tabular-nums ${
                                      weightDeltaKg > 0
                                        ? isOverLoadLimit
                                          ? 'text-amber-700 dark:text-amber-300'
                                          : 'text-[#242522] dark:text-[#F1EEE5]'
                                        : 'text-[#14B8A6]'
                                    }`}
                                  >
                                    {weightDeltaKg > 0 ? '+' : ''}
                                    {weightDeltaKg.toLocaleString('pl-PL', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}{' '}
                                    kg
                                  </motion.span>
                                )}
                              </AnimatePresence>
                            </span>
                            <span
                              className={`text-[11px] font-medium ${
                                isOverLoadLimit
                                  ? 'text-amber-800 dark:text-amber-300'
                                  : 'text-[#77776F] dark:text-[#A3A39B]'
                              }`}
                            >
                              {isOverLoadLimit ? (
                                <>
                                  +<RollingNumber value={overweightKg} decimals={2} suffix=" kg" />{' '}
                                  ponad limit ({loadLimitKg} kg)
                                </>
                              ) : (
                                <>
                                  Zapas:{' '}
                                  <RollingNumber
                                    value={remainingHeadroomKg}
                                    decimals={2}
                                    suffix=" kg"
                                  />{' '}
                                  do limitu {loadLimitKg} kg
                                </>
                              )}
                            </span>
                          </div>

                          <div className="relative mt-2 h-2 w-full bg-[#242522]/12 dark:bg-[#F1EEE5]/12 overflow-hidden">
                            <div
                              style={{ width: `${loadProgressPct}%` }}
                              className={`h-full transition-all duration-300 ${
                                isOverLoadLimit
                                  ? 'bg-amber-600 dark:bg-amber-400'
                                  : loadEfficiency.score >= 70
                                    ? 'bg-[#14B8A6]'
                                    : 'bg-[#242522] dark:bg-[#F1EEE5]'
                              }`}
                            />
                            {loadLimitKg > 10 && (
                              <span
                                style={{ left: `${tenKgMarkerPct}%` }}
                                title="Bazowy limit marszowy 10 kg"
                                aria-hidden="true"
                                className="absolute top-0 bottom-0 w-[2px] bg-[#DC2626]"
                              />
                            )}
                          </div>

                          {/* Overload Warning (respecting 10kg load limit) */}
                          <AnimatePresence initial={false}>
                            {isOverLoadLimit && (
                              <motion.div
                                key="overload-warning-copy"
                                initial={
                                  prefersReducedMotion
                                    ? { opacity: 1 }
                                    : { opacity: 0, height: 0 }
                                }
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, height: 0 }
                                }
                                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                                className="overflow-hidden"
                              >
                                <div className="mt-2.5 flex flex-col gap-2 border border-amber-700/35 dark:border-amber-400/35 bg-amber-500/10 p-2.5 text-xs">
                                  <p className="leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                                    Przekroczono limit obciążenia polowego ({loadLimitKg} kg) o{' '}
                                    <strong>{overweightKg.toFixed(2)} kg</strong>. Zoptymalizuj zestaw,
                                    aby odciążyć kręgosłup podczas marszu.
                                  </p>
                                  {heaviestCartItem && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateQuantity(
                                          heaviestCartItem.product.id,
                                          heaviestCartItem.quantity - 1
                                        )
                                      }
                                      className="self-start border border-amber-800/40 dark:border-amber-300/40 bg-[#FFFFFF]/80 dark:bg-[#171816]/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-950 dark:text-amber-100 hover:bg-[#242522] hover:text-[#F1EEE5] dark:hover:bg-[#F1EEE5] dark:hover:text-[#171816] transition-colors"
                                    >
                                      Redukuj najcięższą pozycję (-1× {heaviestCartItem.product.name})
                                    </button>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {!isOverLoadLimit && isOverTenKgBenchmark && (
                            <p className="mt-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                              Uwaga: ładunek przekracza bazowy próg marszowy 10 kg (aktywny profil:{' '}
                              {loadLimitKg} kg).
                            </p>
                          )}
                        </div>

                        {/* 3-Factor Gear Efficiency Sub-Scores */}
                        <div className="mt-3.5 grid grid-cols-1 min-[390px]:grid-cols-3 gap-2 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 text-[10px] tabular-nums">
                          <div>
                            <div className="flex justify-between text-[#77776F] dark:text-[#A3A39B]">
                              <span>Gęstość</span>
                              <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {loadEfficiency.densityScore}/40
                              </span>
                            </div>
                            <div className="mt-1 h-1 bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                              <div
                                style={{ width: `${(loadEfficiency.densityScore / 40) * 100}%` }}
                                className="h-full bg-[#14B8A6] transition-all duration-300"
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[#77776F] dark:text-[#A3A39B]">
                              <span>Zapas wagi</span>
                              <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {loadEfficiency.loadMarginScore}/35
                              </span>
                            </div>
                            <div className="mt-1 h-1 bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                              <div
                                style={{
                                  width: `${(loadEfficiency.loadMarginScore / 35) * 100}%`,
                                }}
                                className="h-full bg-[#84CC16] transition-all duration-300"
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[#77776F] dark:text-[#A3A39B]">
                              <span>Profil trasy</span>
                              <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                                {loadEfficiency.activityFitPts}/25
                              </span>
                            </div>
                            <div className="mt-1 h-1 bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                              <div
                                style={{
                                  width: `${(loadEfficiency.activityFitPts / 25) * 100}%`,
                                }}
                                className="h-full bg-[#242522] dark:bg-[#F1EEE5] transition-all duration-300"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Weight Telemetry & Optimization Hint */}
                        <dl className="mt-3 grid grid-cols-1 min-[400px]:grid-cols-3 divide-y min-[400px]:divide-y-0 min-[400px]:divide-x divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 py-2 text-[11px] tabular-nums">
                          <div className="py-1.5 first:pt-0 min-[400px]:py-0 min-[400px]:pr-2">
                            <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                              Brutto / Netto
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              <RollingNumber
                                value={totalWeightKg}
                                initialValue={closedTotals.weightKg}
                                decimals={2}
                              />{' '}
                              /{' '}
                              <RollingNumber
                                value={totalNetWeightKg}
                                initialValue={closedTotals.netWeightKg}
                                decimals={2}
                                suffix=" kg"
                              />
                            </dd>
                          </div>
                          <div className="py-1.5 min-[400px]:py-0 min-[400px]:px-2">
                            <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                              Gęstość netto
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              <RollingNumber value={netKcalPerKg} suffix=" kcal/kg" />
                            </dd>
                          </div>
                          <div className="py-1.5 last:pb-0 min-[400px]:py-0 min-[400px]:pl-2">
                            <dt className="text-[10px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                              Opak./akc.
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#242522] dark:text-[#F1EEE5]">
                              {overheadWeightPct}% masy
                            </dd>
                          </div>
                        </dl>

                        {!isOverLoadLimit && (
                          <p className="mt-2.5 text-[11px] leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                            {loadEfficiency.optimizationTip}
                          </p>
                        )}

                        {/* Item-level density & weight share ranking inside cart */}
                        {rankedCartItems.length > 0 && (
                          <div className="relative mt-3 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-2.5 space-y-1.5 overflow-hidden">
                            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                              <span>Udział wagowy i gęstość w koszyku</span>
                              <span>Ranking #{loadEfficiency.catalogRank}</span>
                            </div>
                            <AnimatePresence mode="popLayout" initial={false}>
                              {rankedCartItems.map((entry, idx) => {
                                const relPct = Math.min(
                                  100,
                                  Math.round(
                                    (entry.itemKcalPerKg /
                                      Math.max(1, catalogDensityStats.maxDensity)) *
                                      100
                                  )
                                );
                                return (
                                  <motion.div
                                    key={entry.product.id}
                                    layout={prefersReducedMotion ? false : 'position'}
                                    initial={
                                      prefersReducedMotion
                                        ? { opacity: 1 }
                                        : { opacity: 0, y: 6 }
                                    }
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={
                                      prefersReducedMotion
                                        ? { opacity: 0 }
                                        : { opacity: 0, x: -16 }
                                    }
                                    transition={{
                                      layout: { type: 'spring', stiffness: 420, damping: 36 },
                                      duration: 0.2,
                                      ease: [0.16, 1, 0.3, 1],
                                    }}
                                    className="space-y-1 text-[11px] tabular-nums"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="truncate text-[#242522] dark:text-[#F1EEE5]">
                                        <span className="type-mono-spec text-[10px] text-[#77776F] dark:text-[#A3A39B] mr-1.5">
                                          #{idx + 1}
                                        </span>
                                        {entry.product.name}
                                      </span>
                                      <span className="shrink-0 font-medium text-[#242522] dark:text-[#F1EEE5]">
                                        {entry.itemTotalWeightKg.toFixed(2)} kg ·{' '}
                                        {entry.itemKcalPerKg.toLocaleString('pl-PL')} kcal/kg (
                                        {entry.shareOfTotalWeightPct}%)
                                      </span>
                                    </div>
                                    <div className="h-1 w-full bg-[#242522]/8 dark:bg-[#F1EEE5]/8">
                                      <div
                                        style={{
                                          width: `${relPct}%`,
                                          backgroundColor: entry.product.accentColor,
                                        }}
                                        className="h-full transition-all duration-300"
                                      />
                                    </div>
                                  </motion.div>
                                );
                              })}
                            </AnimatePresence>
                          </div>
                        )}
                      </motion.section>

                      {/* Line items */}
                      <motion.ul
                        layout={prefersReducedMotion ? false : 'position'}
                        transition={{
                          layout: { type: 'spring', stiffness: 420, damping: 36 },
                        }}
                        className="relative overflow-hidden border-y border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] px-4"
                      >
                        <AnimatePresence mode="popLayout" initial={false}>
                          {items.map(({ product, quantity }) => {
                            const nut = computeRationNutrition(product);
                            const isLineUnavailable =
                              product.stockQuantity <= 0 || quantity > product.stockQuantity;
                            return (
                              <motion.li
                                key={product.id}
                                layout={prefersReducedMotion ? false : 'position'}
                                initial={
                                  prefersReducedMotion
                                    ? { opacity: 1 }
                                    : { opacity: 0, y: 12, scale: 0.98 }
                                }
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, x: -28, scale: 0.96 }
                                }
                                transition={{
                                  layout: { type: 'spring', stiffness: 440, damping: 36 },
                                  opacity: { duration: 0.18 },
                                  duration: 0.24,
                                  ease: [0.16, 1, 0.3, 1],
                                }}
                                className="flex gap-3 sm:gap-4 py-4 border-t border-[#242522]/12 dark:border-[#F1EEE5]/12 first:border-t-0 bg-[#FFFFFF] dark:bg-[#1F211E]"
                              >
                                <img
                                  src={product.outdoorImage}
                                  alt={product.outdoorAlt}
                                  referrerPolicy="no-referrer"
                                  className={`h-16 w-16 sm:h-20 sm:w-24 shrink-0 border border-[#242522]/12 dark:border-[#F1EEE5]/15 ${
                                    product.imageFit === 'contain'
                                      ? 'bg-[#FFFFFF] object-contain p-0.5'
                                      : 'object-cover'
                                  }`}
                                />
                                <div className="flex flex-1 flex-col justify-between min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <h3 className="font-condensed text-lg font-medium truncate">
                                        {product.name}
                                      </h3>
                                      <p className="text-[11px] text-[#77776F] dark:text-[#A3A39B] tabular-nums">
                                        {product.brandLine} ·{' '}
                                        <RollingNumber value={nut.kcal * quantity} suffix=" kcal" /> ·{' '}
                                        {((nut.grossWeightG * quantity) / 1000).toFixed(2)} kg
                                      </p>
                                      {product.id.startsWith('custom-byor-') && (
                                        <p className="mt-1 text-[11px] leading-snug text-[#5E5E56] dark:text-[#A3A39B] line-clamp-2">
                                          Skład:{' '}
                                          {product.components
                                            .filter((c) => c.category !== 'Akcesorium')
                                            .map((c) => c.name)
                                            .join(', ')}
                                        </p>
                                      )}
                                      <p
                                        className={`mt-0.5 text-[11px] font-medium tabular-nums ${
                                          isLineUnavailable
                                            ? 'text-[#DC2626] dark:text-amber-300'
                                            : 'text-[#77776F] dark:text-[#A3A39B]'
                                        }`}
                                      >
                                        {product.id.startsWith('custom-byor-')
                                          ? `Konfiguracja własna (${product.durationHours}H) · ${product.mealsCount} dań / ${product.portionsCount} modułów`
                                          : product.stockQuantity <= 0
                                            ? 'Status: Out of stock (0 szt.)'
                                            : quantity > product.stockQuantity
                                              ? `Status: dostępne maks. ${product.stockQuantity} szt. (wybrano ${quantity})`
                                              : `Magazyn: ${product.stockQuantity} szt.`}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onRemoveItem(product.id)}
                                      aria-label={`Usuń ${product.name}`}
                                      className="p-1 text-[#77776F] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>

                                  <div className="mt-3 flex items-center justify-between">
                                    <div className="flex items-center border border-[#242522]/25 dark:border-[#F1EEE5]/25">
                                      <button
                                        type="button"
                                        onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                                        aria-label="Zmniejsz ilość"
                                        className="flex h-8 w-8 items-center justify-center hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 active:scale-95 transition-transform"
                                      >
                                        <Minus className="h-3.5 w-3.5" />
                                      </button>
                                      <motion.span
                                        key={`${product.id}-qty-${quantity}`}
                                        initial={prefersReducedMotion ? false : { scale: 1.2, opacity: 0.7 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                                        className="w-8 text-center text-xs font-semibold tabular-nums"
                                      >
                                        {quantity}
                                      </motion.span>
                                      <button
                                        type="button"
                                        onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                                        aria-label="Zwiększ ilość"
                                        className="flex h-8 w-8 items-center justify-center hover:bg-[#242522]/10 dark:hover:bg-[#F1EEE5]/10 active:scale-95 transition-transform"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                      </button>
                                    </div>

                                    <span className="text-sm font-semibold tabular-nums">
                                      <RollingNumber value={product.pricePln * quantity} suffix=" PLN" />
                                    </span>
                                  </div>
                                </div>
                              </motion.li>
                            );
                          })}
                        </AnimatePresence>
                      </motion.ul>
                    </motion.div>
                    </LayoutGroup>
                  )}
                </AnimatePresence>
              )}

              {step === 'checkout' && (
                <form id="shopify-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
                  <div
                    className={`border p-3.5 text-xs tabular-nums ${
                      isOverLoadLimit
                        ? 'border-amber-700/70 bg-amber-500/12 text-amber-950 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-100'
                        : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]'
                    }`}
                  >
                    <div className="flex justify-between">
                      <span>Cumulative Kcal w zamówieniu</span>
                      <span className="font-semibold">
                        <RollingNumber value={totalKcal} initialValue={closedTotals.kcal} suffix=" kcal" />
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <span>Masa całkowita przesyłki</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        {isOverLoadLimit && (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                        )}
                        <RollingNumber
                          value={totalWeightKg}
                          initialValue={closedTotals.weightKg}
                          decimals={2}
                          suffix=" kg"
                        />
                      </span>
                    </div>
                    {isOverLoadLimit && (
                      <p className="mt-2 border-t border-amber-700/25 dark:border-amber-400/25 pt-2 text-[11px]">
                        Uwaga: przekroczono limit obciążenia polowego {loadLimitKg} kg o {overweightKg.toFixed(2)} kg.
                      </p>
                    )}
                  </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  Imię i nazwisko *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jan Kowalski"
                  className="mt-1 w-full min-h-[42px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/60 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    E-mail *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jan@domena.pl"
                    className="mt-1 w-full min-h-[42px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/60 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    Telefon
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+48 600 000 000"
                    className="mt-1 w-full min-h-[42px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/60 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  Adres dostawy lub kod Paczkomatu *
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="ul. Leśna 14/2 lub Paczkomat KRA01M"
                  className="mt-1 w-full min-h-[42px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/60 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    Kod pocztowy *
                  </label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="30-001"
                    className="mt-1 w-full min-h-[42px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/60 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    Miasto *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Kraków"
                    className="mt-1 w-full min-h-[42px] border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/60 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                  Metoda dostawy
                </span>
                <div className="mt-1.5 space-y-2">
                  {[
                    {
                      id: 'inpost',
                      label: 'Paczkomat InPost 24/7',
                      price: subtotalPln >= freeShippingThreshold ? '0 PLN' : '16 PLN',
                    },
                    {
                      id: 'courier',
                      label: 'Kurier DPD / DHL',
                      price: subtotalPln >= freeShippingThreshold ? '0 PLN' : '22 PLN',
                    },
                    {
                      id: 'pickup',
                      label: 'Odbiór w punkcie pakowania (Kraków)',
                      price: '0 PLN',
                    },
                  ].map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-center justify-between border px-3 py-2.5 text-xs ${
                        shippingMethod === opt.id
                          ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#FFFFFF] dark:bg-[#1F211E] font-medium'
                          : 'border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF]/50 dark:bg-[#1F211E]/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="shippingMethod"
                          checked={shippingMethod === opt.id}
                          onChange={() =>
                            setShippingMethod(opt.id as 'inpost' | 'courier' | 'pickup')
                          }
                        />
                        {opt.label}
                      </span>
                      <span className="tabular-nums">{opt.price}</span>
                    </label>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="border border-red-700/40 bg-red-100 dark:bg-red-950/60 dark:text-red-200 p-3 text-xs text-red-900">
                  {errorMsg}
                </div>
              )}
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-5 py-6">
              <div className="flex items-center gap-3 text-[#242522] dark:text-[#F1EEE5]">
                <CheckCircle2 className="h-8 w-8 shrink-0 text-[#242522] dark:text-[#F1EEE5]" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                    ZAMÓWIENIE PRZYJĘTE DO REALIZACJI
                  </p>
                  <h3 className="font-condensed text-2xl font-medium">
                    Numer #{confirmedOrder.orderNumber}
                  </h3>
                </div>
              </div>

              <div className="border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 text-xs space-y-2 tabular-nums">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[#77776F] dark:text-[#A3A39B]">Shopify Checkout ID</span>
                  <span className="truncate max-w-[200px] type-mono-spec">{confirmedOrder.shopifyCheckoutId}</span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[#77776F] dark:text-[#A3A39B]">Odbiorca</span>
                  <span>{confirmedOrder.customer.fullName}</span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[#77776F] dark:text-[#A3A39B]">Potwierdzenie wysłano na</span>
                  <span className="break-all">{confirmedOrder.customer.email}</span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 pt-2 font-semibold">
                  <span>Suma końcowa</span>
                  <span>{confirmedOrder.totalPln} PLN</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                Dziękujemy za rezerwację w partii premierowej DROP 001. Gdy partia zejdzie z linii pakowania, wyślemy numer śledzenia przesyłki.
              </p>

              <button
                type="button"
                onClick={handleResetClose}
                className="min-h-[44px] w-full bg-[#242522] dark:bg-[#F1EEE5] text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85"
              >
                Wróć do sklepu MILVITA
              </button>
            </div>
          )}
        </div>

        {/* Footer Totals & CTA */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 sm:px-5 py-4 space-y-3">
            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-[#77776F] dark:text-[#A3A39B]">
                <span>Cumulative Kcal (bilans koszyka)</span>
                <span className="font-medium text-[#242522] dark:text-[#F1EEE5]">
                  <RollingNumber
                    value={totalKcal}
                    initialValue={closedTotals.kcal}
                    suffix=" kcal"
                  />
                </span>
              </div>
              <div
                className={`flex justify-between ${
                  isOverLoadLimit
                    ? 'font-medium text-amber-800 dark:text-amber-300'
                    : 'text-[#77776F] dark:text-[#A3A39B]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {isOverLoadLimit && <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                  Masa łączna (limit {loadLimitKg} kg)
                </span>
                <span>
                  <RollingNumber
                    value={totalWeightKg}
                    initialValue={closedTotals.weightKg}
                    decimals={2}
                    suffix=" kg"
                  />
                  {isOverLoadLimit ? (
                    <>
                      {' '}
                      (+
                      <RollingNumber value={overweightKg} decimals={2} suffix=" kg" />)
                    </>
                  ) : (
                    ''
                  )}
                </span>
              </div>
              {step === 'checkout' && (
                <div className="flex justify-between text-[#77776F] dark:text-[#A3A39B]">
                  <span>Dostawa</span>
                  <span>{shippingCost === 0 ? '0 PLN (Darmowa)' : `${shippingCost} PLN`}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 pt-2 text-sm font-semibold text-[#242522] dark:text-[#F1EEE5]">
                <span>{step === 'cart' ? 'Suma częściowa' : 'Do zapłaty'}</span>
                <span>
                  {(step === 'cart' ? subtotalPln : totalPln).toLocaleString('pl-PL')} PLN
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <div className="space-y-2">
                {substitutionReport.hasBlockingIssues && (
                  <p className="text-[11px] font-medium text-[#DC2626] dark:text-amber-300">
                    Zastąp lub usuń niedostępne pozycje w panelu MILVITA SMART ALTERNATIVE, aby przejść do kasy.
                  </p>
                )}
                <button
                  type="button"
                  disabled={substitutionReport.hasBlockingIssues}
                  onClick={() => setStep('checkout')}
                  className="min-h-[46px] w-full bg-[#242522] dark:bg-[#F1EEE5] text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Przejdź do kasy Shopify
                </button>
              </div>
            ) : (
              <button
                type="submit"
                form="shopify-checkout-form"
                disabled={submitting || substitutionReport.hasBlockingIssues}
                className="min-h-[46px] w-full bg-[#242522] dark:bg-[#F1EEE5] text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity disabled:opacity-60"
              >
                {submitting ? 'Autoryzacja zamówienia...' : `Złóż zamówienie (${totalPln} PLN)`}
              </button>
            )}
          </div>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
