import { ImageOff } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { buildResponsiveImage } from '../utils/responsiveImage';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  sizes?: string;
  widths?: number[];
  priority?: boolean;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'Bảo Hân Hotel',
  sizes,
  widths,
  priority = false,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);
  const [useRawFallback, setUseRawFallback] = useState(false);

  useEffect(() => {
    setHasError(false);
    setUseRawFallback(false);
  }, [src]);

  const responsive = useMemo(
    () =>
      buildResponsiveImage(src, {
        sizes,
        widths,
        defaultWidth: priority ? 1280 : 800,
      }),
    [src, sizes, widths, priority]
  );

  if (!src || hasError) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackTitle}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFECE6] via-[#E5E0D8] to-[#D9D2C5] text-[#5C564E] p-6 text-center ${className}`}
      >
        <ImageOff className="w-7 h-7 mb-2 opacity-60" strokeWidth={1.5} />
        <span className="font-display text-lg font-medium text-[#2F2B26] line-clamp-1">
          {fallbackTitle}
        </span>
        <span className="text-xs text-[#6E675F] mt-1">Chưa có hình ảnh hiển thị</span>
      </div>
    );
  }

  const finalSrc = useRawFallback ? src : responsive.src;
  const finalSrcSet = useRawFallback ? undefined : responsive.srcSet;
  const finalSizes = useRawFallback ? undefined : responsive.sizes;

  return (
    <img
      src={finalSrc}
      srcSet={finalSrcSet}
      sizes={finalSizes}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
      onError={() => {
        if (!useRawFallback && responsive.isOptimized) {
          setUseRawFallback(true);
        } else {
          setHasError(true);
        }
      }}
      className={className}
    />
  );
}
