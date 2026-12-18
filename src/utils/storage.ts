import { DEFAULT_CMS_DATA } from '../data/defaultCmsData';
import { HotelCMSState, MediaItem } from '../types/cms';
import { normalizeNewsArticles } from './slug';

const STORAGE_KEY = 'baohan_hotel_cms_v2';

export function loadCMSState(): HotelCMSState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CMS_DATA;
    const parsed = JSON.parse(raw) as Partial<HotelCMSState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.hero || !Array.isArray(parsed.rooms)) {
      return DEFAULT_CMS_DATA;
    }
    const parsedAboutPage = parsed.aboutPage;
    return {
      ...DEFAULT_CMS_DATA,
      ...parsed,
      settings: {
        ...DEFAULT_CMS_DATA.settings,
        ...(parsed.settings ?? {}),
        backgrounds:
          parsed.settings &&
          parsed.settings.backgrounds &&
          typeof parsed.settings.backgrounds === 'object'
            ? parsed.settings.backgrounds
            : {},
        pageSeo:
          parsed.settings &&
          parsed.settings.pageSeo &&
          typeof parsed.settings.pageSeo === 'object'
            ? parsed.settings.pageSeo
            : {},
        pagination:
          parsed.settings &&
          parsed.settings.pagination &&
          typeof parsed.settings.pagination === 'object'
            ? parsed.settings.pagination
            : undefined,
        languages:
          parsed.settings &&
          Array.isArray(parsed.settings.languages) &&
          parsed.settings.languages.length > 0
            ? parsed.settings.languages
            : DEFAULT_CMS_DATA.settings.languages,
        allowSearchIndexing:
          typeof parsed.settings?.allowSearchIndexing === 'boolean'
            ? parsed.settings.allowSearchIndexing
            : DEFAULT_CMS_DATA.settings.allowSearchIndexing,
      },
      hero: { ...DEFAULT_CMS_DATA.hero, ...(parsed.hero ?? {}) },
      about: { ...DEFAULT_CMS_DATA.about, ...(parsed.about ?? {}) },
      aboutPage: {
        ...DEFAULT_CMS_DATA.aboutPage,
        ...(parsedAboutPage ?? {}),
        photoStrip:
          parsedAboutPage &&
          Array.isArray(parsedAboutPage.photoStrip) &&
          parsedAboutPage.photoStrip.length > 0
            ? parsedAboutPage.photoStrip
            : DEFAULT_CMS_DATA.aboutPage.photoStrip,
        differentiators:
          parsedAboutPage &&
          Array.isArray(parsedAboutPage.differentiators) &&
          parsedAboutPage.differentiators.length > 0
            ? parsedAboutPage.differentiators
            : DEFAULT_CMS_DATA.aboutPage.differentiators,
        branches:
          parsedAboutPage &&
          Array.isArray(parsedAboutPage.branches) &&
          parsedAboutPage.branches.length > 0
            ? parsedAboutPage.branches
            : DEFAULT_CMS_DATA.aboutPage.branches,
      },
      quoteBanner: { ...DEFAULT_CMS_DATA.quoteBanner, ...(parsed.quoteBanner ?? {}) },
      contact: { ...DEFAULT_CMS_DATA.contact, ...(parsed.contact ?? {}) },
      keyFacts:
        Array.isArray(parsed.keyFacts) && parsed.keyFacts.length > 0
          ? parsed.keyFacts
          : DEFAULT_CMS_DATA.keyFacts,
      rooms:
        Array.isArray(parsed.rooms) && parsed.rooms.length > 0
          ? parsed.rooms.map((r) => {
              const defRoom = DEFAULT_CMS_DATA.rooms.find((dr) => dr.id === r.id);
              return {
                ...r,
                smokingPolicy: r.smokingPolicy || defRoom?.smokingPolicy || 'Không hút thuốc',
                bathroomDesc:
                  r.bathroomDesc || defRoom?.bathroomDesc || 'Vòi sen đứng, bồn rửa mặt & máy sấy',
                galleryMediaIds:
                  Array.isArray(r.galleryMediaIds) && r.galleryMediaIds.length > 0
                    ? r.galleryMediaIds
                    : defRoom?.galleryMediaIds || [r.coverMediaId],
                showOnHome:
                  typeof r.showOnHome === 'boolean'
                    ? r.showOnHome
                    : (defRoom?.showOnHome ?? true),
              };
            })
          : DEFAULT_CMS_DATA.rooms,
      services:
        Array.isArray(parsed.services) && parsed.services.length > 0
          ? parsed.services
          : DEFAULT_CMS_DATA.services,
      gallery:
        Array.isArray(parsed.gallery) && parsed.gallery.length > 0
          ? parsed.gallery.map((g) => {
              const defGal = DEFAULT_CMS_DATA.gallery.find((dg) => dg.id === g.id);
              return {
                ...g,
                category: g.category || defGal?.category || 'Hoạt động',
                galleryMediaIds:
                  Array.isArray(g.galleryMediaIds) && g.galleryMediaIds.length > 0
                    ? g.galleryMediaIds
                    : defGal?.galleryMediaIds || [g.mediaId],
              };
            })
          : DEFAULT_CMS_DATA.gallery,
      testimonials:
        Array.isArray(parsed.testimonials) && parsed.testimonials.length > 0
          ? parsed.testimonials
          : DEFAULT_CMS_DATA.testimonials,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : DEFAULT_CMS_DATA.bookings,
      newsArticles: normalizeNewsArticles(
        Array.isArray(parsed.newsArticles) && parsed.newsArticles.length > 0
          ? parsed.newsArticles
          : DEFAULT_CMS_DATA.newsArticles
      ),
      landmarks:
        Array.isArray(parsed.landmarks) && parsed.landmarks.length > 0
          ? parsed.landmarks
          : DEFAULT_CMS_DATA.landmarks,
      mediaLibrary:
        Array.isArray(parsed.mediaLibrary) && parsed.mediaLibrary.length > 0
          ? parsed.mediaLibrary
          : DEFAULT_CMS_DATA.mediaLibrary,
      sections:
        Array.isArray(parsed.sections) && parsed.sections.length > 0
          ? parsed.sections
          : DEFAULT_CMS_DATA.sections,
    };
  } catch {
    return DEFAULT_CMS_DATA;
  }
}

