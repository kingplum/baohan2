import { LayoutDashboard, MousePointerClick, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminAuthModal } from './components/AdminAuthModal';
import { BookingModal } from './components/BookingModal';
import { CMSDashboard } from './components/CMSDashboard';
import { InlineEditDrawer } from './components/InlineEditDrawer';
import { MediaPickerModal } from './components/MediaPickerModal';
import { PublicWebsite } from './components/PublicWebsite';
import { DEFAULT_CMS_DATA } from './data/defaultCmsData';
import {
  BookingInquiry,
  HotelCMSState,
  InlineEditTarget,
  MediaItem,
  SitePageId,
} from './types/cms';
import {
  deleteServerBooking,
  fetchPublicCms,
  fetchServerBookings,
  resetServerCms,
  saveServerCms,
  submitServerBooking,
  updateServerBookingStatus,
} from './utils/api';
import {
  clearCMSState,
  loadCMSState,
  makeUniqueMediaTitle,
  saveCMSState,
} from './utils/storage';
import { buildHotelJsonLd, resolveSeoForPath } from './utils/seo';
import { findArticleByParam, getArticleSlug, normalizeNewsArticles } from './utils/slug';

interface MediaPickerRequest {
  currentMediaId: string;
  onPicked: (newId: string) => void;
}

export interface RouteState {
  page: SitePageId;
  subId?: string;
  isAdmin?: boolean;
}

const PAGE_TO_PATH: Record<SitePageId, string> = {
  home: '/',
  rooms: '/phong',
  gallery: '/thu-vien',
  news: '/tin-tuc',
  about: '/ve-chung-toi',
};

