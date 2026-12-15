import {
  ArrowLeftRight,
  Image as ImageIcon,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
} from 'lucide-react';
import { type CSSProperties, type MouseEvent, type PointerEvent, useRef, useState } from 'react';
import type {
  BackgroundMode,
  BackgroundPosition,
  BackgroundRepeat,
  BackgroundSize,
  BackgroundStyleConfig,
  BackgroundZoneKey,
  GradientStop,
  GradientType,
  MediaItem,
  SiteSettings,
} from '../types/cms';
import {
  buildGradientCss,
  getDefaultZoneSeedColor,
  getEffectiveThemeColors,
  getNormalizedGradientStops,
  getZoneMeta,
  normalizeToSixCharHex,
  resolveBackgroundConfigToStyle,
  resolveZoneBackgroundStyle,
} from '../utils/backgroundStyle';

interface BackgroundEditorProps {
  zoneKey?: BackgroundZoneKey;
  customValue?: BackgroundStyleConfig;
  customDefaultStyle?: CSSProperties;
  customDefaultSeedColor?: string;
  customDefaultDescription?: string;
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
  { id: 'gradient', label: 'Gradient' },
  { id: 'image', label: 'Hình nền' },
];

const GRADIENT_TYPE_OPTIONS: Array<{ value: GradientType; label: string }> = [
  { value: 'linear', label: 'Linear' },
  { value: 'radial', label: 'Radial' },
  { value: 'conic', label: 'Angular (Conic)' },
];

const ANGLE_PRESETS = [0, 45, 90, 135, 180];

const GRADIENT_PRESETS: Array<{
  label: string;
  type: GradientType;
  angle: number;
  stops: Array<{ color: string; position: number; opacity: number }>;
}> = [
  {
    label: 'Vàng đồng 3 điểm (Figma)',
    type: 'linear',
    angle: 90,
    stops: [
      { color: '#9A6935', position: 0, opacity: 100 },
      { color: '#DAA370', position: 53, opacity: 100 },
      { color: '#A6733F', position: 100, opacity: 100 },
    ],
  },
  {
    label: 'Ánh kim chéo',
    type: 'linear',
    angle: 135,
    stops: [
      { color: '#8C6230', position: 0, opacity: 100 },
      { color: '#D8A66E', position: 50, opacity: 100 },
      { color: '#754D22', position: 100, opacity: 100 },
    ],
  },
  {
    label: 'Kem cát ấm',
    type: 'linear',
    angle: 180,
    stops: [
      { color: '#FAF3E5', position: 0, opacity: 100 },
      { color: '#EFE1C6', position: 65, opacity: 100 },
      { color: '#E6D2AE', position: 100, opacity: 100 },
    ],
  },
];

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

