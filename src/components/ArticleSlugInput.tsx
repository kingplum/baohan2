import { ExternalLink, Link2, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { NewsArticle } from '../types/cms';
import { getArticleSlug, slugifyVietnamese } from '../utils/slug';

interface ArticleSlugInputProps {
  article: NewsArticle;
  onCommitCustomSlug: (rawSlug: string) => void;
  onSyncFromTitle: () => void;
  onPreviewArticle: (slug: string) => void;
}

export function ArticleSlugInput({
  article,
  onCommitCustomSlug,
  onSyncFromTitle,
  onPreviewArticle,
}: ArticleSlugInputProps) {
  const canonicalSlug = getArticleSlug(article);
  const [draft, setDraft] = useState(canonicalSlug);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(canonicalSlug);
    }
  }, [canonicalSlug, focused]);

  const titleBaseSlug = slugifyVietnamese(article.title) || 'bai-viet';
  const hasDedupSuffix =
    !article.slugCustom &&
    canonicalSlug !== titleBaseSlug &&
    canonicalSlug.startsWith(`${titleBaseSlug}-`);

  const handleCommit = () => {
    setFocused(false);
    if (draft.trim() !== canonicalSlug) {
      onCommitCustomSlug(draft);
    } else {
      setDraft(canonicalSlug);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex-1 min-w-[220px] flex items-center bg-white border border-neutral-200 rounded-md overflow-hidden focus-within:border-[#A47B48] focus-within:ring-1 focus-within:ring-[#A47B48]/25">
          <span className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-mono text-neutral-500 bg-neutral-50 border-r border-neutral-200 select-none shrink-0">
            <Link2 className="w-3 h-3 text-[#A47B48]" />
            /tin-tuc/
          </span>
          <input
            type="text"
            value={focused ? draft : canonicalSlug}
            onFocus={() => {
              setFocused(true);
              setDraft(canonicalSlug);
            }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={handleCommit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setDraft(canonicalSlug);
                setFocused(false);
                e.currentTarget.blur();
              }
            }}
            aria-label="Đường dẫn slug bài viết"
            placeholder="duong-dan-bai-viet"
            className="flex-1 min-w-0 px-2 py-1.5 text-[11px] font-mono text-neutral-800 bg-transparent focus:outline-none"
          />
        </div>

        {article.slugCustom && (
          <button
            type="button"
            onClick={onSyncFromTitle}
            title="Đồng bộ lại slug theo tiêu đề bài viết"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#4A2E14] bg-[#FAF6EE] border border-[#E2D3B8] rounded-md hover:bg-[#F3E9D6] whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Theo tiêu đề
          </button>
        )}

        <button
          type="button"
          onClick={() => onPreviewArticle(canonicalSlug)}
          title={`Mở xem /tin-tuc/${canonicalSlug}`}
          className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-neutral-700 bg-white border border-neutral-200 rounded-md hover:bg-neutral-50 whitespace-nowrap"
        >
          <ExternalLink className="w-3 h-3" />
          Xem bài
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[10px] text-neutral-500">
        {article.slugCustom ? (
          <span>Đang dùng slug tùy chỉnh (tự động kiểm tra chống trùng khi lưu).</span>
        ) : (
          <span>Slug tự động cập nhật ngay theo tiêu đề bài viết.</span>
        )}
        {hasDedupSuffix && (
          <span className="text-amber-700 font-medium">
            · Đã tự động thêm hậu tố số để tránh trùng đường dẫn
          </span>
        )}
      </div>
    </div>
  );
}