function upsertMetaTag(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  const selector = `meta[${attr}="${key}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.content = content;
    return;
  }
  const el = document.createElement('meta');
  el.setAttribute(attr, key);
  el.content = content;
  document.head.appendChild(el);
}

function upsertCanonicalLink(href: string): void {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.href = href;
    return;
  }
  const el = document.createElement('link');
  el.rel = 'canonical';
  el.href = href;
  document.head.appendChild(el);
}

function parseRouteFromLocation(): RouteState {
  const hash = window.location.hash || '';
  const cleanHash = hash.replace(/^#/, '');
  const rawPath =
    (cleanHash && cleanHash.startsWith('/') ? cleanHash : window.location.pathname) || '/';
  const parts = rawPath.split('/').filter(Boolean);
  const head = parts[0] || '';
  let subId: string | undefined;
  if (parts[1]) {
    try {
      subId = decodeURIComponent(parts[1]);
    } catch {
      subId = parts[1];
    }
  }

  if (head === 'admin') return { page: 'home', isAdmin: true };
  if (head === 'phong') return { page: 'rooms', subId };
  if (head === 'thu-vien') return { page: 'gallery' };
  if (head === 'tin-tuc') return { page: 'news', subId };
  if (head === 've-chung-toi' || head === 'gioi-thieu') return { page: 'about' };
  return { page: 'home' };
}

export default function App() {
  const [cmsState, setCmsState] = useState<HotelCMSState>(() => loadCMSState());
  const [route, setRoute] = useState<RouteState>(() => parseRouteFromLocation());
  const [inlineEditMode, setInlineEditMode] = useState(false);
  const [inlineTarget, setInlineTarget] = useState<InlineEditTarget | null>(null);

  // Admin auth token held strictly in memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [pendingAdminAction, setPendingAdminAction] = useState<'cms' | 'inline' | null>(null);

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingRoomId, setBookingRoomId] = useState<string | undefined>(undefined);
  const [bookingPrefill, setBookingPrefill] = useState<
    { checkIn: string; checkOut: string; guests: number } | undefined
  >(undefined);

  const [mediaPickerReq, setMediaPickerReq] = useState<MediaPickerRequest | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ state: HotelCMSState; token: string } | null>(null);
  const latestStateRef = useRef<HotelCMSState>(cmsState);
  latestStateRef.current = cmsState;

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  // Load authoritative CMS state from backend API on boot
  useEffect(() => {
    let cancelled = false;
    fetchPublicCms()
      .then((serverCms) => {
        if (cancelled) return;
        setCmsState((prev) => {
          const merged: HotelCMSState = {
            ...serverCms,
            bookings: prev.bookings,
          };
          saveCMSState(merged);
          return merged;
        });
      })
      .catch(() => {
        // Keep initial state if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load customer bookings once admin logs in
  useEffect(() => {
    if (!adminToken) return;
    let cancelled = false;
    fetchServerBookings(adminToken)
      .then((bookings) => {
        if (cancelled) return;
        setCmsState((prev) => ({ ...prev, bookings }));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setToastMessage(
            err instanceof Error ? err.message : 'Không thể tải danh sách đặt phòng.'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  useEffect(() => {
    const syncFromLocation = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  // Automatically canonicalize legacy /tin-tuc/news-1 or non-canonical article URLs to their title slug
  useEffect(() => {
    if (route.isAdmin || route.page !== 'news' || !route.subId) return;
    const matched = findArticleByParam(cmsState.newsArticles, route.subId);
    if (!matched) return;
    const canonicalSlug = getArticleSlug(matched);
    if (route.subId !== canonicalSlug) {
      const targetPath = `/tin-tuc/${encodeURIComponent(canonicalSlug)}`;
      window.history.replaceState(null, '', targetPath);
      setRoute({ page: 'news', subId: canonicalSlug, isAdmin: false });
    }
  }, [cmsState.newsArticles, route.isAdmin, route.page, route.subId]);

  useEffect(() => {
    const origin = window.location.origin;
    const basePath = PAGE_TO_PATH[route.page];
    const activePath = route.isAdmin
      ? '/admin'
      : route.subId
        ? `${basePath}/${encodeURIComponent(route.subId)}`
        : basePath;

    const seo = resolveSeoForPath(cmsState, activePath, origin);
    const resolvedTitle = route.isAdmin
      ? adminToken
        ? `Quản trị CMS · ${seo.siteName}`
        : `Đăng nhập Quản trị · ${seo.siteName}`
      : seo.title;

    document.title = resolvedTitle;
    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('property', 'og:type', seo.ogType);
    upsertMetaTag('property', 'og:site_name', seo.siteName);
    upsertMetaTag('property', 'og:title', route.isAdmin ? resolvedTitle : seo.ogTitle);
    upsertMetaTag('property', 'og:description', seo.ogDescription);
    upsertMetaTag('property', 'og:url', seo.canonicalUrl);
    upsertMetaTag('property', 'og:image', seo.ogImage);
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', route.isAdmin ? resolvedTitle : seo.ogTitle);
    upsertMetaTag('name', 'twitter:description', seo.ogDescription);
    upsertMetaTag('name', 'twitter:image', seo.ogImage);
    upsertCanonicalLink(route.isAdmin ? '' : seo.canonicalUrl);

    if (!route.isAdmin) {
      const jsonLd = buildHotelJsonLd(cmsState, origin);
      let script = document.head.querySelector<HTMLScriptElement>('#hotel-seo-jsonld');
      if (!script) {
        script = document.createElement('script');
        script.id = 'hotel-seo-jsonld';
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    }
  }, [cmsState, route.isAdmin, route.page, route.subId, adminToken]);

  useEffect(() => {
    const allow = !route.isAdmin && Boolean(cmsState.settings.allowSearchIndexing);
    const content = allow ? 'index, follow' : 'noindex, nofollow, noarchive';
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = content;
  }, [cmsState.settings.allowSearchIndexing, route.isAdmin]);

  const handleNavigatePage = useCallback((page: SitePageId, subId?: string) => {
    setRoute({ page, subId, isAdmin: false });
    setInlineTarget(null);
    const basePath = PAGE_TO_PATH[page];
    const targetPath = subId ? `${basePath}/${encodeURIComponent(subId)}` : basePath;
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState(null, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateAdmin = useCallback(() => {
    setInlineEditMode(false);
    setInlineTarget(null);
    setRoute({ page: 'home', isAdmin: true });
    if (window.location.pathname !== '/admin' || window.location.hash) {
      window.history.pushState(null, '', '/admin');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleAuthFailure = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Phiên quản trị đã hết hạn.';
    setToastMessage(msg);
    if (msg.includes('hết hạn') || msg.includes('không hợp lệ')) {
      setAdminToken(null);
    }
  }, []);

  const syncCmsToServer = useCallback(
    (nextState: HotelCMSState, token: string) => {
      pendingSaveRef.current = { state: nextState, token };
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        const payload = pendingSaveRef.current;
        pendingSaveRef.current = null;
        if (payload) {
          saveServerCms(payload.state, payload.token).catch(handleAuthFailure);
        }
      }, 320);
    },
    [handleAuthFailure]
  );

  const flushPendingCmsSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const payload = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (payload) {
      saveServerCms(payload.state, payload.token).catch(handleAuthFailure);
    }
  }, [handleAuthFailure]);

  const updateState = useCallback(
    (updater: (prev: HotelCMSState) => HotelCMSState) => {
      setCmsState((prev) => {
        const updated = updater(prev);
        const next: HotelCMSState = {
          ...updated,
          newsArticles: normalizeNewsArticles(updated.newsArticles),
          updatedAt: new Date().toISOString(),
        };
        const res = saveCMSState({ ...next, bookings: [] });
        if (!res.ok && res.error) {
          setToastMessage(res.error);
        }

        if (adminToken) {
          const prevBookingsMap = new Map(prev.bookings.map((b) => [b.id, b]));
          const nextBookingsIds = new Set(next.bookings.map((b) => b.id));

          const removed = prev.bookings.filter((b) => !nextBookingsIds.has(b.id));
          const changed = next.bookings.filter((b) => {
            const old = prevBookingsMap.get(b.id);
            return old && old.status !== b.status;
          });

          if (removed.length > 0 || changed.length > 0) {
            removed.forEach((b) => {
              deleteServerBooking(b.id, adminToken).catch(handleAuthFailure);
            });
            changed.forEach((b) => {
              updateServerBookingStatus(b.id, b.status, adminToken).catch(handleAuthFailure);
            });
          } else {
            syncCmsToServer(next, adminToken);
          }
        }

        return next;
      });
    },
    [adminToken, handleAuthFailure, syncCmsToServer]
  );

  const handleSubmitBooking = useCallback(
    (payload: Omit<BookingInquiry, 'id' | 'status' | 'createdAt'>) => {
      const tempId = `bk-temp-${Date.now()}`;
      const optimisticBooking: BookingInquiry = {
        ...payload,
        id: tempId,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setCmsState((prev) => ({
        ...prev,
        bookings: [optimisticBooking, ...prev.bookings],
      }));

      submitServerBooking(payload)
        .then((savedBooking) => {
          setCmsState((prev) => ({
            ...prev,
            bookings: prev.bookings.map((b) => (b.id === tempId ? savedBooking : b)),
          }));
        })
        .catch((err: unknown) => {
          setCmsState((prev) => ({
            ...prev,
            bookings: prev.bookings.filter((b) => b.id !== tempId),
          }));
          setToastMessage(
            err instanceof Error ? err.message : 'Không thể lưu yêu cầu đặt phòng lên máy chủ.'
          );
        });
    },
    []
  );

  const handleAddMedia = useCallback(
    (item: MediaItem) => {
      updateState((prev) => {
        const uniqueTitle = makeUniqueMediaTitle(
          item.title,
          prev.mediaLibrary.map((m) => m.title)
        );
        const safeItem: MediaItem =
          uniqueTitle === item.title
            ? item
            : {
                ...item,
                title: uniqueTitle,
                alt: item.alt === item.title ? uniqueTitle : item.alt,
              };
        return {
          ...prev,
          mediaLibrary: [safeItem, ...prev.mediaLibrary],
        };
      });
      notify('Đã thêm ảnh mới vào Thư viện Media.');
    },
    [updateState, notify]
  );

  const handleResetDefaults = useCallback(() => {
    if (!adminToken) {
      setPendingAdminAction('cms');
      return;
    }
    resetServerCms(adminToken)
      .then((resetState) => {
        clearCMSState();
        setCmsState((prev) => ({ ...resetState, bookings: prev.bookings }));
        notify('Đã khôi phục toàn bộ nội dung mặc định của Bảo Hân Hotel.');
      })
      .catch(handleAuthFailure);
  }, [adminToken, handleAuthFailure, notify]);

  const handleImportJSON = useCallback(
    (imported: HotelCMSState) => {
      const merged: HotelCMSState = {
        ...DEFAULT_CMS_DATA,
        ...imported,
        newsArticles: normalizeNewsArticles(
          Array.isArray(imported.newsArticles) && imported.newsArticles.length > 0
            ? imported.newsArticles
            : DEFAULT_CMS_DATA.newsArticles
        ),
        aboutPage: {
          ...DEFAULT_CMS_DATA.aboutPage,
          ...(imported.aboutPage ?? {}),
        },
        bookings: latestStateRef.current.bookings,
        updatedAt: new Date().toISOString(),
      };
      saveCMSState(merged);
      setCmsState(merged);
      if (adminToken) {
        saveServerCms(merged, adminToken).catch(handleAuthFailure);
      }
    },
    [adminToken, handleAuthFailure]
  );

  const requestOpenCMS = useCallback(() => {
    handleNavigateAdmin();
  }, [handleNavigateAdmin]);

  const requestToggleInline = useCallback(() => {
    if (inlineEditMode) {
      setInlineEditMode(false);
      setInlineTarget(null);
      return;
    }
    if (!adminToken) {
      setPendingAdminAction('inline');
      return;
    }
    setInlineEditMode(true);
    setInlineTarget(null);
  }, [inlineEditMode, adminToken]);

  const isAdminView = Boolean(route.isAdmin);

  return (
    <div className="min-h-screen">
      {!isAdminView ? (
        <>
          <PublicWebsite
            cmsState={cmsState}
            activePage={route.page}
            activeSubId={route.subId}
            onNavigatePage={handleNavigatePage}
            inlineEditMode={inlineEditMode}
            onSelectInlineTarget={(target) => setInlineTarget(target)}
            onOpenBooking={(roomId, prefill) => {
              setBookingRoomId(roomId);
              setBookingPrefill(prefill);
              setBookingModalOpen(true);
            }}
            onSubmitBooking={handleSubmitBooking}
          />

          {/* Compact Bottom-Right Visual CMS Controls (only visible when admin is logged in) */}
          {adminToken && (
            <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 bg-[#4A2E14]/95 backdrop-blur-sm text-white p-1.5 rounded-lg border border-white/15 shadow-xl notranslate">
              <button
                type="button"
                onClick={requestToggleInline}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  inlineEditMode
                    ? 'bg-[#A47B48] text-white'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
                {inlineEditMode ? 'Đang sửa trực tiếp' : 'Sửa trực tiếp'}
              </button>

              <button
                type="button"
                onClick={requestOpenCMS}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#4A2E14] rounded-md hover:bg-[#FAF6EE] transition-colors whitespace-nowrap"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Quản trị CMS
              </button>
            </div>
          )}

          <div className="notranslate">
            <InlineEditDrawer
              target={inlineTarget}
              cmsState={cmsState}
              onClose={() => setInlineTarget(null)}
              onUpdateState={updateState}
              onOpenMediaPicker={(currentMediaId, onPicked) =>
                setMediaPickerReq({ currentMediaId, onPicked })
              }
            />
          </div>
        </>
      ) : adminToken ? (
        <CMSDashboard
          cmsState={cmsState}
          adminToken={adminToken}
          onTokenRefreshed={(newToken) => setAdminToken(newToken)}
          onUpdateState={updateState}
          onOpenMediaPicker={(currentMediaId, onPicked) =>
            setMediaPickerReq({ currentMediaId, onPicked })
          }
          onViewWebsite={(enableInline, targetPage, targetSubId) => {
            flushPendingCmsSave();
            handleNavigatePage(targetPage || 'home', targetSubId);
            setInlineEditMode(Boolean(enableInline));
            setInlineTarget(null);
          }}
          onResetDefaults={handleResetDefaults}
          onImportJSON={handleImportJSON}
          onNotify={notify}
          onLogout={() => {
            setAdminToken(null);
            setInlineEditMode(false);
            setInlineTarget(null);
            notify('Đã đăng xuất phiên Quản trị CMS.');
          }}
        />
      ) : (
        <AdminAuthModal
          variant="page"
          isOpen={true}
          onClose={() => handleNavigatePage('home')}
          onAuthenticated={(token) => {
            setAdminToken(token);
            setInlineEditMode(false);
            setInlineTarget(null);
          }}
        />
      )}

      <div className="notranslate">
        <AdminAuthModal
          variant="modal"
          isOpen={!isAdminView && pendingAdminAction !== null}
          onClose={() => setPendingAdminAction(null)}
          onAuthenticated={(token) => {
            setAdminToken(token);
            const action = pendingAdminAction;
            setPendingAdminAction(null);
            if (action === 'cms') {
              handleNavigateAdmin();
            } else if (action === 'inline') {
              setInlineEditMode(true);
              setInlineTarget(null);
            }
          }}
        />
      </div>

      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        rooms={cmsState.rooms}
        mediaLibrary={cmsState.mediaLibrary}
        themePreset={cmsState.settings.themePreset}
        customPrimaryColor={cmsState.settings.customPrimaryColor}
        initialRoomId={bookingRoomId}
        initialPrefill={bookingPrefill}
        onSubmitBooking={handleSubmitBooking}
      />

      <div className="notranslate">
        <MediaPickerModal
          isOpen={Boolean(mediaPickerReq)}
          onClose={() => setMediaPickerReq(null)}
          mediaLibrary={cmsState.mediaLibrary}
          selectedMediaId={mediaPickerReq?.currentMediaId}
          adminToken={adminToken}
          onSelect={(newId) => {
            mediaPickerReq?.onPicked(newId);
          }}
          onAddMedia={handleAddMedia}
        />
      </div>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-[80] max-w-sm bg-[#4A2E14] text-white text-xs px-4 py-3 rounded-lg shadow-xl border border-white/15 flex items-center justify-between gap-3 notranslate"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Đóng thông báo"
            className="text-white/75 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