export function saveCMSState(state: HotelCMSState): { ok: boolean; error?: string } {
  try {
    const payload = JSON.stringify(state);
    window.localStorage.setItem(STORAGE_KEY, payload);
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Không thể lưu vào trình duyệt (có thể dung lượng lưu trữ đã đầy).';
    return { ok: false, error: message };
  }
}

export function clearCMSState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.max(0, Math.round(amount))) + ' ₫';
}

export function resolveMedia(mediaLibrary: MediaItem[], mediaId: string): MediaItem | undefined {
  return mediaLibrary.find((item) => item.id === mediaId) ?? mediaLibrary[0];
}

export function makeUniqueMediaTitle(
  desiredTitle: string,
  existingTitles: Iterable<string>
): string {
  const base = desiredTitle.trim() || 'Hình ảnh mới';
  const taken = new Set<string>();
  for (const t of existingTitles) {
    if (typeof t === 'string' && t.trim()) {
      taken.add(t.trim().toLowerCase());
    }
  }
  if (!taken.has(base.toLowerCase())) {
    return base;
  }
  // Strip any existing trailing " (N)" so re-uploading "photo (2)" produces "photo (3)"
  const root = base.replace(/\s*\(\d+\)$/, '').trim() || base;
  let counter = 2;
  while (counter < 10000) {
    const candidate = `${root} (${counter})`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
    counter += 1;
  }
  return `${root} (${Date.now()})`;
}

