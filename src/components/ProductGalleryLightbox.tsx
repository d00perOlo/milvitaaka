import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';

export interface LightboxGalleryItem {
  key: string;
  indexLabel: string;
  title: string;
  subtitle: string;
  src: string;
  alt: string;
}

interface ProductGalleryLightboxProps {
  isOpen: boolean;
  items: LightboxGalleryItem[];
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export function ProductGalleryLightbox({
  isOpen,
  items,
  activeIndex,
  onChangeIndex,
  onClose,
}: ProductGalleryLightboxProps) {
  const [isMagnified, setIsMagnified] = useState(false);
  const pushedHistoryRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const safeIndex = items.length > 0 ? Math.max(0, Math.min(activeIndex, items.length - 1)) : 0;
  const currentItem = items[safeIndex];

  const handlePrevious = useCallback(() => {
    if (items.length <= 1) return;
    setIsMagnified(false);
    onChangeIndex((safeIndex - 1 + items.length) % items.length);
  }, [items.length, onChangeIndex, safeIndex]);

  const handleNext = useCallback(() => {
    if (items.length <= 1) return;
    setIsMagnified(false);
    onChangeIndex((safeIndex + 1) % items.length);
  }, [items.length, onChangeIndex, safeIndex]);

  const closeFromUI = useCallback(() => {
    setIsMagnified(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    setIsMagnified(false);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Push a lightweight state entry so mobile Back gesture/button closes Lightbox cleanly
    if (typeof window !== 'undefined' && !pushedHistoryRef.current) {
      window.history.pushState(
        { ...(window.history.state ?? {}), milvitaLightbox: true },
        '',
        window.location.href
      );
      pushedHistoryRef.current = true;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeFromUI();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrevious();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      }
    };

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        setIsMagnified(false);
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);

      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        if (window.history.state?.milvitaLightbox) {
          window.history.back();
        }
      }
    };
  }, [isOpen, closeFromUI, handleNext, handlePrevious, onClose]);

  if (!isOpen || !currentItem) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Powiększony podgląd: ${currentItem.title}`}
      onClick={closeFromUI}
      onTouchStart={(e) => {
        if (e.touches.length !== 1) return;
        touchStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }}
      onTouchEnd={(e) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start || e.changedTouches.length === 0) return;

        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;

        // Vertical swipe down or rightward edge back swipe dismisses on mobile
        if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.15) {
          closeFromUI();
          return;
        }
        if (start.x < 36 && dx > 72 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          closeFromUI();
          return;
        }

        // Horizontal swipe navigates between gallery frames
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) {
            handleNext();
          } else {
            handlePrevious();
          }
        }
      }}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#171816]/94 backdrop-blur-sm p-3 sm:p-6 text-[#F1EEE5]"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 border-b border-[#F1EEE5]/15 pb-3"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#A3A39B]">
            <span className="type-mono-spec text-[#F1EEE5]">
              {String(safeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate text-[#F1EEE5]">{currentItem.title}</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-[#A3A39B]">{currentItem.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsMagnified((prev) => !prev)}
            aria-pressed={isMagnified}
            aria-label={isMagnified ? 'Przywróć pełny kadr' : 'Powiększ detale zdjęcia'}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#F1EEE5]/25 bg-[#1F211E]/90 px-3 py-2 text-xs font-medium uppercase tracking-wider text-[#F1EEE5] hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
          >
            {isMagnified ? (
              <ZoomOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ZoomIn className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isMagnified ? '1:1' : 'Przybliż'}</span>
          </button>

          <button
            type="button"
            onClick={closeFromUI}
            aria-label="Zamknij podgląd zdjęcia"
            className="flex h-[44px] w-[44px] items-center justify-center border border-[#F1EEE5]/30 bg-[#1F211E]/90 text-[#F1EEE5] hover:border-[#F1EEE5] hover:bg-[#242522] transition-colors shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Centered Image Stage */}
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 items-center justify-center overflow-hidden py-3 sm:py-5">
        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrevious();
            }}
            aria-label="Poprzednie zdjęcie w galerii"
            className="absolute left-1 sm:left-3 z-20 flex h-[44px] w-[44px] items-center justify-center border border-[#F1EEE5]/25 bg-[#171816]/80 text-[#F1EEE5] hover:border-[#F1EEE5] hover:bg-[#171816] transition-colors"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        <div
          onClick={(e) => e.stopPropagation()}
          className={`relative flex max-h-full max-w-full items-center justify-center ${
            isMagnified ? 'overflow-auto max-h-[76vh] max-w-[92vw]' : 'overflow-hidden'
          }`}
        >
          <img
            src={currentItem.src}
            alt={currentItem.alt}
            referrerPolicy="no-referrer"
            onClick={() => setIsMagnified((prev) => !prev)}
            className={`select-none transition-transform duration-200 ${
              isMagnified
                ? 'max-h-none max-w-none w-[160vw] sm:w-[1150px] h-auto object-contain cursor-zoom-out'
                : 'max-h-[72vh] sm:max-h-[76vh] max-w-[90vw] w-auto h-auto object-contain cursor-zoom-in'
            }`}
          />
        </div>

        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Następne zdjęcie w galerii"
            className="absolute right-1 sm:right-3 z-20 flex h-[44px] w-[44px] items-center justify-center border border-[#F1EEE5]/25 bg-[#171816]/80 text-[#F1EEE5] hover:border-[#F1EEE5] hover:bg-[#171816] transition-colors"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip + Gesture Hint */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mx-auto flex w-full max-w-6xl flex-col gap-2.5 border-t border-[#F1EEE5]/15 pt-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {items.map((item, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setIsMagnified(false);
                  onChangeIndex(idx);
                }}
                aria-label={`Pokaż zdjęcie ${idx + 1}: ${item.title}`}
                aria-pressed={isSelected}
                className={`flex items-center gap-2 border px-2.5 py-1.5 text-left transition-colors shrink-0 ${
                  isSelected
                    ? 'border-[#F1EEE5] bg-[#F1EEE5]/12 text-[#F1EEE5]'
                    : 'border-[#F1EEE5]/20 bg-transparent text-[#A3A39B] hover:border-[#F1EEE5]/50 hover:text-[#F1EEE5]'
                }`}
              >
                <img
                  src={item.src}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-8 w-10 object-cover bg-[#1F211E] shrink-0"
                />
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[#A3A39B] shrink-0">
          <span className="sm:hidden">Przesuń w dół, aby zamknąć · Przesuń w bok, aby zmienić</span>
          <span className="hidden sm:inline">Esc lub kliknij tło, aby zamknąć · Strzałki ← → zmieniają zdjęcie</span>
        </p>
      </div>
    </div>
  );
}
