import { Globe, Image as ImageIcon, RotateCcw, Search, Share2, X } from 'lucide-react';
import { useState } from 'react';
import { HotelCMSState, PageSeoConfig, SitePageId } from '../types/cms';
import { DEFAULT_PAGE_SEO, getPageSeoWithDefaults, SEO_PAGE_LIST } from '../utils/seo';
import { getArticleSlug } from '../utils/slug';
import { resolveMedia } from '../utils/storage';
import { ResilientImage } from './ResilientImage';

interface PageSeoPanelProps {
  cmsState: HotelCMSState;
  onUpdateState: (updater: (prev: HotelCMSState) => HotelCMSState) => void;
  onOpenMediaPicker: (currentMediaId: string, onPicked: (newId: string) => void) => void;
  onNotify: (msg: string) => void;
}

type SeoScope = 'pages' | 'rooms' | 'articles';

function lengthBadgeClass(len: number, min: number, max: number): string {
  if (len === 0) return 'text-neutral-400';
  if (len >= min && len <= max) return 'text-emerald-700 font-medium';
  if (len > max) return 'text-amber-700 font-medium';
  return 'text-neutral-500';
}

export function PageSeoPanel({
  cmsState,
  onUpdateState,
  onOpenMediaPicker,
  onNotify,
}: PageSeoPanelProps) {
  const [scope, setScope] = useState<SeoScope>('pages');
  const [selectedPage, setSelectedPage] = useState<SitePageId>('home');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(cmsState.rooms[0]?.id || '');
  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    cmsState.newsArticles[0]?.id || ''
  );

  const siteName = cmsState.settings.brandName?.trim() || 'Bảo Hân Hotel';
  const activeRoom =
    cmsState.rooms.find((r) => r.id === selectedRoomId) || cmsState.rooms[0];
  const activeArticle =
    cmsState.newsArticles.find((a) => a.id === selectedArticleId) || cmsState.newsArticles[0];

  // Resolve active target metadata, defaults, path, and patcher
  let activePath = '/';
  let currentSeo: Partial<PageSeoConfig> = {};
  let defaultTitle = '';
  let defaultDesc = '';
  let fallbackMediaId = cmsState.hero.mediaId;
  let patchSeo: (patch: Partial<PageSeoConfig>) => void = () => {};
  let resetCurrentSeo: () => void = () => {};

  if (scope === 'pages') {
    const meta = SEO_PAGE_LIST.find((p) => p.key === selectedPage) || SEO_PAGE_LIST[0];
    activePath = meta.path;
    const saved = cmsState.settings.pageSeo?.[selectedPage];
    currentSeo = saved ?? {};
    defaultTitle = DEFAULT_PAGE_SEO[selectedPage].title;
    defaultDesc = DEFAULT_PAGE_SEO[selectedPage].description;
    fallbackMediaId =
      selectedPage === 'about'
        ? cmsState.aboutPage.heroMediaId
        : selectedPage === 'rooms'
          ? cmsState.rooms[0]?.coverMediaId || cmsState.hero.mediaId
          : selectedPage === 'gallery'
            ? cmsState.gallery[0]?.mediaId || cmsState.hero.mediaId
            : selectedPage === 'news'
              ? cmsState.newsArticles[0]?.mediaId || cmsState.hero.mediaId
              : cmsState.hero.mediaId;

    patchSeo = (patch) => {
      onUpdateState((prev) => {
        const existing = getPageSeoWithDefaults(prev, selectedPage);
        return {
          ...prev,
          settings: {
            ...prev.settings,
            pageSeo: {
              ...(prev.settings.pageSeo ?? {}),
              [selectedPage]: {
                ...existing,
                ...patch,
              },
            },
          },
        };
      });
    };

    resetCurrentSeo = () => {
      onUpdateState((prev) => {
        const nextMap = { ...(prev.settings.pageSeo ?? {}) };
        delete nextMap[selectedPage];
        return {
          ...prev,
          settings: {
            ...prev.settings,
            pageSeo: nextMap,
          },
        };
      });
      onNotify(`Đã khôi phục SEO mặc định cho trang ${meta.label}.`);
    };
  } else if (scope === 'rooms' && activeRoom) {
    activePath = `/phong/${activeRoom.id}`;
    currentSeo = activeRoom.seo ?? {};
    defaultTitle = `${activeRoom.name} · ${siteName}`;
    defaultDesc =
      activeRoom.description?.trim().slice(0, 160) ||
      `${activeRoom.name} (${activeRoom.areaSqm}m², ${activeRoom.shortSpec}) tại ${siteName}.`;
    fallbackMediaId = activeRoom.coverMediaId;

    patchSeo = (patch) => {
      onUpdateState((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === activeRoom.id ? { ...r, seo: { ...(r.seo ?? {}), ...patch } } : r
        ),
      }));
    };

    resetCurrentSeo = () => {
      onUpdateState((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) => (r.id === activeRoom.id ? { ...r, seo: undefined } : r)),
      }));
      onNotify(`Đã đặt lại SEO tự động cho phòng ${activeRoom.name}.`);
    };
  } else if (scope === 'articles' && activeArticle) {
    activePath = `/tin-tuc/${getArticleSlug(activeArticle)}`;
    currentSeo = activeArticle.seo ?? {};
    defaultTitle = `${activeArticle.title} · ${siteName}`;
    defaultDesc =
      activeArticle.excerpt?.trim().slice(0, 160) ||
      `${activeArticle.title} — Tin tức & trải nghiệm tại ${siteName}.`;
    fallbackMediaId = activeArticle.mediaId;

    patchSeo = (patch) => {
      onUpdateState((prev) => ({
        ...prev,
        newsArticles: prev.newsArticles.map((a) =>
          a.id === activeArticle.id ? { ...a, seo: { ...(a.seo ?? {}), ...patch } } : a
        ),
      }));
    };

    resetCurrentSeo = () => {
      onUpdateState((prev) => ({
        ...prev,
        newsArticles: prev.newsArticles.map((a) =>
          a.id === activeArticle.id ? { ...a, seo: undefined } : a
        ),
      }));
      onNotify('Đã đặt lại SEO tự động cho bài viết này.');
    };
  }

  const effectiveTitle = currentSeo.title?.trim() || defaultTitle;
  const effectiveDesc = currentSeo.description?.trim() || defaultDesc;
  const effectiveOgTitle = currentSeo.ogTitle?.trim() || effectiveTitle;
  const effectiveOgDesc = currentSeo.ogDescription?.trim() || effectiveDesc;
  const ogMedia = currentSeo.ogImageMediaId
    ? resolveMedia(cmsState.mediaLibrary, currentSeo.ogImageMediaId)
    : undefined;
  const fallbackMedia = resolveMedia(cmsState.mediaLibrary, fallbackMediaId);
  const previewImageUrl = ogMedia?.url || currentSeo.ogImageUrl?.trim() || fallbackMedia?.url || '';

  const previewHost =
    typeof window !== 'undefined' && window.location.host
      ? window.location.host
      : 'baohanhotel.kpsvn.com';

  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#A47B48]" />
            SEO &amp; Thẻ chia sẻ mạng xã hội (OpenGraph) theo từng trang
          </h3>
          <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
            Chỉnh sửa thẻ <code className="font-mono text-[11px] bg-neutral-100 px-1 rounded">&lt;title&gt;</code>,{' '}
            <code className="font-mono text-[11px] bg-neutral-100 px-1 rounded">description</code>,{' '}
            <code className="font-mono text-[11px] bg-neutral-100 px-1 rounded">og:title</code>,{' '}
            <code className="font-mono text-[11px] bg-neutral-100 px-1 rounded">og:description</code> và ảnh đại diện chia sẻ cho từng trang, từng hạng phòng và từng bài viết.
          </p>
        </div>

        <button
          type="button"
          onClick={resetCurrentSeo}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Khôi phục mặc định
        </button>
      </div>

      {/* Scope Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200 pb-3">
        {(
          [
            ['pages', `Trang chính (${SEO_PAGE_LIST.length})`],
            ['rooms', `Chi tiết Phòng (${cmsState.rooms.length})`],
            ['articles', `Chi tiết Tin tức (${cmsState.newsArticles.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setScope(id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              scope === id
                ? 'bg-[#4A2E14] text-white border-[#4A2E14]'
                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Target Picker */}
      {scope === 'pages' && (
        <div className="flex flex-wrap gap-2">
          {SEO_PAGE_LIST.map((item) => {
            const isCustomized = Boolean(
              cmsState.settings.pageSeo?.[item.key]?.title?.trim() ||
                cmsState.settings.pageSeo?.[item.key]?.description?.trim() ||
                cmsState.settings.pageSeo?.[item.key]?.ogTitle?.trim() ||
                cmsState.settings.pageSeo?.[item.key]?.ogDescription?.trim() ||
                cmsState.settings.pageSeo?.[item.key]?.ogImageMediaId
            );
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSelectedPage(item.key)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-2 ${
                  selectedPage === item.key
                    ? 'bg-[#FAF6EE] border-[#A47B48] text-[#4A2E14] ring-1 ring-[#A47B48]/30'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-[10px] font-mono text-neutral-400">{item.path}</span>
                {isCustomized && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A47B48]" title="Đã tùy chỉnh" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {scope === 'rooms' && (
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Chọn hạng phòng cần chỉnh SEO
          </label>
          <select
            value={activeRoom?.id || ''}
            onChange={(e) => setSelectedRoomId(e.target.value)}
            className="w-full max-w-md px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
          >
            {cmsState.rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name} (/phong/{room.id})
                {room.seo?.title || room.seo?.description ? ' ★ Đã tùy chỉnh' : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {scope === 'articles' && (
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Chọn bài viết cần chỉnh SEO
          </label>
          <select
            value={activeArticle?.id || ''}
            onChange={(e) => setSelectedArticleId(e.target.value)}
            className="w-full max-w-lg px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
          >
            {cmsState.newsArticles.map((art) => (
              <option key={art.id} value={art.id}>
                {art.title} (/tin-tuc/{getArticleSlug(art)})
                {art.seo?.title || art.seo?.description ? ' ★ Đã tùy chỉnh' : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Editor Grid: Inputs Left + Live Previews Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-1">
        <div className="lg:col-span-7 space-y-4">
          {/* <title> */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-xs font-medium text-neutral-800">
                Tiêu đề trang (<code className="font-mono text-[11px]">&lt;title&gt;</code>)
              </label>
              <span className={`text-[11px] tabular-nums ${lengthBadgeClass(effectiveTitle.length, 30, 60)}`}>
                {effectiveTitle.length} / 60 ký tự
              </span>
            </div>
            <input
              type="text"
              value={currentSeo.title ?? (scope === 'pages' ? defaultTitle : '')}
              onChange={(e) => patchSeo({ title: e.target.value })}
              placeholder={defaultTitle}
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          {/* <meta name="description"> */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-xs font-medium text-neutral-800">
                Mô tả tìm kiếm (<code className="font-mono text-[11px]">meta description</code>)
              </label>
              <span className={`text-[11px] tabular-nums ${lengthBadgeClass(effectiveDesc.length, 120, 160)}`}>
                {effectiveDesc.length} / 160 ký tự
              </span>
            </div>
            <textarea
              rows={3}
              value={currentSeo.description ?? (scope === 'pages' ? defaultDesc : '')}
              onChange={(e) => patchSeo({ description: e.target.value })}
              placeholder={defaultDesc}
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          {/* OpenGraph Section */}
          <div className="pt-3 border-t border-neutral-100 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 inline-flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-[#A47B48]" />
              OpenGraph (Facebook / Zalo / X) — Để trống sẽ tự lấy theo Tiêu đề &amp; Mô tả ở trên
            </p>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Tiêu đề chia sẻ (<code className="font-mono text-[11px]">og:title</code>)
              </label>
              <input
                type="text"
                value={currentSeo.ogTitle ?? ''}
                onChange={(e) => patchSeo({ ogTitle: e.target.value })}
                placeholder={`Mặc định: ${effectiveTitle}`}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Mô tả chia sẻ (<code className="font-mono text-[11px]">og:description</code>)
              </label>
              <textarea
                rows={2}
                value={currentSeo.ogDescription ?? ''}
                onChange={(e) => patchSeo({ ogDescription: e.target.value })}
                placeholder={`Mặc định: ${effectiveDesc}`}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Ảnh chia sẻ (<code className="font-mono text-[11px]">og:image</code> — khuyến nghị 1200×630)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenMediaPicker(currentSeo.ogImageMediaId || '', (newId) =>
                      patchSeo({ ogImageMediaId: newId, ogImageUrl: '' })
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Chọn ảnh từ Thư viện
                </button>
                <input
                  type="url"
                  value={currentSeo.ogImageUrl ?? ''}
                  onChange={(e) =>
                    patchSeo({ ogImageUrl: e.target.value, ogImageMediaId: '' })
                  }
                  placeholder="Hoặc dán URL ảnh (https://...)"
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg"
                />
                {(currentSeo.ogImageMediaId || currentSeo.ogImageUrl) && (
                  <button
                    type="button"
                    onClick={() => patchSeo({ ogImageMediaId: '', ogImageUrl: '' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-neutral-600 hover:text-red-700 border border-neutral-200 rounded-lg hover:bg-red-50"
                    title="Quay lại ảnh mặc định của trang"
                  >
                    <X className="w-3.5 h-3.5" />
                    Xóa
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Google + Social Card Previews */}
        <div className="lg:col-span-5 space-y-4">
          {/* Google Search Preview */}
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <Search className="w-3 h-3" />
              Xem trước trên Google
            </span>
            <p className="text-[11px] text-emerald-800 truncate font-mono">
              https://{previewHost}
              {activePath}
            </p>
            <p className="text-sm font-semibold text-[#1A0DAB] leading-snug line-clamp-2">
              {effectiveTitle}
            </p>
            <p className="text-xs text-neutral-600 leading-relaxed line-clamp-3">
              {effectiveDesc}
            </p>
          </div>

          {/* OpenGraph Social Share Card Preview */}
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 overflow-hidden">
            <div className="px-4 py-2 border-b border-neutral-200">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                <Share2 className="w-3 h-3" />
                Xem trước thẻ chia sẻ Facebook / Zalo
              </span>
            </div>
            <div className="aspect-[1.91/1] bg-neutral-200 overflow-hidden">
              <ResilientImage
                src={previewImageUrl}
                alt={effectiveOgTitle}
                fallbackTitle={siteName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-3.5 bg-white border-t border-neutral-200 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-neutral-500 truncate">
                {previewHost}
              </p>
              <p className="text-xs font-semibold text-neutral-900 line-clamp-2">
                {effectiveOgTitle}
              </p>
              <p className="text-[11px] text-neutral-600 line-clamp-2">
                {effectiveOgDesc}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
