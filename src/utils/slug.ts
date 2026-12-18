import type { NewsArticle } from '../types/cms';

const MAX_SLUG_LENGTH = 96;

/**
 * Convert Vietnamese (and general Unicode) text into a clean, lowercase,
 * hyphen-separated URL slug safe for browser URLs, SEO, and Express routes.
 */
export function slugifyVietnamese(input: string, maxLength = MAX_SLUG_LENGTH): string {
  const cleaned = String(input || '')
    .trim()
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;

  const sliced = cleaned.slice(0, maxLength);
  const lastDash = sliced.lastIndexOf('-');
  const trimmed = lastDash >= Math.floor(maxLength * 0.6) ? sliced.slice(0, lastDash) : sliced;
  return trimmed.replace(/-+$/g, '');
}

/**
 * Produce a guaranteed unique, non-empty URL slug against an existing set of slugs.
 * Preserves trailing numbers that belong to the title (e.g. "bao-han-10" -> "bao-han-10-2").
 */
export function makeUniqueSlug(
  desired: string,
  existingSlugs: Iterable<string>,
  fallbackBase = 'bai-viet'
): string {
  const base =
    slugifyVietnamese(desired) || slugifyVietnamese(fallbackBase) || 'bai-viet';

  const taken = new Set<string>();
  for (const s of existingSlugs) {
    if (typeof s === 'string' && s.trim()) {
      taken.add(s.trim().toLowerCase());
    }
  }

  if (!taken.has(base)) {
    return base;
  }

  for (let counter = 2; counter < 10000; counter += 1) {
    const suffix = `-${counter}`;
    const maxBaseLen = Math.max(12, MAX_SLUG_LENGTH - suffix.length);
    const trimmedBase =
      base.length > maxBaseLen ? base.slice(0, maxBaseLen).replace(/-+$/g, '') : base;
    const candidate = `${trimmedBase}${suffix}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }

  return `${base.slice(0, 72).replace(/-+$/g, '')}-${Date.now()}`;
}

export function getArticleSlug(article: Pick<NewsArticle, 'id' | 'title' | 'slug'>): string {
  const saved = typeof article.slug === 'string' ? slugifyVietnamese(article.slug) : '';
  if (saved) return saved;
  return slugifyVietnamese(article.title) || slugifyVietnamese(article.id) || 'bai-viet';
}

function isLegacyIdSlug(rawSlug: string, articleId: string): boolean {
  if (!rawSlug) return true;
  if (rawSlug === articleId) return true;
  return /^news-\d+$/i.test(rawSlug);
}

/**
 * Normalize a list of news articles so every article has a clean, valid,
 * non-duplicate slug derived from its title (automatically migrating existing
 * articles that lack a slug or used a legacy `news-*` ID).
 */
export function normalizeNewsArticles(articles: NewsArticle[]): NewsArticle[] {
  const taken = new Set<string>();
  return articles.map((article) => {
    const rawSlug = typeof article.slug === 'string' ? article.slug.trim() : '';
    const useCustom = Boolean(article.slugCustom) && Boolean(slugifyVietnamese(rawSlug));
    const candidateSource = useCustom
      ? rawSlug
      : !isLegacyIdSlug(rawSlug, article.id) && slugifyVietnamese(rawSlug)
        ? rawSlug
        : article.title;

    const uniqueSlug = makeUniqueSlug(candidateSource, taken, article.id || 'bai-viet');
    taken.add(uniqueSlug.toLowerCase());

    return {
      ...article,
      slug: uniqueSlug,
      ...(article.slugCustom ? { slugCustom: true } : {}),
    };
  });
}

/**
 * Update an article's title and immediately recompute its unique slug
 * (unless the admin has manually locked a custom slug).
 */
export function updateArticleTitleWithSlug(
  articles: NewsArticle[],
  articleId: string,
  newTitle: string
): NewsArticle[] {
  const otherSlugs = articles
    .filter((a) => a.id !== articleId)
    .map((a) => getArticleSlug(a));

  return articles.map((item) => {
    if (item.id !== articleId) return item;
    if (item.slugCustom && item.slug?.trim()) {
      return { ...item, title: newTitle };
    }
    const nextSlug = makeUniqueSlug(newTitle, otherSlugs, 'bai-viet');
    return {
      ...item,
      title: newTitle,
      slug: nextSlug,
      slugCustom: false,
    };
  });
}

/**
 * Apply a manually entered custom slug, sanitizing and deduplicating it immediately.
 * If cleared to empty, automatically re-syncs from the article title.
 */
export function updateArticleCustomSlug(
  articles: NewsArticle[],
  articleId: string,
  rawCustomSlug: string
): NewsArticle[] {
  const otherSlugs = articles
    .filter((a) => a.id !== articleId)
    .map((a) => getArticleSlug(a));

  return articles.map((item) => {
    if (item.id !== articleId) return item;
    const sanitized = slugifyVietnamese(rawCustomSlug);
    if (!sanitized) {
      const autoSlug = makeUniqueSlug(item.title, otherSlugs, 'bai-viet');
      return {
        ...item,
        slug: autoSlug,
        slugCustom: false,
      };
    }
    const uniqueSlug = makeUniqueSlug(sanitized, otherSlugs, 'bai-viet');
    const titleSlug = makeUniqueSlug(item.title, otherSlugs, 'bai-viet');
    return {
      ...item,
      slug: uniqueSlug,
      slugCustom: uniqueSlug !== titleSlug,
    };
  });
}

/**
 * Force-sync an article's slug back to its current title (deduplicated).
 */
export function syncArticleSlugFromTitle(
  articles: NewsArticle[],
  articleId: string
): NewsArticle[] {
  const otherSlugs = articles
    .filter((a) => a.id !== articleId)
    .map((a) => getArticleSlug(a));

  return articles.map((item) => {
    if (item.id !== articleId) return item;
    return {
      ...item,
      slug: makeUniqueSlug(item.title, otherSlugs, 'bai-viet'),
      slugCustom: false,
    };
  });
}

/**
 * Safely find an article by URL param — supports current slug, case-insensitive slug,
 * legacy article ID (e.g. `news-1`), and slugified fallback so old links never 404.
 */
export function findArticleByParam(
  articles: NewsArticle[],
  rawParam?: string
): NewsArticle | undefined {
  if (!rawParam) return undefined;
  let decoded = rawParam;
  try {
    decoded = decodeURIComponent(rawParam);
  } catch {
    decoded = rawParam;
  }
  const trimmed = decoded.trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();

  // 1. Exact slug match
  const byExactSlug = articles.find((a) => getArticleSlug(a) === trimmed);
  if (byExactSlug) return byExactSlug;

  // 2. Case-insensitive slug match
  const byLowerSlug = articles.find((a) => getArticleSlug(a).toLowerCase() === lower);
  if (byLowerSlug) return byLowerSlug;

  // 3. Legacy ID match (e.g. /tin-tuc/news-1)
  const byLegacyId = articles.find((a) => a.id === trimmed);
  if (byLegacyId) return byLegacyId;

  // 4. Normalized slug fallback (handles stray punctuation or diacritics pasted into URL)
  const normalized = slugifyVietnamese(trimmed);
  if (normalized) {
    return articles.find(
      (a) =>
        getArticleSlug(a).toLowerCase() === normalized ||
        slugifyVietnamese(a.title) === normalized
    );
  }

  return undefined;
}