export function computeMediaUsage(state: HotelCMSState, mediaId: string): string[] {
  const usages: string[] = [];
  if (state.hero.mediaId === mediaId) usages.push('Hero Banner (Trang chủ)');
  if (state.about.mediaId === mediaId) usages.push('Giới thiệu (Ảnh chính)');
  if (state.about.secondaryMediaId === mediaId) usages.push('Giới thiệu (Ảnh phụ)');
  if (state.quoteBanner.mediaId === mediaId) usages.push('Banner Vịnh Hạ Long');
  if (state.aboutPage.heroMediaId === mediaId) usages.push('Hero (Trang Về chúng tôi)');
  if (state.aboutPage.branchesSideMediaId === mediaId) usages.push('Ảnh 08 Cơ sở');
  if (state.aboutPage.bookingMediaId === mediaId) usages.push('Banner Đặt phòng (Về chúng tôi)');
  state.aboutPage.photoStrip.forEach((p) => {
    if (p.mediaId === mediaId) usages.push(`Ảnh Về chúng tôi: ${p.label}`);
  });
  state.aboutPage.differentiators.forEach((d) => {
    if (d.customIconMediaId === mediaId) usages.push(`Icon Điểm khác biệt: ${d.title}`);
  });
  state.rooms.forEach((room) => {
    if (room.coverMediaId === mediaId) usages.push(`Ảnh bìa: ${room.name}`);
    else if (room.galleryMediaIds.includes(mediaId)) usages.push(`Bộ sưu tập: ${room.name}`);
    if (room.seo?.ogImageMediaId === mediaId) usages.push(`Ảnh SEO (OG): ${room.name}`);
  });
  state.services.forEach((srv) => {
    if (srv.mediaId === mediaId) usages.push(`Dịch vụ: ${srv.title}`);
  });
  state.gallery.forEach((gal) => {
    if (gal.mediaId === mediaId || gal.galleryMediaIds?.includes(mediaId)) {
      usages.push(`Thư viện ảnh: ${gal.caption}`);
    }
  });
  state.newsArticles.forEach((art) => {
    if (art.mediaId === mediaId) usages.push(`Tin tức: ${art.title.slice(0, 28)}`);
    if (art.seo?.ogImageMediaId === mediaId) {
      usages.push(`Ảnh SEO (OG) tin tức: ${art.title.slice(0, 24)}`);
    }
  });
  if (state.settings.pageSeo) {
    Object.entries(state.settings.pageSeo).forEach(([pageKey, seoCfg]) => {
      if (seoCfg && seoCfg.ogImageMediaId === mediaId) {
        usages.push(`Ảnh SEO (OG) trang (${pageKey})`);
      }
    });
  }
  if (state.settings.backgrounds) {
    Object.entries(state.settings.backgrounds).forEach(([zoneKey, cfg]) => {
      if (cfg && cfg.mode === 'image' && cfg.imageMediaId === mediaId) {
        usages.push(`Hình nền khu vực (${zoneKey})`);
      }
    });
  }
  return usages;
}

export type MediaQualityPreset = 'original' | 'hero_uhd' | 'hd_gallery' | 'web_light';

export interface MediaQualityPresetConfig {
  id: MediaQualityPreset;
  label: string;
  shortLabel: string;
  description: string;
  maxDimension: number | null;
  quality: number;
}

export const MEDIA_QUALITY_PRESETS: MediaQualityPresetConfig[] = [
  {
    id: 'original',
    label: 'Nguyên gốc (100%)',
    shortLabel: 'Gốc 100%',
    description: 'Giữ nguyên 100% kích thước pixel, định dạng và độ nét gốc của ảnh tải lên.',
    maxDimension: null,
    quality: 1,
  },
  {
    id: 'hero_uhd',
    label: 'Banner Hero siêu nét (2K · 94%)',
    shortLabel: 'Hero 2K · 94%',
    description: 'Tối đa 2560px, chất lượng 94% — sắc nét cho banner toàn màn hình & Retina.',
    maxDimension: 2560,
    quality: 0.94,
  },
  {
    id: 'hd_gallery',
    label: 'Phòng & Thư viện (Full HD · 90%)',
    shortLabel: 'Full HD · 90%',
    description: 'Tối đa 1920px, chất lượng 90% — cân bằng độ nét cao và tốc độ tải trang.',
    maxDimension: 1920,
    quality: 0.9,
  },
  {
    id: 'web_light',
    label: 'Tối ưu Web nhẹ (1400px · 84%)',
    shortLabel: 'Web nhẹ · 84%',
    description: 'Tối đa 1400px, chất lượng 84% — gọn nhẹ cho ảnh tin tức, thẻ nhỏ.',
    maxDimension: 1400,
    quality: 0.84,
  },
];

