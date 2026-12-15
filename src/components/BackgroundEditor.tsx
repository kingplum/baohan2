import { Image as ImageIcon, Palette, RotateCcw, Sparkles, SlidersHorizontal } from 'lucide-react';
import type {
  BackgroundMode,
  BackgroundPosition,
  BackgroundRepeat,
  BackgroundSize,
  BackgroundStyleConfig,
  BackgroundZoneKey,
  MediaItem,
  SiteSettings,
} from '../types/cms';
import {
  getDefaultZoneSeedColor,
  getEffectiveThemeColors,
  getZoneMeta,
  normalizeToSixCharHex,
  resolveZoneBackgroundStyle,
} from '../utils/backgroundStyle';

interface BackgroundEditorProps {
  zoneKey: BackgroundZoneKey;
  title?: string;
  settings: SiteSettings;
  mediaLibrary: MediaItem[];
  onChange: (nextConfig: BackgroundStyleConfig | undefined) => void;
  onOpenMediaPicker: (currentMediaId: string, onPicked: (newId: string) => void) => void;
  compact?: boolean;
}

const MODE_OPTIONS: Array<{ id: BackgroundMode; label: string }> = [
  { id: 'inherit', label: 'Mặc định Admin' },
  { id: 'solid', label: 'Màu đơn (#)' },
  { id: 'gradient', label: 'Linear' },
  { id: 'image', label: 'Hình nền' },
];

const ANGLE_PRESETS = [0, 45, 90, 135, 180];

const REPEAT_OPTIONS: Array<{ value: BackgroundRepeat; label: string }> = [
  { value: 'no-repeat', label: 'Không lặp (no-repeat)' },
  { value: 'repeat', label: 'Lặp toàn bộ (repeat)' },
  { value: 'repeat-x', label: 'Lặp ngang (repeat-x)' },
  { value: 'repeat-y', label: 'Lặp dọc (repeat-y)' },
];

const SIZE_OPTIONS: Array<{ value: BackgroundSize; label: string }> = [
  { value: 'cover', label: 'Phủ kín (cover)' },
  { value: 'contain', label: 'Vừa khung (contain)' },
  { value: 'auto', label: 'Gốc / Pattern (auto)' },
];

const POSITION_OPTIONS: Array<{ value: BackgroundPosition; label: string }> = [
  { value: 'center', label: 'Giữa (center)' },
  { value: 'top', label: 'Trên (top)' },
  { value: 'bottom', label: 'Dưới (bottom)' },
  { value: 'left', label: 'Trái (left)' },
  { value: 'right', label: 'Phải (right)' },
  { value: 'top left', label: 'Trên trái' },
  { value: 'top right', label: 'Trên phải' },
  { value: 'bottom left', label: 'Dưới trái' },
  { value: 'bottom right', label: 'Dưới phải' },
];

