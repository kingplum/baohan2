import { Image as ImageIcon, X } from 'lucide-react';
import { useState } from 'react';
import {
  BackgroundStyleConfig,
  BackgroundZoneKey,
  DifferentiatorIconKey,
  HotelCMSState,
  InlineEditTarget,
} from '../types/cms';
import {
  getEffectiveThemeColors,
  hexToRgba,
  normalizeToSixCharHex,
  resolveRoomFeaturedBadgeStyle,
} from '../utils/backgroundStyle';
import {
  DIFFERENTIATOR_ICON_OPTIONS,
  DifferentiatorIcon,
} from '../utils/differentiatorIcons';
import { resolveMedia } from '../utils/storage';
import { BackgroundEditor } from './BackgroundEditor';
import { ResilientImage } from './ResilientImage';

const ROOM_DETAIL_BG_OPTIONS: Array<{ key: BackgroundZoneKey; label: string }> = [
  { key: 'roomDetailOverview', label: 'Tổng quan & Ảnh phòng' },
  { key: 'roomDetailHighlights', label: 'Tiện ích nổi bật' },
  { key: 'roomDetailAmenities', label: 'Phòng bao gồm' },
  { key: 'roomDetailOthers', label: 'Phòng khác' },
  { key: 'roomDetailCta', label: 'Nút Liên hệ đặt phòng' },
];

interface InlineEditDrawerProps {
  target: InlineEditTarget | null;
  cmsState: HotelCMSState;
  onClose: () => void;
  onUpdateState: (updater: (prev: HotelCMSState) => HotelCMSState) => void;
  onOpenMediaPicker: (currentMediaId: string, onPicked: (newId: string) => void) => void;
}

