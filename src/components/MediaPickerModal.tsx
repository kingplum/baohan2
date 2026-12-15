import { Check, Link2, Search, Sparkles, Upload, X } from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { MediaCategory, MediaItem } from '../types/cms';
import { uploadMediaFile } from '../utils/api';
import {
  blobToDataUrl,
  createOptimizedCopyFromUrl,
  makeUniqueMediaTitle,
  MEDIA_QUALITY_PRESETS,
  MediaQualityPreset,
  prepareImageForUpload,
} from '../utils/storage';
import { ResilientImage } from './ResilientImage';

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaLibrary: MediaItem[];
  selectedMediaId?: string;
  adminToken?: string | null;
  onSelect: (mediaId: string) => void;
  onAddMedia: (item: MediaItem) => void;
  title?: string;
}

const CATEGORY_LABELS: Record<'all' | MediaCategory, string> = {
  all: 'Tất cả',
  architecture: 'Kiến trúc & Sảnh',
  rooms: 'Phòng nghỉ',
  dining_spa: 'Ẩm thực & Spa',
  other: 'Khác',
};

export function MediaPickerModal({
  isOpen,
  onClose,
  mediaLibrary,
  selectedMediaId,
  adminToken,
  onSelect,
  onAddMedia,
  title = 'Chọn hình ảnh từ Thư viện Media',
}: MediaPickerModalProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | MediaCategory>('all');
  const [qualityPreset, setQualityPreset] = useState<MediaQualityPreset>('original');
  const [urlInput, setUrlInput] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [processingItemId, setProcessingItemId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const activePresetInfo =
    MEDIA_QUALITY_PRESETS.find((p) => p.id === qualityPreset) ?? MEDIA_QUALITY_PRESETS[0];

  const filtered = mediaLibrary.filter((item) => {
    const matchCat = category === 'all' || item.category === category;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || item.title.toLowerCase().includes(q) || item.alt.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const persistBlobToUrl = async (
    blob: Blob,
    fileName?: string
  ): Promise<{ url: string; serverSizeLabel?: string }> => {
    if (adminToken) {
      const uploaded = await uploadMediaFile(blob, adminToken, fileName);
      return { url: uploaded.url, serverSizeLabel: uploaded.sizeLabel };
    }
    const dataUrl = await blobToDataUrl(blob);
    return { url: dataUrl };
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const prepared = await prepareImageForUpload(file, qualityPreset);
      const saved = await persistBlobToUrl(prepared.blob, file.name);
      const rawName = file.name.replace(/\.[^/.]+$/, '');
      const uniqueTitle = makeUniqueMediaTitle(
        rawName,
        mediaLibrary.map((m) => m.title)
      );
      const newMedia: MediaItem = {
        id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: uniqueTitle,
        url: saved.url,
        alt: uniqueTitle,
        category: category === 'all' ? 'other' : category,
        width: prepared.width,
        height: prepared.height,
        sizeLabel: prepared.sizeLabel,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      onAddMedia(newMedia);
      onSelect(newMedia.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải ảnh lên thất bại.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePickExisting = async (item: MediaItem) => {
    if (uploading || processingItemId) return;

    // Default 'original': use exact untouched image immediately
    if (qualityPreset === 'original') {
      onSelect(item.id);
      onClose();
      return;
    }

    // When admin explicitly picked a quality preset (e.g. Hero 2K 94%, Full HD 90%, Web 84%),
    // create an optimized copy without altering the original file in Media Library
    setError('');
    setProcessingItemId(item.id);
    try {
      const prepared = await createOptimizedCopyFromUrl(item.url, qualityPreset);
      const presetCfg =
        MEDIA_QUALITY_PRESETS.find((p) => p.id === qualityPreset) ?? MEDIA_QUALITY_PRESETS[1];
      const saved = await persistBlobToUrl(
        prepared.blob,
        `${item.title}-${presetCfg.id}.jpg`
      );
      const uniqueTitle = makeUniqueMediaTitle(
        `${item.title} (${presetCfg.shortLabel})`,
        mediaLibrary.map((m) => m.title)
      );
      const newMedia: MediaItem = {
        id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: uniqueTitle,
        url: saved.url,
        alt: item.alt,
        category: item.category,
        width: prepared.width,
        height: prepared.height,
        sizeLabel: prepared.sizeLabel,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      onAddMedia(newMedia);
      onSelect(newMedia.id);
      onClose();
    } catch (err) {
      // If cross-origin external URL cannot be re-encoded on canvas, fall back cleanly to original
      setError(
        err instanceof Error
          ? `${err.message} Đã chọn giữ nguyên ảnh gốc.`
          : 'Không thể tối ưu ảnh ngoài, giữ nguyên ảnh gốc.'
      );
      onSelect(item.id);
      onClose();
    } finally {
      setProcessingItemId(null);
    }
  };

  const handleAddUrl = () => {
    const cleanUrl = urlInput.trim();
    if (
      !cleanUrl ||
      (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://') && !cleanUrl.startsWith('/'))
    ) {
      setError('Vui lòng nhập đường dẫn hình ảnh hợp lệ (https://... hoặc /...).');
      return;
    }
    const uniqueTitle = makeUniqueMediaTitle(
      urlTitle.trim() || 'Ảnh liên kết ngoài',
      mediaLibrary.map((m) => m.title)
    );
    const newMedia: MediaItem = {
      id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: uniqueTitle,
      url: cleanUrl,
      alt: uniqueTitle,
      category: 'other',
      sizeLabel: 'URL ngoài',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onAddMedia(newMedia);
    onSelect(newMedia.id);
    setUrlInput('');
    setUrlTitle('');
    setShowUrlForm(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white border border-neutral-200 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-neutral-900">{title}</h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Mặc định giữ nguyên 100% độ nét &amp; kích thước gốc, hoặc chọn mức chất lượng phù hợp cho Banner Hero / Phòng nghỉ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thư viện"
            className="w-9 h-9 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-600 hover:bg-neutral-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quality Preset Bar */}
        <div className="px-6 py-3 bg-[#FAF6EE] border-b border-[#E7DAC4] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A2E14]">
              <Sparkles className="w-3.5 h-3.5 text-[#A47B48]" />
              Chất lượng áp dụng khi tải lên / chọn ảnh:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {MEDIA_QUALITY_PRESETS.map((preset) => {
                const active = qualityPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setQualityPreset(preset.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#4A2E14] text-white border-[#4A2E14]'
                        : 'bg-white text-[#583011] border-[#DFC9A8] hover:border-[#A47B48]'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-[#6E563B]">
            <span className="font-semibold text-[#4A2E14]">{activePresetInfo.label}:</span>{' '}
            {activePresetInfo.description}
            {qualityPreset !== 'original' &&
              ' (Khi bấm chọn ảnh có sẵn, hệ thống sẽ tạo bản tối ưu riêng và vẫn giữ nguyên file gốc trong thư viện.)'}
          </p>
        </div>

        {/* Toolbar */}
        <div className="px-6 py-3 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên ảnh..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-400 w-44"
              />
            </div>

            <div className="flex items-center gap-1 bg-neutral-200/70 p-0.5 rounded-lg">
              {(Object.keys(CATEGORY_LABELS) as Array<'all' | MediaCategory>).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    category === cat
                      ? 'bg-white text-neutral-900 shadow-sm'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || Boolean(processingItemId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Đang tải ảnh lên...' : `Tải ảnh (${activePresetInfo.shortLabel})`}
            </button>
            <button
              type="button"
              onClick={() => setShowUrlForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-neutral-200 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5" />
              Thêm bằng URL
            </button>
          </div>
        </div>

        {showUrlForm && (
          <div className="px-6 py-3 bg-[#FAF9F6] border-b border-neutral-200 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={urlTitle}
              onChange={(e) => setUrlTitle(e.target.value)}
              placeholder="Tên mô tả ảnh"
              className="px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg w-48 focus:outline-none focus:border-neutral-400"
            />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/hotel-photo.jpg"
              className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-400"
            />
            <button
              type="button"
              onClick={handleAddUrl}
              className="px-3.5 py-1.5 text-xs font-medium bg-[#7A5C32] text-white rounded-lg hover:bg-[#644A26] whitespace-nowrap"
            >
              Lưu & Chọn ảnh
            </button>
          </div>
        )}

        {error && (
          <div className="mx-6 mt-3 px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        {/* Media Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <div className="py-14 text-center text-sm text-neutral-500">
              Không tìm thấy hình ảnh phù hợp. Hãy thử từ khoá khác hoặc tải ảnh mới lên.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((item) => {
                const isSelected = item.id === selectedMediaId;
                const isProcessing = processingItemId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={uploading || Boolean(processingItemId)}
                    onClick={() => void handlePickExisting(item)}
                    className={`group text-left rounded-lg border overflow-hidden transition-all disabled:opacity-70 ${
                      isSelected
                        ? 'border-[#7A5C32] ring-2 ring-[#7A5C32]/30'
                        : 'border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    <div className="relative aspect-[4/3] bg-neutral-100 overflow-hidden">
                      <ResilientImage
                        src={item.url}
                        alt={item.alt}
                        fallbackTitle={item.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      {isSelected && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#7A5C32] text-white flex items-center justify-center shadow">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {isProcessing && (
                        <div className="absolute inset-0 bg-black/55 text-white text-[11px] font-medium flex items-center justify-center px-2 text-center">
                          Đang tạo bản {activePresetInfo.shortLabel}...
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 bg-white">
                      <p className="text-xs font-medium text-neutral-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums truncate">
                        {item.width && item.height ? `${item.width}×${item.height} · ` : ''}
                        {item.sizeLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
