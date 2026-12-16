import { useEffect, useMemo, useState } from 'react';
import type {
  PaginationListConfig,
  PaginationListKey,
  PaginationMode,
  PaginationSettings,
  SiteSettings,
} from '../types/cms';
import { getEffectiveThemeColors, sanitizeHexColor } from './backgroundStyle';

export interface PaginationListMeta {
  key: PaginationListKey;
  label: string;
  pathLabel: string;
  defaultMode: PaginationMode;
  defaultPerPage: number;
}

export const PAGINATION_LIST_META: PaginationListMeta[] = [
  {
    key: 'rooms',
    label: 'Danh sách Hạng phòng',
    pathLabel: '/phong',
    defaultMode: 'pagination',
    defaultPerPage: 6,
  },
  {
    key: 'gallery',
    label: 'Thư viện Hình ảnh',
    pathLabel: '/thu-vien',
    defaultMode: 'load_more',
    defaultPerPage: 8,
  },
  {
    key: 'news',
    label: 'Danh sách Tin tức',
    pathLabel: '/tin-tuc',
    defaultMode: 'pagination',
    defaultPerPage: 6,
  },
  {
    key: 'testimonials',
    label: 'Cảm nhận khách lưu trú',
    pathLabel: '/tin-tuc',
    defaultMode: 'load_more',
    defaultPerPage: 4,
  },
];

export const DEFAULT_PAGINATION_SETTINGS: PaginationSettings = {
  prevText: 'Trước',
  nextText: 'Sau',
  loadMoreText: 'Xem thêm',
  collapseText: 'Thu gọn',
  summaryTemplate: 'Hiển thị {shown} / {total}',
  showSummary: true,
  lists: {
    rooms: { mode: 'pagination', perPage: 6 },
    gallery: { mode: 'load_more', perPage: 8 },
    news: { mode: 'pagination', perPage: 6 },
    testimonials: { mode: 'load_more', perPage: 4 },
  },
};

export function getNormalizedPaginationSettings(settings: SiteSettings): PaginationSettings {
  const saved = settings.pagination;
  const lists: Partial<Record<PaginationListKey, PaginationListConfig>> = {};
  for (const meta of PAGINATION_LIST_META) {
    const raw = saved?.lists?.[meta.key];
    const mode: PaginationMode =
      raw?.mode === 'none' || raw?.mode === 'pagination' || raw?.mode === 'load_more'
        ? raw.mode
        : meta.defaultMode;
    const perPage =
      typeof raw?.perPage === 'number' && Number.isFinite(raw.perPage)
        ? Math.max(1, Math.min(100, Math.round(raw.perPage)))
        : meta.defaultPerPage;
    lists[meta.key] = {
      ...raw,
      mode,
      perPage,
    };
  }
  return {
    prevText:
      typeof saved?.prevText === 'string' && saved.prevText.trim()
        ? saved.prevText
        : DEFAULT_PAGINATION_SETTINGS.prevText,
    nextText:
      typeof saved?.nextText === 'string' && saved.nextText.trim()
        ? saved.nextText
        : DEFAULT_PAGINATION_SETTINGS.nextText,
    loadMoreText:
      typeof saved?.loadMoreText === 'string' && saved.loadMoreText.trim()
        ? saved.loadMoreText
        : DEFAULT_PAGINATION_SETTINGS.loadMoreText,
    collapseText:
      typeof saved?.collapseText === 'string'
        ? saved.collapseText
        : DEFAULT_PAGINATION_SETTINGS.collapseText,
    summaryTemplate:
      typeof saved?.summaryTemplate === 'string'
        ? saved.summaryTemplate
        : DEFAULT_PAGINATION_SETTINGS.summaryTemplate,
    showSummary:
      typeof saved?.showSummary === 'boolean'
        ? saved.showSummary
        : DEFAULT_PAGINATION_SETTINGS.showSummary,
    buttonBgColor: saved?.buttonBgColor || '',
    buttonTextColor: saved?.buttonTextColor || '',
    buttonBorderColor: saved?.buttonBorderColor || '',
    activeBgColor: saved?.activeBgColor || '',
    activeTextColor: saved?.activeTextColor || '',
    lists,
  };
}

export interface ResolvedListPaginationConfig {
  mode: PaginationMode;
  perPage: number;
  prevText: string;
  nextText: string;
  loadMoreText: string;
  collapseText: string;
  summaryTemplate: string;
  showSummary: boolean;
  colors: {
    buttonBg: string;
    buttonText: string;
    buttonBorder: string;
    activeBg: string;
    activeText: string;
    summaryText: string;
  };
}