export function InlineEditDrawer({
  target,
  cmsState,
  onClose,
  onUpdateState,
  onOpenMediaPicker,
}: InlineEditDrawerProps) {
  const [activeRoomDetailZone, setActiveRoomDetailZone] =
    useState<BackgroundZoneKey>('roomDetailOverview');

  if (!target) return null;

  const updateZoneBackground = (
    zoneKey: BackgroundZoneKey,
    nextConfig: BackgroundStyleConfig | undefined
  ) => {
    onUpdateState((prev) => {
      const nextMap = { ...(prev.settings.backgrounds ?? {}) };
      if (!nextConfig || nextConfig.mode === 'inherit') {
        delete nextMap[zoneKey];
      } else {
        nextMap[zoneKey] = nextConfig;
      }
      return {
        ...prev,
        settings: {
          ...prev.settings,
          backgrounds: nextMap,
        },
      };
    });
  };

  const renderBody = () => {
    if (target.type === 'hero') {
      const heroMedia = resolveMedia(cmsState.mediaLibrary, cmsState.hero.mediaId);
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ảnh nền Hero
            </label>
            <div className="relative aspect-[16/9] rounded-lg overflow-hidden border border-neutral-200">
              <ResilientImage
                src={heroMedia?.url}
                alt={heroMedia?.alt || 'Hero Banner'}
                className="w-full h-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(cmsState.hero.mediaId, (newId) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, mediaId: newId },
                  }))
                )
              }
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Đổi ảnh Hero từ Thư viện Media
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Dòng dẫn PC (Italic)
            </label>
            <input
              type="text"
              value={cmsState.hero.kicker}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  hero: { ...prev.hero, kicker: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Tiêu đề chính PC
            </label>
            <textarea
              rows={3}
              value={cmsState.hero.headline}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  hero: { ...prev.hero, headline: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Tiêu đề Mobile & Mô tả ngắn
            </label>
            <textarea
              rows={2}
              value={cmsState.hero.mobileHeadline}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  hero: { ...prev.hero, mobileHeadline: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg mb-2"
            />
            <input
              type="text"
              value={cmsState.hero.subheadline}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  hero: { ...prev.hero, subheadline: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div className="pt-2 border-t border-neutral-200 space-y-2">
            <label className="block text-xs font-medium text-neutral-700">
              4 Chỉ số thống kê (63 / 128 / 120 / 08)
            </label>
            {cmsState.keyFacts.map((fact, idx) => (
              <div key={fact.id} className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={fact.value}
                  onChange={(e) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      keyFacts: prev.keyFacts.map((f, i) =>
                        i === idx ? { ...f, value: e.target.value } : f
                      ),
                    }))
                  }
                  className="px-2.5 py-1.5 text-xs font-semibold border border-neutral-200 rounded tabular-nums"
                />
                <input
                  type="text"
                  value={fact.label}
                  onChange={(e) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      keyFacts: prev.keyFacts.map((f, i) =>
                        i === idx ? { ...f, label: e.target.value } : f
                      ),
                    }))
                  }
                  className="col-span-2 px-2.5 py-1.5 text-xs border border-neutral-200 rounded"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-neutral-200">
            <BackgroundEditor
              zoneKey="heroKeyFacts"
              title="Màu / Hình nền thanh 4 chữ số Hero"
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground('heroKeyFacts', cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    if (target.type === 'about') {
      const mainMedia = resolveMedia(cmsState.mediaLibrary, cmsState.about.mediaId);
      const subMedia = resolveMedia(cmsState.mediaLibrary, cmsState.about.secondaryMediaId);
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                Ảnh chính
              </label>
              <div className="aspect-[4/3] rounded overflow-hidden border border-neutral-200">
                <ResilientImage
                  src={mainMedia?.url}
                  alt="Ảnh chính"
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenMediaPicker(cmsState.about.mediaId, (newId) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      about: { ...prev.about, mediaId: newId },
                    }))
                  )
                }
                className="mt-1.5 w-full py-1.5 text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 rounded"
              >
                Đổi ảnh chính
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                Ảnh lồng góc trái
              </label>
              <div className="aspect-[4/3] rounded overflow-hidden border border-neutral-200">
                <ResilientImage
                  src={subMedia?.url}
                  alt="Ảnh phụ"
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenMediaPicker(cmsState.about.secondaryMediaId, (newId) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      about: { ...prev.about, secondaryMediaId: newId },
                    }))
                  )
                }
                className="mt-1.5 w-full py-1.5 text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 rounded"
              >
                Đổi ảnh phụ
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Tiêu đề mục</label>
            <input
              type="text"
              value={cmsState.about.title}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  about: { ...prev.about, title: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nội dung giới thiệu
            </label>
            <textarea
              rows={4}
              value={cmsState.about.lead}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  about: { ...prev.about, lead: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Số trên huy hiệu tròn
              </label>
              <input
                type="text"
                value={cmsState.about.badgeValue}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    about: { ...prev.about, badgeValue: e.target.value },
                  }))
                }
                className="w-full px-3 py-1.5 text-sm border border-neutral-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Nhãn huy hiệu tròn
              </label>
              <input
                type="text"
                value={cmsState.about.badgeLabel}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    about: { ...prev.about, badgeLabel: e.target.value },
                  }))
                }
                className="w-full px-3 py-1.5 text-sm border border-neutral-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-200 space-y-3">
            <BackgroundEditor
              zoneKey="homeAboutBadge"
              title="Màu / Hình nền huy hiệu tròn"
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground('homeAboutBadge', cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
            <BackgroundEditor
              zoneKey="homeAbout"
              title="Nền section Giới thiệu"
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground('homeAbout', cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    if (target.type === 'room') {
      const room = cmsState.rooms.find((r) => r.id === target.roomId);
      if (!room) return null;
      const roomMedia = resolveMedia(cmsState.mediaLibrary, room.coverMediaId);
      const patchRoom = (patch: Partial<typeof room>) =>
        onUpdateState((prev) => ({
          ...prev,
          rooms: prev.rooms.map((r) => (r.id === room.id ? { ...r, ...patch } : r)),
        }));

      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ảnh bìa phòng
            </label>
            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-neutral-200">
              <ResilientImage
                src={roomMedia?.url}
                alt={room.name}
                className="w-full h-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(room.coverMediaId, (newId) => patchRoom({ coverMediaId: newId }))
              }
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Đổi ảnh phòng
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Tên hạng phòng</label>
            <input
              type="text"
              value={room.name}
              onChange={(e) => patchRoom({ name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Thông số ngắn trên thẻ
            </label>
            <input
              type="text"
              value={room.shortSpec}
              onChange={(e) => patchRoom({ shortSpec: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Giá / đêm (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={room.pricePerNight}
                onChange={(e) => patchRoom({ pricePerNight: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
              />
            </div>
            <div className="space-y-1.5 pt-3">
              <label className="flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(room.showOnHome)}
                  onChange={(e) => patchRoom({ showOnHome: e.target.checked })}
                  className="w-4 h-4 accent-[#A47B48] rounded"
                />
                Hiện ở Trang chủ
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={room.featured}
                  onChange={(e) => patchRoom({ featured: e.target.checked })}
                  className="w-4 h-4 accent-[#A47B48] rounded"
                />
                Gắn nhãn “Nổi bật”
              </label>
            </div>

            {room.featured && (
              <div className="pt-2.5 space-y-2.5 border-t border-neutral-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-neutral-700">
                    Xem trước nhãn:
                  </span>
                  <span
                    className="px-2.5 py-0.5 text-[10px] font-semibold shadow-sm border border-black/10"
                    style={resolveRoomFeaturedBadgeStyle(
                      room,
                      cmsState.settings,
                      cmsState.mediaLibrary
                    )}
                  >
                    Nổi bật
                  </span>
                </div>

                <BackgroundEditor
                  customValue={room.featuredBadgeBg}
                  customDefaultStyle={{ backgroundColor: '#FFFFFF' }}
                  customDefaultSeedColor={getEffectiveThemeColors(cmsState.settings).primaryHex}
                  customDefaultDescription="Nền trắng #FFFFFF"
                  title="Màu / Hình nền nhãn “Nổi bật”"
                  settings={cmsState.settings}
                  mediaLibrary={cmsState.mediaLibrary}
                  onChange={(cfg) => patchRoom({ featuredBadgeBg: cfg })}
                  onOpenMediaPicker={onOpenMediaPicker}
                  compact
                />

                <div className="p-2.5 rounded-lg border border-neutral-200 bg-white space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-medium text-neutral-700">
                      Màu chữ “Nổi bật”
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => patchRoom({ featuredBadgeTextColor: '#4A2E14' })}
                        className="w-5 h-5 rounded-full border border-black/20"
                        style={{ backgroundColor: '#4A2E14' }}
                        title="Nâu trầm #4A2E14"
                      />
                      <button
                        type="button"
                        onClick={() => patchRoom({ featuredBadgeTextColor: '#FFFFFF' })}
                        className="w-5 h-5 rounded-full border border-black/20"
                        style={{ backgroundColor: '#FFFFFF' }}
                        title="Trắng #FFFFFF"
                      />
                      {room.featuredBadgeTextColor && (
                        <button
                          type="button"
                          onClick={() => patchRoom({ featuredBadgeTextColor: undefined })}
                          className="text-[10px] text-neutral-500 hover:text-neutral-800 underline ml-1"
                        >
                          Tự động
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={normalizeToSixCharHex(
                        room.featuredBadgeTextColor ||
                          (room.featuredBadgeBg && room.featuredBadgeBg.mode !== 'inherit'
                            ? '#FFFFFF'
                            : '#4A2E14'),
                        '#4A2E14'
                      )}
                      onChange={(e) =>
                        patchRoom({ featuredBadgeTextColor: e.target.value.toUpperCase() })
                      }
                      className="w-8 h-8 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5"
                    />
                    <input
                      type="text"
                      value={
                        room.featuredBadgeTextColor ||
                        (room.featuredBadgeBg && room.featuredBadgeBg.mode !== 'inherit'
                          ? '#FFFFFF'
                          : '#4A2E14')
                      }
                      onChange={(e) => patchRoom({ featuredBadgeTextColor: e.target.value })}
                      className="flex-1 min-w-0 px-2 py-1 text-xs font-mono uppercase border border-neutral-200 rounded-md"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Diện tích (m²)
              </label>
              <input
                type="number"
                min={10}
                value={room.areaSqm}
                onChange={(e) => patchRoom({ areaSqm: Number(e.target.value) || 20 })}
                className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Số khách tối đa
              </label>
              <input
                type="number"
                min={1}
                max={8}
                value={room.maxGuests}
                onChange={(e) => patchRoom({ maxGuests: Number(e.target.value) || 2 })}
                className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                View phòng
              </label>
              <input
                type="text"
                value={room.viewLabel}
                onChange={(e) => patchRoom({ viewLabel: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Loại giường
              </label>
              <input
                type="text"
                value={room.bedType}
                onChange={(e) => patchRoom({ bedType: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Mô tả chi tiết
            </label>
            <textarea
              rows={3}
              value={room.description}
              onChange={(e) => patchRoom({ description: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-neutral-200 space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-neutral-800 mb-1">
                Màu / Hình nền trang Chi tiết phòng
              </label>
              <select
                value={activeRoomDetailZone}
                onChange={(e) => setActiveRoomDetailZone(e.target.value as BackgroundZoneKey)}
                className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white text-neutral-800"
              >
                {ROOM_DETAIL_BG_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <BackgroundEditor
              zoneKey={activeRoomDetailZone}
              title={`Nền: ${
                ROOM_DETAIL_BG_OPTIONS.find((o) => o.key === activeRoomDetailZone)?.label ?? ''
              }`}
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground(activeRoomDetailZone, cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    if (target.type === 'service') {
      const srv = cmsState.services.find((s) => s.id === target.serviceId);
      if (!srv) return null;
      const srvMedia = resolveMedia(cmsState.mediaLibrary, srv.mediaId);
      const patchService = (patch: Partial<typeof srv>) =>
        onUpdateState((prev) => ({
          ...prev,
          services: prev.services.map((s) => (s.id === srv.id ? { ...s, ...patch } : s)),
        }));

      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ảnh dịch vụ
            </label>
            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-neutral-200">
              <ResilientImage
                src={srvMedia?.url}
                alt={srv.title}
                className="w-full h-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(srv.mediaId, (newId) => patchService({ mediaId: newId }))
              }
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Đổi ảnh dịch vụ
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Nhãn góc trên</label>
            <input
              type="text"
              value={srv.tagLabel}
              onChange={(e) => patchService({ tagLabel: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Tiêu đề</label>
            <input
              type="text"
              value={srv.title}
              onChange={(e) => patchService({ title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Mô tả ngắn</label>
            <textarea
              rows={2}
              value={srv.subtitle}
              onChange={(e) => patchService({ subtitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
        </div>
      );
    }

    if (target.type === 'quote') {
      const qMedia = resolveMedia(cmsState.mediaLibrary, cmsState.quoteBanner.mediaId);
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ảnh nền Biểu ngữ Vịnh Hạ Long
            </label>
            <div className="aspect-[16/9] rounded-lg overflow-hidden border border-neutral-200">
              <ResilientImage
                src={qMedia?.url}
                alt="Banner Vịnh Hạ Long"
                className="w-full h-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(cmsState.quoteBanner.mediaId, (newId) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    quoteBanner: { ...prev.quoteBanner, mediaId: newId },
                  }))
                )
              }
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Đổi ảnh nền Biểu ngữ
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Câu khẩu hiệu chính
            </label>
            <input
              type="text"
              value={cmsState.quoteBanner.englishTitle}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  quoteBanner: { ...prev.quoteBanner, englishTitle: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Phụ đề tiếng Việt
            </label>
            <input
              type="text"
              value={cmsState.quoteBanner.vietnameseSubtitle}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  quoteBanner: { ...prev.quoteBanner, vietnameseSubtitle: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
        </div>
      );
    }

    if (target.type === 'location' || target.type === 'contact') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Tiêu đề vị trí
            </label>
            <input
              type="text"
              value={cmsState.contact.sectionTitle}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  contact: { ...prev.contact, sectionTitle: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Địa chỉ hiển thị
            </label>
            <input
              type="text"
              value={cmsState.contact.addressShort}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  contact: { ...prev.contact, addressShort: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Hotline</label>
            <input
              type="text"
              value={cmsState.contact.phone}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  contact: { ...prev.contact, phone: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Email</label>
            <input
              type="email"
              value={cmsState.contact.email}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  contact: { ...prev.contact, email: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div className="pt-2 border-t border-neutral-200">
            <BackgroundEditor
              zoneKey={target.type === 'contact' ? 'footer' : 'homeLocation'}
              title={
                target.type === 'contact' ? 'Màu / Hình nền Footer' : 'Nền section Vị trí & Bản đồ'
              }
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) =>
                updateZoneBackground(target.type === 'contact' ? 'footer' : 'homeLocation', cfg)
              }
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    if (target.type === 'about_page_hero') {
      const heroMedia = resolveMedia(cmsState.mediaLibrary, cmsState.aboutPage.heroMediaId);
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ảnh nền Hero (Về chúng tôi)
            </label>
            <div className="aspect-[16/9] rounded-lg overflow-hidden border border-neutral-200">
              <ResilientImage
                src={heroMedia?.url}
                alt={cmsState.aboutPage.heroTitle}
                className="w-full h-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(cmsState.aboutPage.heroMediaId, (newId) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    aboutPage: { ...prev.aboutPage, heroMediaId: newId },
                  }))
                )
              }
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 rounded-lg"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Đổi ảnh Hero
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Dòng dẫn</label>
            <input
              type="text"
              value={cmsState.aboutPage.heroEyebrow}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, heroEyebrow: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Tiêu đề chính</label>
            <textarea
              rows={2}
              value={cmsState.aboutPage.heroTitle}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, heroTitle: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
        </div>
      );
    }

    if (target.type === 'about_page_vision') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Tiêu đề mục</label>
            <input
              type="text"
              value={cmsState.aboutPage.orientationTitle}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, orientationTitle: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nội dung Tầm nhìn
            </label>
            <textarea
              rows={3}
              value={cmsState.aboutPage.visionText}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, visionText: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nhãn vòng tròn Tầm nhìn
            </label>
            <input
              type="text"
              value={cmsState.aboutPage.visionCircleLabel}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, visionCircleLabel: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nội dung Sứ mệnh
            </label>
            <textarea
              rows={3}
              value={cmsState.aboutPage.missionText}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, missionText: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nhãn vòng tròn Sứ mệnh
            </label>
            <input
              type="text"
              value={cmsState.aboutPage.missionCircleLabel}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, missionCircleLabel: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>

          <div className="pt-2 border-t border-neutral-200">
            <BackgroundEditor
              zoneKey="aboutVision"
              title="Nền section Tầm nhìn & Sứ mệnh"
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground('aboutVision', cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    if (target.type === 'about_page_diff') {
      return (
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-800">
              4 Ảnh nổi bật
            </label>
            {cmsState.aboutPage.photoStrip.map((photo, idx) => (
              <div key={photo.id} className="flex items-center gap-2 p-2 border border-neutral-200 rounded-lg">
                <div className="w-14 h-10 rounded overflow-hidden shrink-0">
                  <ResilientImage
                    src={resolveMedia(cmsState.mediaLibrary, photo.mediaId)?.url}
                    alt={photo.label}
                    className="w-full h-full object-cover"
                  />
                </div>
                <input
                  type="text"
                  value={photo.label}
                  onChange={(e) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      aboutPage: {
                        ...prev.aboutPage,
                        photoStrip: prev.aboutPage.photoStrip.map((p, i) =>
                          i === idx ? { ...p, label: e.target.value } : p
                        ),
                      },
                    }))
                  }
                  className="flex-1 px-2 py-1 text-xs border border-neutral-200 rounded"
                />
                <button
                  type="button"
                  onClick={() =>
                    onOpenMediaPicker(photo.mediaId, (newId) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: {
                          ...prev.aboutPage,
                          photoStrip: prev.aboutPage.photoStrip.map((p, i) =>
                            i === idx ? { ...p, mediaId: newId } : p
                          ),
                        },
                      }))
                    )
                  }
                  className="px-2 py-1 text-[11px] font-medium bg-neutral-100 rounded hover:bg-neutral-200 shrink-0"
                >
                  Đổi ảnh
                </button>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-neutral-200 space-y-2.5">
            <label className="block text-xs font-semibold text-neutral-800">
              4 Điểm khác biệt
            </label>
            {cmsState.aboutPage.differentiators.map((d, idx) => (
              <div key={d.id} className="p-2.5 border border-neutral-200 rounded-lg space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 text-[#A47B48] flex items-center justify-center shrink-0">
                    <DifferentiatorIcon
                      iconKey={d.iconKey}
                      customIconMediaId={d.customIconMediaId}
                      mediaLibrary={cmsState.mediaLibrary}
                      className={d.customIconMediaId ? 'w-7 h-7' : 'w-5 h-5'}
                    />
                  </div>
                  <select
                    value={d.iconKey}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: {
                          ...prev.aboutPage,
                          differentiators: prev.aboutPage.differentiators.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  iconKey: e.target.value as DifferentiatorIconKey,
                                  customIconMediaId: undefined,
                                }
                              : item
                          ),
                        },
                      }))
                    }
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-neutral-200 rounded bg-neutral-50"
                  >
                    {DIFFERENTIATOR_ICON_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMediaPicker(d.customIconMediaId || '', (newId) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          aboutPage: {
                            ...prev.aboutPage,
                            differentiators: prev.aboutPage.differentiators.map((item, i) =>
                              i === idx ? { ...item, customIconMediaId: newId } : item
                            ),
                          },
                        }))
                      )
                    }
                    className="px-2 py-1 text-[10px] font-medium bg-neutral-100 hover:bg-neutral-200 rounded shrink-0"
                  >
                    Ảnh icon
                  </button>
                  {d.customIconMediaId && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          aboutPage: {
                            ...prev.aboutPage,
                            differentiators: prev.aboutPage.differentiators.map((item, i) =>
                              i === idx ? { ...item, customIconMediaId: undefined } : item
                            ),
                          },
                        }))
                      }
                      className="p-1 text-neutral-500 hover:text-red-600 rounded border border-neutral-200"
                      title="Dùng lại icon có sẵn"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={d.title}
                  onChange={(e) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      aboutPage: {
                        ...prev.aboutPage,
                        differentiators: prev.aboutPage.differentiators.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        ),
                      },
                    }))
                  }
                  className="w-full px-2.5 py-1 text-xs font-semibold border border-neutral-200 rounded"
                />
                <input
                  type="text"
                  value={d.subtitle}
                  onChange={(e) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      aboutPage: {
                        ...prev.aboutPage,
                        differentiators: prev.aboutPage.differentiators.map((item, i) =>
                          i === idx ? { ...item, subtitle: e.target.value } : item
                        ),
                      },
                    }))
                  }
                  className="w-full px-2.5 py-1 text-xs border border-neutral-200 rounded"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-neutral-200">
            <BackgroundEditor
              zoneKey="aboutDiff"
              title="Nền section Điểm khác biệt"
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground('aboutDiff', cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    if (target.type === 'about_page_branches') {
      const sideMedia = resolveMedia(cmsState.mediaLibrary, cmsState.aboutPage.branchesSideMediaId);
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ảnh tòa nhà bên phải
            </label>
            <div className="aspect-[16/10] rounded-lg overflow-hidden border border-neutral-200">
              <ResilientImage
                src={sideMedia?.url}
                alt="Hệ thống Bảo Hân"
                className="w-full h-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(cmsState.aboutPage.branchesSideMediaId, (newId) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    aboutPage: { ...prev.aboutPage, branchesSideMediaId: newId },
                  }))
                )
              }
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 rounded-lg"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Đổi ảnh 08 cơ sở
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Tiêu đề mục</label>
            <input
              type="text"
              value={cmsState.aboutPage.branchesTitle}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, branchesTitle: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <p className="text-xs text-neutral-500">
            Mở tab “Trang Về chúng tôi” trong Quản trị CMS để thêm/sửa từng cơ sở Bảo Hân 1–10.
          </p>

          <div className="pt-2 border-t border-neutral-200">
            <BackgroundEditor
              zoneKey="aboutBranches"
              title="Nền section Hệ thống 08 cơ sở"
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground('aboutBranches', cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    if (target.type === 'about_page_booking') {
      const bookingMedia = resolveMedia(cmsState.mediaLibrary, cmsState.aboutPage.bookingMediaId);
      const overlayOpacity =
        typeof cmsState.aboutPage.bookingOverlayOpacity === 'number' &&
        Number.isFinite(cmsState.aboutPage.bookingOverlayOpacity)
          ? Math.max(0, Math.min(100, Math.round(cmsState.aboutPage.bookingOverlayOpacity)))
          : 80;
      const overlayColor = normalizeToSixCharHex(
        cmsState.aboutPage.bookingOverlayColor || '#1B1914',
        '#1B1914'
      );
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ảnh nền Banner Đặt phòng
            </label>
            <div className="relative aspect-[16/9] rounded-lg overflow-hidden border border-neutral-200 bg-[#1B1914]">
              <ResilientImage
                src={bookingMedia?.url}
                alt={cmsState.aboutPage.bookingTitle}
                className="w-full h-full object-cover"
              />
              {overlayOpacity > 0 && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ backgroundColor: hexToRgba(overlayColor, overlayOpacity) }}
                />
              )}
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 text-[10px] font-medium bg-black/65 text-white rounded tabular-nums">
                Overlay: {overlayOpacity}%
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenMediaPicker(cmsState.aboutPage.bookingMediaId, (newId) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    aboutPage: { ...prev.aboutPage, bookingMediaId: newId },
                  }))
                )
              }
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 rounded-lg"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Đổi ảnh nền Banner
            </button>

            <div className="mt-3 p-2.5 rounded-lg border border-neutral-200 bg-neutral-50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-neutral-700">
                  Độ đậm lớp phủ Overlay
                </label>
                <span className="text-[11px] font-semibold text-[#583011] tabular-nums">
                  {overlayOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={overlayOpacity}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    aboutPage: {
                      ...prev.aboutPage,
                      bookingOverlayOpacity: Number(e.target.value),
                    },
                  }))
                }
                className="w-full accent-[#A47B48] cursor-pointer"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[0, 40, 60, 80].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          aboutPage: { ...prev.aboutPage, bookingOverlayOpacity: val },
                        }))
                      }
                      className={`px-1.5 py-0.5 text-[10px] rounded border tabular-nums ${
                        overlayOpacity === val
                          ? 'bg-[#4A2E14] text-white border-[#4A2E14]'
                          : 'bg-white text-neutral-600 border-neutral-200'
                      }`}
                    >
                      {val}%
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={overlayColor}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: {
                          ...prev.aboutPage,
                          bookingOverlayColor: e.target.value.toUpperCase(),
                        },
                      }))
                    }
                    className="w-6 h-6 rounded border border-neutral-200 cursor-pointer p-0.5 bg-white"
                    title="Màu lớp phủ Overlay"
                  />
                </div>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Dòng dẫn phía trên
            </label>
            <input
              type="text"
              value={cmsState.aboutPage.bookingEyebrow}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, bookingEyebrow: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Tiêu đề chính</label>
            <textarea
              rows={2}
              value={cmsState.aboutPage.bookingTitle}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  aboutPage: { ...prev.aboutPage, bookingTitle: e.target.value },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Chữ nút đặt phòng
              </label>
              <input
                type="text"
                value={cmsState.aboutPage.bookingCtaLabel ?? 'ĐẶT PHÒNG'}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    aboutPage: { ...prev.aboutPage, bookingCtaLabel: e.target.value },
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Chữ dẫn Hotline
              </label>
              <input
                type="text"
                value={cmsState.aboutPage.bookingHotlinePrefix ?? 'Hoặc gọi hotline'}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    aboutPage: { ...prev.aboutPage, bookingHotlinePrefix: e.target.value },
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-neutral-200">
            <BackgroundEditor
              zoneKey="aboutBooking"
              title="Màu nền / Gradient / Hình nền nâng cao"
              settings={cmsState.settings}
              mediaLibrary={cmsState.mediaLibrary}
              onChange={(cfg) => updateZoneBackground('aboutBooking', cfg)}
              onOpenMediaPicker={onOpenMediaPicker}
              compact
            />
          </div>
        </div>
      );
    }

    return null;
  };

  const labelMap: Record<InlineEditTarget['type'], string> = {
    hero: 'Chỉnh sửa Hero & Chỉ số',
    about: 'Chỉnh sửa Giới thiệu',
    about_page_hero: 'Sửa Hero (Về chúng tôi)',
    about_page_vision: 'Sửa Tầm nhìn & Sứ mệnh',
    about_page_diff: 'Sửa Điểm khác biệt & 4 Ảnh',
    about_page_branches: 'Sửa Hệ thống 08 Cơ sở',
    about_page_booking: 'Sửa Banner Đặt phòng',
    room: 'Chỉnh sửa Hạng phòng',
    service: 'Chỉnh sửa Dịch vụ',
    location: 'Chỉnh sửa Vị trí Hạ Long',
    quote: 'Chỉnh sửa Biểu ngữ',
    contact: 'Chỉnh sửa Liên hệ Footer',
  };

  return (
    <aside
      aria-label="Bảng chỉnh sửa nhanh nội dung"
      className="fixed top-0 right-0 bottom-0 z-[60] w-full max-w-sm bg-white border-l border-neutral-200 shadow-2xl flex flex-col notranslate"
    >
      <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900">{labelMap[target.type]}</h3>
          <p className="text-xs text-neutral-500 mt-0.5">Thay đổi cập nhật trực tiếp lên trang</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng sửa nhanh"
          className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-600 hover:bg-neutral-50"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-5">{renderBody()}</div>
      <div className="px-5 py-3.5 border-t border-neutral-200 bg-neutral-50 flex items-center justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 whitespace-nowrap"
        >
          Xong
        </button>
      </div>
    </aside>
  );
}
