import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, Share2, X } from 'lucide-react';
import { ComputedNutrition, RationProduct } from '../data/rations';

export interface RationSharePayload {
  title: string;
  text: string;
  url: string;
  platforms: {
    id: 'x' | 'facebook' | 'linkedin' | 'whatsapp' | 'email';
    label: string;
    href: string;
  }[];
}

export function buildRationSharePayload(
  product: RationProduct,
  nutrition: ComputedNutrition,
  basePageUrl?: string
): RationSharePayload {
  const resolvedBase =
    basePageUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://milvita.pl/');

  const cleanBase = resolvedBase.split('#')[0];
  const url = `${cleanBase}#/produkt/${product.slug}`;
  const netKg = (nutrition.netFoodWeightG / 1000).toFixed(2);
  const title = product.name;
  const text = `${product.name} (${product.brandLine}) — ${nutrition.kcal} kcal, ${netKg} kg netto, ${product.durationHours}h w terenie (${product.pricePln} PLN).`;
  const combinedText = `${text} ${url}`;

  return {
    title,
    text,
    url,
    platforms: [
      {
        id: 'x',
        label: 'X / Twitter',
        href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      },
      {
        id: 'facebook',
        label: 'Facebook',
        href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      },
      {
        id: 'linkedin',
        label: 'LinkedIn',
        href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
      },
      {
        id: 'whatsapp',
        label: 'WhatsApp',
        href: `https://wa.me/?text=${encodeURIComponent(combinedText)}`,
      },
      {
        id: 'email',
        label: 'E-mail',
        href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(combinedText)}`,
      },
    ],
  };
}

interface RationShareButtonProps {
  product: RationProduct;
  nutrition: ComputedNutrition;
}

export function RationShareButton({ product, nutrition }: RationShareButtonProps) {
  const [isFallbackOpen, setIsFallbackOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [isSharing, setIsSharing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const payload = useMemo(
    () => buildRationSharePayload(product, nutrition),
    [product, nutrition]
  );

  // Reset popover and feedback when switching products
  useEffect(() => {
    setIsFallbackOpen(false);
    setStatus('idle');
    setIsSharing(false);
  }, [product.id]);

  // Close fallback panel on Escape or outside click
  useEffect(() => {
    if (!isFallbackOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFallbackOpen(false);
      }
    };

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsFallbackOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [isFallbackOpen]);

  const markStatusBriefly = (next: 'shared' | 'copied') => {
    setStatus(next);
    window.setTimeout(() => {
      setStatus((curr) => (curr === next ? 'idle' : curr));
    }, 2400);
  };

  const handleCopyLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload.url);
        markStatusBriefly('copied');
        return;
      }
    } catch {
      // Fallback below when Clipboard API is blocked by browser/iframe policy
    }

    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = payload.url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        markStatusBriefly('copied');
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleShareClick = async () => {
    if (isSharing) return;

    const shareData: ShareData = {
      title: payload.title,
      text: payload.text,
      url: payload.url,
    };

    const canNativeShare =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (typeof navigator.canShare !== 'function' || navigator.canShare(shareData));

    if (!canNativeShare) {
      setIsFallbackOpen((prev) => !prev);
      return;
    }

    setIsSharing(true);
    try {
      await navigator.share(shareData);
      setIsFallbackOpen(false);
      markStatusBriefly('shared');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        // User intentionally dismissed the native OS share sheet
        return;
      }
      // Web Share API blocked (e.g. desktop / iframe feature policy): surface fallback links
      setIsFallbackOpen(true);
    } finally {
      setIsSharing(false);
    }
  };

  const buttonLabel =
    status === 'shared'
      ? 'Shared'
      : status === 'copied'
        ? 'Link Copied'
        : 'Share Product';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={handleShareClick}
        aria-expanded={isFallbackOpen}
        aria-haspopup="dialog"
        aria-label={`Share Product: ${product.name}`}
        className={`inline-flex min-h-[38px] items-center gap-2 border px-3.5 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
          status !== 'idle' || isFallbackOpen
            ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
            : 'border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5]'
        }`}
      >
        {status !== 'idle' ? (
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{buttonLabel}</span>
      </button>

      {isFallbackOpen && (
        <div
          role="dialog"
          aria-label={`Opcje udostępniania dla ${product.name}`}
          className="fixed inset-x-4 bottom-20 z-50 sm:absolute sm:inset-auto sm:left-0 lg:left-auto lg:right-0 sm:top-full sm:mt-2 sm:w-80 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 text-[#242522] dark:text-[#F1EEE5] shadow-lg"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-2.5">
            <div className="min-w-0">
              <p className="type-kicker text-[10px] text-[#77776F] dark:text-[#A3A39B]">
                Udostępnij rację
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold text-[#242522] dark:text-[#F1EEE5]">
                {product.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsFallbackOpen(false)}
              aria-label="Zamknij panel udostępniania"
              className="p-1 text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-2.5 text-[11px] leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
            {nutrition.kcal.toLocaleString('pl-PL')} kcal ·{' '}
            {(nutrition.netFoodWeightG / 1000).toFixed(2)} kg netto · {product.pricePln} PLN
          </p>

          <div className="mt-3">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex min-h-[38px] w-full items-center justify-between gap-2 border border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-[#F1EEE5]/60 dark:bg-[#171816] px-3 py-2 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
            >
              <span className="truncate type-mono-spec text-[11px]">
                {status === 'copied' ? 'Link skopiowany do schowka' : 'Kopiuj bezpośredni link'}
              </span>
              {status === 'copied' ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {payload.platforms.map((platform) => (
              <a
                key={platform.id}
                href={platform.href}
                target={platform.id === 'email' ? undefined : '_blank'}
                rel={platform.id === 'email' ? undefined : 'noopener noreferrer'}
                onClick={() => setIsFallbackOpen(false)}
                className="inline-flex min-h-[36px] items-center justify-between gap-1.5 border border-[#242522]/15 dark:border-[#F1EEE5]/15 px-2.5 py-1.5 text-[11px] font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] hover:bg-[#F1EEE5]/50 dark:hover:bg-[#171816] transition-colors"
              >
                <span>{platform.label}</span>
                {platform.id === 'email' ? (
                  <Mail className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                ) : (
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                )}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
