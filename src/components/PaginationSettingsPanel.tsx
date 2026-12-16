import { ChevronDown, ChevronUp, ListOrdered, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  HotelCMSState,
  PaginationListConfig,
  PaginationListKey,
  PaginationMode,
  PaginationSettings,
} from '../types/cms';
import { getEffectiveThemeColors, normalizeToSixCharHex } from '../utils/backgroundStyle';
import {
  DEFAULT_PAGINATION_SETTINGS,
  getNormalizedPaginationSettings,
  PAGINATION_LIST_META,
  resolveListPaginationConfig,
} from '../utils/pagination';
import { ListPaginationBar } from './ListPaginationBar';

interface PaginationSettingsPanelProps {
  cmsState: HotelCMSState;
  onUpdateState: (updater: (prev: HotelCMSState) => HotelCMSState) => void;
  onNotify: (msg: string) => void;
}

const MODE_LABELS: Array<{ value: PaginationMode; label: string }> = [
  { value: 'pagination', label: 'Phân trang (1, 2, 3)' },
  { value: 'load_more', label: 'Tải thêm (Load more)' },
  { value: 'none', label: 'Tắt (Hiện tất cả)' },
];

export function PaginationSettingsPanel({
  cmsState,
  onUpdateState,
  onNotify,
}: PaginationSettingsPanelProps) {
  const [expandedListKey, setExpandedListKey] = useState<PaginationListKey | null>(null);
  const [previewPage, setPreviewPage] = useState(2);

  const theme = getEffectiveThemeColors(cmsState.settings);
  const pag = getNormalizedPaginationSettings(cmsState.settings);

  const updatePagination = (updater: (current: PaginationSettings) => PaginationSettings) => {
    onUpdateState((prev) => {
      const current = getNormalizedPaginationSettings(prev.settings);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          pagination: updater(current),
        },
      };
    });
  };

  const patchListConfig = (
    listKey: PaginationListKey,
    patch: Partial<PaginationListConfig>
  ) => {
    updatePagination((curr) => ({
      ...curr,
      lists: {
        ...curr.lists,
        [listKey]: {
          ...(curr.lists[listKey] ?? {
            mode: 'pagination',
            perPage: 6,
          }),
          ...patch,
        },
      },
    }));
  };

  const previewConfigPagination = {
    ...resolveListPaginationConfig(cmsState.settings, 'news', 'onLight'),
    mode: 'pagination' as const,
    perPage: 4,
  };
  const previewConfigLoadMore = {
    ...resolveListPaginationConfig(cmsState.settings, 'gallery', 'onLight'),
    mode: 'load_more' as const,
    perPage: 4,
  };

  const countByList: Record<PaginationListKey, number> = {
    rooms: cmsState.rooms.length,
    gallery: cmsState.gallery.length,
    news: cmsState.newsArticles.length,
    testimonials: cmsState.testimonials.length,
  };

  const colorFields: Array<{
    key:
      | 'buttonBgColor'
      | 'buttonTextColor'
      | 'buttonBorderColor'
      | 'activeBgColor'
      | 'activeTextColor';
    label: string;
    fallback: string;
  }> = [
    { key: 'buttonBgColor', label: 'Nền nút thường', fallback: '#FAF6EE' },
    { key: 'buttonTextColor', label: 'Chữ nút thường', fallback: '#4A2E14' },
    { key: 'buttonBorderColor', label: 'Viền nút thường', fallback: '#C6AF8E' },
    { key: 'activeBgColor', label: 'Nền trang chọn / nút Xem thêm', fallback: theme.primaryHex },
    { key: 'activeTextColor', label: 'Chữ trang chọn / nút Xem thêm', fallback: '#FFFFFF' },
  ];

  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
            <ListOrdered className="w-4 h-4 text-[#A47B48]" />
            Cài đặt Phân trang &amp; Tải thêm (Load More) cho các danh sách
          </h3>
          <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
            Chọn kiểu hiển thị (Phân trang số, Tải thêm hoặc Hiện tất cả), số mục mỗi trang, tùy chỉnh chữ hiển thị và bảng màu cho từng danh sách trên website.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onUpdateState((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                pagination: DEFAULT_PAGINATION_SETTINGS,
              },
            }));
            onNotify('Đã đặt lại cài đặt phân trang & load more về mặc định.');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Đặt lại mặc định
        </button>
      </div>

      {/* 1. Per-List Configuration */}
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          1. Chế độ &amp; số mục cho từng danh sách
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {PAGINATION_LIST_META.map((meta) => {
            const cfg = pag.lists[meta.key] ?? {
              mode: meta.defaultMode,
              perPage: meta.defaultPerPage,
            };
            const isExpanded = expandedListKey === meta.key;
            const hasOverrides = Boolean(
              cfg.prevText ||
                cfg.nextText ||
                cfg.loadMoreText ||
                cfg.collapseText ||
                cfg.buttonBgColor ||
                cfg.buttonTextColor ||
                cfg.buttonBorderColor ||
                cfg.activeBgColor ||
                cfg.activeTextColor
            );

            return (
              <div
                key={meta.key}
                className="border border-neutral-200 rounded-xl p-4 bg-neutral-50/50 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-neutral-900">{meta.label}</p>
                    <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                      Trang <span className="font-mono">{meta.pathLabel}</span> · Hiện có{' '}
                      <strong>{countByList[meta.key]}</strong> mục
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-medium rounded border ${
                      cfg.mode === 'none'
                        ? 'bg-neutral-100 text-neutral-500 border-neutral-200'
                        : 'bg-[#FAF6EE] text-[#583011] border-[#D9C2A0]'
                    }`}
                  >
                    {cfg.mode === 'pagination'
                      ? 'Phân trang'
                      : cfg.mode === 'load_more'
                        ? 'Load more'
                        : 'Hiện tất cả'}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-8">
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Kiểu hiển thị
                    </label>
                    <select
                      value={cfg.mode}
                      onChange={(e) =>
                        patchListConfig(meta.key, { mode: e.target.value as PaginationMode })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg"
                    >
                      {MODE_LABELS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-4">
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Số mục / lần
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      disabled={cfg.mode === 'none'}
                      value={cfg.perPage}
                      onChange={(e) =>
                        patchListConfig(meta.key, {
                          perPage: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg tabular-nums disabled:opacity-50"
                    />
                  </div>
                </div>

                {cfg.mode !== 'none' && (
                  <div className="pt-1 border-t border-neutral-200/80">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedListKey((prev) => (prev === meta.key ? null : meta.key))
                      }
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A47B48] hover:text-[#583011]"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        Tùy chỉnh riêng text &amp; màu cho mục này
                        {hasOverrides ? ' (đang có ghi đè)' : ''}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-neutral-200 space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          {cfg.mode === 'load_more' ? (
                            <>
                              <div>
                                <label className="block text-[10px] font-medium text-neutral-600 mb-0.5">
                                  Chữ nút Tải thêm
                                </label>
                                <input
                                  type="text"
                                  value={cfg.loadMoreText ?? ''}
                                  onChange={(e) =>
                                    patchListConfig(meta.key, { loadMoreText: e.target.value })
                                  }
                                  placeholder={pag.loadMoreText}
                                  className="w-full px-2 py-1 text-xs bg-white border border-neutral-200 rounded"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-neutral-600 mb-0.5">
                                  Chữ nút Thu gọn
                                </label>
                                <input
                                  type="text"
                                  value={cfg.collapseText ?? ''}
                                  onChange={(e) =>
                                    patchListConfig(meta.key, { collapseText: e.target.value })
                                  }
                                  placeholder={pag.collapseText}
                                  className="w-full px-2 py-1 text-xs bg-white border border-neutral-200 rounded"
                                />
                              </div>
                            </>
                          ) : (
                            <>
                              <div>
                                <label className="block text-[10px] font-medium text-neutral-600 mb-0.5">
                                  Chữ nút Trước
                                </label>
                                <input
                                  type="text"
                                  value={cfg.prevText ?? ''}
                                  onChange={(e) =>
                                    patchListConfig(meta.key, { prevText: e.target.value })
                                  }
                                  placeholder={pag.prevText}
                                  className="w-full px-2 py-1 text-xs bg-white border border-neutral-200 rounded"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-neutral-600 mb-0.5">
                                  Chữ nút Sau
                                </label>
                                <input
                                  type="text"
                                  value={cfg.nextText ?? ''}
                                  onChange={(e) =>
                                    patchListConfig(meta.key, { nextText: e.target.value })
                                  }
                                  placeholder={pag.nextText}
                                  className="w-full px-2 py-1 text-xs bg-white border border-neutral-200 rounded"
                                />
                              </div>
                            </>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {colorFields.map((cf) => {
                            const val = cfg[cf.key] || '';
                            const fallbackHex = normalizeToSixCharHex(
                              pag[cf.key] || cf.fallback,
                              cf.fallback
                            );
                            return (
                              <div key={cf.key} className="space-y-1">
                                <label className="block text-[10px] font-medium text-neutral-600 truncate">
                                  {cf.label}
                                </label>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="color"
                                    value={normalizeToSixCharHex(val || fallbackHex, fallbackHex)}
                                    onChange={(e) =>
                                      patchListConfig(meta.key, {
                                        [cf.key]: e.target.value.toUpperCase(),
                                      })
                                    }
                                    className="w-6 h-6 rounded border border-neutral-200 cursor-pointer p-0.5 bg-white shrink-0"
                                  />
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) =>
                                      patchListConfig(meta.key, { [cf.key]: e.target.value })
                                    }
                                    placeholder="Chung"
                                    className="flex-1 min-w-0 px-1.5 py-1 text-[10px] font-mono uppercase bg-white border border-neutral-200 rounded"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {hasOverrides && (
                          <button
                            type="button"
                            onClick={() =>
                              patchListConfig(meta.key, {
                                prevText: undefined,
                                nextText: undefined,
                                loadMoreText: undefined,
                                collapseText: undefined,
                                buttonBgColor: undefined,
                                buttonTextColor: undefined,
                                buttonBorderColor: undefined,
                                activeBgColor: undefined,
                                activeTextColor: undefined,
                              })
                            }
                            className="text-[11px] text-neutral-500 hover:text-neutral-900 underline"
                          >
                            Xóa tùy chỉnh riêng (dùng màu &amp; text chung)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Global Text Settings */}
      <div className="pt-4 border-t border-neutral-200 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          2. Chữ hiển thị chung (Text phân trang &amp; Load more)
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nút trang trước
            </label>
            <input
              type="text"
              value={pag.prevText}
              onChange={(e) => updatePagination((curr) => ({ ...curr, prevText: e.target.value }))}
              placeholder="Trước"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nút trang tiếp
            </label>
            <input
              type="text"
              value={pag.nextText}
              onChange={(e) => updatePagination((curr) => ({ ...curr, nextText: e.target.value }))}
              placeholder="Sau"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nút Tải thêm (hỗ trợ <code className="font-mono text-[10px]">{'{remaining}'}</code>)
            </label>
            <input
              type="text"
              value={pag.loadMoreText}
              onChange={(e) =>
                updatePagination((curr) => ({ ...curr, loadMoreText: e.target.value }))
              }
              placeholder="Xem thêm ({remaining})"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nút Thu gọn (để trống để ẩn)
            </label>
            <input
              type="text"
              value={pag.collapseText}
              onChange={(e) =>
                updatePagination((curr) => ({ ...curr, collapseText: e.target.value }))
              }
              placeholder="Thu gọn"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pt-1">
          <div className="sm:col-span-7">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Dòng thống kê (hỗ trợ{' '}
              <code className="font-mono text-[10px]">{'{shown}'}</code>,{' '}
              <code className="font-mono text-[10px]">{'{total}'}</code>,{' '}
              <code className="font-mono text-[10px]">{'{page}'}</code>,{' '}
              <code className="font-mono text-[10px]">{'{totalPages}'}</code>)
            </label>
            <input
              type="text"
              value={pag.summaryTemplate}
              onChange={(e) =>
                updatePagination((curr) => ({ ...curr, summaryTemplate: e.target.value }))
              }
              placeholder="Hiển thị {shown} / {total}"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>
          <label className="sm:col-span-5 flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer pt-4">
            <input
              type="checkbox"
              checked={pag.showSummary}
              onChange={(e) =>
                updatePagination((curr) => ({ ...curr, showSummary: e.target.checked }))
              }
              className="w-4 h-4 accent-[#A47B48] rounded"
            />
            Hiển thị dòng thống kê số mục / số trang
          </label>
        </div>
      </div>

      {/* 3. Global Colors */}
      <div className="pt-4 border-t border-neutral-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            3. Màu sắc nút Phân trang &amp; Load more (để trống để tự động theo màu chủ đạo Admin)
          </p>
          {(pag.buttonBgColor ||
            pag.buttonTextColor ||
            pag.buttonBorderColor ||
            pag.activeBgColor ||
            pag.activeTextColor) && (
            <button
              type="button"
              onClick={() =>
                updatePagination((curr) => ({
                  ...curr,
                  buttonBgColor: '',
                  buttonTextColor: '',
                  buttonBorderColor: '',
                  activeBgColor: '',
                  activeTextColor: '',
                }))
              }
              className="text-[11px] text-[#A47B48] hover:underline font-medium"
            >
              Dùng màu mặc định Admin
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {colorFields.map((cf) => {
            const val = pag[cf.key] || '';
            const resolvedHex = normalizeToSixCharHex(val || cf.fallback, cf.fallback);
            return (
              <div
                key={cf.key}
                className="p-2.5 rounded-lg border border-neutral-200 bg-neutral-50/70 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-neutral-700 truncate">
                    {cf.label}
                  </span>
                  {val && (
                    <button
                      type="button"
                      onClick={() => updatePagination((curr) => ({ ...curr, [cf.key]: '' }))}
                      className="text-[10px] text-neutral-500 hover:text-neutral-900 underline shrink-0"
                    >
                      Mặc định
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={resolvedHex}
                    onChange={(e) =>
                      updatePagination((curr) => ({
                        ...curr,
                        [cf.key]: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-7 h-7 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5 bg-white"
                  />
                  <input
                    type="text"
                    value={val}
                    onChange={(e) =>
                      updatePagination((curr) => ({ ...curr, [cf.key]: e.target.value }))
                    }
                    placeholder={cf.fallback}
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] font-mono uppercase bg-white border border-neutral-200 rounded"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Live Preview */}
      <div className="pt-4 border-t border-neutral-200 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Xem trước trực tiếp
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 border border-neutral-200 rounded-xl bg-[#FAF6EE]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mb-3 text-center">
              Kiểu Phân trang số
            </p>
            <ListPaginationBar
              config={previewConfigPagination}
              totalItems={18}
              shownCount={4}
              currentPage={previewPage}
              totalPages={5}
              onPageChange={setPreviewPage}
              onLoadMore={() => {}}
              onCollapse={() => {}}
              className="mt-0"
            />
          </div>
          <div className="p-4 border border-neutral-200 rounded-xl bg-[#FAF6EE]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mb-3 text-center">
              Kiểu Tải thêm (Load more)
            </p>
            <ListPaginationBar
              config={previewConfigLoadMore}
              totalItems={12}
              shownCount={8}
              currentPage={1}
              totalPages={2}
              onPageChange={() => {}}
              onLoadMore={() => {}}
              onCollapse={() => {}}
              className="mt-0"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
