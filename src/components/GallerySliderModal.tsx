import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { TouchEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ResilientImage } from './ResilientImage';

export interface SliderPhotoItem {
  id: string;
  url?: string;
  alt: string;
  caption: string;
  locationTag?: string;
}

interface GallerySliderModalProps {
  slides: SliderPhotoItem[];
  initialIndex?: number;
  heading?: string;
  onClose: () => void;
}

export function GallerySliderModal({
  slides,
  initialIndex = 0,
  heading,
  onClose,
}: GallerySliderModalProps) {
  const safeInitial =
    slides.length > 0 ? Math.max(0, Math.min(initialIndex, slides.length - 1)) : 0;
  const [activeIdx, setActiveIdx] = useState(safeInitial);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveIdx(safeInitial);
  }, [safeInitial, slides]);

  const goPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const goNext = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIdx((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, goPrev, goNext]);

  if (slides.length === 0) return null;

  const activeSlide = slides[Math.min(activeIdx, slides.length - 1)];

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta > 0) goPrev();
    else goNext();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={heading || activeSlide.caption}
      onClick={onClose}
    >
      <div
        className="relative max-w-5xl w-full max-h-[calc(100dvh-1.25rem)] sm:max-h-[calc(100dvh-2.5rem)] bg-[#171411] border border-white/15 rounded-sm overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="shrink-0 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-white/10 flex items-center justify-between gap-3 text-white bg-[#1D1915]">
          <div className="min-w-0">
            {activeSlide.locationTag && (
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#E7C697] block truncate">
                {activeSlide.locationTag}
              </span>
            )}
            <p className="text-sm sm:text-base font-medium text-white truncate">
              {heading || activeSlide.caption}
            </p>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span className="text-xs text-white/80 tabular-nums">
              {activeIdx + 1} / {slides.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tắt popup xem ảnh"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-sm bg-white/15 hover:bg-[#A47B48] border border-white/25 text-white text-xs font-medium transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Đóng</span>
            </button>
          </div>
        </div>

        {/* Main Slider Viewport */}
        <div
          className="relative flex-auto min-h-[180px] h-[52dvh] sm:h-[58dvh] md:h-[62dvh] w-full bg-black select-none overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <ResilientImage
            src={activeSlide.url}
            alt={activeSlide.alt}
            fallbackTitle={activeSlide.caption}
            className="absolute inset-0 w-full h-full object-contain transition-opacity duration-200"
          />

          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Ảnh trước"
                className="absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 text-[#583011] shadow-lg flex items-center justify-center hover:bg-white transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Ảnh tiếp theo"
                className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 text-[#583011] shadow-lg flex items-center justify-center hover:bg-white transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Bottom Caption + Interactive Thumbnail Filmstrip */}
        <div className="shrink-0 px-3.5 sm:px-5 py-2.5 sm:py-3 bg-[#1D1915] border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-white/90 truncate">{activeSlide.caption}</p>
            {slides.length > 1 && (
              <div className="flex items-center gap-1.5 shrink-0">
                {slides.map((s, idx) => (
                  <button
                    key={`dot-${s.id}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`Chuyển tới ảnh ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === activeIdx
                        ? 'w-5 bg-[#A47B48]'
                        : 'w-1.5 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {slides.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {slides.map((s, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={`thumb-${s.id}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`Xem hình ${idx + 1}: ${s.caption}`}
                    className={`w-14 h-10 sm:w-16 sm:h-12 shrink-0 overflow-hidden border-2 transition-all bg-black ${
                      isActive
                        ? 'border-[#A47B48] opacity-100'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage
                      src={s.url}
                      alt={s.alt}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
