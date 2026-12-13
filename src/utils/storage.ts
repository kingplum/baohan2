import { DEFAULT_CMS_DATA } from '../data/defaultCmsData';
import { HotelCMSState, MediaItem } from '../types/cms';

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
      newsArticles:
        Array.isArray(parsed.newsArticles) && parsed.newsArticles.length > 0
          ? parsed.newsArticles
          : DEFAULT_CMS_DATA.newsArticles,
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
  state.rooms.forEach((room) => {
    if (room.coverMediaId === mediaId) usages.push(`Ảnh bìa: ${room.name}`);
    else if (room.galleryMediaIds.includes(mediaId)) usages.push(`Bộ sưu tập: ${room.name}`);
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
  });
  return usages;
}

export async function compressImageFile(
  file: File,
  maxDimension = 1400,
  quality = 0.82
): Promise<{ dataUrl: string; width: number; height: number; sizeLabel: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
      el.src = objectUrl;
    });

    let targetW = img.naturalWidth || 1200;
    let targetH = img.naturalHeight || 900;
    if (targetW > maxDimension || targetH > maxDimension) {
      if (targetW >= targetH) {
        targetH = Math.round((targetH * maxDimension) / targetW);
        targetW = maxDimension;
      } else {
        targetW = Math.round((targetW * maxDimension) / targetH);
        targetH = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const approxBytes = Math.round((dataUrl.length * 3) / 4);
    const sizeLabel =
      approxBytes >= 1024 * 1024
        ? `${(approxBytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(approxBytes / 1024))} KB`;

    return { dataUrl, width: targetW, height: targetH, sizeLabel };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
