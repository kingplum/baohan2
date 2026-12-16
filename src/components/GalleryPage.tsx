import { useMemo, useRef, useState } from 'react';
import { GalleryCategory, GalleryItem, HotelCMSState } from '../types/cms';
import { resolveZoneBackgroundStyle } from '../utils/backgroundStyle';
import { useListPagination } from '../utils/pagination';
import { resolveMedia } from '../utils/storage';
import { GallerySliderModal, SliderPhotoItem } from './GallerySliderModal';
import { ListPaginationBar } from './ListPaginationBar';
import { ResilientImage } from './ResilientImage';

interface GalleryPageProps {
  cmsState: HotelCMSState;
}

const FILTER_TABS: Array<{ id: 'all' | GalleryCategory; label: string }> = [
  { id: 'all', label: 'TẤT CẢ' },
  { id: 'Phòng', label: 'PHÒNG' },
  { id: 'Khách hàng', label: 'KHÁCH HÀNG' },
  { id: 'Hoạt động', label: 'HOẠT ĐỘNG' },
];

export function GalleryPage({ cmsState }: GalleryPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | GalleryCategory>('all');
  const [activeSlider, setActiveSlider] = useState<{
    heading: string;
    slides: SliderPhotoItem[];
    initialIndex: number;
  } | null>(null);

  const gallerySectionRef = useRef<HTMLElement>(null);

  const filteredGallery = useMemo(
    () =>
      selectedCategory === 'all'
        ? cmsState.gallery
        : cmsState.gallery.filter((g) => (g.category || 'Hoạt động') === selectedCategory),
    [cmsState.gallery, selectedCategory]
  );

  const { visibleItems: visibleGallery, paginationProps: galleryPaginationProps } =
    useListPagination(filteredGallery, cmsState.settings, 'gallery', {
      resetKey: selectedCategory,
      scrollTargetRef: gallerySectionRef,
    });

  const openItemSlider = (item: GalleryItem, idx: number) => {
    const uniqueMediaIds = Array.from(
      new Set([item.mediaId, ...(item.galleryMediaIds || [])].filter(Boolean))
    );

    if (uniqueMediaIds.length > 1) {
      const slides: SliderPhotoItem[] = uniqueMediaIds.map((mId, slideIdx) => {
        const media = resolveMedia(cmsState.mediaLibrary, mId);
        return {
          id: `${item.id}-${mId}-${slideIdx}`,
          url: media?.url,
          alt: media?.alt || item.caption,
          caption: slideIdx === 0 ? item.caption : media?.title || item.caption,
          locationTag: item.locationTag,
        };
      });
      setActiveSlider({
        heading: item.caption,
        slides,
        initialIndex: 0,
      });
      return;
    }

    const fallbackSlides: SliderPhotoItem[] = filteredGallery.map((gal) => {
      const media = resolveMedia(cmsState.mediaLibrary, gal.mediaId);
      return {
        id: gal.id,
        url: media?.url,
        alt: media?.alt || gal.caption,
        caption: gal.caption,
        locationTag: gal.locationTag,
      };
    });

    setActiveSlider({
      heading: 'Thư viện hình ảnh Bảo Hân Hotel',
      slides: fallbackSlides,
      initialIndex: idx,
    });
  };

  return (
    <section
      ref={gallerySectionRef}
      className="py-10 md:py-16 lg:py-20"
      style={resolveZoneBackgroundStyle('galleryPage', cmsState.settings, cmsState.mediaLibrary)}
    >
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        {/* Page Heading */}
        <div>
          <p className="font-accent italic font-semibold text-base md:text-lg text-[#583011]">
            Thư viện
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-semibold uppercase text-[#583011] leading-[1.12] mt-1">
            HÌNH ẢNH KHÁCH SẠN BẢO HÂN
          </h1>
        </div>

        {/* Mobile 2x2 Category Filter Grid (matches Mobile Figma layout) */}
        <div className="grid grid-cols-2 gap-2.5 mt-5 md:hidden">
          {FILTER_TABS.map((tab) => {
            const isActive = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(tab.id);
                  setActiveSlider(null);
                }}
                className={`py-3 px-3 text-xs tracking-[0.06em] uppercase border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#583011] border-[#583011] text-white font-semibold'
                    : 'bg-[#FAF6EE] border-[#DFC9A8] text-[#583011] font-medium hover:border-[#A47B48]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Clean Editorial Photo Grid: 2 Columns on Mobile, 4 Columns on PC */}
        <div className="mt-6 md:mt-10 grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-6 md:gap-x-6 md:gap-y-8">
          {visibleGallery.map((gal) => {
            const media = resolveMedia(cmsState.mediaLibrary, gal.mediaId);
            const fullIdx = Math.max(
              0,
              filteredGallery.findIndex((item) => item.id === gal.id)
            );
            return (
              <button
                key={gal.id}
                type="button"
                onClick={() => openItemSlider(gal, fullIdx)}
                aria-label={`Xem bộ ảnh ${gal.caption}`}
                className="group text-left block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A47B48]"
              >
                <div className="aspect-[1/1.08] w-full overflow-hidden bg-[#E5D4B8]">
                  <ResilientImage
                    src={media?.url}
                    alt={gal.caption}
                    fallbackTitle={gal.locationTag}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <p className="mt-2 text-xs sm:text-sm text-[#583011] leading-snug">
                  {gal.caption}
                </p>
              </button>
            );
          })}
        </div>

        <ListPaginationBar {...galleryPaginationProps} />
      </div>

      {/* Popup Slider Viewer */}
      {activeSlider && (
        <GallerySliderModal
          slides={activeSlider.slides}
          initialIndex={activeSlider.initialIndex}
          heading={activeSlider.heading}
          onClose={() => setActiveSlider(null)}
        />
      )}
    </section>
  );
}
