import { ArrowLeft, ArrowRight, Calendar, Clock } from 'lucide-react';
import { useRef } from 'react';
import { HotelCMSState, SitePageId } from '../types/cms';
import {
  getEffectiveThemeColors,
  resolveZoneBackgroundStyle,
} from '../utils/backgroundStyle';
import { useListPagination } from '../utils/pagination';
import { findArticleByParam, getArticleSlug } from '../utils/slug';
import { resolveMedia } from '../utils/storage';
import { ListPaginationBar } from './ListPaginationBar';
import { ResilientImage } from './ResilientImage';

interface NewsPageProps {
  cmsState: HotelCMSState;
  selectedArticleId?: string;
  onNavigatePage: (page: SitePageId, subId?: string) => void;
  onOpenBooking: () => void;
}

export function NewsPage({
  cmsState,
  selectedArticleId,
  onNavigatePage,
  onOpenBooking,
}: NewsPageProps) {
  const theme = getEffectiveThemeColors(cmsState.settings);
  const bgStyle = (zone: Parameters<typeof resolveZoneBackgroundStyle>[0]) =>
    resolveZoneBackgroundStyle(zone, cmsState.settings, cmsState.mediaLibrary);
  const newsSectionRef = useRef<HTMLElement>(null);
  const testimonialsSectionRef = useRef<HTMLElement>(null);

  const { visibleItems: visibleArticles, paginationProps: newsPaginationProps } =
    useListPagination(cmsState.newsArticles, cmsState.settings, 'news', {
      scrollTargetRef: newsSectionRef,
    });
  const { visibleItems: visibleTestimonials, paginationProps: testimonialsPaginationProps } =
    useListPagination(cmsState.testimonials, cmsState.settings, 'testimonials', {
      scrollTargetRef: testimonialsSectionRef,
    });

  const selectedArticle = selectedArticleId
    ? findArticleByParam(cmsState.newsArticles, selectedArticleId)
    : undefined;

  if (selectedArticle) {
    const otherArticles = cmsState.newsArticles.filter((a) => a.id !== selectedArticle.id);
    return (
      <div style={{ backgroundColor: theme.surfaceLightHex }}>
        <div
          className="border-b border-[#E2D3B8]"
          style={{ backgroundColor: theme.surfaceAltHex }}
        >
          <div className="max-w-4xl mx-auto px-5 md:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6E5640]">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('home');
                }}
                className="hover:text-[#4A2E14]"
              >
                Trang chủ
              </a>
              <span>/</span>
              <a
                href="/tin-tuc"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('news');
                }}
                className="hover:text-[#4A2E14]"
              >
                Tin tức
              </a>
              <span>/</span>
              <span className="font-semibold text-[#4A2E14] line-clamp-1">
                {selectedArticle.category}
              </span>
            </nav>

            <a
              href="/tin-tuc"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePage('news');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A2E14] hover:text-[#A47B48]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại Tin tức
            </a>
          </div>
        </div>

        <article className="max-w-4xl mx-auto px-5 md:px-8 py-12">
          <div className="flex items-center gap-3 text-xs text-[#A47B48] font-medium">
            <span className="uppercase">{selectedArticle.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{selectedArticle.publishedAt}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedArticle.readTime}</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold text-[#583011] mt-3 leading-snug text-balance">
            {selectedArticle.title}
          </h1>

          <div className="aspect-[16/9] w-full overflow-hidden border border-[#E2D3B8] mt-6 bg-[#E8DEC8]">
            <ResilientImage
              src={resolveMedia(cmsState.mediaLibrary, selectedArticle.mediaId)?.url}
              alt={selectedArticle.title}
              sizes="(max-width: 1024px) 100vw, 896px"
              priority
              className="w-full h-full object-cover"
            />
          </div>

          <p className="text-base font-medium text-[#4A2E14] mt-7 leading-relaxed">
            {selectedArticle.excerpt}
          </p>
          <p className="text-sm text-[#5A4634] mt-4 leading-relaxed whitespace-pre-line">
            {selectedArticle.content}
          </p>

          <div className="mt-8 pt-6 border-t border-[#E2D3B8] flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#6E5640]">
              Liên hệ đặt phòng & hội nghị trực tiếp: <strong>{cmsState.contact.phone}</strong>
            </p>
            <button
              type="button"
              onClick={onOpenBooking}
              className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-[#A47B48] text-white hover:bg-[#8C6536]"
            >
              Đặt phòng tại Bảo Hân
            </button>
          </div>

          {otherArticles.length > 0 && (
            <div className="mt-14 pt-10 border-t border-[#E2D3B8]">
              <h2 className="text-lg font-bold uppercase text-[#4A2E14] mb-5">
                BÀI VIẾT LIÊN QUAN
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {otherArticles.map((art) => {
                  const artSlug = getArticleSlug(art);
                  return (
                    <a
                      key={art.id}
                      href={`/tin-tuc/${artSlug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePage('news', artSlug);
                      }}
                      className="bg-white border border-[#E2D3B8] p-4 hover:border-[#A47B48] transition-colors"
                    >
                      <span className="text-[11px] font-medium text-[#A47B48] uppercase">
                        {art.category}
                      </span>
                      <h3 className="text-sm font-bold text-[#4A2E14] mt-1">{art.title}</h3>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </article>
      </div>
    );
  }

  const heroMedia = resolveMedia(
    cmsState.mediaLibrary,
    cmsState.newsArticles[0]?.mediaId || cmsState.hero.mediaId
  );

  return (
    <div>
      {/* Hero */}
      <section className="relative min-h-[280px] md:min-h-[360px] flex items-center bg-[#14110E] text-white overflow-hidden">
        <ResilientImage
          src={heroMedia?.url}
          alt="Tin tức Bảo Hân Hotel"
          fallbackTitle={cmsState.settings.brandName}
          sizes="100vw"
          priority
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#110D0A]/90 via-[#110D0A]/65 to-black/30" />
        <div className="relative z-10 max-w-6xl mx-auto w-full px-5 md:px-8 py-14">
          <p className="font-accent italic font-semibold text-lg md:text-xl text-[#E7C697]">
            Tin tức & Trải nghiệm
          </p>
          <h1 className="font-display mt-2 text-3xl sm:text-4xl lg:text-5xl font-semibold uppercase text-white leading-[1.08] max-w-2xl text-balance">
            CÂU CHUYỆN BÊN VỊNH HẠ LONG
          </h1>
          <p className="text-xs sm:text-sm text-white/85 mt-3 max-w-xl leading-relaxed">
            Cập nhật thông tin hệ thống 08 cơ sở, cẩm nang khám phá Bãi Cháy và cảm nhận từ khách
            hàng lưu trú.
          </p>
        </div>
      </section>

      {/* News Grid */}
      <section ref={newsSectionRef} className="py-14 lg:py-20" style={bgStyle('newsList')}>
        <div className="max-w-6xl mx-auto px-5 md:px-8">
          <div className="mb-8">
            <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
              Bản tin nổi bật
            </p>
            <h2 className="font-display text-2xl md:text-4xl font-semibold uppercase text-[#583011] leading-tight">
              TIN TỨC HỆ THỐNG & ĐIỂM ĐẾN
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visibleArticles.map((article) => {
              const media = resolveMedia(cmsState.mediaLibrary, article.mediaId);
              const articleSlug = getArticleSlug(article);
              return (
                <article
                  key={article.id}
                  className="bg-white border border-[#E5D7C0] overflow-hidden flex flex-col justify-between shadow-sm"
                >
                  <div>
                    <a
                      href={`/tin-tuc/${articleSlug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePage('news', articleSlug);
                      }}
                      className="block aspect-[16/10] overflow-hidden bg-[#E8DEC8]"
                    >
                      <ResilientImage
                        src={media?.url}
                        alt={article.title}
                        fallbackTitle={article.category}
                        className="w-full h-full object-cover"
                      />
                    </a>
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A47B48] font-medium">
                        <span className="uppercase tracking-wider">{article.category}</span>
                        <span className="inline-flex items-center gap-1 text-[#7D6752] tabular-nums">
                          <Calendar className="w-3 h-3" />
                          {article.publishedAt}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#4A2E14] mt-2 leading-snug">
                        <a
                          href={`/tin-tuc/${articleSlug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigatePage('news', articleSlug);
                          }}
                          className="hover:text-[#A47B48] transition-colors"
                        >
                          {article.title}
                        </a>
                      </h3>
                      <p className="text-xs text-[#5A4634] mt-2 leading-relaxed line-clamp-3">
                        {article.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-[#EFE5D2] flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#7D6752]">
                      <Clock className="w-3 h-3" />
                      {article.readTime}
                    </span>
                    <a
                      href={`/tin-tuc/${articleSlug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePage('news', articleSlug);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#A47B48] hover:text-[#4A2E14] transition-colors"
                    >
                      Đọc chi tiết
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          <ListPaginationBar {...newsPaginationProps} />
        </div>
      </section>

      {/* Guest Testimonials Section */}
      <section
        ref={testimonialsSectionRef}
        className="py-14 lg:py-20"
        style={bgStyle('newsTestimonials')}
      >
        <div className="max-w-6xl mx-auto px-5 md:px-8">
          <div className="mb-8">
            <p className="font-accent italic font-semibold text-lg md:text-xl text-[#583011]">
              Đánh giá thực tế
            </p>
            <h2 className="font-display text-2xl md:text-4xl font-semibold uppercase text-[#583011] leading-tight">
              CẢM NHẬN KHÁCH LƯU TRÚ
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleTestimonials.map((t) => (
              <div
                key={t.id}
                className="bg-[#FAF6EE] border border-[#E2D3B8] p-6 flex flex-col justify-between"
              >
                <p className="font-accent italic text-lg text-[#583011] leading-relaxed">
                  “{t.quote}”
                </p>
                <div className="mt-5 pt-4 border-t border-[#E2D3B8]">
                  <p className="text-sm font-bold text-[#4A2E14]">{t.guestName}</p>
                  <p className="text-xs text-[#6E5640] mt-0.5">
                    {t.guestRole} · {t.stayContext} · {t.stayDate}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <ListPaginationBar {...testimonialsPaginationProps} />
        </div>
      </section>
    </div>
  );
}
