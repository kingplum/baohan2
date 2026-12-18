import type { HotelCMSState, MediaItem, PageSeoConfig, SitePageId } from '../types/cms';
import { findArticleByParam, getArticleSlug } from './slug.ts';

export interface SeoPageMeta {
  key: SitePageId;
  label: string;
  path: string;
}

export const SEO_PAGE_LIST: SeoPageMeta[] = [
  { key: 'home', label: 'Trang chủ', path: '/' },
  { key: 'rooms', label: 'Hạng phòng', path: '/phong' },
  { key: 'gallery', label: 'Thư viện ảnh', path: '/thu-vien' },
  { key: 'news', label: 'Tin tức & Đánh giá', path: '/tin-tuc' },
  { key: 'about', label: 'Về chúng tôi', path: '/ve-chung-toi' },
];

export const DEFAULT_PAGE_SEO: Record<SitePageId, PageSeoConfig> = {
  home: {
    title: 'Bảo Hân Hotel Hạ Long — Khách sạn bên Vịnh Di sản',
    description:
      'Bảo Hân Hotel Hạ Long gồm 63 phòng nghỉ ấm cúng, nhà hàng đặc sản và hội nghị 120 chỗ gần biển Bãi Cháy. Đặt phòng trực tiếp giá tốt nhất.',
  },
  rooms: {
    title: 'Hạng phòng nghỉ · Bảo Hân Hotel Hạ Long',
    description:
      'Khám phá các hạng phòng Deluxe, Premier và Suite hiện đại tại Bảo Hân Hotel Hạ Long với tầm nhìn đẹp, buffet sáng hằng ngày và lễ tân 24/24.',
  },
  gallery: {
    title: 'Thư viện hình ảnh · Bảo Hân Hotel Hạ Long',
    description:
      'Chiêm ngưỡng không gian phòng nghỉ, nhà hàng, hội nghị và những khoảnh khắc đáng nhớ của du khách tại Bảo Hân Hotel Hạ Long.',
  },
  news: {
    title: 'Tin tức & Trải nghiệm · Bảo Hân Hotel Hạ Long',
    description:
      'Cẩm nang du lịch Vịnh Hạ Long, ưu đãi nghỉ dưỡng mới nhất và đánh giá thực tế từ khách lưu trú tại hệ thống Bảo Hân Hotel.',
  },
  about: {
    title: 'Về chúng tôi · Hệ thống Bảo Hân Hotel Hạ Long',
    description:
      'Tìm hiểu tầm nhìn, sứ mệnh và hệ thống 08 cơ sở khách sạn Bảo Hân tọa lạc tại trung tâm Bãi Cháy, TP. Hạ Long, Quảng Ninh.',
  },
};

export interface ResolvedSeoMeta {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogType: 'website' | 'article';
  siteName: string;
  canonicalUrl: string;
}

function resolveMediaUrl(
  mediaLibrary: MediaItem[],
  mediaId?: string,
  fallbackUrl?: string
): string {
  if (mediaId) {
    const found = mediaLibrary.find((m) => m.id === mediaId);
    if (found?.url) return found.url;
  }
  return (fallbackUrl || '').trim();
}

function toAbsoluteImageUrl(rawUrl: string, origin?: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:')) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && origin) {
    return `${origin.replace(/\/+$/, '')}${trimmed}`;
  }
  return trimmed;
}

export function getPageSeoWithDefaults(
  cms: HotelCMSState,
  page: SitePageId
): PageSeoConfig {
  const base = DEFAULT_PAGE_SEO[page];
  const saved = cms.settings.pageSeo?.[page];
  return {
    title: saved?.title?.trim() ? saved.title : base.title,
    description: saved?.description?.trim() ? saved.description : base.description,
    ogTitle: saved?.ogTitle || '',
    ogDescription: saved?.ogDescription || '',
    ogImageMediaId: saved?.ogImageMediaId || '',
    ogImageUrl: saved?.ogImageUrl || '',
  };
}

