import { Edit3, ExternalLink, Phone } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { HotelCMSState, InlineEditTarget } from '../types/cms';
import {
  getEffectiveThemeColors,
  hexToRgba,
  resolveZoneBackgroundStyle,
  sanitizeHexColor,
} from '../utils/backgroundStyle';
import { DifferentiatorIcon } from '../utils/differentiatorIcons';
import { resolveMedia } from '../utils/storage';
import { ResilientImage } from './ResilientImage';

interface AboutPageProps {
  cmsState: HotelCMSState;
  inlineEditMode: boolean;
  onSelectInlineTarget: (target: InlineEditTarget) => void;
  onOpenBooking: (
    roomId?: string,
    prefill?: { checkIn: string; checkOut: string; guests: number }
  ) => void;
}

export function AboutPage({
  cmsState,
  inlineEditMode,
  onSelectInlineTarget,
  onOpenBooking,
}: AboutPageProps) {
  const theme = getEffectiveThemeColors(cmsState.settings);
  const bgStyle = (zone: Parameters<typeof resolveZoneBackgroundStyle>[0]) =>
    resolveZoneBackgroundStyle(zone, cmsState.settings, cmsState.mediaLibrary);
  const { aboutPage } = cmsState;

  const [checkIn, setCheckIn] = useState('2026-12-20');
  const [checkOut, setCheckOut] = useState('2026-12-22');
  const [guests, setGuests] = useState(2);

  const heroMedia = resolveMedia(cmsState.mediaLibrary, aboutPage.heroMediaId);
  const sideBranchMedia = resolveMedia(cmsState.mediaLibrary, aboutPage.branchesSideMediaId);
  const bookingMedia = resolveMedia(cmsState.mediaLibrary, aboutPage.bookingMediaId);

  const editFrameClass = inlineEditMode
    ? 'relative ring-2 ring-dashed ring-[#A47B48] ring-offset-4 ring-offset-[#FAF6EE] rounded-sm'
    : '';

  const handleQuickBookingSubmit = (e: FormEvent) => {
    e.preventDefault();
    onOpenBooking(undefined, { checkIn, checkOut, guests });
  };

  return (
    <div>
      {/* 1. HERO: Về chúng tôi — ĐIỂM DỪNG CHÂN BÊN VỊNH HẠ LONG */}
      <section
        className={`relative min-h-[340px] md:min-h-[440px] flex items-center bg-[#14110E] text-white overflow-hidden ${
          inlineEditMode ? 'ring-2 ring-inset ring-dashed ring-[#A47B48]' : ''
        }`}
      >
        <ResilientImage
          src={heroMedia?.url}
          alt={heroMedia?.alt || aboutPage.heroTitle}
          fallbackTitle={cmsState.settings.brandName}
          sizes="100vw"
          priority
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#110D0A]/90 via-[#110D0A]/60 to-black/25" />

        {inlineEditMode && (
          <button
            type="button"
            onClick={() => onSelectInlineTarget({ type: 'about_page_hero' })}
            className="absolute top-4 right-5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#4A2E14] rounded shadow-lg hover:bg-[#FAF6EE]"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Sửa Hero Về chúng tôi
          </button>
        )}

        <div className="relative z-10 max-w-6xl mx-auto w-full px-5 md:px-8 py-16">
          <p className="font-accent italic font-semibold text-lg md:text-xl text-[#E7C697]">
            {aboutPage.heroEyebrow}
          </p>
          <h1 className="font-display mt-2 text-3xl sm:text-4xl lg:text-5xl font-semibold uppercase text-white leading-[1.08] whitespace-pre-line max-w-2xl text-balance">
            {aboutPage.heroTitle}
          </h1>
        </div>
      </section>

      {/* 2. ĐỊNH HƯỚNG — TẦM NHÌN & SỨ MỆNH */}
      <section
        className="relative overflow-hidden py-16 lg:py-24"
        style={bgStyle('aboutVision')}
      >
        <svg
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-24 md:h-36 text-[#EFE4D1]"
          aria-hidden="true"
        >
          <path
            d="M0 72 Q260 22 520 76 T1040 72 T1440 60"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M0 98 Q280 48 560 100 T1120 96 T1440 84"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M0 124 Q300 74 600 124 T1200 120 T1440 108"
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
                onClick={() => onSelectInlineTarget({ type: 'about_page_vision' })}
                className="absolute -top-3 right-2 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded shadow-md hover:bg-[#A47B48] whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Sửa Tầm nhìn & Sứ mệnh
              </button>
            )}

            {/* Left Column: Vision & Mission Copy */}
            <div className="lg:col-span-6">
              <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                {aboutPage.orientationEyebrow}
              </p>
              <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase mt-0.5 leading-tight">
                {aboutPage.orientationTitle}
              </h2>
              <div className="w-12 h-px bg-[#C6AF8E] my-5" />

              <div className="border-l-2 border-[#C6AF8E] pl-4">
                <h3 className="font-display text-base md:text-lg font-semibold uppercase text-[#583011]">
                  {aboutPage.visionTitle}
                </h3>
                <p className="text-base text-[#583011]/85 mt-1.5 leading-relaxed">
                  {aboutPage.visionText}
                </p>
              </div>

              <div className="border-l-2 border-[#C6AF8E] pl-4 mt-6">
                <h3 className="font-display text-base md:text-lg font-semibold uppercase text-[#583011]">
                  {aboutPage.missionTitle}
                </h3>
                <p className="text-base text-[#583011]/85 mt-1.5 leading-relaxed">
                  {aboutPage.missionText}
                </p>
              </div>
            </div>

            {/* Right Column: Official Vision & Mission Emblem Image */}
            <div className="lg:col-span-6 flex justify-center">
              <ResilientImage
                src="/assets/aistudio/tam_nhin_199e164a.png"
                alt="Định hướng Tầm nhìn và Sứ mệnh Bảo Hân Hotel"
                sizes="(max-width: 640px) 320px, 440px"
                widths={[320, 480, 800]}
                className="w-[320px] sm:w-[400px] lg:w-[440px] max-w-full h-auto object-contain select-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3 & 4. RESPONSIVE ORDER SWAP:
          PC: 4-Photo Strip FIRST (md:order-1), Differentiators SECOND (md:order-2)
          Mobile: Differentiators FIRST (order-1), 2x2 Photo Grid SECOND (order-2)
      */}
      <div className="flex flex-col">
        {/* 4-Photo Strip */}
        <section className="order-2 md:order-1 relative bg-[#171614]">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-0">
            {aboutPage.photoStrip.map((photo) => {
              const media = resolveMedia(cmsState.mediaLibrary, photo.mediaId);
              return (
                <div
                  key={photo.id}
                  className="group relative aspect-[4/4.6] md:aspect-[3/4] overflow-hidden"
                >
                  <ResilientImage
                    src={media?.url}
                    alt={photo.label}
                    fallbackTitle={photo.label}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <span className="absolute bottom-3.5 left-4 right-3 text-xs sm:text-sm font-bold uppercase tracking-wide text-white leading-tight">
                    {photo.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Điểm khác biệt — TẠI SAO CHỌN CHÚNG TÔI */}
        <section
          className="order-1 md:order-2 py-16 lg:py-20"
          style={bgStyle('aboutDiff')}
        >
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className={`relative ${editFrameClass}`}>
              {inlineEditMode && (
                <button
                  type="button"
                  onClick={() => onSelectInlineTarget({ type: 'about_page_diff' })}
                  className="absolute -top-3 right-2 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded shadow-md hover:bg-[#A47B48] whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Sửa Điểm khác biệt & 4 Ảnh
                </button>
              )}

              <div>
                <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                  {aboutPage.differentiatorEyebrow}
                </p>
                <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase mt-0.5 leading-tight text-balance">
                  {aboutPage.differentiatorTitle}
                </h2>
                <div className="w-12 h-px bg-[#C6AF8E] mt-4 mb-8" />
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
                {aboutPage.differentiators.map((item) => (
                  <article
                    key={item.id}
                    className="bg-[#FAF6EE] border border-[#E4D6BE] p-4 sm:p-6 flex flex-col justify-between"
                  >
                    <div className="text-[#A47B48] flex items-center">
                      <DifferentiatorIcon
                        iconKey={item.iconKey}
                        customIconMediaId={item.customIconMediaId}
                        mediaLibrary={cmsState.mediaLibrary}
                        className={
                          item.customIconMediaId
                            ? 'w-10 h-10 sm:w-11 sm:h-11'
                            : 'w-7 h-7 sm:w-8 sm:h-8'
                        }
                      />
                    </div>

                    <div className="mt-5 sm:mt-6">
                      <span className="text-[11px] font-medium text-[#A47B48] tabular-nums block">
                        {item.index}
                      </span>
                      <h3 className="font-display text-sm sm:text-base font-semibold uppercase text-[#583011] mt-1 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#6E5640] mt-1.5 leading-relaxed">
                        {item.subtitle}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 5. HỆ THỐNG KHÁCH SẠN — 08 CƠ SỞ - ĐIỂM DỪNG CHÂN */}
      <section
        className="relative overflow-hidden py-16 lg:py-24"
        style={bgStyle('aboutBranches')}
      >
        <svg
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-24 md:h-36 text-[#EFE4D1]"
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
          <div className={`relative ${editFrameClass}`}>
            {inlineEditMode && (
              <button
                type="button"
                onClick={() => onSelectInlineTarget({ type: 'about_page_branches' })}
                className="absolute -top-3 right-2 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded shadow-md hover:bg-[#A47B48] whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Sửa 08 Cơ sở
              </button>
            )}

            <div className="mb-8">
              <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
                {aboutPage.branchesEyebrow}
              </p>
              <h2 className="font-display text-2xl md:text-4xl font-semibold text-[#583011] uppercase mt-0.5 leading-tight">
                {aboutPage.branchesTitle}
              </h2>
              <div className="w-12 h-px bg-[#C6AF8E] mt-4" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Left: 08 Branches List */}
              <div className="lg:col-span-6 divide-y divide-[#E6D9C3] border-y border-[#E6D9C3]">
                {aboutPage.branches.map((branch) => (
                  <div
                    key={branch.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[#E8D5B8] text-[#583011] text-xs font-semibold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                        {branch.order}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-semibold uppercase text-[#583011]">
                          {branch.name}
                        </h3>
                        <p className="text-xs text-[#6E5640] mt-0.5 leading-relaxed">
                          {branch.address}
                        </p>

                        {/* Mobile Actions row inside item (matches Mobile Figma layout) */}
                        <div className="flex sm:hidden items-center gap-2 mt-2.5">
                          <a
                            href={branch.zaloUrl || cmsState.contact.zaloUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium bg-white/85 border border-[#DFD2BA] text-[#4A2E14] rounded-full hover:border-[#A47B48] hover:text-[#A47B48] transition-colors whitespace-nowrap"
                          >
                            <Phone className="w-3 h-3 text-[#A47B48]" />
                            Zalo
                          </a>
                          <a
                            href={branch.mapUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium bg-white/85 border border-[#DFD2BA] text-[#4A2E14] rounded-full hover:border-[#A47B48] hover:text-[#A47B48] transition-colors whitespace-nowrap"
                          >
                            View Google Map
                            <ExternalLink className="w-3 h-3 text-[#8C7A66]" />
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* PC Actions row on right (matches PC Figma layout) */}
                    <div className="hidden sm:flex items-center gap-2 shrink-0">
                      <a
                        href={branch.zaloUrl || cmsState.contact.zaloUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium bg-white/85 border border-[#DFD2BA] text-[#4A2E14] rounded-full hover:border-[#A47B48] hover:text-[#A47B48] transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3 h-3 text-[#A47B48]" />
                        Zalo
                      </a>
                      <a
                        href={branch.mapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-medium bg-white/85 border border-[#DFD2BA] text-[#4A2E14] rounded-full hover:border-[#A47B48] hover:text-[#A47B48] transition-colors whitespace-nowrap"
                      >
                        View Google Map
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              {/* Right: Architectural Facade Photo */}
              <div className="lg:col-span-6 lg:relative">
                <div className="aspect-[4/5] w-full overflow-hidden shadow-md bg-[#E8DEC8] lg:aspect-auto lg:absolute lg:inset-0">
                  <ResilientImage
                    src={sideBranchMedia?.url}
                    alt={sideBranchMedia?.alt || 'Hệ thống Khách sạn Bảo Hân'}
                    fallbackTitle={cmsState.settings.brandName}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. BOTTOM BOOKING BANNER: Đặt phòng — KỲ NGHỈ BÊN VỊNH BẮT ĐẦU TỪ ĐÂY */}
      {(() => {
        const customBookingBg = cmsState.settings.backgrounds?.aboutBooking;
        const hasCustomBookingBg = Boolean(
          customBookingBg && customBookingBg.mode && customBookingBg.mode !== 'inherit'
        );
        const overlayOpacity =
          typeof aboutPage.bookingOverlayOpacity === 'number' &&
          Number.isFinite(aboutPage.bookingOverlayOpacity)
            ? Math.max(0, Math.min(100, Math.round(aboutPage.bookingOverlayOpacity)))
            : 80;
        const overlayColor = sanitizeHexColor(aboutPage.bookingOverlayColor, '#1B1914');

        return (
          <section
            className={`relative bg-[#1B1914] text-white overflow-hidden py-16 md:py-20 ${
              inlineEditMode ? 'ring-2 ring-inset ring-dashed ring-[#A47B48]' : ''
            }`}
            style={hasCustomBookingBg ? bgStyle('aboutBooking') : undefined}
          >
            {!hasCustomBookingBg && (
              <>
                <ResilientImage
                  src={bookingMedia?.url}
                  alt={aboutPage.bookingTitle}
                  fallbackTitle={cmsState.settings.brandName}
                  sizes="100vw"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                {overlayOpacity > 0 && (
                  <div
                    className="absolute inset-0"
                    style={{ backgroundColor: hexToRgba(overlayColor, overlayOpacity) }}
                  />
                )}
              </>
            )}

            {inlineEditMode && (
              <button
                type="button"
                onClick={() => onSelectInlineTarget({ type: 'about_page_booking' })}
                className="absolute top-4 right-5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#4A2E14] rounded shadow-lg hover:bg-[#FAF6EE]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Sửa Banner Đặt phòng
              </button>
            )}

            <div className="relative z-10 max-w-6xl mx-auto px-5 md:px-8">
              <p className="font-accent italic font-semibold text-lg md:text-xl text-[#E7C697]">
                {aboutPage.bookingEyebrow}
              </p>
              <h2 className="font-display mt-1.5 text-3xl md:text-4xl lg:text-5xl font-semibold uppercase text-white leading-[1.08] whitespace-pre-line max-w-xl text-balance">
                {aboutPage.bookingTitle}
              </h2>
              <div className="w-12 h-px bg-[#A47B48] my-5" />

              {/* Inline Booking Bar */}
              <form
                onSubmit={handleQuickBookingSubmit}
                className="max-w-3xl bg-white text-[#4A2E14] grid grid-cols-2 md:grid-cols-12 shadow-xl overflow-hidden"
              >
                <label className="md:col-span-3 px-4 py-3 border-r border-b md:border-b-0 border-[#E5D7C0] block">
                  <span className="block text-[11px] font-semibold text-[#4A2E14]">Nhận phòng</span>
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="mt-0.5 w-full text-xs text-[#6E5640] bg-transparent focus:outline-none tabular-nums"
                    required
                  />
                </label>

                <label className="md:col-span-3 px-4 py-3 md:border-r border-b md:border-b-0 border-[#E5D7C0] block">
                  <span className="block text-[11px] font-semibold text-[#4A2E14]">Trả phòng</span>
                  <input
                    type="date"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="mt-0.5 w-full text-xs text-[#6E5640] bg-transparent focus:outline-none tabular-nums"
                    required
                  />
                </label>

                <label className="col-span-2 md:col-span-3 px-4 py-3 border-b md:border-b-0 border-[#E5D7C0] block">
                  <span className="block text-[11px] font-semibold text-[#4A2E14]">Số khách</span>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="mt-0.5 w-full text-xs text-[#6E5640] bg-transparent focus:outline-none tabular-nums"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} khách
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  className="col-span-2 md:col-span-3 py-3.5 md:py-0 px-5 text-xs font-semibold tracking-[0.08em] uppercase text-white transition-colors whitespace-nowrap"
                  style={{ backgroundColor: theme.primaryHex }}
                >
                  {aboutPage.bookingCtaLabel?.trim() || 'ĐẶT PHÒNG'}
                </button>
              </form>

              <p className="text-xs text-white/85 mt-4 tabular-nums">
                {aboutPage.bookingHotlinePrefix?.trim() || 'Hoặc gọi hotline'}{' '}
                <a
                  href={`tel:${cmsState.contact.phone.replace(/\s+/g, '')}`}
                  className="font-semibold text-white hover:underline"
                >
                  {cmsState.contact.phone}
                </a>
              </p>
            </div>
          </section>
        );
      })()}
    </div>
  );
}
