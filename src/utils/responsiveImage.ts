export interface ResponsiveImageResult {
  src: string;
  srcSet?: string;
  sizes?: string;
  isOptimized: boolean;
}

const DEFAULT_WIDTHS = [480, 800, 1280, 1600];
const DEFAULT_SIZES = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw';

function isLocalResizablePath(rawSrc: string): boolean {
  const clean = rawSrc.trim().split('?')[0].split('#')[0].toLowerCase();
  if (!clean.startsWith('/uploads/') && !clean.startsWith('/assets/')) return false;
  if (clean.endsWith('.svg') || clean.endsWith('.gif') || clean.endsWith('.ico')) return false;
  return /\.(jpe?g|png|webp|avif)$/.test(clean);
}

function buildLocalImgUrl(cleanPath: string, width: number): string {
  return `/api/img?src=${encodeURIComponent(cleanPath)}&w=${width}`;
}

export function buildResponsiveImage(
  rawSrc: string | undefined,
  options?: {
    widths?: number[];
    sizes?: string;
    defaultWidth?: number;
  }
): ResponsiveImageResult {
  if (!rawSrc || !rawSrc.trim()) {
    return { src: '', isOptimized: false };
  }

  const trimmed = rawSrc.trim();
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return { src: trimmed, isOptimized: false };
  }

  const widths =
    options?.widths && options.widths.length > 0 ? options.widths : DEFAULT_WIDTHS;
  const sizes = options?.sizes || DEFAULT_SIZES;

  // 1. Local uploaded or bundled assets served via cached /api/img resizer
  if (isLocalResizablePath(trimmed)) {
    const cleanPath = trimmed.split('?')[0].split('#')[0];
    const srcSet = widths.map((w) => `${buildLocalImgUrl(cleanPath, w)} ${w}w`).join(', ');
    const fallbackW =
      options?.defaultWidth ?? widths[Math.min(widths.length - 1, Math.max(0, widths.length - 2))];
    return {
      src: buildLocalImgUrl(cleanPath, fallbackW),
      srcSet,
      sizes,
      isOptimized: true,
    };
  }

  // 2. External Unsplash / Pexels URLs with native width params
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();

      if (host === 'images.unsplash.com') {
        const makeUrl = (w: number) => {
          const u = new URL(trimmed);
          u.searchParams.set('auto', 'format');
          u.searchParams.set('fit', 'crop');
          u.searchParams.set('q', '80');
          u.searchParams.set('w', String(w));
          return u.toString();
        };
        const fallbackW = options?.defaultWidth ?? 1280;
        return {
          src: makeUrl(fallbackW),
          srcSet: widths.map((w) => `${makeUrl(w)} ${w}w`).join(', '),
          sizes,
          isOptimized: true,
        };
      }

      if (host === 'images.pexels.com') {
        const makeUrl = (w: number) => {
          const u = new URL(trimmed);
          u.searchParams.set('auto', 'compress');
          u.searchParams.set('cs', 'tinysrgb');
          u.searchParams.set('w', String(w));
          return u.toString();
        };
        const fallbackW = options?.defaultWidth ?? 1280;
        return {
          src: makeUrl(fallbackW),
          srcSet: widths.map((w) => `${makeUrl(w)} ${w}w`).join(', '),
          sizes,
          isOptimized: true,
        };
      }
    } catch {
      // Fall through to raw src
    }
  }

  return { src: trimmed, isOptimized: false };
}