export function resolveSeoForPath(
  cms: HotelCMSState,
  rawPathname: string,
  origin?: string
): ResolvedSeoMeta {
  const cleanOrigin = (origin || '').replace(/\/+$/, '');
  const cleanPath = (rawPathname || '/').split('?')[0].split('#')[0] || '/';
  const normalizedPath = cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '');
  const parts = normalizedPath.split('/').filter(Boolean);
  const head = parts[0] || '';
  let rawSubId: string | undefined;
  if (parts[1]) {
    try {
      rawSubId = decodeURIComponent(parts[1]);
    } catch {
      rawSubId = parts[1];
    }
  }

  const siteName = cms.settings.brandName?.trim() || 'Bảo Hân Hotel';
  const defaultHeroImage = resolveMediaUrl(cms.mediaLibrary, cms.hero.mediaId);
  const canonicalUrl = cleanOrigin ? `${cleanOrigin}${normalizedPath}` : normalizedPath;

  if (head === 'admin') {
    const title = `Quản trị CMS · ${siteName}`;
    const description = `Hệ thống quản trị nội dung và đặt phòng trực tiếp của ${siteName}.`;
    return {
      title,
      description,
      ogTitle: title,
      ogDescription: description,
      ogImage: toAbsoluteImageUrl(defaultHeroImage, cleanOrigin),
      ogType: 'website',
      siteName,
      canonicalUrl,
    };
  }

  // Room Detail page: /phong/:roomId
  if (head === 'phong' && rawSubId) {
    const room = cms.rooms.find((r) => r.id === rawSubId);
    if (room) {
      const defaultTitle = `${room.name} · ${siteName}`;
      const defaultDesc =
        room.description?.trim().slice(0, 160) ||
        `${room.name} (${room.areaSqm}m², ${room.shortSpec}) tại ${siteName}.`;
      const title = room.seo?.title?.trim() || defaultTitle;
      const description = room.seo?.description?.trim() || defaultDesc;
      const ogTitle = room.seo?.ogTitle?.trim() || title;
      const ogDescription = room.seo?.ogDescription?.trim() || description;
      const rawImage =
        resolveMediaUrl(cms.mediaLibrary, room.seo?.ogImageMediaId, room.seo?.ogImageUrl) ||
        resolveMediaUrl(cms.mediaLibrary, room.coverMediaId) ||
        defaultHeroImage;
      return {
        title,
        description,
        ogTitle,
        ogDescription,
        ogImage: toAbsoluteImageUrl(rawImage, cleanOrigin),
        ogType: 'website',
        siteName,
        canonicalUrl,
      };
    }
  }

  // News Detail page: /tin-tuc/:articleSlug (also matches legacy /tin-tuc/:articleId)
  if (head === 'tin-tuc' && rawSubId) {
    const article = findArticleByParam(cms.newsArticles, rawSubId);
    if (article) {
      const canonicalSlug = getArticleSlug(article);
      const articleCanonicalPath = `/tin-tuc/${encodeURIComponent(canonicalSlug)}`;
      const articleCanonicalUrl = cleanOrigin
        ? `${cleanOrigin}${articleCanonicalPath}`
        : articleCanonicalPath;
      const defaultTitle = `${article.title} · ${siteName}`;
      const defaultDesc =
        article.excerpt?.trim().slice(0, 160) ||
        `${article.title} — Tin tức & trải nghiệm tại ${siteName}.`;
      const title = article.seo?.title?.trim() || defaultTitle;
      const description = article.seo?.description?.trim() || defaultDesc;
      const ogTitle = article.seo?.ogTitle?.trim() || title;
      const ogDescription = article.seo?.ogDescription?.trim() || description;
      const rawImage =
        resolveMediaUrl(cms.mediaLibrary, article.seo?.ogImageMediaId, article.seo?.ogImageUrl) ||
        resolveMediaUrl(cms.mediaLibrary, article.mediaId) ||
        defaultHeroImage;
      return {
        title,
        description,
        ogTitle,
        ogDescription,
        ogImage: toAbsoluteImageUrl(rawImage, cleanOrigin),
        ogType: 'article',
        siteName,
        canonicalUrl: articleCanonicalUrl,
      };
    }
  }

  let pageKey: SitePageId = 'home';
  if (head === 'phong') pageKey = 'rooms';
  else if (head === 'thu-vien') pageKey = 'gallery';
  else if (head === 'tin-tuc') pageKey = 'news';
  else if (head === 've-chung-toi' || head === 'gioi-thieu') pageKey = 'about';

  const cfg = getPageSeoWithDefaults(cms, pageKey);
  const title = cfg.title.trim() || DEFAULT_PAGE_SEO[pageKey].title;
  const description = cfg.description.trim() || DEFAULT_PAGE_SEO[pageKey].description;
  const ogTitle = cfg.ogTitle?.trim() || title;
  const ogDescription = cfg.ogDescription?.trim() || description;

  const fallbackPageMediaId =
    pageKey === 'about'
      ? cms.aboutPage.heroMediaId
      : pageKey === 'rooms'
        ? cms.rooms[0]?.coverMediaId
        : pageKey === 'gallery'
          ? cms.gallery[0]?.mediaId
          : pageKey === 'news'
            ? cms.newsArticles[0]?.mediaId
            : cms.hero.mediaId;

  const rawImage =
    resolveMediaUrl(cms.mediaLibrary, cfg.ogImageMediaId, cfg.ogImageUrl) ||
    resolveMediaUrl(cms.mediaLibrary, fallbackPageMediaId) ||
    defaultHeroImage;

  return {
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage: toAbsoluteImageUrl(rawImage, cleanOrigin),
    ogType: 'website',
    siteName,
    canonicalUrl,
  };
}

