import { FormEvent, useEffect, useMemo, useState } from 'react';
import { MessageSquare, Star, Trash2 } from 'lucide-react';
import { RationProduct } from '../data/rations';
import { RevealHeading } from './Reveal';

export interface RationReview {
  id: string;
  productId: string;
  rating: number;
  author: string;
  context?: string;
  comment: string;
  createdAt: string;
}

interface RationReviewsProps {
  product: RationProduct;
}

const REVIEWS_STORAGE_KEY = 'milvita_ration_reviews_v1';
const MAX_COMMENT_LENGTH = 280;

const RATING_LABELS: Record<number, string> = {
  1: '1/5 · Słabo',
  2: '2/5 · Przeciętnie',
  3: '3/5 · Dobrze',
  4: '4/5 · Bardzo dobrze',
  5: '5/5 · Wyśmienicie',
};

const FIELD_CONTEXTS = [
  'Marsz / Trekking',
  'Zima / Mróz',
  'Biwak / Bikepacking',
  'Zapas awaryjny',
] as const;

function loadAllReviews(): Record<string, RationReview[]> {
  try {
    const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, RationReview[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveProductReviews(productId: string, list: RationReview[]): void {
  try {
    const all = loadAllReviews();
    all[productId] = list;
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
}

export function RationReviews({ product }: RationReviewsProps) {
  const [reviews, setReviews] = useState<RationReview[]>(() => {
    const all = loadAllReviews();
    return Array.isArray(all[product.id]) ? all[product.id] : [];
  });

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [author, setAuthor] = useState<string>('');
  const [context, setContext] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [justSubmitted, setJustSubmitted] = useState<boolean>(false);

  // Sync review feed when switching between rations
  useEffect(() => {
    const all = loadAllReviews();
    setReviews(Array.isArray(all[product.id]) ? all[product.id] : []);
    setRating(5);
    setHoverRating(null);
    setAuthor('');
    setContext('');
    setComment('');
    setErrorMsg('');
    setJustSubmitted(false);
  }, [product.id]);

  const stats = useMemo(() => {
    const count = reviews.length;
    if (count === 0) {
      return {
        count: 0,
        average: 0,
        distribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, qty: 0, pct: 0 })),
      };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const average = Math.round((sum / count) * 10) / 10;
    const distribution = [5, 4, 3, 2, 1].map((stars) => {
      const qty = reviews.filter((r) => r.rating === stars).length;
      const pct = Math.round((qty / count) * 100);
      return { stars, qty, pct };
    });
    return { count, average, distribution };
  }, [reviews]);

  const activeStarValue = hoverRating ?? rating;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedComment = comment.trim();
    if (rating < 1 || rating > 5) {
      setErrorMsg('Wybierz ocenę od 1 do 5 gwiazdek.');
      return;
    }
    if (trimmedComment.length < 4) {
      setErrorMsg('Wpisz krótką opinię (minimum 4 znaki).');
      return;
    }

    const newReview: RationReview = {
      id: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: product.id,
      rating,
      author: author.trim() || 'Użytkownik terenowy',
      context: context || undefined,
      comment: trimmedComment.slice(0, MAX_COMMENT_LENGTH),
      createdAt: new Date().toISOString(),
    };

    const updated = [newReview, ...reviews];
    setReviews(updated);
    saveProductReviews(product.id, updated);

    setAuthor('');
    setContext('');
    setComment('');
    setErrorMsg('');
    setJustSubmitted(true);
    window.setTimeout(() => setJustSubmitted(false), 2200);
  };

  const handleDeleteReview = (reviewId: string) => {
    const updated = reviews.filter((r) => r.id !== reviewId);
    setReviews(updated);
    saveProductReviews(product.id, updated);
  };

  return (
    <section
      id="ration-reviews"
      aria-labelledby="ration-reviews-heading"
      className="mt-16 border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 pt-12"
    >
      <div className="flex flex-col gap-6 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 md:flex-row md:items-end md:justify-between">
        <RevealHeading>
          <div>
            <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
              OPINIE I OCENY TERENOWE · {product.brandLine}
            </p>
            <h2
              id="ration-reviews-heading"
              className="font-condensed mt-1.5 text-2xl sm:text-3xl font-medium text-[#242522] dark:text-[#F1EEE5]"
            >
              Recenzje dla {product.name}
            </h2>
          </div>
        </RevealHeading>

        {/* Rating Summary Readout */}
        <div className="flex flex-wrap items-center gap-4 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] px-4 py-3">
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="font-condensed text-3xl font-medium leading-none text-[#242522] dark:text-[#F1EEE5]">
              {stats.count > 0 ? stats.average.toFixed(1) : '—'}
            </span>
            <span className="text-xs text-[#77776F] dark:text-[#A3A39B]">/ 5.0</span>
          </div>

          <div className="h-7 w-px bg-[#242522]/12 dark:bg-[#F1EEE5]/12" aria-hidden="true" />

          <div>
            <div className="flex items-center gap-1" aria-label={`Średnia ocena ${stats.average} na 5`}>
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = stats.count > 0 && star <= Math.round(stats.average);
                return (
                  <Star
                    key={star}
                    className={`h-4 w-4 ${
                      filled
                        ? 'fill-[#242522] text-[#242522] dark:fill-[#F1EEE5] dark:text-[#F1EEE5]'
                        : 'text-[#242522]/25 dark:text-[#F1EEE5]/25'
                    }`}
                  />
                );
              })}
            </div>
            <div className="mt-1 text-[11px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B] tabular-nums">
              {stats.count === 0
                ? 'Brak zapisanych opinii'
                : `${stats.count} ${stats.count === 1 ? 'opinia' : stats.count < 5 ? 'opinie' : 'opinii'}`}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Submit Rating & Feedback Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]"
        >
          <div
            className="h-[3px] w-full"
            style={{ backgroundColor: product.accentColor }}
            aria-hidden="true"
          />
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                Dodaj swoją ocenę
              </p>
              <h3 className="font-condensed mt-1 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                Oceń rację w praktyce
              </h3>
            </div>

            {/* Interactive Star Selector */}
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                Ocena ogólna *
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <div
                  role="radiogroup"
                  aria-label={`Ocena w gwiazdkach dla ${product.name}`}
                  className="inline-flex items-center gap-1 border border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#F1EEE5]/60 dark:bg-[#171816] px-2 py-1.5"
                  onMouseLeave={() => setHoverRating(null)}
                >
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = value <= activeStarValue;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={rating === value}
                        aria-label={`${value} ${value === 1 ? 'gwiazdka' : value < 5 ? 'gwiazdki' : 'gwiazdek'}`}
                        onMouseEnter={() => setHoverRating(value)}
                        onClick={() => setRating(value)}
                        className="p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
                      >
                        <Star
                          className={`h-5 w-5 transition-colors ${
                            active
                              ? 'fill-[#242522] text-[#242522] dark:fill-[#F1EEE5] dark:text-[#F1EEE5]'
                              : 'text-[#242522]/25 dark:text-[#F1EEE5]/25'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-medium text-[#242522] dark:text-[#F1EEE5] tabular-nums">
                  {RATING_LABELS[activeStarValue]}
                </span>
              </div>
            </div>

            {/* Author / Optional Context */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`review-author-${product.id}`}
                  className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]"
                >
                  Podpis (opcjonalnie)
                </label>
                <input
                  id={`review-author-${product.id}`}
                  type="text"
                  maxLength={40}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="np. Marek / Beskidy"
                  className="mt-1.5 w-full border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#F1EEE5]/40 dark:bg-[#171816] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/70 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor={`review-context-${product.id}`}
                  className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]"
                >
                  Zastosowanie (opcjonalnie)
                </label>
                <select
                  id={`review-context-${product.id}`}
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  className="mt-1.5 w-full border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#F1EEE5]/40 dark:bg-[#171816] px-3 py-2 text-sm text-[#242522] dark:text-[#F1EEE5] focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
                >
                  <option value="">Ogólne użycie</option>
                  {FIELD_CONTEXTS.map((ctx) => (
                    <option key={ctx} value={ctx}>
                      {ctx}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Short Text Feedback */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`review-comment-${product.id}`}
                  className="block text-[11px] font-medium uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]"
                >
                  Krótka opinia *
                </label>
                <span className="text-[11px] tabular-nums text-[#77776F] dark:text-[#A3A39B]">
                  {comment.length}/{MAX_COMMENT_LENGTH}
                </span>
              </div>
              <textarea
                id={`review-comment-${product.id}`}
                rows={3}
                maxLength={MAX_COMMENT_LENGTH}
                value={comment}
                onChange={(e) => {
                  setComment(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Opisz wrażenia: smak, sytość, poręczność opakowania lub przygotowanie w terenie..."
                className="mt-1.5 w-full resize-none border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#F1EEE5]/40 dark:bg-[#171816] px-3 py-2.5 text-sm leading-relaxed text-[#242522] dark:text-[#F1EEE5] placeholder:text-[#77776F]/70 focus:border-[#242522] dark:focus:border-[#F1EEE5] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-[#DC2626]" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className={`min-h-[44px] w-full px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                justSubmitted
                  ? 'bg-[#77776F] text-[#FFFFFF]'
                  : 'bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85'
              }`}
            >
              {justSubmitted ? 'Zapisano opinię' : 'Opublikuj ocenę'}
            </button>
          </div>
        </form>

        {/* Right: Rating Breakdown & Saved Reviews Feed */}
        <div className="lg:col-span-7 space-y-4">
          {/* Compact 5-tier Star Breakdown */}
          {stats.count > 0 && (
            <div className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 sm:p-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                Rozkład ocen ({product.name})
              </div>
              <div className="mt-3 space-y-1.5">
                {stats.distribution.map((row) => (
                  <div
                    key={row.stars}
                    className="grid grid-cols-[44px_1fr_38px] items-center gap-3 text-xs tabular-nums"
                  >
                    <span className="inline-flex items-center gap-1 text-[#242522] dark:text-[#F1EEE5]">
                      <span>{row.stars}</span>
                      <Star className="h-3 w-3 fill-[#242522] text-[#242522] dark:fill-[#F1EEE5] dark:text-[#F1EEE5]" />
                    </span>
                    <div className="h-1.5 w-full bg-[#242522]/10 dark:bg-[#F1EEE5]/10">
                      <div
                        style={{
                          width: `${row.pct}%`,
                          backgroundColor: product.accentColor,
                        }}
                        className="h-full transition-all duration-300"
                      />
                    </div>
                    <span className="text-right text-[#77776F] dark:text-[#A3A39B]">{row.qty}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Review Cards List */}
          {reviews.length === 0 ? (
            <div className="flex flex-col items-start justify-center border border-dashed border-[#242522]/20 dark:border-[#F1EEE5]/20 bg-[#FFFFFF]/70 dark:bg-[#1F211E]/70 p-6 sm:p-8">
              <MessageSquare className="h-6 w-6 text-[#77776F] dark:text-[#A3A39B]" />
              <h3 className="font-condensed mt-3 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                Brak opinii dla modułu {product.name}
              </h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                Oceń tę rację w formularzu obok, aby zapisać pierwszą recenzję i ułatwić wybór kolejnym osobom planującym wyjście w teren.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {reviews.map((review) => {
                const formattedDate = new Date(review.createdAt).toLocaleDateString('pl-PL', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                });
                return (
                  <li
                    key={review.id}
                    className="border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1" aria-label={`Ocena ${review.rating} na 5`}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`h-3.5 w-3.5 ${
                                star <= review.rating
                                  ? 'fill-[#242522] text-[#242522] dark:fill-[#F1EEE5] dark:text-[#F1EEE5]'
                                  : 'text-[#242522]/20 dark:text-[#F1EEE5]/20'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">
                            {review.author}
                          </span>
                          {review.context && (
                            <>
                              <span className="text-[#77776F] dark:text-[#A3A39B]" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-[#77776F] dark:text-[#A3A39B]">
                                {review.context}
                              </span>
                            </>
                          )}
                          <span className="text-[#77776F] dark:text-[#A3A39B]" aria-hidden="true">
                            ·
                          </span>
                          <time
                            dateTime={review.createdAt}
                            className="text-[#77776F] dark:text-[#A3A39B] tabular-nums"
                          >
                            {formattedDate}
                          </time>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteReview(review.id)}
                        aria-label={`Usuń opinię użytkownika ${review.author}`}
                        className="p-1.5 text-[#77776F] hover:text-[#242522] dark:text-[#A3A39B] dark:hover:text-[#F1EEE5] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#242522]/90 dark:text-[#F1EEE5]/90">
                      {review.comment}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