export function formatFileSizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu hình ảnh.'));
    reader.readAsDataURL(blob);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    el.src = src;
  });
}

export interface PreparedImageResult {
  blob: Blob;
  width: number;
  height: number;
  sizeLabel: string;
  preset: MediaQualityPreset;
}

export async function prepareImageForUpload(
  file: File,
  preset: MediaQualityPreset = 'original'
): Promise<PreparedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const origW = img.naturalWidth || 1200;
    const origH = img.naturalHeight || 900;

    // Default: keep exact original file bytes, dimensions, format, and 100% quality
    if (preset === 'original') {
      return {
        blob: file,
        width: origW,
        height: origH,
        sizeLabel: `${formatFileSizeLabel(file.size)} · Gốc`,
        preset,
      };
    }

    const config =
      MEDIA_QUALITY_PRESETS.find((p) => p.id === preset) ?? MEDIA_QUALITY_PRESETS[1];
    const maxDim = config.maxDimension ?? 2560;

    let targetW = origW;
    let targetH = origH;
    // Never upscale smaller images, never crop (strictly preserve original aspect ratio)
    if (targetW > maxDim || targetH > maxDim) {
      if (targetW >= targetH) {
        targetH = Math.round((targetH * maxDim) / targetW);
        targetW = maxDim;
      } else {
        targetW = Math.round((targetW * maxDim) / targetH);
        targetH = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP for PNG/WebP sources (keeps transparency + crisp edges), JPEG for photos
    const preferWebp = file.type === 'image/png' || file.type === 'image/webp';
    const outMime = preferWebp ? 'image/webp' : 'image/jpeg';

    const encodedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outMime, config.quality)
    );
    const finalBlob =
      encodedBlob ??
      (await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', config.quality)
      )) ??
      file;

    // If re-encoded blob ended up larger than the untouched original at same dimensions, keep original
    if (targetW === origW && targetH === origH && finalBlob.size >= file.size) {
      return {
        blob: file,
        width: origW,
        height: origH,
        sizeLabel: `${formatFileSizeLabel(file.size)} · Gốc`,
        preset: 'original',
      };
    }

    return {
      blob: finalBlob,
      width: targetW,
      height: targetH,
      sizeLabel: `${formatFileSizeLabel(finalBlob.size)} · ${config.shortLabel}`,
      preset,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function createOptimizedCopyFromUrl(
  imageUrl: string,
  preset: Exclude<MediaQualityPreset, 'original'>
): Promise<PreparedImageResult> {
  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error('Không thể tải ảnh nguồn để tạo bản tối ưu chất lượng.');
  }
  const sourceBlob = await res.blob();
  const ext = sourceBlob.type.includes('png')
    ? 'png'
    : sourceBlob.type.includes('webp')
      ? 'webp'
      : 'jpg';
  const tempFile = new File([sourceBlob], `image.${ext}`, {
    type: sourceBlob.type || 'image/jpeg',
  });
  return prepareImageForUpload(tempFile, preset);
}

export async function compressImageFile(
  file: File,
  preset: MediaQualityPreset = 'original'
): Promise<{ dataUrl: string; width: number; height: number; sizeLabel: string }> {
  const prepared = await prepareImageForUpload(file, preset);
  const dataUrl = await blobToDataUrl(prepared.blob);
  return {
    dataUrl,
    width: prepared.width,
    height: prepared.height,
    sizeLabel: prepared.sizeLabel,
  };
}