export function resolveListPaginationConfig(
  settings: SiteSettings,
  listKey: PaginationListKey,
  tone: 'onLight' | 'onDark' = 'onLight'
): ResolvedListPaginationConfig {
  const theme = getEffectiveThemeColors(settings);
  const normalized = getNormalizedPaginationSettings(settings);
  const meta = PAGINATION_LIST_META.find((m) => m.key === listKey) ?? PAGINATION_LIST_META[0];
  const listCfg = normalized.lists[listKey];

  const defaultButtonBg = tone === 'onDark' ? '#FFFFFF' : '#FAF6EE';
  const defaultButtonText = '#4A2E14';
  const defaultButtonBorder = tone === 'onDark' ? '#FFFFFF' : '#C6AF8E';
  const defaultActiveBg = tone === 'onDark' ? '#4A2E14' : theme.primaryHex;
  const defaultActiveText = '#FFFFFF';
  const summaryText = tone === 'onDark' ? 'rgba(255, 255, 255, 0.9)' : '#6E5640';

  const pickColor = (listVal?: string, globalVal?: string, fallback = '#4A2E14') => {
    const candidate = listVal?.trim() || globalVal?.trim();
    return candidate ? sanitizeHexColor(candidate, fallback) : fallback;
  };

  return {
    mode: listCfg?.mode ?? meta.defaultMode,
    perPage: listCfg?.perPage ?? meta.defaultPerPage,
    prevText: listCfg?.prevText?.trim() || normalized.prevText,
    nextText: listCfg?.nextText?.trim() || normalized.nextText,
    loadMoreText: listCfg?.loadMoreText?.trim() || normalized.loadMoreText,
    collapseText:
      typeof listCfg?.collapseText === 'string' && listCfg.collapseText.trim() !== ''
        ? listCfg.collapseText
        : normalized.collapseText,
    summaryTemplate: normalized.summaryTemplate,
    showSummary: normalized.showSummary,
    colors: {
      buttonBg: pickColor(listCfg?.buttonBgColor, normalized.buttonBgColor, defaultButtonBg),
      buttonText: pickColor(listCfg?.buttonTextColor, normalized.buttonTextColor, defaultButtonText),
      buttonBorder: pickColor(
        listCfg?.buttonBorderColor,
        normalized.buttonBorderColor,
        defaultButtonBorder
      ),
      activeBg: pickColor(listCfg?.activeBgColor, normalized.activeBgColor, defaultActiveBg),
      activeText: pickColor(listCfg?.activeTextColor, normalized.activeTextColor, defaultActiveText),
      summaryText,
    },
  };
}

export function formatPaginationText(
  template: string,
  vars: { shown: number; total: number; page: number; totalPages: number; remaining: number }
): string {
  return template
    .replace(/\{shown\}/g, String(vars.shown))
    .replace(/\{total\}/g, String(vars.total))
    .replace(/\{page\}/g, String(vars.page))
    .replace(/\{totalPages\}/g, String(vars.totalPages))
    .replace(/\{remaining\}/g, String(vars.remaining));
}

export function buildPaginationRange(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export function useListPagination<T>(
  items: T[],
  settings: SiteSettings,
  listKey: PaginationListKey,
  options?: {
    tone?: 'onLight' | 'onDark';
    resetKey?: string | number;
    scrollTargetRef?: { current: HTMLElement | null };
  }
) {
  const tone = options?.tone ?? 'onLight';
  const config = useMemo(
    () => resolveListPaginationConfig(settings, listKey, tone),
    [settings, listKey, tone]
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [loadedCount, setLoadedCount] = useState(config.perPage);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / config.perPage));

  // Reset pagination whenever filter key, mode, or perPage changes
  useEffect(() => {
    setCurrentPage(1);
    setLoadedCount(config.perPage);
  }, [options?.resetKey, config.mode, config.perPage]);

  // Clamp page if items shrink
  const safePage = Math.min(currentPage, totalPages);
  const safeLoadedCount = Math.min(totalItems, Math.max(config.perPage, loadedCount));

  const visibleItems = useMemo(() => {
    if (config.mode === 'none') return items;
    if (config.mode === 'load_more') {
      return items.slice(0, safeLoadedCount);
    }
    const startIdx = (safePage - 1) * config.perPage;
    return items.slice(startIdx, startIdx + config.perPage);
  }, [items, config.mode, config.perPage, safePage, safeLoadedCount]);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    if (options?.scrollTargetRef?.current) {
      const top =
        options.scrollTargetRef.current.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const handleLoadMore = () => {
    setLoadedCount((prev) => Math.min(totalItems, prev + config.perPage));
  };

  const handleCollapse = () => {
    setLoadedCount(config.perPage);
    if (options?.scrollTargetRef?.current) {
      const top =
        options.scrollTargetRef.current.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  return {
    visibleItems,
    paginationProps: {
      config,
      totalItems,
      shownCount: visibleItems.length,
      currentPage: safePage,
      totalPages,
      onPageChange: handlePageChange,
      onLoadMore: handleLoadMore,
      onCollapse: handleCollapse,
    },
  };
}