export function buildHotelJsonLd(cms: HotelCMSState, origin?: string): Record<string, unknown> {
  const cleanOrigin = (origin || '').replace(/\/+$/, '');
  const homeSeo = getPageSeoWithDefaults(cms, 'home');
  const heroUrl = toAbsoluteImageUrl(
    resolveMediaUrl(cms.mediaLibrary, homeSeo.ogImageMediaId || cms.hero.mediaId, homeSeo.ogImageUrl),
    cleanOrigin
  );
  return {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: cms.settings.brandName || 'Bảo Hân Hotel Hạ Long',
    description: homeSeo.description,
    url: cleanOrigin || undefined,
    image: heroUrl || undefined,
    telephone: cms.contact.phone || undefined,
    email: cms.contact.email || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: cms.contact.address || cms.contact.addressShort,
      addressLocality: 'Hạ Long',
      addressRegion: 'Quảng Ninh',
      addressCountry: 'VN',
    },
  };
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function injectSeoIntoHtml(
  html: string,
  seo: ResolvedSeoMeta,
  robotsValue: string,
  jsonLd?: Record<string, unknown>
): string {
  let out = html;

  const upsertHeadTag = (pattern: RegExp, tagHtml: string) => {
    if (pattern.test(out)) {
      out = out.replace(pattern, tagHtml);
    } else {
      out = out.replace('</head>', `    ${tagHtml}\n  </head>`);
    }
  };

  upsertHeadTag(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlText(seo.title)}</title>`);
  upsertHeadTag(
    /<meta\s+name="description"[\s\S]*?>/i,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`
  );
  upsertHeadTag(
    /<meta\s+name="robots"[\s\S]*?>/i,
    `<meta name="robots" content="${escapeHtmlAttr(robotsValue)}" />`
  );
  upsertHeadTag(
    /<meta\s+property="og:type"[\s\S]*?>/i,
    `<meta property="og:type" content="${escapeHtmlAttr(seo.ogType)}" />`
  );
  upsertHeadTag(
    /<meta\s+property="og:site_name"[\s\S]*?>/i,
    `<meta property="og:site_name" content="${escapeHtmlAttr(seo.siteName)}" />`
  );
  upsertHeadTag(
    /<meta\s+property="og:title"[\s\S]*?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.ogTitle)}" />`
  );
  upsertHeadTag(
    /<meta\s+property="og:description"[\s\S]*?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.ogDescription)}" />`
  );
  if (seo.canonicalUrl.startsWith('http://') || seo.canonicalUrl.startsWith('https://')) {
    upsertHeadTag(
      /<meta\s+property="og:url"[\s\S]*?>/i,
      `<meta property="og:url" content="${escapeHtmlAttr(seo.canonicalUrl)}" />`
    );
    upsertHeadTag(
      /<link\s+rel="canonical"[\s\S]*?>/i,
      `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`
    );
  }
  if (seo.ogImage) {
    upsertHeadTag(
      /<meta\s+property="og:image"[\s\S]*?>/i,
      `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`
    );
    upsertHeadTag(
      /<meta\s+name="twitter:image"[\s\S]*?>/i,
      `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`
    );
  }
  upsertHeadTag(
    /<meta\s+name="twitter:card"[\s\S]*?>/i,
    `<meta name="twitter:card" content="summary_large_image" />`
  );
  upsertHeadTag(
    /<meta\s+name="twitter:title"[\s\S]*?>/i,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.ogTitle)}" />`
  );
  upsertHeadTag(
    /<meta\s+name="twitter:description"[\s\S]*?>/i,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.ogDescription)}" />`
  );

  if (jsonLd) {
    const safeJson = JSON.stringify(jsonLd).replace(/</g, '\\u003c');
    upsertHeadTag(
      /<script\s+id="hotel-seo-jsonld"[\s\S]*?<\/script>/i,
      `<script id="hotel-seo-jsonld" type="application/ld+json">${safeJson}</script>`
    );
  }

  return out;
}