export function BackgroundEditor({
  zoneKey,
  title,
  settings,
  mediaLibrary,
  onChange,
  onOpenMediaPicker,
  compact = false,
}: BackgroundEditorProps) {
  const meta = getZoneMeta(zoneKey);
  const effectiveColors = getEffectiveThemeColors(settings);
  const seedColor = getDefaultZoneSeedColor(zoneKey, settings);

  const current: BackgroundStyleConfig = settings.backgrounds?.[zoneKey] ?? { mode: 'inherit' };
  const mode: BackgroundMode = current.mode || 'inherit';

  const previewStyle = resolveZoneBackgroundStyle(zoneKey, settings, mediaLibrary);
  const selectedMedia = current.imageMediaId
    ? mediaLibrary.find((m) => m.id === current.imageMediaId)
    : undefined;

  const updateConfig = (patch: Partial<BackgroundStyleConfig>) => {
    const next: BackgroundStyleConfig = {
      ...current,
      ...patch,
    };
    if (next.mode === 'inherit') {
      onChange(undefined);
    } else {
      onChange(next);
    }
  };

  const handleSelectMode = (nextMode: BackgroundMode) => {
    if (nextMode === 'inherit') {
      onChange(undefined);
      return;
    }
    if (nextMode === 'solid') {
      updateConfig({
        mode: 'solid',
        color: current.color || seedColor,
      });
      return;
    }
    if (nextMode === 'gradient') {
      updateConfig({
        mode: 'gradient',
        gradientFrom: current.gradientFrom || effectiveColors.primaryHex,
        gradientTo: current.gradientTo || effectiveColors.darkHex,
        gradientAngle: typeof current.gradientAngle === 'number' ? current.gradientAngle : 135,
      });
      return;
    }
    if (nextMode === 'image') {
      updateConfig({
        mode: 'image',
        color: current.color || seedColor,
        imageRepeat: current.imageRepeat || 'no-repeat',
        imageSize: current.imageSize || 'cover',
        imagePosition: current.imagePosition || 'center',
        imageOverlayColor: current.imageOverlayColor || '#000000',
        imageOverlayOpacity:
          typeof current.imageOverlayOpacity === 'number' ? current.imageOverlayOpacity : 0,
      });
    }
  };

  const quickSwatches = Array.from(
    new Set([
      effectiveColors.primaryHex,
      effectiveColors.darkHex,
      effectiveColors.surfaceLightHex,
      effectiveColors.surfaceAltHex,
      '#FFFFFF',
      '#14110E',
    ])
  );

  return (
    <div
      className={`rounded-lg border border-neutral-200 bg-neutral-50/70 ${
        compact ? 'p-3 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-neutral-900 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#A47B48] shrink-0" />
            <span className="truncate">{title || meta.label}</span>
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            {mode === 'inherit' ? `Đang dùng mặc định: ${meta.defaultDescription}` : 'Đang tùy biến riêng'}
          </p>
        </div>

        {mode !== 'inherit' && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 bg-white border border-neutral-200 rounded-md hover:bg-neutral-100 shrink-0"
            title="Khôi phục về màu mặc định Admin"
          >
            <RotateCcw className="w-3 h-3" />
            Mặc định
          </button>
        )}
      </div>

      {/* Live preview bar */}
      <div
        className="h-10 w-full rounded-md border border-black/10 shadow-inner relative overflow-hidden"
        style={previewStyle}
      >
        <span className="absolute right-2 bottom-1.5 px-1.5 py-0.5 text-[10px] font-medium rounded bg-white/85 text-neutral-800 shadow-sm">
          {mode === 'inherit'
            ? 'Biến chính Admin'
            : mode === 'solid'
              ? current.color || seedColor
              : mode === 'gradient'
                ? `Linear ${current.gradientAngle ?? 135}°`
                : `Ảnh · ${current.imageRepeat || 'no-repeat'}`}
        </span>
      </div>

      {/* Mode selector */}
      <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-lg border border-neutral-200">
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectMode(opt.id)}
              className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors truncate ${
                active
                  ? 'bg-[#4A2E14] text-white shadow-sm'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* SOLID COLOR */}
      {mode === 'solid' && (
        <div className="space-y-2.5 bg-white p-3 rounded-lg border border-neutral-200">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={normalizeToSixCharHex(current.color || seedColor, seedColor)}
              onChange={(e) => updateConfig({ mode: 'solid', color: e.target.value.toUpperCase() })}
              className="w-9 h-9 rounded border border-neutral-200 cursor-pointer shrink-0 bg-transparent p-0.5"
              aria-label="Chọn màu nền"
            />
            <input
              type="text"
              value={current.color || seedColor}
              onChange={(e) => updateConfig({ mode: 'solid', color: e.target.value })}
              placeholder="#A47B48"
              className="flex-1 px-2.5 py-1.5 text-xs font-mono uppercase border border-neutral-200 rounded-md"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-neutral-500 mr-1">Màu nhanh:</span>
            {quickSwatches.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => updateConfig({ mode: 'solid', color: hex })}
                className="w-5 h-5 rounded-full border border-black/15 hover:scale-110 transition-transform"
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>
        </div>
      )}

      {/* LINEAR GRADIENT */}
      {mode === 'gradient' && (
        <div className="space-y-3 bg-white p-3 rounded-lg border border-neutral-200">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Màu bắt đầu
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={normalizeToSixCharHex(
                    current.gradientFrom || effectiveColors.primaryHex,
                    effectiveColors.primaryHex
                  )}
                  onChange={(e) =>
                    updateConfig({ mode: 'gradient', gradientFrom: e.target.value.toUpperCase() })
                  }
                  className="w-8 h-8 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5"
                />
                <input
                  type="text"
                  value={current.gradientFrom || effectiveColors.primaryHex}
                  onChange={(e) => updateConfig({ mode: 'gradient', gradientFrom: e.target.value })}
                  className="w-full min-w-0 px-2 py-1.5 text-[11px] font-mono uppercase border border-neutral-200 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Màu kết thúc
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={normalizeToSixCharHex(
                    current.gradientTo || effectiveColors.darkHex,
                    effectiveColors.darkHex
                  )}
                  onChange={(e) =>
                    updateConfig({ mode: 'gradient', gradientTo: e.target.value.toUpperCase() })
                  }
                  className="w-8 h-8 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5"
                />
                <input
                  type="text"
                  value={current.gradientTo || effectiveColors.darkHex}
                  onChange={(e) => updateConfig({ mode: 'gradient', gradientTo: e.target.value })}
                  className="w-full min-w-0 px-2 py-1.5 text-[11px] font-mono uppercase border border-neutral-200 rounded-md"
                />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-medium text-neutral-600 inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#A47B48]" />
                Góc chuyển sắc (Linear)
              </label>
              <span className="text-[11px] font-mono font-semibold text-neutral-800">
                {current.gradientAngle ?? 135}°
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              step={5}
              value={current.gradientAngle ?? 135}
              onChange={(e) =>
                updateConfig({ mode: 'gradient', gradientAngle: Number(e.target.value) })
              }
              className="w-full accent-[#A47B48]"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {ANGLE_PRESETS.map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => updateConfig({ mode: 'gradient', gradientAngle: deg })}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded border ${
                    (current.gradientAngle ?? 135) === deg
                      ? 'bg-[#4A2E14] text-white border-[#4A2E14]'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {deg}°
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BACKGROUND IMAGE / PATTERN */}
      {mode === 'image' && (
        <div className="space-y-3 bg-white p-3 rounded-lg border border-neutral-200">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(current.imageMediaId || '', (newId) =>
                  updateConfig({ mode: 'image', imageMediaId: newId, imageUrl: '' })
                )
              }
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-md hover:bg-[#A47B48] transition-colors shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Chọn từ Media
            </button>
            <input
              type="text"
              value={current.imageUrl || ''}
              onChange={(e) =>
                updateConfig({
                  mode: 'image',
                  imageUrl: e.target.value,
                  imageMediaId: e.target.value.trim() ? '' : current.imageMediaId,
                })
              }
              placeholder={
                selectedMedia
                  ? `Đang dùng: ${selectedMedia.title}`
                  : 'Hoặc dán URL hình nền (/uploads/... hoặc https://...)'
              }
              className="flex-1 min-w-0 px-2.5 py-2 text-xs border border-neutral-200 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Lặp ảnh (Repeat)
              </label>
              <select
                value={current.imageRepeat || 'no-repeat'}
                onChange={(e) => {
                  const nextRepeat = e.target.value as BackgroundRepeat;
                  updateConfig({
                    mode: 'image',
                    imageRepeat: nextRepeat,
                    imageSize:
                      nextRepeat !== 'no-repeat' && (current.imageSize || 'cover') === 'cover'
                        ? 'auto'
                        : current.imageSize || 'cover',
                  });
                }}
                className="w-full px-2 py-1.5 text-xs border border-neutral-200 rounded-md bg-white"
              >
                {REPEAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Kích thước (Size)
              </label>
              <select
                value={current.imageSize || 'cover'}
                onChange={(e) =>
                  updateConfig({ mode: 'image', imageSize: e.target.value as BackgroundSize })
                }
                className="w-full px-2 py-1.5 text-xs border border-neutral-200 rounded-md bg-white"
              >
                {SIZE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Vị trí (Position)
              </label>
              <select
                value={current.imagePosition || 'center'}
                onChange={(e) =>
                  updateConfig({
                    mode: 'image',
                    imagePosition: e.target.value as BackgroundPosition,
                  })
                }
                className="w-full px-2 py-1.5 text-xs border border-neutral-200 rounded-md bg-white"
              >
                {POSITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Màu lớp phủ (Overlay)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={normalizeToSixCharHex(current.imageOverlayColor || '#000000', '#000000')}
                  onChange={(e) =>
                    updateConfig({
                      mode: 'image',
                      imageOverlayColor: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-8 h-8 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5"
                />
                <input
                  type="text"
                  value={current.imageOverlayColor || '#000000'}
                  onChange={(e) =>
                    updateConfig({ mode: 'image', imageOverlayColor: e.target.value })
                  }
                  className="flex-1 min-w-0 px-2 py-1.5 text-[11px] font-mono uppercase border border-neutral-200 rounded-md"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-neutral-600 inline-flex items-center gap-1">
                  <SlidersHorizontal className="w-3 h-3 text-[#A47B48]" />
                  Độ mờ lớp phủ
                </label>
                <span className="text-[11px] font-mono font-semibold text-neutral-800">
                  {current.imageOverlayOpacity ?? 0}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={85}
                step={5}
                value={current.imageOverlayOpacity ?? 0}
                onChange={(e) =>
                  updateConfig({
                    mode: 'image',
                    imageOverlayOpacity: Number(e.target.value),
                  })
                }
                className="w-full accent-[#A47B48]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
