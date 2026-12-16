import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import {
  buildPaginationRange,
  formatPaginationText,
  ResolvedListPaginationConfig,
} from '../utils/pagination';

export interface ListPaginationBarProps {
  config: ResolvedListPaginationConfig;
  totalItems: number;
  shownCount: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onLoadMore: () => void;
  onCollapse: () => void;
  className?: string;
}

export function ListPaginationBar({
  config,
  totalItems,
  shownCount,
  currentPage,
  totalPages,
  onPageChange,
  onLoadMore,
  onCollapse,
  className = 'mt-10',
}: ListPaginationBarProps) {
  if (config.mode === 'none' || totalItems <= config.perPage) {
    return null;
  }

  const remaining = Math.max(0, totalItems - shownCount);
  const templateVars = {
    shown: shownCount,
    total: totalItems,
    page: currentPage,
    totalPages,
    remaining,
  };

  const summaryText =
    config.showSummary && config.summaryTemplate.trim()
      ? formatPaginationText(config.summaryTemplate, templateVars)
      : '';

  const { colors } = config;

  if (config.mode === 'load_more') {
    const canLoadMore = shownCount < totalItems;
    const canCollapse = !canLoadMore && shownCount > config.perPage && config.collapseText.trim();

    return (
      <div className={`${className} flex flex-col items-center gap-3`}>
        {summaryText && (
          <p className="text-xs tracking-wide tabular-nums" style={{ color: colors.summaryText }}>
            {summaryText}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {canLoadMore && (
            <button
              type="button"
              onClick={onLoadMore}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 text-xs font-semibold uppercase tracking-[0.08em] border transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: colors.activeBg,
                color: colors.activeText,
                borderColor: colors.activeBg,
              }}
            >
              <span>{formatPaginationText(config.loadMoreText, templateVars)}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          )}

          {canCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] border transition-opacity hover:opacity-85 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: colors.buttonBg,
                color: colors.buttonText,
                borderColor: colors.buttonBorder,
              }}
            >
              <span>{formatPaginationText(config.collapseText, templateVars)}</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // Numbered Pagination Mode
  const range = buildPaginationRange(currentPage, totalPages);

  return (
    <nav
      aria-label="Phân trang danh sách"
      className={`${className} flex flex-col items-center gap-3`}
    >
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="inline-flex items-center gap-1 px-3 sm:px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.05em] border transition-opacity hover:opacity-85 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
          style={{
            backgroundColor: colors.buttonBg,
            color: colors.buttonText,
            borderColor: colors.buttonBorder,
          }}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>{config.prevText}</span>
        </button>

        {range.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-2 py-2 text-xs select-none"
              style={{ color: colors.summaryText }}
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              aria-current={entry === currentPage ? 'page' : undefined}
              onClick={() => onPageChange(entry)}
              className="min-w-[36px] h-[34px] px-2.5 text-xs font-semibold tabular-nums border transition-opacity hover:opacity-90 cursor-pointer"
              style={
                entry === currentPage
                  ? {
                      backgroundColor: colors.activeBg,
                      color: colors.activeText,
                      borderColor: colors.activeBg,
                    }
                  : {
                      backgroundColor: colors.buttonBg,
                      color: colors.buttonText,
                      borderColor: colors.buttonBorder,
                    }
              }
            >
              {entry}
            </button>
          )
        )}

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="inline-flex items-center gap-1 px-3 sm:px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.05em] border transition-opacity hover:opacity-85 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
          style={{
            backgroundColor: colors.buttonBg,
            color: colors.buttonText,
            borderColor: colors.buttonBorder,
          }}
        >
          <span>{config.nextText}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {summaryText && (
        <p className="text-xs tracking-wide tabular-nums" style={{ color: colors.summaryText }}>
          {summaryText}
        </p>
      )}
    </nav>
  );
}
