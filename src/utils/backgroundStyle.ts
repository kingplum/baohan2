import type { CSSProperties } from 'react';
import { THEME_PRESETS } from '../data/defaultCmsData';
import type {
  BackgroundPosition,
  BackgroundRepeat,
  BackgroundSize,
  BackgroundStyleConfig,
  BackgroundZoneKey,
  GradientStop,
  GradientType,
  MediaItem,
  SiteSettings,
} from '../types/cms';

export type ZoneDefaultKind =
  | 'white'
  | 'dark'
  | 'primary'
  | 'primaryGradient'
  | 'surfaceLight'
  | 'surfaceSoft'
  | 'surfaceAlt'
  | 'galleryGradient';

export interface BackgroundZoneMeta {
  key: BackgroundZoneKey;
  label: string;
  group: 'chung' | 'home' | 'subpages';
  defaultKind: ZoneDefaultKind;
  defaultDescription: string;
}

export const BACKGROUND_ZONES: BackgroundZoneMeta[] = [
  {
    key: 'heroKeyFacts',
    label: 'Thanh 4 chữ số Hero (Count-up)',
    group: 'home',
    defaultKind: 'primary',
    defaultDescription: 'Theo màu chủ đạo Admin',
  },
  {
    key: 'header',
    label: 'Thanh Menu đầu trang (Header)',
    group: 'chung',
    defaultKind: 'white',
    defaultDescription: 'Nền trắng #FFFFFF',
  },
  {
    key: 'footer',
    label: 'Chân trang (Footer)',
    group: 'chung',
    defaultKind: 'primary',
    defaultDescription: 'Theo màu chủ đạo Admin',
  },
  {
    key: 'homeAbout',
    label: 'Trang chủ · Giới thiệu',
    group: 'home',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'homeAboutBadge',
    label: 'Trang chủ · Huy hiệu tròn Giới thiệu',
    group: 'home',
    defaultKind: 'primary',
    defaultDescription: 'Theo màu chủ đạo Admin',
  },
  {
    key: 'homeRooms',
    label: 'Trang chủ · Phòng nghỉ',
    group: 'home',
    defaultKind: 'surfaceAlt',
    defaultDescription: 'Theo màu nền phụ xen kẽ Admin',
  },
  {
    key: 'homeServices',
    label: 'Trang chủ · Dịch vụ & Tiện ích',
    group: 'home',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'homeLocation',
    label: 'Trang chủ · Vị trí & Bản đồ',
    group: 'home',
    defaultKind: 'surfaceAlt',
    defaultDescription: 'Theo màu nền phụ xen kẽ Admin',
  },
  {
    key: 'homeGallery',
    label: 'Trang chủ · Thư viện hình ảnh',
    group: 'home',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'roomsCatalog',
    label: 'Trang Phòng · Danh sách hạng phòng',
    group: 'subpages',
    defaultKind: 'primaryGradient',
    defaultDescription: 'Chuyển sắc từ màu chủ đạo Admin',
  },
  {
    key: 'roomDetailOverview',
    label: 'Chi tiết phòng · Tổng quan & Ảnh phòng',
    group: 'subpages',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'roomDetailHighlights',
    label: 'Chi tiết phòng · Tiện ích nổi bật',
    group: 'subpages',
    defaultKind: 'surfaceSoft',
    defaultDescription: 'Nền kem ấm #F5EBDC (theo nền sáng Admin)',
  },
  {
    key: 'roomDetailAmenities',
    label: 'Chi tiết phòng · Phòng bao gồm',
    group: 'subpages',
    defaultKind: 'surfaceAlt',
    defaultDescription: 'Theo màu nền phụ xen kẽ Admin',
  },
  {
    key: 'roomDetailOthers',
    label: 'Chi tiết phòng · Phòng khác',
    group: 'subpages',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'roomDetailCta',
    label: 'Chi tiết phòng · Nút Liên hệ đặt phòng',
    group: 'subpages',
    defaultKind: 'primaryGradient',
    defaultDescription: 'Chuyển sắc từ màu chủ đạo Admin',
  },
  {
    key: 'galleryPage',
    label: 'Trang Thư viện ảnh',
    group: 'subpages',
    defaultKind: 'galleryGradient',
    defaultDescription: 'Chuyển sắc từ nền sáng & nền phụ Admin',
  },
  {
    key: 'newsList',
    label: 'Trang Tin tức · Danh sách bài viết',
    group: 'subpages',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'newsTestimonials',
    label: 'Trang Tin tức · Đánh giá khách hàng',
    group: 'subpages',
    defaultKind: 'surfaceAlt',
    defaultDescription: 'Theo màu nền phụ xen kẽ Admin',
  },
  {
    key: 'aboutVision',
    label: 'Trang Về chúng tôi · Tầm nhìn & Sứ mệnh',
    group: 'subpages',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'aboutDiff',
    label: 'Trang Về chúng tôi · Điểm khác biệt',
    group: 'subpages',
    defaultKind: 'surfaceAlt',
    defaultDescription: 'Theo màu nền phụ xen kẽ Admin',
  },
  {
    key: 'aboutBranches',
    label: 'Trang Về chúng tôi · Hệ thống 08 cơ sở',
    group: 'subpages',
    defaultKind: 'surfaceLight',
    defaultDescription: 'Theo màu nền sáng chính Admin',
  },
  {
    key: 'aboutBooking',
    label: 'Trang Về chúng tôi · Banner Đặt phòng',
    group: 'subpages',
    defaultKind: 'dark',
    defaultDescription: 'Dùng ảnh nền Banner Đặt phòng (#1B1914)',
  },
];

