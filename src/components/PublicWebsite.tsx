import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Loader2,
  Mail,
  Menu,
  Phone,
  RotateCw,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  BookingInquiry,
  GalleryItem,
  HotelCMSState,
  InlineEditTarget,
  LandmarkCategory,
  SiteLanguage,
  SitePageId,
} from '../types/cms';
import {
  getEffectiveThemeColors,
  resolveRoomFeaturedBadgeStyle,
  resolveZoneBackgroundStyle,
} from '../utils/backgroundStyle';
import { resolveMedia } from '../utils/storage';
import { AboutPage } from './AboutPage';
import { BrandCrest } from './BrandCrest';
import { CountUpStat } from './CountUpStat';
import { GalleryPage } from './GalleryPage';
import { GallerySliderModal, SliderPhotoItem } from './GallerySliderModal';
import {
  applyGoogleTranslateLanguage,
  buildGoogleTranslateWebUrl,
  getCurrentGoogleTranslateLang,
  GoogleTranslateBridge,
} from './GoogleTranslateBridge';
import { HaLongMap } from './HaLongMap';
import { NewsPage } from './NewsPage';
import { ResilientImage } from './ResilientImage';
import { RoomsPage } from './RoomsPage';

interface PublicWebsiteProps {
  cmsState: HotelCMSState;
  activePage: SitePageId;
  activeSubId?: string;
  onNavigatePage: (page: SitePageId, subId?: string) => void;
  inlineEditMode: boolean;
  onSelectInlineTarget: (target: InlineEditTarget) => void;
  onOpenBooking: (
    roomId?: string,
    prefill?: { checkIn: string; checkOut: string; guests: number }
  ) => void;
  onSubmitBooking: (booking: Omit<BookingInquiry, 'id' | 'status' | 'createdAt'>) => void;
}

const FALLBACK_LANGUAGES: SiteLanguage[] = [
  { code: 'vi', label: 'VI', name: 'Tiếng Việt (Mặc định)' },
  { code: 'en', label: 'EN', name: 'English (Tiếng Anh)' },
  { code: 'zh-CN', label: '中文', name: 'Tiếng Trung (Giản thể)' },
];

