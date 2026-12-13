import { ImageOff } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'Bảo Hân Hotel',
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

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

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
