import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  Building2,
  CalendarCheck2,
  Check,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutList,
  Link2,
  LogOut,
  Mail,
  MapPin,
  MessageSquareQuote,
  MousePointerClick,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import { THEME_PRESETS } from '../data/defaultCmsData';
import {
  AdminProfile,
  BackgroundStyleConfig,
  BackgroundZoneKey,
  BookingStatus,
  DifferentiatorIconKey,
  HotelCMSState,
  LandmarkCategory,
  MediaCategory,
  MediaItem,
  RoomCategory,
  RoomItem,
  ServiceItem,
  SitePageId,
  SmtpSettingsPublic,
  ThemePresetId,
} from '../types/cms';
import { fetchAdminProfile, fetchAdminSmtpSettings, uploadMediaFile } from '../utils/api';
import {
  BACKGROUND_ZONES,
  DEFAULT_SURFACE_ALT,
  DEFAULT_SURFACE_LIGHT,
  getEffectiveThemeColors,
  hexToRgba,
  normalizeToSixCharHex,
  resolveRoomFeaturedBadgeStyle,
  resolveZoneBackgroundStyle,
} from '../utils/backgroundStyle';
import {
  DIFFERENTIATOR_ICON_OPTIONS,
  DifferentiatorIcon,
} from '../utils/differentiatorIcons';
import {
  getArticleSlug,
  makeUniqueSlug,
  syncArticleSlugFromTitle,
  updateArticleCustomSlug,
  updateArticleTitleWithSlug,
} from '../utils/slug';
import {
  blobToDataUrl,
  computeMediaUsage,
  formatVND,
  makeUniqueMediaTitle,
  MEDIA_QUALITY_PRESETS,
  MediaQualityPreset,
  prepareImageForUpload,
  resolveMedia,
} from '../utils/storage';
import { AdminProfileTab } from './AdminProfileTab';
import { ArticleSlugInput } from './ArticleSlugInput';
import { BackgroundEditor } from './BackgroundEditor';
import { PageSeoPanel } from './PageSeoPanel';
import { PaginationSettingsPanel } from './PaginationSettingsPanel';
import { ResilientImage } from './ResilientImage';
import { BookingEmailNotifyCard, SmtpSettingsPanel } from './SmtpSettingsPanel';

export type CMSTabId =
  | 'overview'
  | 'about_page'
  | 'rooms'
  | 'services'
  | 'location'
  | 'media'
  | 'gallery_reviews'
  | 'bookings'
  | 'settings'
  | 'profile';

interface CMSDashboardProps {
  cmsState: HotelCMSState;
  adminToken?: string | null;
  onTokenRefreshed?: (newToken: string) => void;
  onUpdateState: (updater: (prev: HotelCMSState) => HotelCMSState) => void;
  onOpenMediaPicker: (currentMediaId: string, onPicked: (newId: string) => void) => void;
  onViewWebsite: (enableInlineEdit?: boolean, targetPage?: SitePageId, targetSubId?: string) => void;
  onResetDefaults: () => void;
  onImportJSON: (data: HotelCMSState) => void;
  onNotify: (msg: string) => void;
  onLogout?: () => void;
}

const TAB_ITEMS: Array<{ id: CMSTabId; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Trang chủ & Bố cục', icon: LayoutGrid },
  { id: 'about_page', label: 'Trang Về chúng tôi', icon: Building2 },
  { id: 'rooms', label: 'Phòng nghỉ (5)', icon: BedDouble },
  { id: 'services', label: 'Dịch vụ & Tiện ích', icon: Sparkles },
  { id: 'location', label: 'Vị trí & Bản đồ', icon: MapPin },
  { id: 'media', label: 'Thư viện Media', icon: ImageIcon },
  { id: 'gallery_reviews', label: 'Thư viện & Tin tức', icon: MessageSquareQuote },
  { id: 'bookings', label: 'Yêu cầu Đặt phòng', icon: CalendarCheck2 },
  { id: 'settings', label: 'Giao diện, Ngôn ngữ & Sao lưu', icon: Palette },
  { id: 'profile', label: 'Hồ sơ Admin & Đổi mật khẩu', icon: UserCircle2 },
];

const SUGGESTED_LANGUAGES = [
  { code: 'en', label: 'EN', name: 'English (Tiếng Anh)' },
  { code: 'zh-CN', label: '中文', name: 'Tiếng Trung (Giản thể)' },
  { code: 'zh-TW', label: '繁體', name: 'Tiếng Trung (Phồn thể)' },
  { code: 'ko', label: 'KR', name: '한국어 (Tiếng Hàn)' },
  { code: 'ja', label: 'JP', name: '日本語 (Tiếng Nhật)' },
  { code: 'fr', label: 'FR', name: 'Français (Tiếng Pháp)' },
  { code: 'de', label: 'DE', name: 'Deutsch (Tiếng Đức)' },
  { code: 'th', label: 'TH', name: 'ภาษาไทย (Tiếng Thái)' },
  { code: 'ru', label: 'RU', name: 'Русский (Tiếng Nga)' },
];

const MEDIA_CAT_LABELS: Record<'all' | MediaCategory, string> = {
  all: 'Tất cả',
  architecture: 'Kiến trúc & Sảnh',
  rooms: 'Phòng nghỉ',
  dining_spa: 'Ẩm thực & Tiện ích',
  other: 'Khác',
};

const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; textClass: string }
> = {
  pending: { label: 'Chờ xác nhận', textClass: 'text-amber-700' },
  confirmed: { label: 'Đã xác nhận', textClass: 'text-emerald-700' },
  completed: { label: 'Đã hoàn thành', textClass: 'text-neutral-600' },
};

