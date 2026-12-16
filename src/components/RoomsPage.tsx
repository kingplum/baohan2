import {
  ArrowRight,
  Bath,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  CigaretteOff,
  Clock,
  Coffee,
  Edit3,
  Maximize2,
  Mountain,
  Users,
  Wifi,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HotelCMSState, InlineEditTarget, SitePageId } from '../types/cms';
import {
  getEffectiveThemeColors,
  resolveRoomFeaturedBadgeStyle,
  resolveZoneBackgroundStyle,
} from '../utils/backgroundStyle';
import { useListPagination } from '../utils/pagination';
import { resolveMedia } from '../utils/storage';
import { ListPaginationBar } from './ListPaginationBar';
import { ResilientImage } from './ResilientImage';

interface RoomsPageProps {
  cmsState: HotelCMSState;
  selectedRoomId?: string;
  onNavigatePage: (page: SitePageId, subId?: string) => void;
  inlineEditMode: boolean;
  onSelectInlineTarget: (target: InlineEditTarget) => void;
  onOpenBooking: (roomId?: string) => void;
}

export function RoomsPage({
  cmsState,
  selectedRoomId,
  onNavigatePage,
  inlineEditMode,
  onSelectInlineTarget,
  onOpenBooking,
}: RoomsPageProps) {
  const theme = getEffectiveThemeColors(cmsState.settings);
  const bgStyle = (zone: Parameters<typeof resolveZoneBackgroundStyle>[0]) =>
    resolveZoneBackgroundStyle(zone, cmsState.settings, cmsState.mediaLibrary);
  const roomsCatalogStyle = bgStyle('roomsCatalog');

  const selectedRoom = selectedRoomId
    ? cmsState.rooms.find((r) => r.id === selectedRoomId) || cmsState.rooms[0]
    : undefined;

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [otherMobileIdx, setOtherMobileIdx] = useState(0);
  const roomsListRef = useRef<HTMLElement>(null);

  const { visibleItems: visibleRooms, paginationProps: roomsPaginationProps } = useListPagination(
    cmsState.rooms,
    cmsState.settings,
    'rooms',
    { tone: 'onDark', scrollTargetRef: roomsListRef }
  );

  useEffect(() => {
    setActivePhotoIdx(0);
    setOtherMobileIdx(0);
  }, [selectedRoomId]);

  if (selectedRoom) {
    const galleryIds = Array.from(
      new Set([selectedRoom.coverMediaId, ...selectedRoom.galleryMediaIds])
    ).filter(Boolean);
    const totalPhotos = Math.max(1, galleryIds.length);
    const safePhotoIdx = Math.min(activePhotoIdx, totalPhotos - 1);
    const activeMedia = resolveMedia(
      cmsState.mediaLibrary,
      galleryIds[safePhotoIdx] || selectedRoom.coverMediaId
    );

    const otherRooms = cmsState.rooms.filter((r) => r.id !== selectedRoom.id);
    const desktopOtherRooms = otherRooms.slice(0, 3);
    const safeOtherIdx =
      otherRooms.length > 0 ? Math.min(otherMobileIdx, otherRooms.length - 1) : 0;
    const activeOtherMobile = otherRooms[safeOtherIdx];

    const smokingPolicy = selectedRoom.smokingPolicy || 'Không hút thuốc';
    const bathroomDesc = selectedRoom.bathroomDesc || 'Vòi sen đứng, bồn rửa mặt & máy sấy';

    const goPrevPhoto = () =>
      setActivePhotoIdx((prev) => (prev - 1 + totalPhotos) % totalPhotos);
    const goNextPhoto = () =>
      setActivePhotoIdx((prev) => (prev + 1) % totalPhotos);

    return (
      <div>
        {/* BAND 1: Light Cream Overview + Gallery + Room Specs */}
        <section
          className="relative overflow-hidden pt-7 pb-14 md:pt-12 md:pb-20"
          style={bgStyle('roomDetailOverview')}
        >
          {/* Decorative bottom contour waves */}
          <svg
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 left-0 w-full h-24 md:h-36 text-[#EFE4D1]"
            aria-hidden="true"
          >
            <path
              d="M0 72 Q260 20 520 76 T1040 72 T1440 60"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M0 98 Q280 46 560 100 T1120 96 T1440 84"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M0 124 Q300 72 600 124 T1200 120 T1440 108"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative z-10 max-w-6xl mx-auto px-5 md:px-8">
            {/* Mobile Room Heading Above Photo */}
            <div className="lg:hidden mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="font-accent italic font-semibold text-base text-[#583011]">
                  Hạng phòng
                </p>
                <h1 className="font-display text-3xl font-semibold uppercase text-[#583011] mt-0.5 leading-tight">
                  {selectedRoom.name}
                </h1>
              </div>
              {inlineEditMode && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectInlineTarget({ type: 'room', roomId: selectedRoom.id })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Sửa
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-start">
              {/* Left Column: Photo Slider + Thumbnails + Desktop Info Box */}
              <div className="lg:col-span-7">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E8DEC8]">
                  <ResilientImage
                    src={activeMedia?.url}
                    alt={selectedRoom.name}
                    fallbackTitle={selectedRoom.name}
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    priority
                    className="w-full h-full object-cover"
                  />

                  {totalPhotos > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={goPrevPhoto}
                        aria-label="Ảnh trước"
                        className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 w-9 h-9 md:w-10 md:h-10 rounded-full bg-white text-[#4A2E14] shadow-md flex items-center justify-center hover:bg-[#FAF6EE] transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4 md:w-5 md:h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={goNextPhoto}
                        aria-label="Ảnh tiếp theo"
                        className="absolute right-3 md:right-4 top-1/2 -translate-y-1/2 w-9 h-9 md:w-10 md:h-10 rounded-full bg-white text-[#4A2E14] shadow-md flex items-center justify-center hover:bg-[#FAF6EE] transition-colors"
                      >
                        <ChevronRight className="w-4 h-4 md:w-5 md:h-5" />
                      </button>
                    </>
                  )}

                  <span className="absolute bottom-3 right-3 bg-black/65 text-white text-xs font-medium px-2.5 py-1 tabular-nums">
                    {safePhotoIdx + 1} / {totalPhotos}
                  </span>
                </div>

                {/* Thumbnail Strip */}
                <div className="mt-2.5 grid grid-cols-6 gap-2">
                  {galleryIds.slice(0, 6).map((mId, idx) => {
                    const item = resolveMedia(cmsState.mediaLibrary, mId);
                    const isActive = idx === safePhotoIdx;
                    return (
                      <button
                        key={`${mId}-${idx}`}
                        type="button"
                        onClick={() => setActivePhotoIdx(idx)}
                        aria-label={`Xem ảnh ${idx + 1}`}
                        className={`aspect-[4/3] overflow-hidden border-2 transition-all bg-[#E8DEC8] ${
                          isActive
                            ? 'border-[#A47B48] opacity-100'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <ResilientImage
                          src={item?.url}
                          alt={`${selectedRoom.name} ${idx + 1}`}
                          sizes="160px"
                          widths={[320, 480]}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Desktop Room Specifications Box */}
                <div className="hidden lg:block mt-8">
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A2E14] mb-2.5">
                    THÔNG TIN PHÒNG
                  </h2>
                  <div className="border border-[#D9C2A0] bg-[#FAF6EE]/85 px-6 py-5 grid grid-cols-2 gap-x-8 gap-y-4 text-xs text-[#4A2E14]">
                    <div className="flex items-start gap-2.5">
                      <Maximize2 className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        Diện tích:{' '}
                        <strong className="font-medium tabular-nums">
                          {selectedRoom.areaSqm} m²
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Users className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        Số khách tối đa:{' '}
                        <strong className="font-medium tabular-nums">
                          {selectedRoom.maxGuests} khách
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Mountain className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        View: <strong className="font-medium">{selectedRoom.viewLabel}</strong>
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CigaretteOff className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        Hút thuốc: <strong className="font-medium">{smokingPolicy}</strong>
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <BedDouble className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        Giường: <strong className="font-medium">{selectedRoom.bedType}</strong>
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Bath className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        Phòng tắm: <strong className="font-medium">{bathroomDesc}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Desktop Title + Description + Contact CTA + Mobile Info Box */}
              <div className="lg:col-span-5">
                <div className="hidden lg:block">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                      Hạng phòng
                    </p>
                    {inlineEditMode && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectInlineTarget({ type: 'room', roomId: selectedRoom.id })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded hover:bg-[#A47B48]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Sửa phòng này
                      </button>
                    )}
                  </div>
                  <h1 className="font-display text-4xl xl:text-[44px] font-semibold uppercase text-[#583011] leading-[1.1] mt-1">
                    {selectedRoom.name}
                  </h1>
                  <p className="font-accent italic text-[17px] text-[#583011] leading-relaxed mt-4">
                    {selectedRoom.description}
                  </p>
                </div>

                {/* Contact & Booking Button */}
                <div className="mt-1 lg:mt-10 text-center">
                  <p className="text-sm text-[#4A2E14] mb-3">Liên Hệ Đặt phòng</p>
                  <button
                    type="button"
                    onClick={() => onOpenBooking(selectedRoom.id)}
                    className="w-full max-w-sm mx-auto py-3.5 px-6 rounded-full text-white text-sm md:text-base font-semibold tracking-wide shadow-sm hover:opacity-95 transition-opacity inline-flex items-center justify-center overflow-hidden"
                    style={bgStyle('roomDetailCta')}
                  >
                    <span className="sm:hidden">ZALO {cmsState.contact.phone}</span>
                    <span className="hidden sm:inline">Gọi {cmsState.contact.phone}</span>
                  </button>
                </div>

                {/* Mobile Room Description & Specifications Box */}
                <div className="lg:hidden mt-8">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#4A2E14]">
                    THÔNG TIN PHÒNG
                  </h2>
                  <p className="text-sm text-[#4A2E14] leading-relaxed mt-2">
                    {selectedRoom.description}
                  </p>

                  <div className="mt-4 border border-[#D9C2A0] bg-[#FAF6EE]/90 px-4 py-4 grid grid-cols-2 gap-x-4 gap-y-3.5 text-xs text-[#4A2E14]">
                    <div className="flex items-start gap-2">
                      <Maximize2 className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        Diện tích: <span className="tabular-nums">{selectedRoom.areaSqm} m²</span>
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Users className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>
                        Số khách tối đa:{' '}
                        <span className="tabular-nums">{selectedRoom.maxGuests} khách</span>
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Mountain className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>View: {selectedRoom.viewLabel}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CigaretteOff className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>Hút thuốc: {smokingPolicy}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <BedDouble className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>Giường: {selectedRoom.bedType}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Bath className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                      <span>Phòng tắm: {bathroomDesc}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 2: TIỆN ÍCH NỔI BẬT */}
        <section className="py-12 md:py-16" style={bgStyle('roomDetailHighlights')}>
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <p className="font-accent italic font-semibold text-base md:text-lg text-[#583011]">
              Tiện ích
            </p>
            <h2 className="font-display text-2xl md:text-4xl font-semibold uppercase text-[#583011] mt-0.5 leading-tight">
              TIỆN ÍCH NỔI BẬT
            </h2>
            <div className="w-16 h-px bg-[#C6AF8E] mt-2.5" />

            <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-5">
              <div className="bg-[#FAF6EE] border border-[#DFCEB2] p-5 md:p-6">
                <Mountain className="w-5 h-5 text-[#A47B48]" />
                <h3 className="font-display text-lg md:text-xl font-semibold uppercase text-[#583011] mt-3 leading-tight">
                  VIEW
                </h3>
                <p className="text-xs md:text-sm text-[#6E5640] mt-1">
                  {selectedRoom.viewLabel}
                </p>
              </div>

              <div className="bg-[#FAF6EE] border border-[#DFCEB2] p-5 md:p-6">
                <Wifi className="w-5 h-5 text-[#A47B48]" />
                <h3 className="font-display text-lg md:text-xl font-semibold uppercase text-[#583011] mt-3 leading-tight">
                  WI-FI
                </h3>
                <p className="text-xs md:text-sm text-[#6E5640] mt-1">
                  Miễn phí toàn khách sạn
                </p>
              </div>

              <div className="bg-[#FAF6EE] border border-[#DFCEB2] p-5 md:p-6">
                <Coffee className="w-5 h-5 text-[#A47B48]" />
                <h3 className="font-display text-lg md:text-xl font-semibold uppercase text-[#583011] mt-3 leading-tight">
                  BUFFET SÁNG
                </h3>
                <p className="text-xs md:text-sm text-[#6E5640] mt-1">Hằng ngày</p>
              </div>

              <div className="bg-[#FAF6EE] border border-[#DFCEB2] p-5 md:p-6">
                <Clock className="w-5 h-5 text-[#A47B48]" />
                <h3 className="font-display text-lg md:text-xl font-semibold uppercase text-[#583011] mt-3 leading-tight">
                  LỄ TÂN
                </h3>
                <p className="text-xs md:text-sm text-[#6E5640] mt-1 tabular-nums">24/24</p>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 3: PHÒNG BAO GỒM */}
        <section className="py-12 md:py-16" style={bgStyle('roomDetailAmenities')}>
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <h2 className="font-display text-2xl md:text-4xl font-semibold uppercase text-[#583011] leading-tight">
              PHÒNG BAO GỒM
            </h2>
            <div className="w-16 h-px bg-[#C6AF8E] mt-2.5" />

            <div className="mt-7 grid grid-cols-2 lg:grid-cols-3 gap-x-8">
              {selectedRoom.amenities.map((amenity, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 py-3.5 border-b border-[#DDC7A5] text-xs sm:text-sm text-[#583011]"
                >
                  <Check className="w-4 h-4 text-[#A47B48] shrink-0 mt-0.5" />
                  <span>{amenity}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BAND 4: PHÒNG KHÁC */}
        <section className="py-12 md:py-16" style={bgStyle('roomDetailOthers')}>
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl md:text-4xl font-semibold uppercase text-[#583011] leading-tight">
                  PHÒNG KHÁC
                </h2>
                <div className="w-16 h-px bg-[#C6AF8E] mt-2" />
              </div>

              <a
                href="/phong"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('rooms');
                }}
                className="px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] border border-[#C6AF8E] text-[#4A2E14] hover:bg-[#A47B48] hover:border-[#A47B48] hover:text-white transition-colors whitespace-nowrap"
              >
                TẤT CẢ PHÒNG
              </a>
            </div>

            {/* PC 3-Column Card Grid */}
            <div className="hidden md:grid md:grid-cols-3 gap-6 mt-8">
              {desktopOtherRooms.map((room) => {
                const cover = resolveMedia(cmsState.mediaLibrary, room.coverMediaId);
                return (
                  <a
                    key={room.id}
                    href={`/phong/${room.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePage('rooms', room.id);
                    }}
                    className="group relative aspect-[1.22/1] overflow-hidden bg-[#4A2E14] shadow-sm block"
                  >
                    <ResilientImage
                      src={cover?.url}
                      alt={room.name}
                      fallbackTitle={room.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <h3 className="font-display text-xl font-medium uppercase tracking-wide text-white leading-tight">
                        {room.name}
                      </h3>
                      <p className="text-xs text-white/90 mt-1">{room.shortSpec}</p>
                    </div>
                  </a>
                );
              })}
            </div>

            {/* Mobile Carousel */}
            {activeOtherMobile && (
              <div className="md:hidden mt-6">
                <a
                  href={`/phong/${activeOtherMobile.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigatePage('rooms', activeOtherMobile.id);
                  }}
                  className="relative aspect-[1.18/1] overflow-hidden bg-[#4A2E14] shadow-sm block"
                >
                  <ResilientImage
                    src={
                      resolveMedia(cmsState.mediaLibrary, activeOtherMobile.coverMediaId)?.url
                    }
                    alt={activeOtherMobile.name}
                    fallbackTitle={activeOtherMobile.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                  {activeOtherMobile.featured && (
                    <span
                      className="absolute top-3 left-3 px-2.5 py-0.5 text-[10px] font-semibold shadow"
                      style={resolveRoomFeaturedBadgeStyle(
                        activeOtherMobile,
                        cmsState.settings,
                        cmsState.mediaLibrary
                      )}
                    >
                      Nổi bật
                    </span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                    <h3 className="font-display text-2xl font-medium uppercase tracking-wide leading-tight">
                      {activeOtherMobile.name}
                    </h3>
                    <p className="text-xs text-white/90 mt-1">{activeOtherMobile.shortSpec}</p>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white mt-3">
                      XEM PHÒNG
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </a>

                {otherRooms.length > 1 && (
                  <div className="flex items-center justify-between px-4 mt-4">
                    <button
                      type="button"
                      onClick={() =>
                        setOtherMobileIdx(
                          (prev) => (prev - 1 + otherRooms.length) % otherRooms.length
                        )
                      }
                      aria-label="Phòng trước"
                      className="w-9 h-9 rounded-full bg-[#DFCEB2] text-white flex items-center justify-center hover:bg-[#A47B48] transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setOtherMobileIdx((prev) => (prev + 1) % otherRooms.length)
                      }
                      aria-label="Phòng tiếp theo"
                      className="w-9 h-9 rounded-full text-white flex items-center justify-center shadow-sm transition-colors"
                      style={{ backgroundColor: theme.primaryHex }}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  // ROOMS LIST PAGE (/phong)
  return (
    <section
      ref={roomsListRef}
      className="border-b border-white/25 py-10 md:py-16 lg:py-20"
      style={roomsCatalogStyle}
    >
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div>
          <p className="font-accent italic font-semibold text-lg md:text-xl text-white/95">
            Hạng phòng
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-semibold uppercase text-white leading-[1.12] mt-1">
            TIỆN NGHI - THOẢI MÁI
          </h1>
        </div>

        <div className="mt-7 md:mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
          {visibleRooms.map((room) => {
            const cover = resolveMedia(cmsState.mediaLibrary, room.coverMediaId);
            return (
              <div
                key={room.id}
                className={`relative group ${
                  inlineEditMode
                    ? 'ring-2 ring-dashed ring-white ring-offset-2 ring-offset-[#A47B48]'
                    : ''
                }`}
              >
                <a
                  href={`/phong/${room.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigatePage('rooms', room.id);
                  }}
                  className="relative aspect-[1.22/1] overflow-hidden bg-[#4A2E14] shadow-sm block"
                >
                  <ResilientImage
                    src={cover?.url}
                    alt={room.name}
                    fallbackTitle={room.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5 md:p-6">
                    <h2 className="font-display text-xl md:text-2xl font-medium uppercase tracking-wide text-white leading-tight text-balance">
                      {room.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-white/90 mt-1">{room.shortSpec}</p>
                  </div>
                </a>

                {inlineEditMode && (
                  <button
                    type="button"
                    onClick={() => onSelectInlineTarget({ type: 'room', roomId: room.id })}
                    className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#4A2E14] text-white rounded shadow-md hover:bg-black"
                  >
                    <Edit3 className="w-3 h-3" />
                    Sửa phòng
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <ListPaginationBar {...roomsPaginationProps} />
      </div>
    </section>
  );
}
