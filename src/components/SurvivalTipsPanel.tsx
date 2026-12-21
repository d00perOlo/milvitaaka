import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { useReducedMotion } from 'motion/react';

type SurvivalTipTopic = 'all' | 'nutrition' | 'hydration' | 'field-prep';

interface SurvivalTipItem {
  id: string;
  category: string;
  title: string;
  insight: string;
  fieldAction: string;
}

interface GroundingSource {
  title: string;
  uri: string;
  domain: string;
}

interface DailySurvivalTipsPayload {
  dateKey: string;
  topic: SurvivalTipTopic;
  updatedAt: string;
  nextUpdateAt: string;
  model: string;
  grounded?: boolean;
  searchQueries: string[];
  tips: SurvivalTipItem[];
  sources: GroundingSource[];
  cached: boolean;
}

const TOPIC_TABS: { id: SurvivalTipTopic; label: string }[] = [
  { id: 'all', label: 'Wszystkie tematy' },
  { id: 'nutrition', label: 'Żywienie i kalorie' },
  { id: 'hydration', label: 'Nawodnienie' },
  { id: 'field-prep', label: 'Przygotowanie w terenie' },
];

const TIPS_STORAGE_PREFIX = 'milvita_survival_tips_v1:';

function readDailyCachedTips(todayKey: string, topic: SurvivalTipTopic): DailySurvivalTipsPayload | null {
  try {
    const raw = window.localStorage.getItem(`${TIPS_STORAGE_PREFIX}${todayKey}:${topic}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailySurvivalTipsPayload;
    if (
      parsed &&
      parsed.dateKey === todayKey &&
      parsed.topic === topic &&
      Array.isArray(parsed.tips) &&
      parsed.tips.length > 0
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeDailyCachedTips(payload: DailySurvivalTipsPayload): void {
  try {
    window.localStorage.setItem(
      `${TIPS_STORAGE_PREFIX}${payload.dateKey}:${payload.topic}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function getSafeExternalHref(rawUri: string): string | null {
  try {
    const parsed = new URL(rawUri);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function SurvivalTipsPanel() {
  const prefersReducedMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [topic, setTopic] = useState<SurvivalTipTopic>('all');
  const [hasEnteredView, setHasEnteredView] = useState<boolean>(false);
  const [data, setData] = useState<DailySurvivalTipsPayload | null>(() => {
    if (typeof window === 'undefined') return null;
    const todayKey = new Date().toISOString().slice(0, 10);
    return readDailyCachedTips(todayKey, 'all');
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchDailyTips = useCallback(
    async (selectedTopic: SurvivalTipTopic, forceRefresh = false) => {
      const todayKey = new Date().toISOString().slice(0, 10);
      if (!forceRefresh) {
        const cached = readDailyCachedTips(todayKey, selectedTopic);
        if (cached) {
          setData(cached);
          setErrorMsg('');
          setLoading(false);
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setErrorMsg('');
      try {
        const params = new URLSearchParams({ topic: selectedTopic });
        if (forceRefresh) params.set('refresh', '1');
        const res = await fetch(`/api/survival-tips?${params.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || 'Nie udało się pobrać codziennych wskazówek.');
        }
        const payload = json as DailySurvivalTipsPayload;
        writeDailyCachedTips(payload);
        setData(payload);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Wystąpił problem z połączeniem podczas pobierania wskazówek terenowych.'
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Defer automatic fetch until user scrolls near the briefing panel
  useEffect(() => {
    if (hasEnteredView) return;
    const el = panelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEnteredView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasEnteredView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '450px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasEnteredView]);

  useEffect(() => {
    if (!hasEnteredView) return;
    fetchDailyTips(topic, false);
    return () => {
      abortRef.current?.abort();
    };
  }, [hasEnteredView, topic, fetchDailyTips]);

  // Automatically check if calendar day has rolled over when user returns to the tab
  useEffect(() => {
    if (!hasEnteredView) return;
    const checkDailyRollover = () => {
      if (!data) return;
      const todayKey = new Date().toISOString().slice(0, 10);
      if (data.dateKey !== todayKey) {
        fetchDailyTips(topic, false);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDailyRollover();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(checkDailyRollover, 60 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, [hasEnteredView, data, topic, fetchDailyTips]);

  const hoursUntilNextUpdate = useMemo(() => {
    if (!data?.nextUpdateAt) return null;
    const diffMs = new Date(data.nextUpdateAt).getTime() - Date.now();
    if (!Number.isFinite(diffMs) || diffMs <= 0) return 0;
    return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
  }, [data?.nextUpdateAt]);

  return (
    <div
      ref={panelRef}
      id="survival-tips-panel"
      className="mt-10 scroll-mt-20 border border-[#242522]/14 dark:border-[#F1EEE5]/14 bg-[#F1EEE5]/35 dark:bg-[#171816]/65 p-5 sm:p-8"
    >
      {/* Section Header & Daily Field Briefing */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77776F] dark:text-[#A3A39B]">
            <Globe className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
            <span>
              Brief terenowy · Codzienna aktualizacja
              {data?.grounded ? ' · Zweryfikowane źródła' : ''}
            </span>
          </div>
          <h3 className="font-condensed mt-2 text-2xl sm:text-3xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5] [text-wrap:balance]">
            Bieżące wskazówki ekspertów: żywienie i&nbsp;przygotowanie w&nbsp;terenie
          </h3>
          {data && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-[#77776F] dark:text-[#A3A39B]">
              <span>Wydanie dzienne: {data.dateKey}</span>
              <span aria-hidden="true">·</span>
              <span>
                Zaktualizowano:{' '}
                {new Date(data.updatedAt).toLocaleTimeString('pl-PL', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              {hoursUntilNextUpdate !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Następna rotacja dzienna za ~{hoursUntilNextUpdate} godz.</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Topic Filter Buttons + Manual Daily Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Kategorie codziennych wskazówek Survival Tips"
            className="flex flex-wrap items-center gap-1 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#F1EEE5]/55 dark:bg-[#171816] p-1"
          >
            {TOPIC_TABS.map((tab) => {
              const isActive = topic === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setHasEnteredView(true);
                    setTopic(tab.id);
                  }}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                      : 'text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setHasEnteredView(true);
              fetchDailyTips(topic, true);
            }}
            aria-label="Odśwież dzisiejsze wskazówki terenowe"
            className="inline-flex min-h-[44px] items-center gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                loading && !prefersReducedMotion ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            />
            <span>{loading ? 'Aktualizacja…' : 'Odśwież dziś'}</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {(loading || (!data && !errorMsg)) && (
        <div
          aria-live="polite"
          aria-busy="true"
          className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-6 space-y-3"
            >
              <div className="h-3 w-36 bg-[#242522]/10 dark:bg-[#F1EEE5]/10" />
              <div className="h-6 w-3/4 bg-[#242522]/12 dark:bg-[#F1EEE5]/12" />
              <div className="h-16 w-full bg-[#242522]/8 dark:bg-[#F1EEE5]/8" />
              <div className="h-4 w-5/6 bg-[#242522]/10 dark:bg-[#F1EEE5]/10" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-4 border border-[#DC2626]/35 bg-[#DC2626]/5 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3 text-xs leading-relaxed text-[#242522] dark:text-[#F1EEE5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <div>
              <strong className="block font-semibold">
                Nie udało się pobrać dzisiejszych wskazówek Survival Tips
              </strong>
              <span className="mt-0.5 block text-[#77776F] dark:text-[#A3A39B]">
                {errorMsg}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchDailyTips(topic, true)}
            className="min-h-[40px] self-start sm:self-auto bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 whitespace-nowrap shrink-0"
          >
            Spróbuj ponownie
          </button>
        </div>
      )}

      {/* Loaded Daily Grounded Survival Tips */}
      {!loading && !errorMsg && data && (
        <div className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {data.tips.map((tip, idx) => (
              <article
                key={tip.id}
                className="flex flex-col justify-between border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                    <span className="font-medium">
                      0{idx + 1} · {tip.category}
                    </span>
                    <span className="type-mono-spec tabular-nums">{data.dateKey}</span>
                  </div>

                  <h4 className="mt-2.5 text-lg font-medium leading-snug text-[#242522] dark:text-[#F1EEE5]">
                    {tip.title}
                  </h4>

                  <p className="mt-2.5 text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                    {tip.insight}
                  </p>
                </div>

                <div className="mt-4 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 text-xs leading-relaxed text-[#242522]/90 dark:text-[#F1EEE5]/90">
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-[#77776F] dark:text-[#A3A39B] mr-1.5">
                    W praktyce:
                  </span>
                  {tip.fieldAction}
                </div>
              </article>
            ))}
          </div>

          {/* Grounded Web Citations Footer */}
          {data.sources.length > 0 && (
            <div className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                <span className="font-semibold">
                  Źródła opracowania ({data.sources.length})
                </span>
                <span className="type-mono-spec text-[10px]">
                  Wydanie {data.dateKey}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.sources
                  .map((src) => ({ src, safeHref: getSafeExternalHref(src.uri) }))
                  .filter(
                    (entry): entry is { src: GroundingSource; safeHref: string } =>
                      entry.safeHref !== null
                  )
                  .map(({ src, safeHref }) => (
                    <a
                      key={safeHref}
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between gap-3 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/35 dark:bg-[#171816] px-3.5 py-2.5 text-xs transition-colors hover:border-[#242522] dark:hover:border-[#F1EEE5]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#242522] dark:text-[#F1EEE5] group-hover:underline">
                          {src.title}
                        </div>
                        <div className="truncate font-mono text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                          {src.domain}
                        </div>
                      </div>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0 text-[#77776F] dark:text-[#A3A39B] group-hover:text-[#242522] dark:group-hover:text-[#F1EEE5]"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