export function PublicWebsite({
  cmsState,
  activePage,
  activeSubId,
  onNavigatePage,
  inlineEditMode,
  onSelectInlineTarget,
  onOpenBooking,
  onSubmitBooking,
}: PublicWebsiteProps) {
  const theme = getEffectiveThemeColors(cmsState.settings);
  const bgStyle = (zone: Parameters<typeof resolveZoneBackgroundStyle>[0]) =>
    resolveZoneBackgroundStyle(zone, cmsState.settings, cmsState.mediaLibrary);
  const languages =
    cmsState.settings.languages && cmsState.settings.languages.length > 0
      ? cmsState.settings.languages
      : FALLBACK_LANGUAGES;
  const [language, setLanguage] = useState<string>(() => getCurrentGoogleTranslateLang());
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateBlockedLang, setTranslateBlockedLang] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const exists = languages.some((l) => l.code.toLowerCase() === language.toLowerCase());
    if (!exists && language.toLowerCase() !== 'vi') {
      setLanguage('vi');
      applyGoogleTranslateLanguage('vi');
    }
  }, [languages, language]);

  const handleSelectLanguage = (code: string) => {
    setTranslateBlockedLang(null);
    setLanguage(code);
    applyGoogleTranslateLanguage(code);
  };

  const handleTranslateError = useCallback((failedLang: string) => {
    setLanguage('vi');
    setTranslateBlockedLang(failedLang);
  }, []);

  // Rooms accordion (PC) & carousel (Mobile) on Homepage
  const [activeRoomIndex, setActiveRoomIndex] = useState(0);

  // Location / Landmarks filter & active selection on Homepage
  const [landmarkFilter, setLandmarkFilter] = useState<'all' | LandmarkCategory>('all');
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>(
    cmsState.landmarks[0]?.id || ''
  );

  // Optional Homepage gallery popup slider
  const [activeGallerySlider, setActiveGallerySlider] = useState<{
    heading: string;
    slides: SliderPhotoItem[];
    initialIndex: number;
  } | null>(null);

  const openHomeGallerySlider = (item: GalleryItem, idx: number) => {
    const uniqueMediaIds = Array.from(
      new Set([item.mediaId, ...(item.galleryMediaIds || [])].filter(Boolean))
    );
    if (uniqueMediaIds.length > 1) {
      setActiveGallerySlider({
        heading: item.caption,
        slides: uniqueMediaIds.map((mId, slideIdx) => {
          const media = resolveMedia(cmsState.mediaLibrary, mId);
          return {
            id: `${item.id}-${mId}-${slideIdx}`,
            url: media?.url,
            alt: media?.alt || item.caption,
            caption: slideIdx === 0 ? item.caption : media?.title || item.caption,
            locationTag: item.locationTag,
          };
        }),
        initialIndex: 0,
      });
      return;
    }

    const previewItems = cmsState.gallery.slice(0, 3);
    setActiveGallerySlider({
      heading: 'Thư viện hình ảnh Bảo Hân Hotel',
      slides: previewItems.map((gal) => {
        const media = resolveMedia(cmsState.mediaLibrary, gal.mediaId);
        return {
          id: gal.id,
          url: media?.url,
          alt: media?.alt || gal.caption,
          caption: gal.caption,
          locationTag: gal.locationTag,
        };
      }),
      initialIndex: idx,
    });
  };

  const heroMedia = resolveMedia(cmsState.mediaLibrary, cmsState.hero.mediaId);
  const aboutMainMedia = resolveMedia(cmsState.mediaLibrary, cmsState.about.mediaId);
  const aboutSubMedia = resolveMedia(cmsState.mediaLibrary, cmsState.about.secondaryMediaId);
  const quoteMedia = resolveMedia(cmsState.mediaLibrary, cmsState.quoteBanner.mediaId);

  const homeRooms = cmsState.rooms.filter((r) => r.showOnHome);
  const safeRoomIndex =
    homeRooms.length > 0 ? Math.min(activeRoomIndex, homeRooms.length - 1) : 0;
  const activeMobileRoom = homeRooms[safeRoomIndex];

  const filteredLandmarks =
    landmarkFilter === 'all'
      ? cmsState.landmarks
      : cmsState.landmarks.filter((l) => l.category === landmarkFilter);

  const activeLandmark =
    filteredLandmarks.find((l) => l.id === selectedLandmarkId) ??
    filteredLandmarks[0] ??
    cmsState.landmarks[0];

  const editFrameClass = inlineEditMode
    ? 'relative ring-2 ring-dashed ring-[#A47B48] ring-offset-4 ring-offset-[#FAF6EE] rounded-lg'
    : '';

  const navItems: Array<{ page: SitePageId; href: string; label: string }> = [
    { page: 'home', href: '/', label: 'TRANG CHỦ' },
    { page: 'rooms', href: '/phong', label: 'PHÒNG' },
    { page: 'gallery', href: '/thu-vien', label: 'THƯ VIỆN' },
    { page: 'news', href: '/tin-tuc', label: 'TIN TỨC' },
    { page: 'about', href: '/ve-chung-toi', label: 'VỀ CHÚNG TÔI' },
  ];

  const handleNavClick = (page: SitePageId, subId?: string) => {
    onNavigatePage(page, subId);
    setMobileMenuOpen(false);
  };

  const renderHomeSection = (key: string) => {
    if (key === 'about') {
      return (
        <section
          id="gioi-thieu"
          key="about"
          className="relative overflow-hidden pt-16 pb-20 lg:pt-24 lg:pb-28"
          style={bgStyle('homeAbout')}
        >
          {/* Subtle decorative wave contours at bottom */}
          <svg
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 left-0 w-full h-28 md:h-36 text-[#EFE4D1]"
            aria-hidden="true"
          >
            <path
              d="M0 70 Q240 20 480 75 T960 75 T1440 60"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M0 95 Q260 45 520 98 T1040 95 T1440 82"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M0 120 Q280 70 560 122 T1120 118 T1440 105"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative max-w-6xl mx-auto px-5 md:px-8">
            <div
              className={`grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center ${editFrameClass}`}
            >
              {inlineEditMode && (
                <button
                  type="button"
                  onClick={() => onSelectInlineTarget({ type: 'about' })}
                  className="absolute -top-3 right-2 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded shadow-md hover:bg-[#A47B48] whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Sửa Giới thiệu & Ảnh
                </button>
              )}

              {/* Left Text */}
              <div className="lg:col-span-5">
                <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                  {cmsState.about.eyebrow}
                </p>
                <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase mt-1 leading-tight text-balance">
                  {cmsState.about.title}
                </h2>
                <p className="text-base text-[#583011]/85 mt-4 leading-relaxed">
                  {cmsState.about.lead}
                </p>
                <a
                  href="/ve-chung-toi"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigatePage('about');
                  }}
                  className="mt-6 inline-block px-6 py-2.5 text-[11px] font-semibold tracking-[0.08em] uppercase border border-[#C6AF8E] text-[#4A2E14] bg-transparent hover:bg-[#A47B48] hover:border-[#A47B48] hover:text-white transition-colors whitespace-nowrap"
                >
                  {cmsState.about.ctaLabel}
                </a>
              </div>

              {/* Right Overlapping Photo Collage + Circle Badge */}
              <div className="lg:col-span-7 relative pb-8 pl-4 sm:pl-12 pt-4">
                <div className="relative ml-auto w-full max-w-[520px]">
                  <div
                    className="absolute -top-5 -right-2 sm:-right-5 z-20 w-20 h-20 rounded-full text-white flex flex-col items-center justify-center shadow-lg border-2 border-[#FAF6EE] overflow-hidden"
                    style={bgStyle('homeAboutBadge')}
                  >
                    <span className="text-2xl font-bold leading-none tabular-nums">
                      {cmsState.about.badgeValue}
                    </span>
                    <span className="text-[9px] tracking-[0.08em] uppercase mt-1">
                      {cmsState.about.badgeLabel}
                    </span>
                  </div>

                  <div className="aspect-[16/10] w-full overflow-hidden rounded-sm shadow-md bg-[#E8DEC8]">
                    <ResilientImage
                      src={aboutMainMedia?.url}
                      alt={aboutMainMedia?.alt || cmsState.about.title}
                      fallbackTitle={cmsState.settings.brandName}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="absolute -bottom-8 -left-6 sm:-left-12 z-10 w-40 sm:w-52 aspect-[16/10] overflow-hidden rounded-sm border-4 border-[#FAF6EE] shadow-xl bg-[#E8DEC8]">
                    <ResilientImage
                      src={aboutSubMedia?.url}
                      alt={aboutSubMedia?.alt || 'Không gian Bảo Hân'}
                      fallbackTitle={cmsState.settings.brandName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (key === 'rooms') {
      return (
        <section
          id="phong-nghi"
          key="rooms"
          className="py-16 lg:py-20"
          style={bgStyle('homeRooms')}
        >
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                  Hạng phòng
                </p>
                <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase mt-0.5 leading-tight">
                  PHÒNG NGHỈ
                </h2>
              </div>

              <a
                href="/phong"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('rooms');
                }}
                className="self-start sm:self-auto px-5 py-2 text-[11px] font-semibold tracking-[0.08em] uppercase border border-[#C6AF8E] text-[#4A2E14] hover:bg-[#A47B48] hover:border-[#A47B48] hover:text-white transition-colors whitespace-nowrap"
              >
                TẤT CẢ PHÒNG
              </a>
            </div>

            {/* Empty state if no rooms are checked to display on homepage */}
            {homeRooms.length === 0 && (
              <div className="border border-dashed border-[#C6AF8E] bg-[#FAF6EE]/80 rounded-sm p-8 text-center">
                <p className="text-sm text-[#583011]/85">
                  Chưa có hạng phòng nào được chọn hiển thị tại Trang chủ.
                </p>
                <div className="mt-4 flex items-center justify-center gap-3 flex-wrap">
                  <a
                    href="/phong"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePage('rooms');
                    }}
                    className="px-5 py-2 text-[11px] font-semibold tracking-[0.08em] uppercase bg-[#A47B48] text-white hover:bg-[#8C6536] transition-colors"
                  >
                    Xem tất cả phòng
                  </a>
                </div>
              </div>
            )}

            {/* PC: Interactive Horizontal Accordion (hover expands room full width) */}
            {homeRooms.length > 0 && (
            <div className="hidden md:flex gap-3 h-[420px]">
              {homeRooms.map((room, idx) => {
                const isActive = idx === safeRoomIndex;
                const media = resolveMedia(cmsState.mediaLibrary, room.coverMediaId);
                return (
                  <div
                    key={room.id}
                    onMouseEnter={() => setActiveRoomIndex(idx)}
                    onClick={() => {
                      if (isActive) {
                        onNavigatePage('rooms', room.id);
                      } else {
                        setActiveRoomIndex(idx);
                      }
                    }}
                    className={`relative overflow-hidden cursor-pointer transition-[flex-grow] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isActive ? 'flex-[5]' : 'flex-[0.65] min-w-[74px]'
                    } ${inlineEditMode ? 'ring-2 ring-dashed ring-[#A47B48]' : ''}`}
                  >
                    <ResilientImage
                      src={media?.url}
                      alt={media?.alt || room.name}
                      fallbackTitle={room.name}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      className={`absolute inset-0 transition-opacity ${
                        isActive
                          ? 'bg-gradient-to-t from-black/80 via-black/25 to-black/15'
                          : 'bg-black/45 hover:bg-black/30'
                      }`}
                    />

                    {inlineEditMode && isActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectInlineTarget({ type: 'room', roomId: room.id });
                        }}
                        className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#4A2E14] text-white rounded shadow hover:bg-[#A47B48]"
                      >
                        <Edit3 className="w-3 h-3" />
                        Sửa phòng
                      </button>
                    )}

                    {room.featured && (
                      <span
                        className="absolute top-3.5 left-3.5 z-10 px-2.5 py-0.5 text-[10px] font-semibold shadow-sm"
                        style={resolveRoomFeaturedBadgeStyle(
                          room,
                          cmsState.settings,
                          cmsState.mediaLibrary
                        )}
                      >
                        Nổi bật
                      </span>
                    )}

                    {isActive ? (
                      <div className="absolute inset-x-0 bottom-0 z-10 p-6 text-white">
                        <h3 className="font-display text-2xl lg:text-3xl font-semibold uppercase">
                          {room.name}
                        </h3>
                        <p className="text-xs text-white/85 mt-1">{room.shortSpec}</p>
                        <a
                          href={`/phong/${room.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onNavigatePage('rooms', room.id);
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-white hover:text-[#E7C697] transition-colors"
                        >
                          XEM PHÒNG
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ) : (
                      <div className="absolute inset-x-0 bottom-5 z-10 flex justify-center">
                        <span className="text-xs font-semibold tracking-[0.14em] uppercase text-white/95 whitespace-nowrap [writing-mode:vertical-rl] rotate-180">
                          {room.name}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}

            {/* Mobile: Single Card Carousel + Left/Right Circular Arrows */}
            {activeMobileRoom && (
              <div className="md:hidden">
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <ResilientImage
                    src={
                      resolveMedia(cmsState.mediaLibrary, activeMobileRoom.coverMediaId)?.url
                    }
                    alt={activeMobileRoom.name}
                    fallbackTitle={activeMobileRoom.name}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15" />

                  {inlineEditMode && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectInlineTarget({ type: 'room', roomId: activeMobileRoom.id })
                      }
                      className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#4A2E14] text-white rounded"
                    >
                      <Edit3 className="w-3 h-3" />
                      Sửa
                    </button>
                  )}

                  {activeMobileRoom.featured && (
                    <span
                      className="absolute top-3 left-3 z-10 px-2.5 py-0.5 text-[10px] font-semibold shadow-sm"
                      style={resolveRoomFeaturedBadgeStyle(
                        activeMobileRoom,
                        cmsState.settings,
                        cmsState.mediaLibrary
                      )}
                    >
                      Nổi bật
                    </span>
                  )}

                  <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-white">
                    <h3 className="font-display text-xl font-semibold uppercase">
                      {activeMobileRoom.name}
                    </h3>
                    <p className="text-xs text-white/85 mt-1">{activeMobileRoom.shortSpec}</p>
                    <a
                      href={`/phong/${activeMobileRoom.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePage('rooms', activeMobileRoom.id);
                      }}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-white"
                    >
                      XEM PHÒNG
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-4">
                  <button
                    type="button"
                    aria-label="Phòng trước"
                    onClick={() =>
                      setActiveRoomIndex((prev) =>
                        prev <= 0 ? homeRooms.length - 1 : prev - 1
                      )
                    }
                    className="w-9 h-9 rounded-full bg-[#C7A97E] text-white hover:bg-[#A47B48] flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <span className="text-xs text-[#6E5640] tabular-nums">
                    {safeRoomIndex + 1} / {homeRooms.length}
                  </span>

                  <button
                    type="button"
                    aria-label="Phòng tiếp theo"
                    onClick={() =>
                      setActiveRoomIndex((prev) => (prev + 1) % homeRooms.length)
                    }
                    className="w-9 h-9 rounded-full bg-[#A47B48] text-white hover:bg-[#8C6536] flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      );
    }

    if (key === 'services') {
      return (
        <section
          id="dich-vu"
          key="services"
          className="py-16 lg:py-20"
          style={bgStyle('homeServices')}
        >
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="mb-8">
              <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                Dịch vụ & tiện ích
              </p>
              <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase mt-0.5 leading-tight">
                TRỌN VẸN TỪNG KHOẢNH KHẮC
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {cmsState.services.map((srv) => {
                const media = resolveMedia(cmsState.mediaLibrary, srv.mediaId);
                return (
                  <article
                    key={srv.id}
                    onClick={() => {
                      if (inlineEditMode) return;
                      if (srv.actionTarget === 'location') {
                        document.getElementById('vi-tri')?.scrollIntoView({ behavior: 'smooth' });
                      } else if (srv.actionTarget === 'booking') {
                        onOpenBooking();
                      }
                    }}
                    className={`group relative aspect-[16/10] overflow-hidden rounded-sm ${
                      srv.actionTarget !== 'none' && !inlineEditMode ? 'cursor-pointer' : ''
                    } ${inlineEditMode ? 'ring-2 ring-dashed ring-[#A47B48]' : ''}`}
                  >
                    <ResilientImage
                      src={media?.url}
                      alt={media?.alt || srv.title}
                      fallbackTitle={srv.title}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15" />

                    <span className="absolute top-3.5 left-3.5 z-10 px-2.5 py-1 bg-white text-[#4A2E14] text-[11px] font-medium rounded-sm shadow-sm">
                      {srv.tagLabel}
                    </span>

                    {inlineEditMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectInlineTarget({ type: 'service', serviceId: srv.id });
                        }}
                        className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#4A2E14] text-white rounded shadow hover:bg-[#A47B48]"
                      >
                        <Edit3 className="w-3 h-3" />
                        Sửa dịch vụ
                      </button>
                    )}

                    <div className="absolute inset-x-0 bottom-0 z-10 p-5 md:p-6 text-white">
                      <h3 className="font-display text-xl md:text-2xl font-semibold uppercase">
                        {srv.title}
                      </h3>
                      <p className="text-xs text-white/85 mt-1">{srv.subtitle}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      );
    }

    if (key === 'location') {
      return (
        <section
          id="vi-tri"
          key="location"
          className="py-16 lg:py-20"
          style={bgStyle('homeLocation')}
        >
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className={`relative ${editFrameClass}`}>
              {inlineEditMode && (
                <button
                  type="button"
                  onClick={() => onSelectInlineTarget({ type: 'location' })}
                  className="absolute -top-3 right-2 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded shadow hover:bg-[#A47B48]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Sửa Vị trí & Bản đồ
                </button>
              )}

              <div>
                <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                  Vị trí thuận tiện
                </p>
                <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase mt-0.5 leading-tight">
                  {cmsState.contact.sectionTitle}
                </h2>
                <p className="text-xs md:text-sm font-medium text-[#6E5640] uppercase tracking-wide mt-1">
                  {cmsState.contact.addressShort}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-6 mb-7">
                {(['all', 'Tham quan', 'Làm việc', 'Giải trí'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setLandmarkFilter(cat);
                      const first =
                        cat === 'all'
                          ? cmsState.landmarks[0]
                          : cmsState.landmarks.find((l) => l.category === cat);
                      if (first) setSelectedLandmarkId(first.id);
                    }}
                    className={`px-4 py-1.5 text-xs font-medium rounded-sm border transition-colors whitespace-nowrap ${
                      landmarkFilter === cat
                        ? 'bg-[#4A2E14] border-[#4A2E14] text-white'
                        : 'bg-[#FAF6EE] border-[#DFD2BA] text-[#5A4634] hover:border-[#A47B48]'
                    }`}
                  >
                    {cat === 'all' ? 'Tất cả' : cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {activeLandmark && (
                  <div className="lg:hidden bg-[#FAF6EE] border border-[#E2D3B8] rounded-sm p-4">
                    <span className="text-[11px] font-medium text-[#A47B48]">
                      {activeLandmark.category} · {activeLandmark.order}
                    </span>
                    <h3 className="text-base font-bold uppercase text-[#4A2E14] mt-1">
                      {activeLandmark.name}
                    </h3>
                    <p className="text-xs text-[#5A4634] mt-1.5 leading-relaxed">
                      {activeLandmark.description}
                    </p>
                  </div>
                )}

                <div className="lg:col-span-5 divide-y divide-[#DFD2BA] border-y border-[#DFD2BA]">
                  {filteredLandmarks.map((lm) => {
                    const isSel = activeLandmark?.id === lm.id;
                    return (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => setSelectedLandmarkId(lm.id)}
                        className={`w-full text-left py-3.5 px-3 flex items-center gap-3.5 transition-colors ${
                          isSel ? 'bg-[#FAF6EE]' : 'hover:bg-[#FAF6EE]/60'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0 ${
                            isSel
                              ? 'bg-[#A47B48] text-white'
                              : 'bg-[#E2D3B8] text-[#5A4634]'
                          }`}
                        >
                          {lm.order}
                        </span>
                        <span
                          className={`text-xs md:text-sm ${
                            isSel ? 'font-semibold text-[#4A2E14]' : 'text-[#5A4634]'
                          }`}
                        >
                          {lm.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <HaLongMap
                    landmarks={filteredLandmarks}
                    selectedLandmarkId={activeLandmark?.id || ''}
                    onSelectLandmark={setSelectedLandmarkId}
                  />

                  {activeLandmark && (
                    <div className="hidden lg:block bg-[#FAF6EE] border border-[#E2D3B8] rounded-sm p-5">
                      <span className="text-[11px] font-medium text-[#A47B48]">
                        {activeLandmark.category} · {activeLandmark.order}
                      </span>
                      <h3 className="text-base font-bold uppercase text-[#4A2E14] mt-1">
                        {activeLandmark.name}
                      </h3>
                      <p className="text-xs text-[#5A4634] mt-1.5 leading-relaxed">
                        {activeLandmark.description}
                      </p>
                    </div>
                  )}

                  <p className="text-[10px] text-[#7D6752]">
                    Sơ đồ minh họa, không theo tỷ lệ.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (key === 'quote') {
      return (
        <section
          key="quote"
          className={`relative min-h-[240px] md:min-h-[280px] flex items-center justify-center text-center text-white overflow-hidden ${
            inlineEditMode ? 'ring-2 ring-dashed ring-[#A47B48]' : ''
          }`}
        >
          <ResilientImage
            src={quoteMedia?.url}
            alt={cmsState.quoteBanner.englishTitle}
            fallbackTitle={cmsState.settings.brandName}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-[#1B2B23]/75" />

          {inlineEditMode && (
            <button
              type="button"
              onClick={() => onSelectInlineTarget({ type: 'quote' })}
              className="absolute top-3 right-4 z-20 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#4A2E14] text-white rounded shadow hover:bg-[#A47B48]"
            >
              <Edit3 className="w-3 h-3" />
              Sửa Biểu ngữ
            </button>
          )}

          <div className="relative z-10 max-w-2xl mx-auto px-6 py-10 flex flex-col items-center">
            <h2 className="font-accent italic text-3xl md:text-4xl font-semibold text-white text-balance leading-tight">
              {cmsState.quoteBanner.englishTitle}
            </h2>
            <p className="font-accent italic text-sm md:text-base text-white/90 mt-2">
              {cmsState.quoteBanner.vietnameseSubtitle}
            </p>
            <BrandCrest className="w-8 h-8 text-white/90 mt-5" />
          </div>
        </section>
      );
    }

    if (key === 'gallery') {
      return (
        <section
          id="thu-vien"
          key="gallery"
          className="py-16"
          style={bgStyle('homeGallery')}
        >
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="flex items-end justify-between mb-8 gap-4">
              <div>
                <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                  Thư viện hình ảnh
                </p>
                <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase leading-tight">
                  KHÔNG GIAN BẢO HÂN
                </h2>
              </div>
              <a
                href="/thu-vien"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('gallery');
                }}
                className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider border border-[#C6AF8E] text-[#4A2E14] hover:bg-[#A47B48] hover:text-white transition-colors"
              >
                Xem thư viện
              </a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {cmsState.gallery.slice(0, 3).map((item, idx) => {
                const media = resolveMedia(cmsState.mediaLibrary, item.mediaId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openHomeGallerySlider(item, idx)}
                    className="group text-left bg-white border border-[#E5D9C3] rounded-sm overflow-hidden"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <ResilientImage
                        src={media?.url}
                        alt={item.caption}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3.5">
                      <span className="text-[11px] font-medium text-[#A47B48]">
                        {item.locationTag}
                      </span>
                      <p className="text-xs font-medium text-[#4A2E14] mt-0.5 line-clamp-1">
                        {item.caption}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <div
      id="top"
      className="min-h-screen text-[#583011] flex flex-col"
      style={{ backgroundColor: theme.surfaceLightHex }}
    >
      {/* Shared Header matching Figma PC & Mobile */}
      <header
        className="sticky top-0 z-30 border-b border-[#EAE2D3]"
        style={bgStyle('header')}
      >
        <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('home');
            }}
            className="flex items-center shrink-0 whitespace-nowrap"
            aria-label={`${cmsState.settings.brandName} ${cmsState.settings.brandSub}`}
          >
            <img
              src="/assets/aistudio/Logo-PC_c4a0f089.png"
              alt={`${cmsState.settings.brandName} ${cmsState.settings.brandSub}`}
              width={158}
              height={49}
              className="hidden sm:block h-10 md:h-11 w-auto object-contain"
            />
            <img
              src="/assets/aistudio/Logo-Mobile_aa4cc194.png"
              alt={`${cmsState.settings.brandName} ${cmsState.settings.brandSub}`}
              width={132}
              height={41}
              className="sm:hidden h-9 w-auto object-contain"
            />
          </a>

          {/* PC Center Nav Links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-7 text-[11px] font-medium tracking-[0.06em] text-[#4A2E14]"
          >
            {navItems.map((item) => {
              const isActive = activePage === item.page;
              return (
                <a
                  key={item.page}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.page);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[#4A2E14] text-[#4A2E14] font-semibold'
                      : 'border-transparent hover:text-[#A47B48]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right Language Switcher + Mobile Menu Button */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <GoogleTranslateBridge
              languages={languages}
              onTranslatingChange={setIsTranslating}
              onScriptError={handleTranslateError}
            />
            <div className="flex items-center gap-2.5 sm:gap-3 text-[11px] font-medium tracking-wide notranslate overflow-x-auto max-w-[185px] sm:max-w-none">
              {languages.map((lang) => {
                const isSelected = language.toLowerCase() === lang.code.toLowerCase();
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleSelectLanguage(lang.code)}
                    title={lang.name}
                    aria-busy={isSelected && isTranslating ? true : undefined}
                    className={`inline-flex items-center gap-1 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-[#4A2E14] text-[#4A2E14] font-semibold'
                        : 'border-transparent text-[#8C7A66] hover:text-[#4A2E14]'
                    }`}
                  >
                    <span>{lang.label}</span>
                    {isSelected && isTranslating && (
                      <Loader2 className="w-3 h-3 animate-spin text-[#A47B48]" />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden w-9 h-9 rounded-full bg-[#A47B48] text-white flex items-center justify-center hover:bg-[#8C6536] transition-colors"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-[#EAE2D3] px-5 py-4 space-y-3">
            <div className="flex flex-col space-y-2.5 text-xs font-semibold tracking-wide text-[#4A2E14]">
              {navItems.map((item) => {
                const isActive = activePage === item.page;
                return (
                  <a
                    key={item.page}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.page);
                    }}
                    className={`py-1.5 text-left transition-colors ${
                      isActive ? 'text-[#A47B48] font-bold' : 'hover:text-[#A47B48]'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </div>
            <div className="pt-2 border-t border-[#EAE2D3] flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenBooking();
                }}
                className="flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider bg-[#A47B48] text-white rounded-sm"
              >
                ĐẶT PHÒNG
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Active Page View */}
      <main className="flex-1">
        {activePage === 'home' && (
          <>
            {/* Hero Section + Overlapping KPI Bar (full viewport height minus sticky header & count-up bar) */}
            <section
              className="relative flex flex-col min-h-[calc(100svh-4rem-1px)]"
              style={{ backgroundColor: theme.surfaceLightHex }}
            >
              <div
                className={`relative flex-1 min-h-[320px] md:min-h-[420px] flex items-center overflow-hidden bg-[#14110E] text-white ${
                  inlineEditMode ? 'ring-2 ring-inset ring-dashed ring-[#A47B48]' : ''
                }`}
              >
                <ResilientImage
                  src={heroMedia?.url}
                  alt={heroMedia?.alt || cmsState.hero.headline}
                  fallbackTitle={cmsState.settings.brandName}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#110D0A]/90 via-[#110D0A]/60 to-black/25" />

                {inlineEditMode && (
                  <button
                    type="button"
                    onClick={() => onSelectInlineTarget({ type: 'hero' })}
                    className="absolute top-4 right-5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#4A2E14] rounded shadow-lg hover:bg-[#FAF6EE]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Sửa Hero & Chỉ số
                  </button>
                )}

                <div className="hidden md:block relative z-10 max-w-6xl mx-auto w-full px-8 pt-10 pb-20">
                  <p className="font-accent italic font-semibold text-xl text-[#E7C697]">
                    {cmsState.hero.kicker}
                  </p>
                  <h1 className="font-display mt-2 text-4xl lg:text-6xl font-semibold uppercase text-white leading-[1.08] whitespace-pre-line">
                    {cmsState.hero.headline}
                  </h1>
                </div>

                <div className="md:hidden relative z-10 w-full px-5 py-10">
                  <p className="font-accent italic font-semibold text-lg text-[#E7C697]">
                    {cmsState.hero.mobileKicker}
                  </p>
                  <h1 className="font-display mt-1.5 text-3xl font-semibold uppercase text-white leading-[1.08] whitespace-pre-line">
                    {cmsState.hero.mobileHeadline}
                  </h1>
                  <p className="text-xs text-white/85 mt-2">{cmsState.hero.subheadline}</p>
                  <a
                    href="/phong"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePage('rooms');
                    }}
                    className="mt-5 inline-block px-5 py-2.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-white rounded-sm transition-colors"
                    style={{ backgroundColor: theme.primaryHex }}
                  >
                    {cmsState.hero.ctaLabel}
                  </a>
                </div>
              </div>

              {cmsState.keyFacts.length > 0 && (
                <div className="relative z-20 shrink-0 w-full md:max-w-4xl md:mx-auto md:-mt-14 md:px-4">
                  <div
                    className="text-white grid grid-cols-2 md:grid-cols-4 md:shadow-xl"
                    style={bgStyle('heroKeyFacts')}
                  >
                    {cmsState.keyFacts.map((fact, idx) => (
                      <div
                        key={fact.id}
                        className={`py-5 px-4 text-center ${
                          idx % 2 === 1 ? 'border-l border-white/15 md:border-l' : ''
                        } ${idx >= 2 ? 'border-t border-white/15 md:border-t-0' : ''} ${
                          idx > 0 ? 'md:border-l md:border-white/20' : ''
                        }`}
                      >
                        <CountUpStat
                          value={fact.value}
                          delayMs={idx * 90}
                          className="font-display block text-4xl md:text-[54px] font-semibold tabular-nums leading-[1.12]"
                        />
                        <span className="block text-[10px] tracking-[0.12em] uppercase text-white/90 mt-2">
                          {fact.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {cmsState.sections
              .filter((section) => section.visible)
              .map((section) => renderHomeSection(section.key))}
          </>
        )}

        {activePage === 'about' && (
          <AboutPage
            cmsState={cmsState}
            inlineEditMode={inlineEditMode}
            onSelectInlineTarget={onSelectInlineTarget}
            onOpenBooking={onOpenBooking}
          />
        )}

        {activePage === 'rooms' && (
          <RoomsPage
            cmsState={cmsState}
            selectedRoomId={activeSubId}
            onNavigatePage={onNavigatePage}
            inlineEditMode={inlineEditMode}
            onSelectInlineTarget={onSelectInlineTarget}
            onOpenBooking={(roomId) => onOpenBooking(roomId)}
          />
        )}

        {activePage === 'gallery' && <GalleryPage cmsState={cmsState} />}

        {activePage === 'news' && (
          <NewsPage
            cmsState={cmsState}
            selectedArticleId={activeSubId}
            onNavigatePage={onNavigatePage}
            onOpenBooking={() => onOpenBooking()}
          />
        )}
      </main>

      {/* Shared Bronze-Gold Footer matching Figma */}
      <footer
        className="text-white relative"
        style={bgStyle('footer')}
      >
        {inlineEditMode && (
          <button
            type="button"
            onClick={() => onSelectInlineTarget({ type: 'contact' })}
            className="absolute top-3 right-4 z-20 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#4A2E14] text-white rounded shadow hover:bg-black"
          >
            <Edit3 className="w-3 h-3" />
            Sửa Liên hệ Footer
          </button>
        )}

        <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 md:py-12 flex flex-col md:flex-row items-center md:items-start justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('home');
            }}
            className="flex items-center justify-center md:justify-start shrink-0"
            aria-label={`${cmsState.settings.brandName} ${cmsState.settings.brandSub}`}
          >
            <img
              src="/assets/aistudio/Logo-foot_9959440d.png"
              alt={`${cmsState.settings.brandName} ${cmsState.settings.brandSub}`}
              width={192}
              height={153}
              className="h-28 md:h-32 w-auto object-contain"
            />
          </a>

          {/* Right Contact Block */}
          <div className="text-xs space-y-2.5">
            <p className="text-[10px] tracking-[0.14em] uppercase text-white/80 font-semibold">
              LIÊN HỆ
            </p>
            <a
              href={`tel:${cmsState.contact.phone.replace(/\s+/g, '')}`}
              className="flex items-center gap-2.5 hover:underline tabular-nums"
            >
              <span className="w-6 h-6 rounded-full border border-white/60 flex items-center justify-center shrink-0">
                <Phone className="w-3 h-3" />
              </span>
              <span>{cmsState.contact.phone}</span>
            </a>
            <a
              href={`mailto:${cmsState.contact.email}`}
              className="flex items-center gap-2.5 hover:underline"
            >
              <span className="w-6 h-6 rounded-full border border-white/60 flex items-center justify-center shrink-0">
                <Mail className="w-3 h-3" />
              </span>
              <span>{cmsState.contact.email}</span>
            </a>
            <div className="flex items-center gap-4 pt-1">
              <a
                href={cmsState.contact.facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <span className="w-5 h-5 rounded-full border border-white/60 flex items-center justify-center text-[10px] font-bold">
                  f
                </span>
                <span>Facebook</span>
              </a>
              <a
                href={cmsState.contact.zaloUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <span className="w-5 h-5 rounded-full border border-white/60 flex items-center justify-center text-[10px] font-bold">
                  Z
                </span>
                <span>Zalo</span>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-white/20 py-3.5 px-5 text-center text-[10px] text-white/85">
          {cmsState.settings.copyrightText}
        </div>
      </footer>

      {activeGallerySlider && (
        <GallerySliderModal
          slides={activeGallerySlider.slides}
          initialIndex={activeGallerySlider.initialIndex}
          heading={activeGallerySlider.heading}
          onClose={() => setActiveGallerySlider(null)}
        />
      )}

      {translateBlockedLang && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 z-50 max-w-sm bg-[#FAF6EE] text-[#4A2E14] border border-[#DFC9A8] rounded-xl shadow-2xl p-4 text-xs space-y-2.5 notranslate"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold leading-snug">
              Google Dịch đang bị trình duyệt hoặc mạng của bạn tạm chặn (CAPTCHA).
            </p>
            <button
              type="button"
              onClick={() => setTranslateBlockedLang(null)}
              aria-label="Đóng thông báo dịch"
              className="text-[#8C7A66] hover:text-[#4A2E14] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-[#6E563B] leading-relaxed">
            Bạn có thể thử tải lại hoặc mở trực tiếp trang qua bản dịch Google.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => handleSelectLanguage(translateBlockedLang)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4A2E14] text-white font-medium hover:bg-[#5E3B1B] transition-colors"
            >
              <RotateCw className="w-3 h-3" />
              Thử lại
            </button>
            <a
              href={buildGoogleTranslateWebUrl(translateBlockedLang)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9AF89] text-[#4A2E14] font-medium hover:bg-[#F3E9D8] transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              Mở Google Dịch
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