export function CMSDashboard({
  cmsState,
  adminToken,
  onTokenRefreshed,
  onUpdateState,
  onOpenMediaPicker,
  onViewWebsite,
  onResetDefaults,
  onImportJSON,
  onNotify,
  onLogout,
}: CMSDashboardProps) {
  const [activeTab, setActiveTab] = useState<CMSTabId>('overview');
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [overviewBlock, setOverviewBlock] = useState<
    'sections' | 'hero' | 'about' | 'quote' | 'contact'
  >('sections');

  // Rooms
  const [roomSearch, setRoomSearch] = useState('');
  const [roomFilterMode, setRoomFilterMode] = useState<'all' | 'home'>('all');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(cmsState.rooms[0]?.id || '');
  const [draggedRoomId, setDraggedRoomId] = useState<string | null>(null);
  const [roomDropTarget, setRoomDropTarget] = useState<{
    id: string;
    pos: 'before' | 'after';
  } | null>(null);

  // Services
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    cmsState.services[0]?.id || ''
  );

  // Media
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaCat, setMediaCat] = useState<'all' | MediaCategory>('all');
  const [mediaView, setMediaView] = useState<'grid' | 'list'>('grid');
  const [selectedMediaId, setSelectedMediaId] = useState<string>(
    cmsState.mediaLibrary[0]?.id || ''
  );
  const [isDragging, setIsDragging] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaQualityPreset, setMediaQualityPreset] = useState<MediaQualityPreset>('original');
  const [urlAddOpen, setUrlAddOpen] = useState(false);
  const [newUrlTitle, setNewUrlTitle] = useState('');
  const [newUrlVal, setNewUrlVal] = useState('');
  const [newUrlCat, setNewUrlCat] = useState<MediaCategory>('other');
  const mediaUploadRef = useRef<HTMLInputElement>(null);

  // Bookings & Settings
  const [bookingFilter, setBookingFilter] = useState<'all' | BookingStatus>('all');
  const importJsonRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [newLangCode, setNewLangCode] = useState('');
  const [newLangLabel, setNewLangLabel] = useState('');
  const [newLangName, setNewLangName] = useState('');
  const [bgZoneGroup, setBgZoneGroup] = useState<'all' | 'home' | 'chung' | 'subpages'>('all');
  const [expandedBgZone, setExpandedBgZone] = useState<BackgroundZoneKey | null>('heroKeyFacts');
  const [settingsSubTab, setSettingsSubTab] = useState<
    'theme' | 'backgrounds' | 'pagination' | 'seo' | 'languages' | 'smtp' | 'backup'
  >('theme');
  const [smtpSettings, setSmtpSettings] = useState<SmtpSettingsPublic | null>(null);

  const updateZoneBackground = useCallback(
    (zoneKey: BackgroundZoneKey, nextConfig: BackgroundStyleConfig | undefined) => {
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
    },
    [onUpdateState]
  );

  const effectiveColors = getEffectiveThemeColors(cmsState.settings);
  const customizedZonesCount = Object.values(cmsState.settings.backgrounds ?? {}).filter(
    (cfg) => cfg && cfg.mode !== 'inherit'
  ).length;

  useEffect(() => {
    if (!adminToken) return;
    let cancelled = false;
    fetchAdminProfile(adminToken)
      .then((res) => {
        if (!cancelled) setAdminProfile(res.profile);
      })
      .catch(() => {
        // Handled cleanly inside AdminProfileTab if visited
      });
    fetchAdminSmtpSettings(adminToken)
      .then((smtp) => {
        if (!cancelled) setSmtpSettings(smtp);
      })
      .catch(() => {
        // Handled inside SmtpSettingsPanel if visited
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  const handleProfileUpdated = useCallback((updated: AdminProfile) => {
    setAdminProfile(updated);
  }, []);

  const currentTabMeta = TAB_ITEMS.find((t) => t.id === activeTab) ?? TAB_ITEMS[0];
  const pendingBookingsCount = cmsState.bookings.filter((b) => b.status === 'pending').length;

  const moveSection = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= cmsState.sections.length) return;
    onUpdateState((prev) => {
      const next = [...prev.sections];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, sections: next };
    });
  };

  const toggleSectionVisibility = (key: string) => {
    onUpdateState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.key === key ? { ...s, visible: !s.visible } : s)),
    }));
  };

  const handleAddRoom = () => {
    const newId = `room-${Date.now()}`;
    const fallbackMediaId = cmsState.mediaLibrary[0]?.id || '';
    const newRoom: RoomItem = {
      id: newId,
      name: 'PHÒNG MỚI',
      category: 'Deluxe',
      pricePerNight: 1800000,
      areaSqm: 35,
      maxGuests: 2,
      viewLabel: 'Hướng phố Bãi Cháy',
      bedType: '1 giường đôi',
      smokingPolicy: 'Không hút thuốc',
      bathroomDesc: 'Vòi sen đứng, bồn rửa mặt & máy sấy',
      shortSpec: '1 giường đôi · 2 khách',
      description: 'Không gian lưu trú tiện nghi tại Bảo Hân Hotel Hạ Long.',
      amenities: [
        'Wi-Fi miễn phí toàn khách sạn',
        'Buffet sáng hằng ngày',
        'Lễ tân 24/24',
        'Đưa đón sân bay',
      ],
      coverMediaId: fallbackMediaId,
      galleryMediaIds: fallbackMediaId ? [fallbackMediaId] : [],
      featured: false,
      showOnHome: false,
    };
    onUpdateState((prev) => ({ ...prev, rooms: [newRoom, ...prev.rooms] }));
    setSelectedRoomId(newId);
    onNotify('Đã tạo hạng phòng mới.');
  };

  const handleDeleteRoom = (roomId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== roomId),
    }));
    if (selectedRoomId === roomId) {
      const nextRoom = cmsState.rooms.find((r) => r.id !== roomId);
      setSelectedRoomId(nextRoom?.id || '');
    }
    onNotify('Đã xóa hạng phòng.');
  };

  const handleAddService = () => {
    const newId = `srv-${Date.now()}`;
    const newSrv: ServiceItem = {
      id: newId,
      tagLabel: `0${cmsState.services.length + 1} · Tiện ích`,
      title: 'DỊCH VỤ MỚI',
      subtitle: 'Mô tả ngắn hiển thị trên thẻ ảnh',
      hours: '07:00 – 22:00 hằng ngày',
      location: 'Bảo Hân Hotel',
      description: 'Chi tiết dịch vụ dành cho khách lưu trú.',
      mediaId: cmsState.mediaLibrary[0]?.id || '',
      actionTarget: 'none',
    };
    onUpdateState((prev) => ({ ...prev, services: [...prev.services, newSrv] }));
    setSelectedServiceId(newId);
    onNotify('Đã thêm dịch vụ mới.');
  };

  const handleDeleteService = (serviceId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== serviceId),
    }));
    if (selectedServiceId === serviceId) {
      const nextSrv = cmsState.services.find((s) => s.id !== serviceId);
      setSelectedServiceId(nextSrv?.id || '');
    }
    onNotify('Đã xóa dịch vụ.');
  };

  const processMediaFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setMediaUploading(true);
    let addedCount = 0;
    let lastId = '';
    const presetInfo =
      MEDIA_QUALITY_PRESETS.find((p) => p.id === mediaQualityPreset) ?? MEDIA_QUALITY_PRESETS[0];
    const usedTitles = new Set<string>(cmsState.mediaLibrary.map((m) => m.title));
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const prepared = await prepareImageForUpload(file, mediaQualityPreset);
        let finalUrl = '';
        if (adminToken) {
          const uploaded = await uploadMediaFile(prepared.blob, adminToken, file.name);
          finalUrl = uploaded.url;
        } else {
          finalUrl = await blobToDataUrl(prepared.blob);
        }
        const newId = `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const rawName = file.name.replace(/\.[^/.]+$/, '');
        const uniqueTitle = makeUniqueMediaTitle(rawName, usedTitles);
        usedTitles.add(uniqueTitle);
        const item: MediaItem = {
          id: newId,
          title: uniqueTitle,
          url: finalUrl,
          alt: uniqueTitle,
          category: mediaCat === 'all' ? 'other' : mediaCat,
          width: prepared.width,
          height: prepared.height,
          sizeLabel: prepared.sizeLabel,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        onUpdateState((prev) => ({
          ...prev,
          mediaLibrary: [item, ...prev.mediaLibrary],
        }));
        lastId = newId;
        addedCount += 1;
      }
      if (lastId) setSelectedMediaId(lastId);
      if (addedCount > 0) {
        onNotify(`Đã tải lên ${addedCount} hình ảnh (${presetInfo.label}) vào Thư viện Media.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi tải ảnh lên.');
    } finally {
      setMediaUploading(false);
      if (mediaUploadRef.current) mediaUploadRef.current.value = '';
    }
  };

  const handleDropFiles = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void processMediaFiles(e.dataTransfer.files);
  };

  const handleAddMediaUrl = () => {
    const clean = newUrlVal.trim();
    if (!clean || (!clean.startsWith('http://') && !clean.startsWith('https://') && !clean.startsWith('/'))) {
      onNotify('Đường dẫn ảnh phải bắt đầu bằng https:// hoặc /');
      return;
    }
    const newId = `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const uniqueTitle = makeUniqueMediaTitle(
      newUrlTitle.trim() || 'Hình ảnh liên kết',
      cmsState.mediaLibrary.map((m) => m.title)
    );
    const item: MediaItem = {
      id: newId,
      title: uniqueTitle,
      url: clean,
      alt: uniqueTitle,
      category: newUrlCat,
      sizeLabel: 'URL ngoài',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateState((prev) => ({ ...prev, mediaLibrary: [item, ...prev.mediaLibrary] }));
    setSelectedMediaId(newId);
    setNewUrlTitle('');
    setNewUrlVal('');
    setUrlAddOpen(false);
    onNotify('Đã thêm hình ảnh mới từ URL.');
  };

  const handleDeleteMedia = (mediaId: string) => {
    if (cmsState.mediaLibrary.length <= 1) {
      onNotify('Cần giữ lại ít nhất 1 hình ảnh trong Thư viện Media.');
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      mediaLibrary: prev.mediaLibrary.filter((m) => m.id !== mediaId),
    }));
    const next = cmsState.mediaLibrary.find((m) => m.id !== mediaId);
    setSelectedMediaId(next?.id || '');
    onNotify('Đã xóa ảnh khỏi Thư viện Media.');
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(cmsState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baohan-hotel-cms-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Đã tải xuống tệp sao lưu CMS (.json).');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as HotelCMSState;
        if (!parsed || !parsed.hero || !Array.isArray(parsed.rooms) || !Array.isArray(parsed.mediaLibrary)) {
          onNotify('Tệp JSON không đúng định dạng dữ liệu CMS Bảo Hân Hotel.');
          return;
        }
        onImportJSON(parsed);
        onNotify('Đã khôi phục dữ liệu CMS từ tệp JSON.');
      } catch {
        onNotify('Không thể đọc tệp JSON.');
      }
    };
    reader.readAsText(file);
    if (importJsonRef.current) importJsonRef.current.value = '';
  };

  const reorderRoom = useCallback(
    (draggedId: string, targetId: string, position: 'before' | 'after') => {
      if (!draggedId || !targetId || draggedId === targetId) return;
      onUpdateState((prev) => {
        const fromIdx = prev.rooms.findIndex((r) => r.id === draggedId);
        if (fromIdx === -1) return prev;
        const next = [...prev.rooms];
        const [moved] = next.splice(fromIdx, 1);
        const targetIdx = next.findIndex((r) => r.id === targetId);
        if (targetIdx === -1) return prev;
        const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
        next.splice(insertIdx, 0, moved);
        return { ...prev, rooms: next };
      });
    },
    [onUpdateState]
  );

  const activeRoom = cmsState.rooms.find((r) => r.id === selectedRoomId) ?? cmsState.rooms[0];
  const filteredRooms = cmsState.rooms.filter((r) => {
    const matchHome = roomFilterMode === 'all' || Boolean(r.showOnHome);
    const matchSearch = r.name.toLowerCase().includes(roomSearch.trim().toLowerCase());
    return matchHome && matchSearch;
  });

  const activeService =
    cmsState.services.find((s) => s.id === selectedServiceId) ?? cmsState.services[0];

  const filteredMedia = cmsState.mediaLibrary.filter((m) => {
    const matchCat = mediaCat === 'all' || m.category === mediaCat;
    const q = mediaSearch.trim().toLowerCase();
    const matchQ = !q || m.title.toLowerCase().includes(q) || m.alt.toLowerCase().includes(q);
    return matchCat && matchQ;
  });
  const activeMedia =
    cmsState.mediaLibrary.find((m) => m.id === selectedMediaId) ?? filteredMedia[0];

  const filteredBookings =
    bookingFilter === 'all'
      ? cmsState.bookings
      : cmsState.bookings.filter((b) => b.status === bookingFilter);

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#171614] flex flex-col lg:flex-row notranslate">
      {/* Sidebar */}
      <aside className="w-full lg:w-[260px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-neutral-200 flex flex-col justify-between">
        <div>
          <div className="h-16 px-5 border-b border-neutral-200 flex items-center justify-between">
            <div>
              <span className="font-display text-xl font-bold text-[#4A2E14] block leading-none">
                {cmsState.settings.brandName} {cmsState.settings.brandSub}
              </span>
              <span className="text-[11px] text-neutral-500 mt-1 block">
                Quản trị Nội dung & Media
              </span>
            </div>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {TAB_ITEMS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#4A2E14] text-white'
                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    {tab.label}
                  </span>
                  {tab.id === 'bookings' && pendingBookingsCount > 0 && (
                    <span
                      className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                        isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {pendingBookingsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-neutral-200 text-xs text-neutral-500 space-y-2">
          <div className="flex items-center justify-between">
            <span>Hạng phòng</span>
            <span className="font-medium text-neutral-900 tabular-nums">
              {cmsState.rooms.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Thư viện Media</span>
            <span className="font-medium text-neutral-900 tabular-nums">
              {cmsState.mediaLibrary.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Điểm bản đồ Hạ Long</span>
            <span className="font-medium text-neutral-900 tabular-nums">
              {cmsState.landmarks.length}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-neutral-200 px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs text-neutral-500 min-w-0">
            <span className="truncate">Bảo Hân CMS</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-neutral-900 truncate">{currentTabMeta.label}</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'profile'
                  ? 'border-[#4A2E14] bg-[#FAF6EE] text-[#4A2E14]'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              {adminProfile?.avatarUrl ? (
                <ResilientImage
                  src={adminProfile.avatarUrl}
                  alt={adminProfile.fullName}
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <UserCircle2 className="w-4 h-4 text-[#A47B48]" />
              )}
              <span className="max-w-[140px] truncate">
                {adminProfile?.fullName || 'Hồ sơ Admin'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onViewWebsite(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-neutral-200 text-neutral-800 rounded-lg hover:bg-neutral-50 whitespace-nowrap shrink-0"
            >
              <MousePointerClick className="w-3.5 h-3.5 text-[#A47B48]" />
              Sửa trực tiếp trên web
            </button>
            <button
              type="button"
              onClick={() => onViewWebsite(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#A47B48] text-white rounded-lg hover:bg-[#8C6536] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Xem Website
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-neutral-200 text-neutral-700 rounded-lg hover:bg-neutral-50 hover:text-red-700 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Đăng xuất
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          {/* 1. OVERVIEW & LAYOUT */}
          {activeTab === 'overview' && (
            <div className="max-w-5xl space-y-6">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 rounded-lg w-fit">
                {(
                  [
                    ['sections', 'Thứ tự & Hiển thị mục'],
                    ['hero', 'Hero & 4 Chỉ số'],
                    ['about', 'Giới thiệu & Ảnh lồng'],
                    ['quote', 'Biểu ngữ Vịnh Hạ Long'],
                    ['contact', 'Liên hệ & Footer'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setOverviewBlock(id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      overviewBlock === id
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {overviewBlock === 'sections' && (
                <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-neutral-200">
                    <h2 className="text-sm font-semibold text-neutral-900">
                      Cấu trúc các khối nội dung trang chủ
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Sắp xếp thứ tự hoặc bật/tắt hiển thị từng phần trên website Bảo Hân Hotel.
                    </p>
                  </div>
                  <div className="divide-y divide-neutral-100">
                    {cmsState.sections.map((section, idx) => (
                      <div
                        key={section.key}
                        className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-neutral-50/70"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 text-xs text-neutral-400 tabular-nums">
                            0{idx + 1}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-neutral-900">{section.label}</p>
                            <p className="text-xs text-neutral-500">
                              {section.visible ? 'Đang hiển thị' : 'Đang ẩn'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => moveSection(idx, -1)}
                            disabled={idx === 0}
                            className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 disabled:opacity-35"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, 1)}
                            disabled={idx === cmsState.sections.length - 1}
                            className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 disabled:opacity-35"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSectionVisibility(section.key)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                              section.visible
                                ? 'bg-white border-neutral-200 text-neutral-800'
                                : 'bg-neutral-100 border-neutral-200 text-neutral-500'
                            }`}
                          >
                            {section.visible ? (
                              <>
                                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                Hiển thị
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Đã ẩn
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {overviewBlock === 'hero' && (
                <div className="bg-white border border-neutral-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 space-y-3">
                    <label className="block text-xs font-medium text-neutral-700">
                      Ảnh nền Hero Banner
                    </label>
                    <div className="aspect-[16/9] rounded-lg overflow-hidden border border-neutral-200">
                      <ResilientImage
                        src={resolveMedia(cmsState.mediaLibrary, cmsState.hero.mediaId)?.url}
                        alt="Hero Banner"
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
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Đổi ảnh Hero từ Thư viện Media
                    </button>

                    <div className="pt-4 border-t border-neutral-200 space-y-2.5">
                      <p className="text-xs font-semibold text-neutral-900">
                        4 Chỉ số thống kê dưới Hero
                      </p>
                      {cmsState.keyFacts.map((fact, fIdx) => (
                        <div key={fact.id} className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={fact.value}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                keyFacts: prev.keyFacts.map((f, i) =>
                                  i === fIdx ? { ...f, value: e.target.value } : f
                                ),
                              }))
                            }
                            className="px-2.5 py-1.5 text-xs font-semibold border border-neutral-200 rounded-md tabular-nums"
                          />
                          <input
                            type="text"
                            value={fact.label}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                keyFacts: prev.keyFacts.map((f, i) =>
                                  i === fIdx ? { ...f, label: e.target.value } : f
                                ),
                              }))
                            }
                            className="col-span-2 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-neutral-200">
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

                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Dòng dẫn PC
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
                          Dòng dẫn Mobile
                        </label>
                        <input
                          type="text"
                          value={cmsState.hero.mobileKicker}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              hero: { ...prev.hero, mobileKicker: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                          Tiêu đề chính Mobile
                        </label>
                        <textarea
                          rows={3}
                          value={cmsState.hero.mobileHeadline}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              hero: { ...prev.hero, mobileHeadline: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Mô tả ngắn (Mobile)
                      </label>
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

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Nút hành động Mobile (CTA)
                      </label>
                      <input
                        type="text"
                        value={cmsState.hero.ctaLabel}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            hero: { ...prev.hero, ctaLabel: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              {overviewBlock === 'about' && (
                <div className="bg-white border border-neutral-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                        Ảnh chính (Lớn)
                      </label>
                      <div className="aspect-[16/10] rounded-lg overflow-hidden border border-neutral-200">
                        <ResilientImage
                          src={resolveMedia(cmsState.mediaLibrary, cmsState.about.mediaId)?.url}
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
                        className="mt-2 w-full py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                      >
                        Đổi ảnh chính
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                        Ảnh lồng góc trái
                      </label>
                      <div className="aspect-[16/10] rounded-lg overflow-hidden border border-neutral-200">
                        <ResilientImage
                          src={
                            resolveMedia(cmsState.mediaLibrary, cmsState.about.secondaryMediaId)
                              ?.url
                          }
                          alt="Ảnh lồng"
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
                        className="mt-2 w-full py-2 text-xs font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800"
                      >
                        Đổi ảnh lồng góc trái
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Dòng dẫn nhỏ
                        </label>
                        <input
                          type="text"
                          value={cmsState.about.eyebrow}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              about: { ...prev.about, eyebrow: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Nhãn nút bấm
                        </label>
                        <input
                          type="text"
                          value={cmsState.about.ctaLabel}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              about: { ...prev.about, ctaLabel: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Tiêu đề Giới thiệu
                      </label>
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
                        Đoạn văn giới thiệu
                      </label>
                      <textarea
                        rows={5}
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

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-neutral-200">
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Con số huy hiệu tròn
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
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Chữ huy hiệu tròn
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
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <BackgroundEditor
                        zoneKey="homeAboutBadge"
                        title="Màu / Hình nền huy hiệu tròn"
                        settings={cmsState.settings}
                        mediaLibrary={cmsState.mediaLibrary}
                        onChange={(cfg) => updateZoneBackground('homeAboutBadge', cfg)}
                        onOpenMediaPicker={onOpenMediaPicker}
                        compact
                      />
                    </div>
                  </div>
                </div>
              )}

              {overviewBlock === 'quote' && (
                <div className="bg-white border border-neutral-200 rounded-xl p-6 max-w-3xl space-y-4">
                  <div className="aspect-[16/6] rounded-lg overflow-hidden border border-neutral-200">
                    <ResilientImage
                      src={resolveMedia(cmsState.mediaLibrary, cmsState.quoteBanner.mediaId)?.url}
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
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Đổi ảnh Vịnh Hạ Long
                  </button>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Câu khẩu hiệu chính (Italic)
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
                      className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-lg"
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
                          quoteBanner: {
                            ...prev.quoteBanner,
                            vietnameseSubtitle: e.target.value,
                          },
                        }))
                      }
                      className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {overviewBlock === 'contact' && (
                <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4 max-w-3xl">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Số điện thoại Hotline
                      </label>
                      <input
                        type="text"
                        value={cmsState.contact.phone}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, phone: e.target.value },
                          }))
                        }
                        className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={cmsState.contact.email}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, email: e.target.value },
                          }))
                        }
                        className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Địa chỉ đầy đủ
                    </label>
                    <input
                      type="text"
                      value={cmsState.contact.address}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          contact: { ...prev.contact, address: e.target.value },
                        }))
                      }
                      className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Liên kết Facebook
                      </label>
                      <input
                        type="url"
                        value={cmsState.contact.facebookUrl}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, facebookUrl: e.target.value },
                          }))
                        }
                        className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Liên kết Zalo
                      </label>
                      <input
                        type="url"
                        value={cmsState.contact.zaloUrl}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, zaloUrl: e.target.value },
                          }))
                        }
                        className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. ROOMS */}
          {activeTab === 'rooms' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
                <div className="p-4 border-b border-neutral-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-900">Hạng phòng nghỉ</h2>
                      <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                        Hiện ở trang chủ: {cmsState.rooms.filter((r) => r.showOnHome).length} /{' '}
                        {cmsState.rooms.length} phòng
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddRoom}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm phòng
                    </button>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={roomSearch}
                      onChange={(e) => setRoomSearch(e.target.value)}
                      placeholder="Tìm hạng phòng..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setRoomFilterMode('all')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          roomFilterMode === 'all'
                            ? 'bg-white text-neutral-900 shadow-xs'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        Tất cả ({cmsState.rooms.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomFilterMode('home')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          roomFilterMode === 'home'
                            ? 'bg-white text-[#A47B48] shadow-xs'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        Trang chủ ({cmsState.rooms.filter((r) => r.showOnHome).length})
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    {roomSearch.trim()
                      ? 'Xóa từ khóa tìm kiếm để kéo thả sắp xếp thứ tự phòng.'
                      : 'Kéo thả hoặc dùng mũi tên để sắp xếp thứ tự hiển thị ở Trang chủ & Danh sách phòng.'}
                  </p>
                </div>

                <div className="divide-y divide-neutral-100 max-h-[540px] overflow-y-auto">
                  {filteredRooms.length === 0 ? (
                    <div className="p-6 text-center text-xs text-neutral-500">
                      Không có hạng phòng phù hợp.
                    </div>
                  ) : (
                    filteredRooms.map((room, idx) => {
                      const cover = resolveMedia(cmsState.mediaLibrary, room.coverMediaId);
                      const isSel = activeRoom?.id === room.id;
                      const canDrag = !roomSearch.trim();
                      const isBeingDragged = draggedRoomId === room.id;
                      const isDropBefore =
                        roomDropTarget?.id === room.id &&
                        roomDropTarget.pos === 'before' &&
                        draggedRoomId !== room.id;
                      const isDropAfter =
                        roomDropTarget?.id === room.id &&
                        roomDropTarget.pos === 'after' &&
                        draggedRoomId !== room.id;

                      return (
                        <div
                          key={room.id}
                          draggable={canDrag}
                          onDragStart={(e) => {
                            if (!canDrag) return;
                            setDraggedRoomId(room.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', room.id);
                          }}
                          onDragOver={(e) => {
                            if (!canDrag || !draggedRoomId || draggedRoomId === room.id) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            const rect = e.currentTarget.getBoundingClientRect();
                            const pos: 'before' | 'after' =
                              e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                            setRoomDropTarget((prev) =>
                              prev && prev.id === room.id && prev.pos === pos
                                ? prev
                                : { id: room.id, pos }
                            );
                          }}
                          onDragLeave={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                              setRoomDropTarget((prev) => (prev?.id === room.id ? null : prev));
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (!canDrag) return;
                            const sourceId =
                              draggedRoomId || e.dataTransfer.getData('text/plain');
                            const pos = roomDropTarget?.id === room.id ? roomDropTarget.pos : 'before';
                            if (sourceId && sourceId !== room.id) {
                              reorderRoom(sourceId, room.id, pos);
                            }
                            setDraggedRoomId(null);
                            setRoomDropTarget(null);
                          }}
                          onDragEnd={() => {
                            setDraggedRoomId(null);
                            setRoomDropTarget(null);
                          }}
                          className={`relative p-3 flex items-center gap-2 transition-colors ${
                            isSel ? 'bg-[#FAF6EE]' : 'hover:bg-neutral-50'
                          } ${isBeingDragged ? 'opacity-45 bg-neutral-100' : ''} ${
                            isDropBefore ? 'border-t-2 border-t-[#A47B48]' : ''
                          } ${isDropAfter ? 'border-b-2 border-b-[#A47B48]' : ''}`}
                        >
                          {canDrag && (
                            <div className="flex flex-col items-center gap-0.5 shrink-0 select-none">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const prevRoom = filteredRooms[idx - 1];
                                  if (prevRoom) reorderRoom(room.id, prevRoom.id, 'before');
                                }}
                                aria-label={`Đưa ${room.name} lên trên`}
                                className="p-0.5 text-neutral-400 hover:text-[#4A2E14] disabled:opacity-25 disabled:cursor-not-allowed"
                                title="Lên trên"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <span
                                className="cursor-grab active:cursor-grabbing text-neutral-400 hover:text-[#A47B48] py-0.5"
                                title="Kéo thả để đổi vị trí"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                              <button
                                type="button"
                                disabled={idx === filteredRooms.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const nextRoom = filteredRooms[idx + 1];
                                  if (nextRoom) reorderRoom(room.id, nextRoom.id, 'after');
                                }}
                                aria-label={`Đưa ${room.name} xuống dưới`}
                                className="p-0.5 text-neutral-400 hover:text-[#4A2E14] disabled:opacity-25 disabled:cursor-not-allowed"
                                title="Xuống dưới"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedRoomId(room.id)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                          >
                            <div className="relative w-14 h-11 rounded overflow-hidden border border-neutral-200 shrink-0">
                              <ResilientImage
                                src={cover?.url}
                                alt={room.name}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute top-0.5 left-0.5 px-1 py-px text-[9px] font-semibold tabular-nums bg-black/65 text-white rounded-xs leading-none">
                                {idx + 1}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs font-semibold truncate ${
                                  isSel ? 'text-[#A47B48]' : 'text-neutral-900'
                                }`}
                              >
                                {room.name}
                              </p>
                              <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums truncate">
                                {room.shortSpec} · {formatVND(room.pricePerNight)}
                              </p>
                            </div>
                          </button>

                          <label
                            title="Tick chọn để hiện ở Trang chủ"
                            onClick={(e) => e.stopPropagation()}
                            className="flex flex-col items-center gap-0.5 shrink-0 cursor-pointer pl-1"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(room.showOnHome)}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === room.id ? { ...r, showOnHome: e.target.checked } : r
                                  ),
                                }))
                              }
                              aria-label={`Hiện ${room.name} ở Trang chủ`}
                              className="w-4 h-4 accent-[#A47B48] rounded cursor-pointer"
                            />
                            <span className="text-[10px] text-neutral-500">Trang chủ</span>
                          </label>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl p-6">
                {!activeRoom ? (
                  <div className="py-12 text-center text-sm text-neutral-500">
                    Chọn một hạng phòng bên trái để chỉnh sửa.
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
                      <div>
                        <h3 className="text-base font-semibold text-neutral-900">
                          {activeRoom.name}
                        </h3>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          Hiển thị trên Accordion trang chủ PC & Carousel Mobile
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRoom(activeRoom.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Xóa phòng
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                      <div className="md:col-span-5 space-y-3">
                        <div className="aspect-[4/3] rounded-lg overflow-hidden border border-neutral-200">
                          <ResilientImage
                            src={resolveMedia(cmsState.mediaLibrary, activeRoom.coverMediaId)?.url}
                            alt={activeRoom.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenMediaPicker(activeRoom.coverMediaId, (newId) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                rooms: prev.rooms.map((r) =>
                                  r.id === activeRoom.id ? { ...r, coverMediaId: newId } : r
                                ),
                              }))
                            )
                          }
                          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          Đổi ảnh bìa phòng
                        </button>

                        <div className="space-y-2 pt-2">
                          <label className="flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(activeRoom.showOnHome)}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, showOnHome: e.target.checked }
                                      : r
                                  ),
                                }))
                              }
                              className="w-4 h-4 accent-[#A47B48] rounded"
                            />
                            Hiển thị ở Trang chủ (tick chọn mới hiện)
                          </label>

                          <label className="flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activeRoom.featured}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, featured: e.target.checked }
                                      : r
                                  ),
                                }))
                              }
                              className="w-4 h-4 accent-[#A47B48] rounded"
                            />
                            Gắn nhãn “Nổi bật” trên thẻ phòng
                          </label>

                          {activeRoom.featured && (
                            <div className="pt-2 space-y-2.5 border-t border-neutral-200/80">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-neutral-700">
                                  Xem trước nhãn:
                                </span>
                                <span
                                  className="px-2.5 py-0.5 text-[10px] font-semibold shadow-sm border border-black/10"
                                  style={resolveRoomFeaturedBadgeStyle(
                                    activeRoom,
                                    cmsState.settings,
                                    cmsState.mediaLibrary
                                  )}
                                >
                                  Nổi bật
                                </span>
                              </div>

                              <BackgroundEditor
                                customValue={activeRoom.featuredBadgeBg}
                                customDefaultStyle={{ backgroundColor: '#FFFFFF' }}
                                customDefaultSeedColor={effectiveColors.primaryHex}
                                customDefaultDescription="Nền trắng #FFFFFF"
                                title="Màu / Hình nền nhãn “Nổi bật”"
                                settings={cmsState.settings}
                                mediaLibrary={cmsState.mediaLibrary}
                                onChange={(cfg) =>
                                  onUpdateState((prev) => ({
                                    ...prev,
                                    rooms: prev.rooms.map((r) =>
                                      r.id === activeRoom.id
                                        ? { ...r, featuredBadgeBg: cfg }
                                        : r
                                    ),
                                  }))
                                }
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
                                      onClick={() =>
                                        onUpdateState((prev) => ({
                                          ...prev,
                                          rooms: prev.rooms.map((r) =>
                                            r.id === activeRoom.id
                                              ? { ...r, featuredBadgeTextColor: '#4A2E14' }
                                              : r
                                          ),
                                        }))
                                      }
                                      className="w-5 h-5 rounded-full border border-black/20"
                                      style={{ backgroundColor: '#4A2E14' }}
                                      title="Nâu trầm #4A2E14"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateState((prev) => ({
                                          ...prev,
                                          rooms: prev.rooms.map((r) =>
                                            r.id === activeRoom.id
                                              ? { ...r, featuredBadgeTextColor: '#FFFFFF' }
                                              : r
                                          ),
                                        }))
                                      }
                                      className="w-5 h-5 rounded-full border border-black/20"
                                      style={{ backgroundColor: '#FFFFFF' }}
                                      title="Trắng #FFFFFF"
                                    />
                                    {activeRoom.featuredBadgeTextColor && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateState((prev) => ({
                                            ...prev,
                                            rooms: prev.rooms.map((r) =>
                                              r.id === activeRoom.id
                                                ? { ...r, featuredBadgeTextColor: undefined }
                                                : r
                                            ),
                                          }))
                                        }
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
                                      activeRoom.featuredBadgeTextColor ||
                                        (activeRoom.featuredBadgeBg &&
                                        activeRoom.featuredBadgeBg.mode !== 'inherit'
                                          ? '#FFFFFF'
                                          : '#4A2E14'),
                                      '#4A2E14'
                                    )}
                                    onChange={(e) =>
                                      onUpdateState((prev) => ({
                                        ...prev,
                                        rooms: prev.rooms.map((r) =>
                                          r.id === activeRoom.id
                                            ? {
                                                ...r,
                                                featuredBadgeTextColor:
                                                  e.target.value.toUpperCase(),
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-8 h-8 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5"
                                  />
                                  <input
                                    type="text"
                                    value={
                                      activeRoom.featuredBadgeTextColor ||
                                      (activeRoom.featuredBadgeBg &&
                                      activeRoom.featuredBadgeBg.mode !== 'inherit'
                                        ? '#FFFFFF'
                                        : '#4A2E14')
                                    }
                                    onChange={(e) =>
                                      onUpdateState((prev) => ({
                                        ...prev,
                                        rooms: prev.rooms.map((r) =>
                                          r.id === activeRoom.id
                                            ? { ...r, featuredBadgeTextColor: e.target.value }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="flex-1 min-w-0 px-2 py-1 text-xs font-mono uppercase border border-neutral-200 rounded-md"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="md:col-span-7 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Tên phòng (chữ in)
                            </label>
                            <input
                              type="text"
                              value={activeRoom.name}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id ? { ...r, name: e.target.value } : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Phân loại
                            </label>
                            <select
                              value={activeRoom.category}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, category: e.target.value as RoomCategory }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                            >
                              <option value="Premier">Premier</option>
                              <option value="Suite">Suite</option>
                              <option value="Deluxe">Deluxe</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">
                            Thông số ngắn hiển thị trên thẻ (VD: 1 giường đôi · 2 khách)
                          </label>
                          <input
                            type="text"
                            value={activeRoom.shortSpec}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                rooms: prev.rooms.map((r) =>
                                  r.id === activeRoom.id ? { ...r, shortSpec: e.target.value } : r
                                ),
                              }))
                            }
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Giá / đêm (VNĐ)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={50000}
                              value={activeRoom.pricePerNight}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, pricePerNight: Number(e.target.value) || 0 }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Diện tích (m²)
                            </label>
                            <input
                              type="number"
                              min={10}
                              value={activeRoom.areaSqm}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, areaSqm: Number(e.target.value) || 20 }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Số khách
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={8}
                              value={activeRoom.maxGuests}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, maxGuests: Number(e.target.value) || 2 }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">
                            Mô tả chi tiết
                          </label>
                          <textarea
                            rows={3}
                            value={activeRoom.description}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                rooms: prev.rooms.map((r) =>
                                  r.id === activeRoom.id
                                    ? { ...r, description: e.target.value }
                                    : r
                                ),
                              }))
                            }
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Tầm nhìn (View)
                            </label>
                            <input
                              type="text"
                              value={activeRoom.viewLabel}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, viewLabel: e.target.value }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Loại giường
                            </label>
                            <input
                              type="text"
                              value={activeRoom.bedType}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, bedType: e.target.value }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Chính sách hút thuốc
                            </label>
                            <input
                              type="text"
                              value={activeRoom.smokingPolicy || 'Không hút thuốc'}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, smokingPolicy: e.target.value }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">
                              Mô tả phòng tắm
                            </label>
                            <input
                              type="text"
                              value={
                                activeRoom.bathroomDesc || 'Vòi sen đứng, bồn rửa mặt & máy sấy'
                              }
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) =>
                                    r.id === activeRoom.id
                                      ? { ...r, bathroomDesc: e.target.value }
                                      : r
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">
                            Danh sách "Phòng bao gồm" (mỗi dòng 1 mục)
                          </label>
                          <textarea
                            rows={4}
                            value={activeRoom.amenities.join('\n')}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                rooms: prev.rooms.map((r) =>
                                  r.id === activeRoom.id
                                    ? {
                                        ...r,
                                        amenities: e.target.value
                                          .split('\n')
                                          .map((line) => line.trim())
                                          .filter(Boolean),
                                      }
                                    : r
                                ),
                              }))
                            }
                            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg leading-relaxed"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. SERVICES */}
          {activeTab === 'services' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-900">Dịch vụ 2×2</h2>
                  <button
                    type="button"
                    onClick={handleAddService}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm
                  </button>
                </div>
                <div className="divide-y divide-neutral-100">
                  {cmsState.services.map((srv) => {
                    const media = resolveMedia(cmsState.mediaLibrary, srv.mediaId);
                    const isSel = activeService?.id === srv.id;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => setSelectedServiceId(srv.id)}
                        className={`w-full text-left p-3.5 flex items-center gap-3 ${
                          isSel ? 'bg-[#FAF6EE]' : 'hover:bg-neutral-50'
                        }`}
                      >
                        <div className="w-14 h-11 rounded overflow-hidden border border-neutral-200 shrink-0">
                          <ResilientImage
                            src={media?.url}
                            alt={srv.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-semibold truncate ${
                              isSel ? 'text-[#A47B48]' : 'text-neutral-900'
                            }`}
                          >
                            {srv.title}
                          </p>
                          <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                            {srv.tagLabel}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl p-6">
                {!activeService ? (
                  <div className="py-12 text-center text-sm text-neutral-500">
                    Chọn một thẻ dịch vụ để chỉnh sửa.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    <div className="md:col-span-5 space-y-3">
                      <div className="aspect-[16/10] rounded-lg overflow-hidden border border-neutral-200">
                        <ResilientImage
                          src={resolveMedia(cmsState.mediaLibrary, activeService.mediaId)?.url}
                          alt={activeService.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenMediaPicker(activeService.mediaId, (newId) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              services: prev.services.map((s) =>
                                s.id === activeService.id ? { ...s, mediaId: newId } : s
                              ),
                            }))
                          )
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        Đổi ảnh dịch vụ
                      </button>
                    </div>

                    <div className="md:col-span-7 space-y-3.5">
                      <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                        <h3 className="text-sm font-semibold text-neutral-900">
                          {activeService.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(activeService.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Xóa
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">
                            Nhãn góc trên (VD: 01 · Ẩm thực)
                          </label>
                          <input
                            type="text"
                            value={activeService.tagLabel}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                services: prev.services.map((s) =>
                                  s.id === activeService.id
                                    ? { ...s, tagLabel: e.target.value }
                                    : s
                                ),
                              }))
                            }
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">
                            Hành động khi nhấp thẻ
                          </label>
                          <select
                            value={activeService.actionTarget || 'none'}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                services: prev.services.map((s) =>
                                  s.id === activeService.id
                                    ? {
                                        ...s,
                                        actionTarget: e.target.value as
                                          | 'location'
                                          | 'booking'
                                          | 'none',
                                      }
                                    : s
                                ),
                              }))
                            }
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                          >
                            <option value="none">Chỉ hiển thị thông tin</option>
                            <option value="booking">Mở cửa sổ Đặt phòng</option>
                            <option value="location">Cuộn xuống Bản đồ Hạ Long</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Tiêu đề thẻ dịch vụ
                        </label>
                        <input
                          type="text"
                          value={activeService.title}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              services: prev.services.map((s) =>
                                s.id === activeService.id ? { ...s, title: e.target.value } : s
                              ),
                            }))
                          }
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Phụ đề ngắn dưới tiêu đề
                        </label>
                        <input
                          type="text"
                          value={activeService.subtitle}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              services: prev.services.map((s) =>
                                s.id === activeService.id ? { ...s, subtitle: e.target.value } : s
                              ),
                            }))
                          }
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. LOCATION & HA LONG MAP */}
          {activeTab === 'location' && (
            <div className="max-w-5xl space-y-6">
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Tiêu đề Vị trí thuận tiện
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
                      Địa chỉ nổi bật dưới tiêu đề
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
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-neutral-900">
                      Các địa điểm trên bản đồ Bãi Cháy — Hạ Long
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Chỉnh sửa tên điểm, nhóm lọc (Tham quan / Làm việc / Giải trí) và vị trí ghim X/Y (%).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateState((prev) => ({
                        ...prev,
                        landmarks: [
                          ...prev.landmarks,
                          {
                            id: `lm-${Date.now()}`,
                            order: prev.landmarks.length + 1,
                            name: 'Địa điểm Hạ Long mới',
                            category: 'Tham quan',
                            description: 'Mô tả khoảng cách di chuyển từ Bảo Hân Hotel.',
                            mapX: 52,
                            mapY: 45,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm địa điểm
                  </button>
                </div>

                <div className="space-y-3">
                  {cmsState.landmarks.map((lm) => (
                    <div
                      key={lm.id}
                      className="p-4 border border-neutral-200 rounded-lg bg-[#FAF9F6] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <input
                          type="number"
                          min={1}
                          value={lm.order}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              landmarks: prev.landmarks.map((item) =>
                                item.id === lm.id
                                  ? { ...item, order: Number(e.target.value) || 1 }
                                  : item
                              ),
                            }))
                          }
                          className="sm:col-span-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-neutral-200 rounded tabular-nums text-center"
                        />
                        <input
                          type="text"
                          value={lm.name}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              landmarks: prev.landmarks.map((item) =>
                                item.id === lm.id ? { ...item, name: e.target.value } : item
                              ),
                            }))
                          }
                          className="sm:col-span-4 px-3 py-1.5 text-xs font-medium bg-white border border-neutral-200 rounded"
                        />
                        <select
                          value={lm.category}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              landmarks: prev.landmarks.map((item) =>
                                item.id === lm.id
                                  ? { ...item, category: e.target.value as LandmarkCategory }
                                  : item
                              ),
                            }))
                          }
                          className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded"
                        >
                          <option value="Tham quan">Tham quan</option>
                          <option value="Làm việc">Làm việc</option>
                          <option value="Giải trí">Giải trí</option>
                        </select>
                        <div className="sm:col-span-4 grid grid-cols-2 gap-1.5">
                          <label className="flex items-center gap-1 text-[11px] text-neutral-500">
                            X%
                            <input
                              type="number"
                              min={5}
                              max={95}
                              value={lm.mapX}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  landmarks: prev.landmarks.map((item) =>
                                    item.id === lm.id
                                      ? { ...item, mapX: Number(e.target.value) || 50 }
                                      : item
                                  ),
                                }))
                              }
                              className="w-full px-2 py-1 text-xs bg-white border border-neutral-200 rounded tabular-nums text-neutral-900"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[11px] text-neutral-500">
                            Y%
                            <input
                              type="number"
                              min={5}
                              max={95}
                              value={lm.mapY}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  landmarks: prev.landmarks.map((item) =>
                                    item.id === lm.id
                                      ? { ...item, mapY: Number(e.target.value) || 50 }
                                      : item
                                  ),
                                }))
                              }
                              className="w-full px-2 py-1 text-xs bg-white border border-neutral-200 rounded tabular-nums text-neutral-900"
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateState((prev) => ({
                              ...prev,
                              landmarks: prev.landmarks.filter((item) => item.id !== lm.id),
                            }))
                          }
                          className="sm:col-span-1 p-1.5 text-red-700 bg-white border border-red-200 rounded hover:bg-red-50 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={lm.description}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            landmarks: prev.landmarks.map((item) =>
                              item.id === lm.id ? { ...item, description: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder="Mô tả chi tiết địa điểm"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. MEDIA LIBRARY */}
          {activeTab === 'media' && (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDropFiles}
                className={`bg-white border-2 border-dashed rounded-xl p-5 space-y-4 transition-colors ${
                  isDragging ? 'border-[#A47B48] bg-[#FAF6EE]' : 'border-neutral-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-[#FAF6EE] border border-neutral-200 flex items-center justify-center text-[#A47B48] shrink-0">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-neutral-900">
                        Kéo thả ảnh thực tế của Khách sạn Bảo Hân vào đây
                      </p>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Mặc định giữ nguyên 100% độ nét &amp; kích thước gốc, lưu thành tệp ảnh trực tiếp trên máy chủ (tối đa 25MB/ảnh).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={mediaUploadRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void processMediaFiles(e.target.files)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => mediaUploadRef.current?.click()}
                      disabled={mediaUploading}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] whitespace-nowrap disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {mediaUploading ? 'Đang tải ảnh lên...' : 'Chọn tệp ảnh'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setUrlAddOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-neutral-200 text-neutral-800 rounded-lg hover:bg-neutral-50 whitespace-nowrap"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Thêm URL
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-neutral-700 mr-1">
                      Chất lượng khi tải lên:
                    </span>
                    {MEDIA_QUALITY_PRESETS.map((preset) => {
                      const active = mediaQualityPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setMediaQualityPreset(preset.id)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#4A2E14] text-white border-[#4A2E14]'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-[#A47B48]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    {
                      (
                        MEDIA_QUALITY_PRESETS.find((p) => p.id === mediaQualityPreset) ??
                        MEDIA_QUALITY_PRESETS[0]
                      ).description
                    }
                  </p>
                </div>
              </div>

              {urlAddOpen && (
                <div className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={newUrlTitle}
                    onChange={(e) => setNewUrlTitle(e.target.value)}
                    placeholder="Tiêu đề ảnh"
                    className="px-3 py-2 text-xs border border-neutral-200 rounded-lg w-44"
                  />
                  <input
                    type="url"
                    value={newUrlVal}
                    onChange={(e) => setNewUrlVal(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                  />
                  <select
                    value={newUrlCat}
                    onChange={(e) => setNewUrlCat(e.target.value as MediaCategory)}
                    className="px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                  >
                    <option value="architecture">Kiến trúc & Sảnh</option>
                    <option value="rooms">Phòng nghỉ</option>
                    <option value="dining_spa">Ẩm thực & Tiện ích</option>
                    <option value="other">Khác</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddMediaUrl}
                    className="px-4 py-2 text-xs font-medium bg-[#A47B48] text-white rounded-lg hover:bg-[#8C6536] whitespace-nowrap"
                  >
                    Lưu vào thư viện
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={mediaSearch}
                          onChange={(e) => setMediaSearch(e.target.value)}
                          placeholder="Tìm theo tên..."
                          className="pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg w-40"
                        />
                      </div>
                      <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg">
                        {(Object.keys(MEDIA_CAT_LABELS) as Array<'all' | MediaCategory>).map(
                          (cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setMediaCat(cat)}
                              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                                mediaCat === cat
                                  ? 'bg-white text-neutral-900 shadow-sm'
                                  : 'text-neutral-600'
                              }`}
                            >
                              {MEDIA_CAT_LABELS[cat]}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setMediaView('grid')}
                        className={`p-1.5 rounded-md ${
                          mediaView === 'grid' ? 'bg-white shadow-sm' : 'text-neutral-500'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaView('list')}
                        className={`p-1.5 rounded-md ${
                          mediaView === 'list' ? 'bg-white shadow-sm' : 'text-neutral-500'
                        }`}
                      >
                        <LayoutList className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4">
                    {filteredMedia.length === 0 ? (
                      <div className="py-12 text-center text-xs text-neutral-500">
                        Không có hình ảnh phù hợp.
                      </div>
                    ) : mediaView === 'grid' ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                        {filteredMedia.map((m) => {
                          const isSel = activeMedia?.id === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setSelectedMediaId(m.id)}
                              className={`text-left rounded-lg border overflow-hidden ${
                                isSel
                                  ? 'border-[#A47B48] ring-2 ring-[#A47B48]/25'
                                  : 'border-neutral-200 hover:border-neutral-400'
                              }`}
                            >
                              <div className="aspect-[4/3] bg-neutral-100 overflow-hidden">
                                <ResilientImage
                                  src={m.url}
                                  alt={m.alt}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="p-2.5 bg-white">
                                <p className="text-xs font-medium text-neutral-900 truncate">
                                  {m.title}
                                </p>
                                <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums truncate">
                                  {m.width && m.height ? `${m.width}×${m.height} · ` : ''}
                                  {m.sizeLabel}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100">
                        {filteredMedia.map((m) => {
                          const isSel = activeMedia?.id === m.id;
                          const usages = computeMediaUsage(cmsState, m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setSelectedMediaId(m.id)}
                              className={`w-full text-left py-2.5 px-2 flex items-center justify-between gap-4 rounded-lg ${
                                isSel ? 'bg-[#FAF6EE]' : 'hover:bg-neutral-50'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-12 h-9 rounded overflow-hidden border border-neutral-200 shrink-0">
                                  <ResilientImage
                                    src={m.url}
                                    alt={m.alt}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-neutral-900 truncate">
                                    {m.title}
                                  </p>
                                  <p className="text-[11px] text-neutral-500 truncate">
                                    {MEDIA_CAT_LABELS[m.category]}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[11px] text-neutral-500 tabular-nums shrink-0">
                                {usages.length} vị trí · {m.sizeLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl p-5">
                  {!activeMedia ? (
                    <div className="py-12 text-center text-xs text-neutral-500">
                      Chọn một ảnh để chỉnh sửa thông tin.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="aspect-[4/3] rounded-lg overflow-hidden border border-neutral-200">
                        <ResilientImage
                          src={activeMedia.url}
                          alt={activeMedia.alt}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-neutral-50 border border-neutral-200 rounded-lg p-3">
                        <div>
                          <span className="text-neutral-500 block">Kích thước</span>
                          <span className="font-mono-tech text-neutral-900">
                            {activeMedia.width && activeMedia.height
                              ? `${activeMedia.width} × ${activeMedia.height}`
                              : 'Không rõ'}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Dung lượng</span>
                          <span className="font-mono-tech text-neutral-900">
                            {activeMedia.sizeLabel}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Tên hình ảnh
                        </label>
                        <input
                          type="text"
                          value={activeMedia.title}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              mediaLibrary: prev.mediaLibrary.map((m) =>
                                m.id === activeMedia.id ? { ...m, title: e.target.value } : m
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Mô tả SEO (Alt)
                        </label>
                        <textarea
                          rows={2}
                          value={activeMedia.alt}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              mediaLibrary: prev.mediaLibrary.map((m) =>
                                m.id === activeMedia.id ? { ...m, alt: e.target.value } : m
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-lg"
                        />
                      </div>

                      <div className="pt-2 border-t border-neutral-200">
                        <span className="text-xs font-medium text-neutral-700 block mb-1">
                          Đang gắn tại
                        </span>
                        {(() => {
                          const usages = computeMediaUsage(cmsState, activeMedia.id);
                          return usages.length === 0 ? (
                            <p className="text-xs text-neutral-400">Chưa sử dụng</p>
                          ) : (
                            <p className="text-xs text-[#A47B48] leading-relaxed">
                              {usages.join(' · ')}
                            </p>
                          );
                        })()}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteMedia(activeMedia.id)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Xóa ảnh
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 6. GALLERY & NEWS */}
          {activeTab === 'gallery_reviews' && (
            <div className="max-w-5xl space-y-8">
              <div className="bg-white border border-neutral-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-sm font-semibold text-neutral-900">
                      Thư viện ảnh (mở từ mục THƯ VIỆN trên thanh điều hướng)
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMediaPicker('', (pickedId) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          gallery: [
                            ...prev.gallery,
                            {
                              id: `gal-${Date.now()}`,
                              mediaId: pickedId,
                              galleryMediaIds: [pickedId],
                              caption: 'Không gian Bảo Hân Hotel',
                              locationTag: 'Bãi Cháy, Hạ Long',
                              category: 'Hoạt động',
                            },
                          ],
                        }))
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm ảnh vào Thư viện
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {cmsState.gallery.map((gal) => {
                    const media = resolveMedia(cmsState.mediaLibrary, gal.mediaId);
                    const sliderMediaIds = Array.from(
                      new Set([gal.mediaId, ...(gal.galleryMediaIds || [])].filter(Boolean))
                    );
                    return (
                      <div
                        key={gal.id}
                        className="border border-neutral-200 rounded-lg overflow-hidden bg-neutral-50"
                      >
                        <div className="relative aspect-[4/3]">
                          <ResilientImage
                            src={media?.url}
                            alt={gal.caption}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onOpenMediaPicker(gal.mediaId, (newId) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  gallery: prev.gallery.map((item) => {
                                    if (item.id !== gal.id) return item;
                                    const nextSliderIds = Array.from(
                                      new Set([newId, ...(item.galleryMediaIds || [])].filter(Boolean))
                                    );
                                    return {
                                      ...item,
                                      mediaId: newId,
                                      galleryMediaIds: nextSliderIds,
                                    };
                                  }),
                                }))
                              )
                            }
                            className="absolute bottom-2 left-2 px-2.5 py-1 text-[11px] font-medium bg-white/95 text-neutral-900 rounded shadow"
                          >
                            Đổi ảnh bìa
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateState((prev) => ({
                                ...prev,
                                gallery: prev.gallery.filter((item) => item.id !== gal.id),
                              }))
                            }
                            className="absolute top-2 right-2 p-1.5 rounded bg-black/65 text-white hover:bg-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="p-3 space-y-2.5 bg-white">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={gal.locationTag}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  gallery: prev.gallery.map((item) =>
                                    item.id === gal.id
                                      ? { ...item, locationTag: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              className="w-full px-2.5 py-1 text-[11px] font-medium text-[#A47B48] border border-neutral-200 rounded"
                            />
                            <select
                              value={gal.category || 'Hoạt động'}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  gallery: prev.gallery.map((item) =>
                                    item.id === gal.id
                                      ? {
                                          ...item,
                                          category: e.target.value as
                                            | 'Phòng'
                                            | 'Khách hàng'
                                            | 'Hoạt động',
                                        }
                                      : item
                                  ),
                                }))
                              }
                              className="w-full px-2 py-1 text-[11px] border border-neutral-200 rounded bg-white"
                            >
                              <option value="Phòng">Phòng</option>
                              <option value="Khách hàng">Khách hàng</option>
                              <option value="Hoạt động">Hoạt động</option>
                            </select>
                          </div>
                          <input
                            type="text"
                            value={gal.caption}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                gallery: prev.gallery.map((item) =>
                                  item.id === gal.id ? { ...item, caption: e.target.value } : item
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1 text-xs border border-neutral-200 rounded"
                          />

                          <div className="pt-2 border-t border-neutral-100">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[11px] font-medium text-neutral-600">
                                Ảnh trong popup slider ({sliderMediaIds.length})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenMediaPicker('', (pickedId) =>
                                    onUpdateState((prev) => ({
                                      ...prev,
                                      gallery: prev.gallery.map((item) => {
                                        if (item.id !== gal.id) return item;
                                        const current = Array.from(
                                          new Set(
                                            [item.mediaId, ...(item.galleryMediaIds || [])].filter(
                                              Boolean
                                            )
                                          )
                                        );
                                        if (current.includes(pickedId)) return item;
                                        return {
                                          ...item,
                                          galleryMediaIds: [...current, pickedId],
                                        };
                                      }),
                                    }))
                                  )
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A47B48] hover:text-[#4A2E14]"
                              >
                                <Plus className="w-3 h-3" />
                                Thêm ảnh slider
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {sliderMediaIds.map((mId, mIdx) => {
                                const thumb = resolveMedia(cmsState.mediaLibrary, mId);
                                return (
                                  <div
                                    key={`${gal.id}-${mId}-${mIdx}`}
                                    className="relative w-11 h-9 rounded border border-neutral-200 overflow-hidden bg-neutral-100 group"
                                  >
                                    <ResilientImage
                                      src={thumb?.url}
                                      alt={thumb?.alt || gal.caption}
                                      className="w-full h-full object-cover"
                                    />
                                    {sliderMediaIds.length > 1 && mIdx > 0 && (
                                      <button
                                        type="button"
                                        title="Xóa khỏi slider"
                                        onClick={() =>
                                          onUpdateState((prev) => ({
                                            ...prev,
                                            gallery: prev.gallery.map((item) => {
                                              if (item.id !== gal.id) return item;
                                              return {
                                                ...item,
                                                galleryMediaIds: sliderMediaIds.filter(
                                                  (id) => id !== mId
                                                ),
                                              };
                                            }),
                                          }))
                                        }
                                        className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px]"
                                      >
                                        <X className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-5">
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Tin tức & Cảm nhận khách lưu trú (mục TIN TỨC)
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateState((prev) => ({
                        ...prev,
                        testimonials: [
                          ...prev.testimonials,
                          {
                            id: `test-${Date.now()}`,
                            guestName: 'Khách lưu trú mới',
                            guestRole: 'Du khách · Hà Nội',
                            stayContext: 'Lưu trú 2 đêm tại Premier Room',
                            quote: 'Không gian ấm cúng, vị trí ngay trung tâm Bãi Cháy.',
                            stayDate: 'Tháng 12, 2026',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm bài viết / đánh giá
                  </button>
                </div>

                <div className="space-y-3">
                  {cmsState.testimonials.map((t) => (
                    <div
                      key={t.id}
                      className="p-4 border border-neutral-200 rounded-lg space-y-2.5 bg-[#FAF9F6]"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={t.guestName}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              testimonials: prev.testimonials.map((item) =>
                                item.id === t.id ? { ...item, guestName: e.target.value } : item
                              ),
                            }))
                          }
                          className="px-3 py-1.5 text-xs font-medium bg-white border border-neutral-200 rounded-md"
                        />
                        <input
                          type="text"
                          value={t.guestRole}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              testimonials: prev.testimonials.map((item) =>
                                item.id === t.id ? { ...item, guestRole: e.target.value } : item
                              ),
                            }))
                          }
                          className="px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-md"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={t.stayContext}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                testimonials: prev.testimonials.map((item) =>
                                  item.id === t.id
                                    ? { ...item, stayContext: e.target.value }
                                    : item
                                ),
                              }))
                            }
                            className="flex-1 px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateState((prev) => ({
                                ...prev,
                                testimonials: prev.testimonials.filter((item) => item.id !== t.id),
                              }))
                            }
                            className="px-2.5 py-1.5 text-xs text-red-700 bg-white border border-red-200 rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={t.quote}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            testimonials: prev.testimonials.map((item) =>
                              item.id === t.id ? { ...item, quote: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-neutral-200 rounded-md"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Tin tức hệ thống & điểm đến */}
              <div className="bg-white border border-neutral-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-sm font-semibold text-neutral-900">
                      Bài viết Tin tức (trang TIN TỨC)
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Quản lý các bản tin nổi bật, cẩm nang Hạ Long và sự kiện Bảo Hân Hotel.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewWebsite(false, 'news')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Xem trang Tin tức
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateState((prev) => {
                          const defaultTitle = 'Bài viết mới Bảo Hân Hotel';
                          const existingSlugs = prev.newsArticles.map((a) => getArticleSlug(a));
                          const uniqueSlug = makeUniqueSlug(defaultTitle, existingSlugs);
                          return {
                            ...prev,
                            newsArticles: [
                              {
                                id: `news-${Date.now()}`,
                                slug: uniqueSlug,
                                title: defaultTitle,
                                category: 'Tin hệ thống',
                                publishedAt: new Date().toLocaleDateString('vi-VN'),
                                readTime: '3 phút đọc',
                                excerpt: 'Mô tả tóm tắt bài viết...',
                                content: 'Nội dung chi tiết bài viết...',
                                mediaId: cmsState.mediaLibrary[0]?.id || '',
                              },
                              ...prev.newsArticles,
                            ],
                          };
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm bài viết
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {cmsState.newsArticles.map((art) => (
                    <div
                      key={art.id}
                      className="p-4 border border-neutral-200 rounded-lg bg-[#FAF9F6] grid grid-cols-1 md:grid-cols-12 gap-4"
                    >
                      <div className="md:col-span-3 space-y-2">
                        <div className="aspect-[16/10] rounded overflow-hidden border border-neutral-200">
                          <ResilientImage
                            src={resolveMedia(cmsState.mediaLibrary, art.mediaId)?.url}
                            alt={art.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenMediaPicker(art.mediaId, (newId) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                newsArticles: prev.newsArticles.map((item) =>
                                  item.id === art.id ? { ...item, mediaId: newId } : item
                                ),
                              }))
                            )
                          }
                          className="w-full py-1.5 text-[11px] font-medium bg-white border border-neutral-200 rounded hover:bg-neutral-50"
                        >
                          Đổi ảnh bìa
                        </button>
                      </div>
                      <div className="md:col-span-9 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={art.category}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                newsArticles: prev.newsArticles.map((item) =>
                                  item.id === art.id ? { ...item, category: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-2.5 py-1.5 text-xs font-medium bg-white border border-neutral-200 rounded-md"
                          />
                          <input
                            type="text"
                            value={art.publishedAt}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                newsArticles: prev.newsArticles.map((item) =>
                                  item.id === art.id ? { ...item, publishedAt: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded-md tabular-nums"
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={art.readTime}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  newsArticles: prev.newsArticles.map((item) =>
                                    item.id === art.id ? { ...item, readTime: e.target.value } : item
                                  ),
                                }))
                              }
                              className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded-md"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  newsArticles: prev.newsArticles.filter((item) => item.id !== art.id),
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs text-red-700 bg-white border border-red-200 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={art.title}
                          placeholder="Tiêu đề bài viết..."
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              newsArticles: updateArticleTitleWithSlug(
                                prev.newsArticles,
                                art.id,
                                e.target.value
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs font-semibold bg-white border border-neutral-200 rounded-md"
                        />
                        <ArticleSlugInput
                          article={art}
                          onCommitCustomSlug={(rawSlug) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              newsArticles: updateArticleCustomSlug(
                                prev.newsArticles,
                                art.id,
                                rawSlug
                              ),
                            }))
                          }
                          onSyncFromTitle={() =>
                            onUpdateState((prev) => ({
                              ...prev,
                              newsArticles: syncArticleSlugFromTitle(prev.newsArticles, art.id),
                            }))
                          }
                          onPreviewArticle={(slug) => onViewWebsite(false, 'news', slug)}
                        />
                        <textarea
                          rows={2}
                          value={art.excerpt}
                          placeholder="Mô tả tóm tắt bài viết..."
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              newsArticles: prev.newsArticles.map((item) =>
                                item.id === art.id ? { ...item, excerpt: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-md"
                        />
                        <textarea
                          rows={3}
                          value={art.content}
                          placeholder="Nội dung chi tiết bài viết..."
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              newsArticles: prev.newsArticles.map((item) =>
                                item.id === art.id ? { ...item, content: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-md"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ABOUT US PAGE MANAGEMENT */}
          {activeTab === 'about_page' && (
            <div className="max-w-5xl space-y-6">
              <div className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Quản trị Trang “Về chúng tôi” (/ve-chung-toi)
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Chỉnh sửa Hero, Tầm nhìn & Sứ mệnh, 4 ảnh nổi bật, 4 Điểm khác biệt, Hệ thống 08 cơ sở và Banner đặt phòng.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onViewWebsite(false, 'about')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#A47B48] text-white rounded-lg hover:bg-[#8C6536] whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Xem trang Về chúng tôi
                </button>
              </div>

              {/* Hero + Vision & Mission */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    1. Hero đầu trang
                  </h3>
                  <div className="aspect-[16/8] rounded-lg overflow-hidden border border-neutral-200">
                    <ResilientImage
                      src={resolveMedia(cmsState.mediaLibrary, cmsState.aboutPage.heroMediaId)?.url}
                      alt="Hero Về chúng tôi"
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
                    className="w-full py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                  >
                    Đổi ảnh nền Hero
                  </button>
                  <input
                    type="text"
                    value={cmsState.aboutPage.heroEyebrow}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: { ...prev.aboutPage, heroEyebrow: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                    placeholder="Dòng dẫn"
                  />
                  <textarea
                    rows={2}
                    value={cmsState.aboutPage.heroTitle}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: { ...prev.aboutPage, heroTitle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                  />
                </div>

                <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    2. Định hướng Tầm nhìn & Sứ mệnh
                  </h3>
                  <textarea
                    rows={3}
                    value={cmsState.aboutPage.visionText}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: { ...prev.aboutPage, visionText: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={cmsState.aboutPage.visionCircleLabel}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: { ...prev.aboutPage, visionCircleLabel: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-lg"
                    placeholder="Chữ vòng tròn Tầm nhìn"
                  />
                  <textarea
                    rows={3}
                    value={cmsState.aboutPage.missionText}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: { ...prev.aboutPage, missionText: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={cmsState.aboutPage.missionCircleLabel}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        aboutPage: { ...prev.aboutPage, missionCircleLabel: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-lg"
                    placeholder="Chữ vòng tròn Sứ mệnh"
                  />
                </div>
              </div>

              {/* 4 Photo Strip + 4 Differentiators */}
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  3. Dải 4 Ảnh nổi bật & 4 Điểm khác biệt
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {cmsState.aboutPage.photoStrip.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="border border-neutral-200 rounded-lg overflow-hidden bg-neutral-50"
                    >
                      <div className="aspect-[4/3] relative">
                        <ResilientImage
                          src={resolveMedia(cmsState.mediaLibrary, photo.mediaId)?.url}
                          alt={photo.label}
                          className="w-full h-full object-cover"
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
                          className="absolute bottom-1.5 right-1.5 px-2 py-1 text-[10px] font-medium bg-white/95 rounded shadow"
                        >
                          Đổi ảnh
                        </button>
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
                        className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border-t border-neutral-200"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-neutral-100">
                  {cmsState.aboutPage.differentiators.map((diff, idx) => (
                    <div key={diff.id} className="p-3 border border-neutral-200 rounded-lg space-y-2.5 bg-white">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 text-[#A47B48] flex items-center justify-center shrink-0">
                            <DifferentiatorIcon
                              iconKey={diff.iconKey}
                              customIconMediaId={diff.customIconMediaId}
                              mediaLibrary={cmsState.mediaLibrary}
                              className={diff.customIconMediaId ? 'w-8 h-8' : 'w-5 h-5'}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-[#A47B48]">
                            {diff.index}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenMediaPicker(diff.customIconMediaId || '', (newId) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  aboutPage: {
                                    ...prev.aboutPage,
                                    differentiators: prev.aboutPage.differentiators.map((d, i) =>
                                      i === idx ? { ...d, customIconMediaId: newId } : d
                                    ),
                                  },
                                }))
                              )
                            }
                            className="px-2 py-1 text-[10px] font-medium border border-neutral-200 rounded bg-neutral-50 hover:bg-neutral-100 text-neutral-700"
                            title="Chọn ảnh icon từ thư viện Media"
                          >
                            Ảnh icon
                          </button>
                          {diff.customIconMediaId && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  aboutPage: {
                                    ...prev.aboutPage,
                                    differentiators: prev.aboutPage.differentiators.map((d, i) =>
                                      i === idx ? { ...d, customIconMediaId: undefined } : d
                                    ),
                                  },
                                }))
                              }
                              className="p-1 text-neutral-500 hover:text-red-600 rounded border border-neutral-200 hover:bg-red-50"
                              title="Xóa ảnh icon để dùng icon vector"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <select
                        value={diff.iconKey}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            aboutPage: {
                              ...prev.aboutPage,
                              differentiators: prev.aboutPage.differentiators.map((d, i) =>
                                i === idx
                                  ? {
                                      ...d,
                                      iconKey: e.target.value as DifferentiatorIconKey,
                                      customIconMediaId: undefined,
                                    }
                                  : d
                              ),
                            },
                          }))
                        }
                        className="w-full px-2 py-1.5 text-xs border border-neutral-200 rounded bg-neutral-50 text-neutral-700"
                        aria-label={`Chọn icon cho mục ${diff.index}`}
                      >
                        {DIFFERENTIATOR_ICON_OPTIONS.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            Icon: {opt.label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={diff.title}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            aboutPage: {
                              ...prev.aboutPage,
                              differentiators: prev.aboutPage.differentiators.map((d, i) =>
                                i === idx ? { ...d, title: e.target.value } : d
                              ),
                            },
                          }))
                        }
                        className="w-full px-2 py-1.5 text-xs font-semibold border border-neutral-200 rounded"
                      />
                      <input
                        type="text"
                        value={diff.subtitle}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            aboutPage: {
                              ...prev.aboutPage,
                              differentiators: prev.aboutPage.differentiators.map((d, i) =>
                                i === idx ? { ...d, subtitle: e.target.value } : d
                              ),
                            },
                          }))
                        }
                        className="w-full px-2 py-1.5 text-xs border border-neutral-200 rounded"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 08 Branches */}
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    4. Hệ thống Cơ sở ({cmsState.aboutPage.branches.length})
                  </h3>
                  <div className="flex items-center gap-2">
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
                      className="px-3 py-1.5 text-xs font-medium border border-neutral-200 rounded-lg hover:bg-neutral-50"
                    >
                      Đổi ảnh tòa nhà
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          aboutPage: {
                            ...prev.aboutPage,
                            branches: [
                              ...prev.aboutPage.branches,
                              {
                                id: `br-${Date.now()}`,
                                order: prev.aboutPage.branches.length + 1,
                                name: `BẢO HÂN ${prev.aboutPage.branches.length + 3}`,
                                address: 'Phường Bãi Cháy, TP. Hạ Long, Quảng Ninh',
                                zaloUrl: 'https://zalo.me',
                                mapUrl:
                                  'https://www.google.com/maps/search/?api=1&query=Bai+Chay+Ha+Long+Quang+Ninh',
                              },
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm cơ sở
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {cmsState.aboutPage.branches.map((br, idx) => (
                    <div
                      key={br.id}
                      className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 border border-neutral-200 rounded-lg bg-[#FAF9F6] items-center"
                    >
                      <input
                        type="text"
                        value={br.name}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            aboutPage: {
                              ...prev.aboutPage,
                              branches: prev.aboutPage.branches.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="md:col-span-2 px-2.5 py-1.5 text-xs font-semibold bg-white border border-neutral-200 rounded"
                      />
                      <input
                        type="text"
                        value={br.address}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            aboutPage: {
                              ...prev.aboutPage,
                              branches: prev.aboutPage.branches.map((item, i) =>
                                i === idx ? { ...item, address: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="md:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded"
                      />
                      <input
                        type="url"
                        value={br.mapUrl}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            aboutPage: {
                              ...prev.aboutPage,
                              branches: prev.aboutPage.branches.map((item, i) =>
                                i === idx ? { ...item, mapUrl: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="md:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded"
                        placeholder="Google Map URL"
                      />
                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateState((prev) => ({
                              ...prev,
                              aboutPage: {
                                ...prev.aboutPage,
                                branches: prev.aboutPage.branches
                                  .filter((item) => item.id !== br.id)
                                  .map((item, n) => ({ ...item, order: n + 1 })),
                              },
                            }))
                          }
                          className="p-1.5 text-red-700 bg-white border border-red-200 rounded hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5. Bottom Booking Banner */}
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    5. Section Đặt phòng (Cuối trang)
                  </h3>
                  <p className="text-xs text-neutral-500 mt-1">
                    Chỉnh sửa dòng dẫn, tiêu đề, chữ nút đặt phòng, chữ hotline và hình nền / màu nền của banner đặt phòng.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Text fields */}
                  <div className="lg:col-span-6 space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Dòng dẫn (chữ nghiêng phía trên)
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
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                        placeholder="Đặt phòng"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Tiêu đề chính (nhấn Enter để xuống dòng)
                      </label>
                      <textarea
                        rows={3}
                        value={cmsState.aboutPage.bookingTitle}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            aboutPage: { ...prev.aboutPage, bookingTitle: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                        placeholder={'KỲ NGHỈ BÊN VỊNH\nBẮT ĐẦU TỪ ĐÂY'}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Chữ trên nút đặt phòng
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
                          className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                          placeholder="ĐẶT PHÒNG"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Chữ dẫn trước số Hotline
                        </label>
                        <input
                          type="text"
                          value={cmsState.aboutPage.bookingHotlinePrefix ?? 'Hoặc gọi hotline'}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              aboutPage: {
                                ...prev.aboutPage,
                                bookingHotlinePrefix: e.target.value,
                              },
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                          placeholder="Hoặc gọi hotline"
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-neutral-500">
                      Số hotline hiển thị theo mục Thông tin Liên hệ:{' '}
                      <strong className="text-neutral-700 tabular-nums">
                        {cmsState.contact.phone}
                      </strong>
                    </p>
                  </div>

                  {/* Right: Background Image + Overlay Opacity + Advanced BackgroundEditor */}
                  <div className="lg:col-span-6 space-y-4">
                    {(() => {
                      const overlayOpacity =
                        typeof cmsState.aboutPage.bookingOverlayOpacity === 'number' &&
                        Number.isFinite(cmsState.aboutPage.bookingOverlayOpacity)
                          ? Math.max(
                              0,
                              Math.min(100, Math.round(cmsState.aboutPage.bookingOverlayOpacity))
                            )
                          : 80;
                      const overlayColor = normalizeToSixCharHex(
                        cmsState.aboutPage.bookingOverlayColor || '#1B1914',
                        '#1B1914'
                      );
                      return (
                        <div className="space-y-3">
                          <label className="block text-xs font-medium text-neutral-700">
                            Ảnh nền Banner mặc định &amp; Lớp phủ Overlay
                          </label>
                          <div className="relative aspect-[16/7] rounded-lg overflow-hidden border border-neutral-200 bg-[#1B1914]">
                            <ResilientImage
                              src={
                                resolveMedia(
                                  cmsState.mediaLibrary,
                                  cmsState.aboutPage.bookingMediaId
                                )?.url
                              }
                              alt={cmsState.aboutPage.bookingTitle}
                              className="w-full h-full object-cover"
                            />
                            {overlayOpacity > 0 && (
                              <div
                                className="absolute inset-0 pointer-events-none"
                                style={{
                                  backgroundColor: hexToRgba(overlayColor, overlayOpacity),
                                }}
                              />
                            )}
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 text-[10px] font-medium bg-black/65 text-white rounded tabular-nums">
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
                            className="w-full py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48]"
                          >
                            Đổi ảnh nền Banner Đặt phòng
                          </button>

                          <div className="p-3 rounded-lg border border-neutral-200 bg-neutral-50/70 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-xs font-medium text-neutral-700">
                                Độ đậm lớp phủ Overlay (0% = trong suốt hoàn toàn)
                              </label>
                              <span className="text-xs font-semibold text-[#583011] tabular-nums">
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
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {[0, 30, 50, 70, 80].map((val) => (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() =>
                                      onUpdateState((prev) => ({
                                        ...prev,
                                        aboutPage: {
                                          ...prev.aboutPage,
                                          bookingOverlayOpacity: val,
                                        },
                                      }))
                                    }
                                    className={`px-2 py-0.5 text-[10px] font-medium rounded border tabular-nums ${
                                      overlayOpacity === val
                                        ? 'bg-[#4A2E14] text-white border-[#4A2E14]'
                                        : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                                    }`}
                                  >
                                    {val}%
                                  </button>
                                ))}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-neutral-500">Màu phủ:</span>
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
                                  title="Chọn màu lớp phủ Overlay"
                                />
                                <span className="text-[10px] font-mono text-neutral-600">
                                  {overlayColor}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <BackgroundEditor
                      zoneKey="aboutBooking"
                      title="Tùy biến màu nền / Gradient / Hình nền (nâng cao)"
                      settings={cmsState.settings}
                      mediaLibrary={cmsState.mediaLibrary}
                      onChange={(cfg) => updateZoneBackground('aboutBooking', cfg)}
                      onOpenMediaPicker={onOpenMediaPicker}
                      compact
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 7. BOOKINGS */}
          {activeTab === 'bookings' && (
            <div className="max-w-5xl space-y-5">
              <BookingEmailNotifyCard
                adminToken={adminToken}
                smtp={smtpSettings}
                onSmtpUpdated={setSmtpSettings}
                onOpenSmtpConfig={() => {
                  setActiveTab('settings');
                  setSettingsSubTab('smtp');
                }}
                onNotify={onNotify}
              />

              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-neutral-900">
                      Yêu cầu Đặt phòng từ Website
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Quản lý các lượt đặt phòng gửi qua nút “Xem phòng” / “Tất cả phòng”.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg">
                    {(['all', 'pending', 'confirmed', 'completed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setBookingFilter(st)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                          bookingFilter === st
                            ? 'bg-white text-neutral-900 shadow-sm'
                            : 'text-neutral-600'
                        }`}
                      >
                        {st === 'all' ? 'Tất cả' : BOOKING_STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredBookings.length === 0 ? (
                  <div className="py-12 text-center text-sm text-neutral-500">
                    Chưa có yêu cầu đặt phòng nào.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-semibold text-neutral-500">
                          <th className="py-3 px-4">Khách hàng</th>
                          <th className="py-3 px-4">Hạng phòng</th>
                          <th className="py-3 px-4">Lưu trú</th>
                          <th className="py-3 px-4">Trạng thái</th>
                          <th className="py-3 px-4 text-right">Xóa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 text-xs">
                        {filteredBookings.map((bk) => (
                          <tr key={bk.id}>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-neutral-900">{bk.guestName}</p>
                              <p className="text-neutral-500 tabular-nums">
                                {bk.phone} · {bk.email}
                              </p>
                              {bk.notes && (
                                <p className="text-neutral-600 mt-1 italic">“{bk.notes}”</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-neutral-900">{bk.roomName}</p>
                              <p className="text-neutral-500 tabular-nums">{bk.guests} khách</p>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums">
                              {bk.checkIn} → {bk.checkOut}
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                value={bk.status}
                                onChange={(e) =>
                                  onUpdateState((prev) => ({
                                    ...prev,
                                    bookings: prev.bookings.map((item) =>
                                      item.id === bk.id
                                        ? { ...item, status: e.target.value as BookingStatus }
                                        : item
                                    ),
                                  }))
                                }
                                className={`px-2.5 py-1 text-xs font-medium bg-white border border-neutral-200 rounded-md ${
                                  BOOKING_STATUS_META[bk.status].textClass
                                }`}
                              >
                                <option value="pending">Chờ xác nhận</option>
                                <option value="confirmed">Đã xác nhận</option>
                                <option value="completed">Đã hoàn thành</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateState((prev) => ({
                                    ...prev,
                                    bookings: prev.bookings.filter((item) => item.id !== bk.id),
                                  }));
                                  onNotify('Đã xóa yêu cầu đặt phòng.');
                                }}
                                className="p-1.5 text-neutral-400 hover:text-red-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 8. SETTINGS & BACKUP */}
          {activeTab === 'settings' && (
            <div className="max-w-5xl space-y-6">
              {/* Settings Sub-tabs Bar */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 rounded-xl w-fit">
                {(
                  [
                    {
                      id: 'theme',
                      label: 'Màu sắc & Thương hiệu',
                      icon: Palette,
                    },
                    {
                      id: 'backgrounds',
                      label: 'Nền từng Section',
                      icon: Layers,
                      badge: customizedZonesCount > 0 ? String(customizedZonesCount) : undefined,
                    },
                    {
                      id: 'pagination',
                      label: 'Phân trang & Load More',
                      icon: LayoutList,
                    },
                    {
                      id: 'seo',
                      label: 'SEO & Bot Index',
                      icon: Search,
                    },
                    {
                      id: 'languages',
                      label: 'Đa ngôn ngữ',
                      icon: Globe,
                      badge: String(cmsState.settings.languages.length),
                    },
                    {
                      id: 'smtp',
                      label: 'Email & SMTP',
                      icon: Mail,
                      badge: smtpSettings?.enabled ? 'Bật' : undefined,
                    },
                    {
                      id: 'backup',
                      label: 'Sao lưu & Khôi phục',
                      icon: Database,
                    },
                  ] as const
                ).map((sub) => {
                  const Icon = sub.icon;
                  const isActive = settingsSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSettingsSubTab(sub.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-white text-[#4A2E14] shadow-sm'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{sub.label}</span>
                      {'badge' in sub && sub.badge && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-semibold rounded tabular-nums ${
                            isActive
                              ? 'bg-[#FAF6EE] text-[#8A6B3E] border border-[#E5D5BE]'
                              : 'bg-neutral-300/60 text-neutral-700'
                          }`}
                        >
                          {sub.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {settingsSubTab === 'theme' && (
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Bảng màu & Nhận diện thương hiệu
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((presetKey) => {
                    const preset = THEME_PRESETS[presetKey];
                    const active = cmsState.settings.themePreset === presetKey;
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, themePreset: presetKey },
                          }))
                        }
                        className={`text-left p-4 rounded-xl border ${
                          active
                            ? 'border-[#4A2E14] bg-[#FAF6EE] ring-1 ring-[#4A2E14]'
                            : 'border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="w-6 h-6 rounded-full border border-black/10"
                            style={{ backgroundColor: preset.swatch }}
                          />
                          {active && <Check className="w-4 h-4 text-[#4A2E14]" />}
                        </div>
                        <p className="text-xs font-semibold text-neutral-900">{preset.name}</p>
                        <p className="text-[11px] text-neutral-500 mt-1">{preset.description}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Master Admin Colors ("Biến chính toàn trang") */}
                <div className="pt-4 border-t border-neutral-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-neutral-900">
                        Biến màu chính toàn trang (Mặc định Admin)
                      </h3>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        Mọi section/vùng để chế độ “Mặc định Admin” sẽ tự động lấy theo 3 biến màu này.
                      </p>
                    </div>
                    {(cmsState.settings.customPrimaryColor ||
                      cmsState.settings.customSurfaceLight ||
                      cmsState.settings.customSurfaceAlt) && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateState((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              customPrimaryColor: '',
                              customSurfaceLight: '',
                              customSurfaceAlt: '',
                            },
                          }));
                          onNotify('Đã đặt lại biến màu chính theo bảng màu mẫu.');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-md"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Đặt lại theo bảng màu mẫu
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="p-3 rounded-lg border border-neutral-200 bg-neutral-50/60 space-y-1.5">
                      <label className="block text-[11px] font-semibold text-neutral-800">
                        Màu chủ đạo (4 số Hero, Footer, Nút)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={normalizeToSixCharHex(
                            effectiveColors.primaryHex,
                            THEME_PRESETS[cmsState.settings.themePreset].primaryHex
                          )}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customPrimaryColor: e.target.value.toUpperCase(),
                              },
                            }))
                          }
                          className="w-9 h-9 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5 bg-white"
                        />
                        <input
                          type="text"
                          value={cmsState.settings.customPrimaryColor || effectiveColors.primaryHex}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customPrimaryColor: e.target.value,
                              },
                            }))
                          }
                          placeholder={THEME_PRESETS[cmsState.settings.themePreset].primaryHex}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-neutral-200 bg-neutral-50/60 space-y-1.5">
                      <label className="block text-[11px] font-semibold text-neutral-800">
                        Màu nền sáng chính (Giới thiệu, Dịch vụ...)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={normalizeToSixCharHex(
                            effectiveColors.surfaceLightHex,
                            DEFAULT_SURFACE_LIGHT
                          )}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSurfaceLight: e.target.value.toUpperCase(),
                              },
                            }))
                          }
                          className="w-9 h-9 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5 bg-white"
                        />
                        <input
                          type="text"
                          value={
                            cmsState.settings.customSurfaceLight || effectiveColors.surfaceLightHex
                          }
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSurfaceLight: e.target.value,
                              },
                            }))
                          }
                          placeholder={DEFAULT_SURFACE_LIGHT}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-neutral-200 bg-neutral-50/60 space-y-1.5">
                      <label className="block text-[11px] font-semibold text-neutral-800">
                        Màu nền phụ xen kẽ (Phòng, Vị trí...)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={normalizeToSixCharHex(
                            effectiveColors.surfaceAltHex,
                            DEFAULT_SURFACE_ALT
                          )}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSurfaceAlt: e.target.value.toUpperCase(),
                              },
                            }))
                          }
                          className="w-9 h-9 rounded border border-neutral-200 cursor-pointer shrink-0 p-0.5 bg-white"
                        />
                        <input
                          type="text"
                          value={
                            cmsState.settings.customSurfaceAlt || effectiveColors.surfaceAltHex
                          }
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSurfaceAlt: e.target.value,
                              },
                            }))
                          }
                          placeholder={DEFAULT_SURFACE_ALT}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-neutral-200">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Tên thương hiệu
                    </label>
                    <input
                      type="text"
                      value={cmsState.settings.brandName}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, brandName: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Dòng phụ logo
                    </label>
                    <input
                      type="text"
                      value={cmsState.settings.brandSub}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, brandSub: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Bản quyền Footer
                    </label>
                    <input
                      type="text"
                      value={cmsState.settings.copyrightText}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, copyrightText: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>
              )}

              {/* Per-Section / Per-Region Background Customizer */}
              {settingsSubTab === 'backgrounds' && (
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
                        <Palette className="w-4 h-4 text-[#A47B48]" />
                        Tùy biến màu nền & Hình nền từng Section / Vùng
                      </h3>
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200">
                        {customizedZonesCount > 0
                          ? `Đang tùy biến ${customizedZonesCount}/${BACKGROUND_ZONES.length} vùng`
                          : 'Tất cả đang dùng biến chính Admin'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-1">
                      Chọn từng khu vực để đặt màu mã #Hex, chuyển sắc Linear Gradient hoặc Hình nền (tùy chỉnh repeat, size, vị trí và lớp phủ). Để “Mặc định Admin” để tự động đồng bộ theo biến màu toàn trang.
                    </p>
                  </div>

                  {customizedZonesCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, backgrounds: {} },
                        }));
                        onNotify('Đã đặt lại nền tất cả các section về biến chính Admin.');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Đặt lại tất cả
                    </button>
                  )}
                </div>

                {/* Group Filter */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'Tất cả'],
                      ['home', 'Trang chủ'],
                      ['chung', 'Header & Footer'],
                      ['subpages', 'Các trang con'],
                    ] as const
                  ).map(([gid, glabel]) => (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => setBgZoneGroup(gid)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        bgZoneGroup === gid
                          ? 'bg-[#4A2E14] text-white border-[#4A2E14]'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      {glabel}
                    </button>
                  ))}
                </div>

                {/* Zones Accordion List */}
                <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl overflow-hidden">
                  {BACKGROUND_ZONES.filter(
                    (z) => bgZoneGroup === 'all' || z.group === bgZoneGroup
                  ).map((zone) => {
                    const zoneCfg = cmsState.settings.backgrounds?.[zone.key];
                    const isCustom = Boolean(zoneCfg && zoneCfg.mode !== 'inherit');
                    const isExpanded = expandedBgZone === zone.key;
                    const swatchStyle = resolveZoneBackgroundStyle(
                      zone.key,
                      cmsState.settings,
                      cmsState.mediaLibrary
                    );
                    const modeBadge = !isCustom
                      ? 'Biến chính Admin'
                      : zoneCfg?.mode === 'solid'
                        ? `Màu ${zoneCfg.color || ''}`
                        : zoneCfg?.mode === 'gradient'
                          ? `${
                              zoneCfg.gradientType === 'radial'
                                ? 'Radial'
                                : zoneCfg.gradientType === 'conic'
                                  ? 'Angular'
                                  : 'Linear'
                            } · ${zoneCfg.gradientStops?.length || 2} điểm${
                              zoneCfg.gradientType !== 'radial'
                                ? ` · ${zoneCfg.gradientAngle ?? 90}°`
                                : ''
                            }`
                          : `Hình nền (${zoneCfg?.imageRepeat || 'no-repeat'})`;

                    return (
                      <div key={zone.key} className="bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBgZone((prev) => (prev === zone.key ? null : zone.key))
                          }
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-9 h-6 rounded border border-black/15 shrink-0 shadow-inner"
                              style={swatchStyle}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-neutral-900 truncate">
                                {zone.label}
                              </p>
                              <p className="text-[11px] text-neutral-500 truncate">
                                {isCustom ? modeBadge : zone.defaultDescription}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-medium rounded border ${
                                isCustom
                                  ? 'bg-[#FAF6EE] text-[#583011] border-[#D9C2A0]'
                                  : 'bg-neutral-50 text-neutral-500 border-neutral-200'
                              }`}
                            >
                              {isCustom ? 'Tùy biến' : 'Mặc định'}
                            </span>
                            <span className="text-[11px] font-medium text-[#A47B48]">
                              {isExpanded ? 'Thu gọn' : 'Chỉnh sửa'}
                            </span>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="px-4 pb-4 pt-1 bg-neutral-50/40">
                            <BackgroundEditor
                              zoneKey={zone.key}
                              settings={cmsState.settings}
                              mediaLibrary={cmsState.mediaLibrary}
                              onChange={(cfg) => updateZoneBackground(zone.key, cfg)}
                              onOpenMediaPicker={onOpenMediaPicker}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {settingsSubTab === 'pagination' && (
                <PaginationSettingsPanel
                  cmsState={cmsState}
                  onUpdateState={onUpdateState}
                  onNotify={onNotify}
                />
              )}

              {settingsSubTab === 'seo' && (
                <div className="space-y-6">
                  <PageSeoPanel
                    cmsState={cmsState}
                    onUpdateState={onUpdateState}
                    onOpenMediaPicker={onOpenMediaPicker}
                    onNotify={onNotify}
                  />

                  <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
                        <Search className="w-4 h-4 text-[#8A6B3E]" />
                        Quyền lập chỉ mục Công cụ tìm kiếm (Bot Index)
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                          cmsState.settings.allowSearchIndexing
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {cmsState.settings.allowSearchIndexing ? (
                          <>
                            <Eye className="w-3 h-3" />
                            Đang mở Bot tìm kiếm (Public)
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            Đang chặn Bot tìm kiếm (Chưa public)
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 leading-relaxed">
                      Tắt khi website đang hoàn thiện nội dung hoặc chạy bản thử nghiệm để ngăn Google, Bing và các bot tìm kiếm lập chỉ mục. Bật lại khi website sẵn sàng công khai chính thức.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(cmsState.settings.allowSearchIndexing)}
                    onClick={() => {
                      const nextAllow = !cmsState.settings.allowSearchIndexing;
                      onUpdateState((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          allowSearchIndexing: nextAllow,
                        },
                      }));
                      onNotify(
                        nextAllow
                          ? 'Đã mở quyền lập chỉ mục cho Google & công cụ tìm kiếm (robots.txt + X-Robots-Tag).'
                          : 'Đã chặn toàn bộ bot tìm kiếm lập chỉ mục website (Disallow: / + noindex).'
                      );
                    }}
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors shrink-0 ${
                      cmsState.settings.allowSearchIndexing
                        ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                        : 'bg-[#4A2E14] text-white border-[#4A2E14] hover:bg-[#5E3B1B]'
                    }`}
                  >
                    <span
                      className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                        cmsState.settings.allowSearchIndexing ? 'bg-white/30' : 'bg-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                          cmsState.settings.allowSearchIndexing ? 'translate-x-3.5' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                    <span>
                      {cmsState.settings.allowSearchIndexing
                        ? 'Cho phép Bot Index'
                        : 'Chặn Bot Index'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-neutral-200">
                  <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-neutral-700">
                        Nội dung /robots.txt đang áp dụng
                      </span>
                      <a
                        href="/robots.txt"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A6B3E] hover:underline"
                      >
                        Mở /robots.txt
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <pre className="text-[11px] font-mono text-neutral-600 whitespace-pre-wrap leading-relaxed">
                      {cmsState.settings.allowSearchIndexing
                        ? 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/'
                        : 'User-agent: *\nDisallow: /'}
                    </pre>
                  </div>

                  <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-1.5">
                    <span className="block text-[11px] font-semibold text-neutral-700">
                      Header HTTP &amp; Thẻ Meta đang gửi cho Bot
                    </span>
                    <div className="text-[11px] font-mono text-neutral-600 space-y-1 break-all">
                      <p>
                        X-Robots-Tag:{' '}
                        <span className="text-neutral-900 font-medium">
                          {cmsState.settings.allowSearchIndexing
                            ? 'index, follow'
                            : 'noindex, nofollow, noarchive'}
                        </span>
                      </p>
                      <p>
                        &lt;meta name=&quot;robots&quot; content=&quot;
                        <span className="text-neutral-900 font-medium">
                          {cmsState.settings.allowSearchIndexing
                            ? 'index, follow'
                            : 'noindex, nofollow, noarchive'}
                        </span>
                        &quot; /&gt;
                      </p>
                    </div>
                    <p className="text-[11px] text-neutral-500 pt-0.5">
                      Trang quản trị <code className="font-mono">/admin</code> luôn tự động chặn bot (<code className="font-mono">noindex</code>) ở mọi chế độ.
                    </p>
                  </div>
                </div>
                  </div>
                </div>
              )}

              {settingsSubTab === 'languages' && (
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#8A6B3E]" />
                      Quản lý Đa ngôn ngữ (Google Translate)
                    </h3>
                    <p className="text-xs text-neutral-500 mt-1">
                      Thêm hoặc bớt các nút ngôn ngữ hiển thị trên thanh điều hướng website. Script Google Translate chỉ được nạp khi khách chọn ngôn ngữ khác tiếng Việt.
                    </p>
                  </div>
                </div>

                {/* Active Languages List */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-neutral-700">
                    Ngôn ngữ đang bật ({cmsState.settings.languages.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {cmsState.settings.languages.map((lang) => {
                      const isPrimary = lang.code === 'vi';
                      return (
                        <div
                          key={lang.code}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-neutral-200 bg-neutral-50/70"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 text-[11px] font-semibold bg-[#4A2E14] text-white rounded">
                                {lang.label}
                              </span>
                              <span className="text-xs font-mono text-neutral-500 truncate">
                                {lang.code}
                              </span>
                              {isPrimary && (
                                <span className="text-[10px] font-medium text-[#8A6B3E] bg-[#FAF6EE] border border-[#DFC9A8] px-1.5 py-0.5 rounded">
                                  Gốc
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-neutral-700 truncate mt-1">{lang.name}</p>
                          </div>

                          {!isPrimary && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateState((prev) => ({
                                  ...prev,
                                  settings: {
                                    ...prev.settings,
                                    languages: prev.settings.languages.filter(
                                      (item) => item.code !== lang.code
                                    ),
                                  },
                                }));
                                onNotify(`Đã gỡ ngôn ngữ ${lang.name}.`);
                              }}
                              aria-label={`Xóa ngôn ngữ ${lang.name}`}
                              className="p-1.5 text-neutral-400 hover:text-red-600 rounded-md hover:bg-red-50 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Add Suggested Languages */}
                <div className="pt-3 border-t border-neutral-200 space-y-2">
                  <p className="text-xs font-medium text-neutral-700">Thêm nhanh ngôn ngữ phổ biến</p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_LANGUAGES.map((preset) => {
                      const alreadyAdded = cmsState.settings.languages.some(
                        (l) => l.code.toLowerCase() === preset.code.toLowerCase()
                      );
                      return (
                        <button
                          key={preset.code}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => {
                            if (alreadyAdded) return;
                            onUpdateState((prev) => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                languages: [...prev.settings.languages, preset],
                              },
                            }));
                            onNotify(`Đã thêm ngôn ngữ ${preset.name}.`);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border transition-colors ${
                            alreadyAdded
                              ? 'bg-neutral-100 text-neutral-400 border-neutral-200 cursor-not-allowed'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#8A6B3E] hover:bg-[#FAF6EE]'
                          }`}
                        >
                          {alreadyAdded ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Plus className="w-3 h-3 text-[#8A6B3E]" />
                          )}
                          <span className="font-semibold">{preset.label}</span>
                          <span className="text-neutral-500">({preset.name})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Language Input */}
                <div className="pt-3 border-t border-neutral-200 space-y-2.5">
                  <p className="text-xs font-medium text-neutral-700">
                    Hoặc tự thêm mã ngôn ngữ Google Translate bất kỳ
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-neutral-500 mb-1">
                        Mã Google (VD: fr, ko, ru)
                      </label>
                      <input
                        type="text"
                        value={newLangCode}
                        onChange={(e) => setNewLangCode(e.target.value)}
                        placeholder="fr"
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-neutral-500 mb-1">
                        Nhãn nút (VD: FR, KR)
                      </label>
                      <input
                        type="text"
                        value={newLangLabel}
                        onChange={(e) => setNewLangLabel(e.target.value)}
                        placeholder="FR"
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] text-neutral-500 mb-1">
                        Tên hiển thị
                      </label>
                      <input
                        type="text"
                        value={newLangName}
                        onChange={(e) => setNewLangName(e.target.value)}
                        placeholder="Français (Tiếng Pháp)"
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-end">
                      <button
                        type="button"
                        onClick={() => {
                          const code = newLangCode.trim();
                          const label = (newLangLabel.trim() || code.toUpperCase()).slice(0, 8);
                          const name = newLangName.trim() || label;
                          if (!code) {
                            onNotify('Vui lòng nhập mã ngôn ngữ Google Translate (VD: ko, ja, fr).');
                            return;
                          }
                          if (
                            cmsState.settings.languages.some(
                              (l) => l.code.toLowerCase() === code.toLowerCase()
                            )
                          ) {
                            onNotify(`Ngôn ngữ "${code}" đã có trong danh sách.`);
                            return;
                          }
                          onUpdateState((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              languages: [...prev.settings.languages, { code, label, name }],
                            },
                          }));
                          setNewLangCode('');
                          setNewLangLabel('');
                          setNewLangName('');
                          onNotify(`Đã thêm ngôn ngữ ${name}.`);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#4A2E14] text-white rounded-lg hover:bg-[#5E3B1B] whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Thêm
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              )}

              {settingsSubTab === 'smtp' && (
                <SmtpSettingsPanel
                  adminToken={adminToken}
                  initialSmtp={smtpSettings}
                  onSmtpUpdated={setSmtpSettings}
                  onNotify={onNotify}
                />
              )}

              {settingsSubTab === 'backup' && (
              <div className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Sao lưu & Khôi phục Dữ liệu CMS
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Xuất tệp JSON hoặc khôi phục lại thiết kế mặc định ban đầu.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportJSON}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Xuất JSON
                  </button>

                  <input
                    ref={importJsonRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importJsonRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Nhập JSON
                  </button>

                  {confirmReset ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onResetDefaults();
                          setConfirmReset(false);
                        }}
                        className="px-3 py-2 text-xs font-medium bg-red-600 text-white rounded-lg"
                      >
                        Xác nhận
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-2.5 py-2 text-xs text-neutral-600"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Khôi phục mặc định
                    </button>
                  )}
                </div>
              </div>
              )}
            </div>
          )}

          {/* 9. ADMIN PROFILE & PASSWORD */}
          {activeTab === 'profile' && adminToken && (
            <AdminProfileTab
              adminToken={adminToken}
              mediaLibrary={cmsState.mediaLibrary}
              onOpenMediaPicker={onOpenMediaPicker}
              onTokenRefreshed={(newToken) => onTokenRefreshed?.(newToken)}
              onProfileUpdated={handleProfileUpdated}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