export const DEFAULT_SURFACE_LIGHT = '#FAF6EE';
export const DEFAULT_SURFACE_ALT = '#EFE5D2';

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value || typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  if (/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}

export function normalizeToSixCharHex(hex: string, fallback = '#A47B48'): string {
  const safe = sanitizeHexColor(hex, fallback);
  if (safe.length === 4) {
    const r = safe[1];
    const g = safe[2];
    const b = safe[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (safe.length === 9) {
    return safe.slice(0, 7);
  }
  return safe;
}

export function hexToRgba(hex: string, opacityPercent: number): string {
  const clean = normalizeToSixCharHex(hex, '#000000').slice(1);
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const alpha = Math.max(0, Math.min(100, opacityPercent)) / 100;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

export function sanitizeBgImageUrl(raw: string | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Block CSS url() injection characters or non-image schemes
  if (/["'()\\<>]/.test(trimmed)) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

export function getEffectiveThemeColors(settings: SiteSettings) {
  const preset = THEME_PRESETS[settings.themePreset] ?? THEME_PRESETS.indochine_gold;
  const primaryHex = sanitizeHexColor(settings.customPrimaryColor, preset.primaryHex);
  const surfaceLightHex = sanitizeHexColor(settings.customSurfaceLight, DEFAULT_SURFACE_LIGHT);
  const surfaceAltHex = sanitizeHexColor(settings.customSurfaceAlt, DEFAULT_SURFACE_ALT);
  return {
    ...preset,
    primaryHex,
    surfaceLightHex,
    surfaceAltHex,
  };
}

export function getZoneMeta(zoneKey: BackgroundZoneKey): BackgroundZoneMeta {
  return BACKGROUND_ZONES.find((z) => z.key === zoneKey) ?? BACKGROUND_ZONES[0];
}

export function getDefaultZoneStyle(
  zoneKey: BackgroundZoneKey,
  settings: SiteSettings
): CSSProperties {
  const colors = getEffectiveThemeColors(settings);
  const meta = getZoneMeta(zoneKey);

  switch (meta.defaultKind) {
    case 'white':
      return { backgroundColor: '#FFFFFF' };
    case 'dark':
      return { backgroundColor: '#1B1914' };
    case 'primary':
      return { backgroundColor: colors.primaryHex };
    case 'primaryGradient':
      return {
        backgroundColor: colors.primaryHex,
        backgroundImage: `linear-gradient(135deg, ${colors.primaryHex} 0%, ${colors.darkHex} 100%)`,
      };
    case 'surfaceLight':
      return { backgroundColor: colors.surfaceLightHex };
    case 'surfaceSoft':
      return {
        backgroundColor: settings.customSurfaceLight?.trim()
          ? colors.surfaceLightHex
          : '#F5EBDC',
      };
    case 'surfaceAlt':
      return { backgroundColor: colors.surfaceAltHex };
    case 'galleryGradient':
      return {
        backgroundColor: colors.surfaceLightHex,
        backgroundImage: `linear-gradient(180deg, ${colors.surfaceLightHex} 0%, ${colors.surfaceAltHex} 100%)`,
      };
    default:
      return { backgroundColor: colors.surfaceLightHex };
  }
}

export function getDefaultZoneSeedColor(
  zoneKey: BackgroundZoneKey,
  settings: SiteSettings
): string {
  const colors = getEffectiveThemeColors(settings);
  const meta = getZoneMeta(zoneKey);
  switch (meta.defaultKind) {
    case 'white':
      return '#FFFFFF';
    case 'dark':
      return '#1B1914';
    case 'primary':
    case 'primaryGradient':
      return colors.primaryHex;
    case 'surfaceSoft':
      return settings.customSurfaceLight?.trim() ? colors.surfaceLightHex : '#F5EBDC';
    case 'surfaceAlt':
      return colors.surfaceAltHex;
    case 'surfaceLight':
    case 'galleryGradient':
    default:
      return colors.surfaceLightHex;
  }
}

export function getNormalizedGradientStops(
  config: BackgroundStyleConfig | undefined,
  fallbackFrom = '#9A6935',
  fallbackTo = '#A6733F'
): GradientStop[] {
  if (config?.gradientStops && Array.isArray(config.gradientStops) && config.gradientStops.length >= 2) {
    return config.gradientStops.map((stop, idx) => {
      const pos =
        typeof stop.position === 'number' && Number.isFinite(stop.position)
          ? Math.max(0, Math.min(100, Math.round(stop.position)))
          : idx === 0
            ? 0
            : 100;
      const op =
        typeof stop.opacity === 'number' && Number.isFinite(stop.opacity)
          ? Math.max(0, Math.min(100, Math.round(stop.opacity)))
          : 100;
      return {
        id: stop.id || `stop-${idx}`,
        color: sanitizeHexColor(stop.color, fallbackFrom),
        position: pos,
        opacity: op,
      };
    });
  }
  return [
    {
      id: 'stop-start',
      color: sanitizeHexColor(config?.gradientFrom, fallbackFrom),
      position: 0,
      opacity: 100,
    },
    {
      id: 'stop-end',
      color: sanitizeHexColor(config?.gradientTo, fallbackTo),
      position: 100,
      opacity: 100,
    },
  ];
}

export function buildGradientCss(
  gradientType: GradientType,
  angle: number,
  stops: GradientStop[]
): string {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const stopList = sorted
    .map((stop) => {
      const op = typeof stop.opacity === 'number' ? stop.opacity : 100;
      const colorToken = op < 100 ? hexToRgba(stop.color, op) : stop.color;
      return `${colorToken} ${stop.position}%`;
    })
    .join(', ');

  if (gradientType === 'radial') {
    return `radial-gradient(circle at center, ${stopList})`;
  }
  if (gradientType === 'conic') {
    return `conic-gradient(from ${angle}deg at center, ${stopList})`;
  }
  return `linear-gradient(${angle}deg, ${stopList})`;
}

export function resolveBackgroundConfigToStyle(
  config: BackgroundStyleConfig | undefined,
  fallbackStyle: CSSProperties,
  mediaLibrary: MediaItem[],
  fallbackColor = '#A47B48'
): CSSProperties {
  if (!config || !config.mode || config.mode === 'inherit') {
    return fallbackStyle;
  }

  if (config.mode === 'solid') {
    const color = sanitizeHexColor(config.color, fallbackColor);
    return {
      backgroundColor: color,
      backgroundImage: 'none',
    };
  }

  if (config.mode === 'gradient') {
    const stops = getNormalizedGradientStops(config, fallbackColor, '#4A2E14');
    const rawAngle =
      typeof config.gradientAngle === 'number' && Number.isFinite(config.gradientAngle)
        ? config.gradientAngle
        : 90;
    const angle = ((Math.round(rawAngle) % 360) + 360) % 360;
    const gType: GradientType =
      config.gradientType === 'radial' || config.gradientType === 'conic'
        ? config.gradientType
        : 'linear';
    return {
      backgroundColor: stops[0]?.color || fallbackColor,
      backgroundImage: buildGradientCss(gType, angle, stops),
    };
  }

  if (config.mode === 'image') {
    const mediaItem = config.imageMediaId
      ? mediaLibrary.find((m) => m.id === config.imageMediaId)
      : undefined;
    const url = sanitizeBgImageUrl(mediaItem?.url || config.imageUrl);
    const baseColor = sanitizeHexColor(config.color, fallbackColor);

    if (!url) {
      return { backgroundColor: baseColor };
    }

    const repeat: BackgroundRepeat =
      config.imageRepeat === 'repeat' ||
      config.imageRepeat === 'repeat-x' ||
      config.imageRepeat === 'repeat-y' ||
      config.imageRepeat === 'no-repeat'
        ? config.imageRepeat
        : 'no-repeat';

    const size: BackgroundSize =
      config.imageSize === 'cover' ||
      config.imageSize === 'contain' ||
      config.imageSize === 'auto'
        ? config.imageSize
        : repeat === 'no-repeat'
          ? 'cover'
          : 'auto';

    const position: BackgroundPosition = config.imagePosition || 'center';

    const overlayOpacity =
      typeof config.imageOverlayOpacity === 'number' && Number.isFinite(config.imageOverlayOpacity)
        ? Math.max(0, Math.min(95, config.imageOverlayOpacity))
        : 0;

    const layers: string[] = [];
    if (overlayOpacity > 0) {
      const overlayHex = sanitizeHexColor(config.imageOverlayColor, '#000000');
      const rgba = hexToRgba(overlayHex, overlayOpacity);
      layers.push(`linear-gradient(${rgba}, ${rgba})`);
    }
    layers.push(`url("${url}")`);

    return {
      backgroundColor: baseColor,
      backgroundImage: layers.join(', '),
      backgroundRepeat: overlayOpacity > 0 ? `no-repeat, ${repeat}` : repeat,
      backgroundSize: overlayOpacity > 0 ? `cover, ${size}` : size,
      backgroundPosition: overlayOpacity > 0 ? `center, ${position}` : position,
    };
  }

  return fallbackStyle;
}

export function resolveZoneBackgroundStyle(
  zoneKey: BackgroundZoneKey,
  settings: SiteSettings,
  mediaLibrary: MediaItem[]
): CSSProperties {
  const fallbackStyle = getDefaultZoneStyle(zoneKey, settings);
  const seedColor = getDefaultZoneSeedColor(zoneKey, settings);
  const config = settings.backgrounds?.[zoneKey];
  return resolveBackgroundConfigToStyle(config, fallbackStyle, mediaLibrary, seedColor);
}

export function resolveRoomFeaturedBadgeStyle(
  room: {
    featuredBadgeBg?: BackgroundStyleConfig;
    featuredBadgeTextColor?: string;
  },
  settings: SiteSettings,
  mediaLibrary: MediaItem[]
): CSSProperties {
  const effective = getEffectiveThemeColors(settings);
  const hasCustomBg = Boolean(room.featuredBadgeBg && room.featuredBadgeBg.mode !== 'inherit');
  const bgStyle = resolveBackgroundConfigToStyle(
    room.featuredBadgeBg,
    { backgroundColor: '#FFFFFF' },
    mediaLibrary,
    effective.primaryHex
  );
  const defaultText = hasCustomBg ? '#FFFFFF' : '#4A2E14';
  const color = sanitizeHexColor(room.featuredBadgeTextColor, defaultText);
  return {
    ...bgStyle,
    color,
  };
}