function makeStopId(): string {
  return `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function BackgroundEditor({
  zoneKey,
  customValue,
  customDefaultStyle,
  customDefaultSeedColor,
  customDefaultDescription,
  title,
  settings,
  mediaLibrary,
  onChange,
  onOpenMediaPicker,
  compact = false,
}: BackgroundEditorProps) {
  const meta = zoneKey ? getZoneMeta(zoneKey) : undefined;
  const effectiveColors = getEffectiveThemeColors(settings);
  const seedColor =
    customDefaultSeedColor ||
    (zoneKey ? getDefaultZoneSeedColor(zoneKey, settings) : effectiveColors.primaryHex);
  const defaultDesc =
    customDefaultDescription || meta?.defaultDescription || 'Theo màu mặc định';

  const current: BackgroundStyleConfig =
    (zoneKey ? settings.backgrounds?.[zoneKey] : customValue) ?? { mode: 'inherit' };
  const mode: BackgroundMode = current.mode || 'inherit';

  const gradientType: GradientType =
    current.gradientType === 'radial' || current.gradientType === 'conic'
      ? current.gradientType
      : 'linear';
  const gradientAngle =
    typeof current.gradientAngle === 'number' && Number.isFinite(current.gradientAngle)
      ? current.gradientAngle
      : 90;
  const stops = getNormalizedGradientStops(
    current,
    effectiveColors.primaryHex,
    effectiveColors.darkHex
  );

  const [selectedStopId, setSelectedStopId] = useState<string>(() => stops[0]?.id || 'stop-start');
  const draggingStopIdRef = useRef<string | null>(null);
  const barTrackRef = useRef<HTMLDivElement | null>(null);

  const activeStopId = stops.some((s) => s.id === selectedStopId)
    ? selectedStopId
    : stops[0]?.id || '';

  const previewStyle = zoneKey
    ? resolveZoneBackgroundStyle(zoneKey, settings, mediaLibrary)
    : resolveBackgroundConfigToStyle(
        current,
        customDefaultStyle ?? { backgroundColor: '#FFFFFF' },
        mediaLibrary,
        seedColor
      );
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

  const commitStops = (nextStops: GradientStop[], extraPatch?: Partial<BackgroundStyleConfig>) => {
    const sorted = [...nextStops].sort((a, b) => a.position - b.position);
    updateConfig({
      mode: 'gradient',
      gradientType,
      gradientAngle,
      gradientStops: nextStops,
      gradientFrom: sorted[0]?.color || effectiveColors.primaryHex,
      gradientTo: sorted[sorted.length - 1]?.color || effectiveColors.darkHex,
      ...extraPatch,
    });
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
      const initialStops: GradientStop[] =
        current.gradientStops && current.gradientStops.length >= 2
          ? current.gradientStops
          : [
              { id: 'st-0', color: '#9A6935', position: 0, opacity: 100 },
              { id: 'st-1', color: '#DAA370', position: 53, opacity: 100 },
              { id: 'st-2', color: '#A6733F', position: 100, opacity: 100 },
            ];
      setSelectedStopId(initialStops[0].id);
      updateConfig({
        mode: 'gradient',
        gradientType: current.gradientType || 'linear',
        gradientAngle: typeof current.gradientAngle === 'number' ? current.gradientAngle : 90,
        gradientStops: initialStops,
        gradientFrom: initialStops[0].color,
        gradientTo: initialStops[initialStops.length - 1].color,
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

  const handleAddStop = (atPosition?: number) => {
    const sorted = [...stops].sort((a, b) => a.position - b.position);
    let targetPos = typeof atPosition === 'number' ? Math.round(atPosition) : 50;
    if (typeof atPosition !== 'number') {
      // Find largest gap between adjacent stops so the new stop lands nicely in between
      let bestGap = -1;
      let bestMid = 50;
      for (let i = 0; i < sorted.length - 1; i++) {
        const gap = sorted[i + 1].position - sorted[i].position;
        if (gap > bestGap) {
          bestGap = gap;
          bestMid = Math.round((sorted[i].position + sorted[i + 1].position) / 2);
        }
      }
      targetPos = bestMid;
    }
    targetPos = Math.max(0, Math.min(100, targetPos));
    const activeStop = stops.find((s) => s.id === activeStopId) ?? sorted[0];
    const newStop: GradientStop = {
      id: makeStopId(),
      color: activeStop?.color || '#DAA370',
      position: targetPos,
      opacity: 100,
    };
    const next = [...stops, newStop].sort((a, b) => a.position - b.position);
    setSelectedStopId(newStop.id);
    commitStops(next);
  };

  const handleRemoveStop = (id: string) => {
    if (stops.length <= 2) return;
    const next = stops.filter((s) => s.id !== id);
    if (activeStopId === id && next[0]) {
      setSelectedStopId(next[0].id);
    }
    commitStops(next);
  };

  const handleUpdateStop = (id: string, patch: Partial<GradientStop>) => {
    const next = stops.map((s) => (s.id === id ? { ...s, ...patch } : s));
    commitStops(next);
  };

  const handleFlipGradient = () => {
    const flipped = stops
      .map((s) => ({ ...s, position: 100 - s.position }))
      .sort((a, b) => a.position - b.position);
    commitStops(flipped);
  };

  const handleRotateAngle = () => {
    const nextAngle = (gradientAngle + 45) % 360;
    commitStops(stops, { gradientAngle: nextAngle });
  };

  const positionFromClientX = (clientX: number): number => {
    const track = barTrackRef.current;
    if (!track) return 50;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return 50;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  };

  const handleStopPointerDown = (e: PointerEvent<HTMLButtonElement>, stopId: string) => {
    e.stopPropagation();
    setSelectedStopId(stopId);
    draggingStopIdRef.current = stopId;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStopPointerMove = (e: PointerEvent<HTMLButtonElement>, stopId: string) => {
    if (draggingStopIdRef.current !== stopId) return;
    const pct = positionFromClientX(e.clientX);
    handleUpdateStop(stopId, { position: pct });
  };

  const handleStopPointerUp = (e: PointerEvent<HTMLButtonElement>, stopId: string) => {
    if (draggingStopIdRef.current === stopId) {
      draggingStopIdRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleTrackClick = (e: MouseEvent<HTMLDivElement>) => {
    const pct = positionFromClientX(e.clientX);
    handleAddStop(pct);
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

  const trackPreviewGradient = buildGradientCss('linear', 90, stops);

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
            <span className="truncate">{title || meta?.label || 'Tùy biến nền'}</span>
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            {mode === 'inherit' ? `Đang dùng mặc định: ${defaultDesc}` : 'Đang tùy biến riêng'}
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
                ? `${gradientType === 'radial' ? 'Radial' : gradientType === 'conic' ? 'Angular' : 'Linear'} · ${stops.length} điểm${gradientType !== 'radial' ? ` · ${gradientAngle}°` : ''}`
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

      {/* FIGMA-STYLE MULTI-STOP GRADIENT */}
      {mode === 'gradient' && (
        <div className="space-y-3 bg-[#1E1E1E] text-neutral-100 p-3.5 rounded-lg border border-neutral-800 shadow-inner">
          {/* Top toolbar: Type selector + Flip + Rotate */}
          <div className="flex items-center justify-between gap-2">
            <select
              value={gradientType}
              onChange={(e) =>
                commitStops(stops, { gradientType: e.target.value as GradientType })
              }
              className="px-2.5 py-1.5 text-xs font-medium bg-[#2C2C2C] text-white border border-neutral-700 rounded-md focus:outline-none focus:border-[#0D99FF]"
              aria-label="Kiểu Gradient"
            >
              {GRADIENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              {gradientType !== 'radial' && (
                <div className="flex items-center bg-[#2C2C2C] border border-neutral-700 rounded-md px-2 py-1">
                  <input
                    type="number"
                    min={0}
                    max={360}
                    value={gradientAngle}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        commitStops(stops, { gradientAngle: ((Math.round(val) % 360) + 360) % 360 });
                      }
                    }}
                    className="w-10 bg-transparent text-xs font-mono text-right text-white focus:outline-none tabular-nums"
                    aria-label="Góc xoay độ"
                  />
                  <span className="text-[11px] text-neutral-400 ml-0.5">°</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleFlipGradient}
                title="Đảo chiều các điểm màu"
                className="p-1.5 rounded-md bg-[#2C2C2C] hover:bg-[#3A3A3A] text-neutral-200 border border-neutral-700 transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>

              {gradientType !== 'radial' && (
                <button
                  type="button"
                  onClick={handleRotateAngle}
                  title="Xoay góc +45°"
                  className="p-1.5 rounded-md bg-[#2C2C2C] hover:bg-[#3A3A3A] text-neutral-200 border border-neutral-700 transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Visual Interactive Gradient Bar + Draggable Stop Handles */}
          <div className="pt-8 pb-1 px-2 select-none">
            <div
              ref={barTrackRef}
              onClick={handleTrackClick}
              title="Nhấn vào thanh màu để thêm điểm màu mới, hoặc kéo thả các chốt màu"
              className="relative h-8 w-full rounded-md border border-white/15 cursor-crosshair shadow-md"
              style={{ backgroundImage: trackPreviewGradient }}
            >
              {stops.map((stop) => {
                const isSelected = stop.id === activeStopId;
                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedStopId(stop.id);
                    }}
                    onPointerDown={(e) => handleStopPointerDown(e, stop.id)}
                    onPointerMove={(e) => handleStopPointerMove(e, stop.id)}
                    onPointerUp={(e) => handleStopPointerUp(e, stop.id)}
                    style={{ left: `${stop.position}%` }}
                    title={`${stop.color} (${stop.position}%) — Kéo để di chuyển`}
                    className={`absolute -top-8 -translate-x-1/2 w-6 h-6 rounded-md p-0.5 flex items-center justify-center cursor-ew-resize touch-none transition-shadow ${
                      isSelected
                        ? 'bg-[#0D99FF] ring-2 ring-[#0D99FF]/50 z-20'
                        : 'bg-[#383838] hover:bg-[#4A4A4A] z-10'
                    }`}
                  >
                    <span
                      className="w-full h-full rounded-[3px] border border-black/30 block"
                      style={{ backgroundColor: stop.color }}
                    />
                    <span
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent ${
                        isSelected ? 'border-t-[#0D99FF]' : 'border-t-[#383838]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick angle buttons */}
          {gradientType !== 'radial' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-neutral-400 mr-0.5">Góc nhanh:</span>
              {ANGLE_PRESETS.map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => commitStops(stops, { gradientAngle: deg })}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded border transition-colors ${
                    gradientAngle === deg
                      ? 'bg-[#0D99FF] text-white border-[#0D99FF]'
                      : 'bg-[#2C2C2C] text-neutral-300 border-neutral-700 hover:bg-[#3A3A3A]'
                  }`}
                >
                  {deg}°
                </button>
              ))}
            </div>
          )}

          {/* Stops header + Add button */}
          <div className="pt-1 border-t border-neutral-700/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">
                Stops ({stops.length})
              </span>
              <button
                type="button"
                onClick={() => handleAddStop()}
                title="Thêm điểm màu (Stop)"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-200 hover:text-white hover:bg-[#333333] rounded transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm màu
              </button>
            </div>

            {/* Stops rows matching Figma UI */}
            <div className="space-y-1">
              {stops.map((stop) => {
                const isSelected = stop.id === activeStopId;
                const opacity = typeof stop.opacity === 'number' ? stop.opacity : 100;
                return (
                  <div
                    key={stop.id}
                    onClick={() => setSelectedStopId(stop.id)}
                    className={`flex items-center gap-1.5 px-1.5 py-1 rounded-md transition-colors ${
                      isSelected ? 'bg-[#2A3950]' : 'hover:bg-[#2A2A2A]'
                    }`}
                  >
                    {/* Position % */}
                    <div className="flex items-center bg-[#2C2C2C] border border-neutral-700/80 rounded px-1.5 py-1 w-14 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={stop.position}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) {
                            handleUpdateStop(stop.id, {
                              position: Math.max(0, Math.min(100, Math.round(v))),
                            });
                          }
                        }}
                        className="w-full bg-transparent text-[11px] font-mono text-white focus:outline-none tabular-nums"
                        aria-label="Vị trí điểm màu (%)"
                      />
                      <span className="text-[10px] text-neutral-400">%</span>
                    </div>

                    {/* Color swatch + HEX + Opacity % */}
                    <div className="flex-1 min-w-0 flex items-center gap-1.5 bg-[#2C2C2C] border border-neutral-700/80 rounded px-1.5 py-1">
                      <input
                        type="color"
                        value={normalizeToSixCharHex(stop.color, '#A47B48')}
                        onChange={(e) =>
                          handleUpdateStop(stop.id, { color: e.target.value.toUpperCase() })
                        }
                        className="w-5 h-5 rounded border border-white/15 cursor-pointer shrink-0 bg-transparent p-0"
                        aria-label="Chọn màu stop"
                      />
                      <input
                        type="text"
                        value={stop.color.replace(/^#/, '')}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/^#/, '').slice(0, 6);
                          handleUpdateStop(stop.id, { color: `#${cleaned.toUpperCase()}` });
                        }}
                        className="w-16 min-w-0 flex-1 bg-transparent text-[11px] font-mono uppercase text-white focus:outline-none"
                        placeholder="9A6935"
                        aria-label="Mã màu Hex"
                      />
                      <div className="flex items-center border-l border-neutral-700 pl-1.5 w-12 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={opacity}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v)) {
                              handleUpdateStop(stop.id, {
                                opacity: Math.max(0, Math.min(100, Math.round(v))),
                              });
                            }
                          }}
                          className="w-full bg-transparent text-[11px] font-mono text-right text-white focus:outline-none tabular-nums"
                          aria-label="Độ đậm (%)"
                        />
                        <span className="text-[10px] text-neutral-400 ml-0.5">%</span>
                      </div>
                    </div>

                    {/* Remove stop button */}
                    <button
                      type="button"
                      disabled={stops.length <= 2}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveStop(stop.id);
                      }}
                      title={
                        stops.length <= 2 ? 'Cần tối thiểu 2 điểm màu' : 'Xóa điểm màu này'
                      }
                      className="p-1 text-neutral-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed rounded hover:bg-[#3A3A3A] shrink-0"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Gradient Presets */}
          <div className="pt-2 border-t border-neutral-700/80 space-y-1.5">
            <span className="text-[10px] text-neutral-400 block">Mẫu chuyển sắc nhanh:</span>
            <div className="flex flex-wrap gap-1.5">
              {GRADIENT_PRESETS.map((preset) => {
                const presetStops: GradientStop[] = preset.stops.map((s, idx) => ({
                  id: `pre-${idx}-${s.position}`,
                  ...s,
                }));
                const bg = buildGradientCss(preset.type, preset.angle, presetStops);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const cloned = preset.stops.map((s) => ({
                        id: makeStopId(),
                        ...s,
                      }));
                      setSelectedStopId(cloned[0].id);
                      commitStops(cloned, {
                        gradientType: preset.type,
                        gradientAngle: preset.angle,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-medium bg-[#2C2C2C] hover:bg-[#3A3A3A] text-neutral-200 border border-neutral-700 rounded-md transition-colors"
                  >
                    <span
                      className="w-4 h-3 rounded-sm border border-white/20 shrink-0"
                      style={{ backgroundImage: bg }}
                    />
                    {preset.label}
                  </button>
                );
              })}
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
