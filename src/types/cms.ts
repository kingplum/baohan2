export type MediaCategory = 'architecture' | 'rooms' | 'dining_spa' | 'other';

export interface MediaItem {
  id: string;
  title: string;
  url: string;
  alt: string;
  category: MediaCategory;
  width?: number;
  height?: number;
  sizeLabel: string;
  createdAt: string;
}

export type RoomCategory = 'Deluxe' | 'Suite' | 'Premier';

export interface RoomItem {
  id: string;
  name: string;
  category: RoomCategory;
  pricePerNight: number;
  areaSqm: number;
  maxGuests: number;
  viewLabel: string;
  bedType: string;
  smokingPolicy?: string;
  bathroomDesc?: string;
  shortSpec: string;
  description: string;
  amenities: string[];
  coverMediaId: string;
  galleryMediaIds: string[];
  featured: boolean;
  featuredBadgeBg?: BackgroundStyleConfig;
  featuredBadgeTextColor?: string;
  showOnHome: boolean;
  seo?: Partial<PageSeoConfig>;
}

export interface ServiceItem {
  id: string;
  tagLabel: string;
  title: string;
  subtitle: string;
  hours: string;
  location: string;
  description: string;
  mediaId: string;
  actionTarget?: 'location' | 'booking' | 'none';
}

export type LandmarkCategory = 'Tham quan' | 'Làm việc' | 'Giải trí';

export interface LandmarkItem {
  id: string;
  order: number;
  name: string;
  category: LandmarkCategory;
  description: string;
  mapX: number; // percentage 0-100
  mapY: number; // percentage 0-100
}

export type GalleryCategory = 'Phòng' | 'Khách hàng' | 'Hoạt động';

export interface GalleryItem {
  id: string;
  mediaId: string;
  galleryMediaIds?: string[];
  caption: string;
  locationTag: string;
  category?: GalleryCategory;
}

export interface TestimonialItem {
  id: string;
  guestName: string;
  guestRole: string;
  stayContext: string;
  quote: string;
  stayDate: string;
}

export interface NewsArticle {
  id: string;
  slug?: string;
  slugCustom?: boolean;
  title: string;
  category: string;
  publishedAt: string;
  readTime: string;
  excerpt: string;
  content: string;
  mediaId: string;
  featured?: boolean;
  seo?: Partial<PageSeoConfig>;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed';

export interface BookingInquiry {
  id: string;
  guestName: string;
  email: string;
  phone: string;
  roomId: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  notes: string;
  status: BookingStatus;
  createdAt: string;
}

export type SectionKey = 'about' | 'rooms' | 'services' | 'location' | 'quote' | 'gallery';

export interface SectionConfig {
  key: SectionKey;
  label: string;
  visible: boolean;
}

export type ThemePresetId = 'indochine_gold' | 'emerald_heritage' | 'obsidian_stone';
export type LanguageCode = 'VI' | 'EN' | 'ZH';
export type SitePageId = 'home' | 'rooms' | 'gallery' | 'news' | 'about';

export interface HeroContent {
  kicker: string;
  mobileKicker: string;
  headline: string;
  mobileHeadline: string;
  subheadline: string;
  ctaLabel: string;
  mediaId: string;
}

export interface KeyFact {
  id: string;
  value: string;
  label: string;
}

export interface AboutContent {
  eyebrow: string;
  title: string;
  lead: string;
  ctaLabel: string;
  badgeValue: string;
  badgeLabel: string;
  mediaId: string;
  secondaryMediaId: string;
}

export interface QuoteBannerContent {
  englishTitle: string;
  vietnameseSubtitle: string;
  mediaId: string;
}

export interface AboutPhotoStripItem {
  id: string;
  label: string;
  mediaId: string;
}

export type DifferentiatorIconKey =
  | 'location'
  | 'room'
  | 'dining'
  | 'conference'
  | 'waves'
  | 'star'
  | 'award'
  | 'sparkles'
  | 'coffee'
  | 'wifi'
  | 'clock'
  | 'shield'
  | 'heart'
  | 'compass'
  | 'building'
  | 'users';

export interface AboutDifferentiator {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  iconKey: DifferentiatorIconKey;
  customIconMediaId?: string;
}

export interface HotelBranch {
  id: string;
  order: number;
  name: string;
  address: string;
  zaloUrl: string;
  mapUrl: string;
}

export interface AboutPageContent {
  heroEyebrow: string;
  heroTitle: string;
  heroMediaId: string;
  orientationEyebrow: string;
  orientationTitle: string;
  visionTitle: string;
  visionText: string;
  visionCircleLabel: string;
  missionTitle: string;
  missionText: string;
  missionCircleLabel: string;
  photoStrip: AboutPhotoStripItem[];
  differentiatorEyebrow: string;
  differentiatorTitle: string;
  differentiators: AboutDifferentiator[];
  branchesEyebrow: string;
  branchesTitle: string;
  branchesSideMediaId: string;
  branches: HotelBranch[];
  bookingEyebrow: string;
  bookingTitle: string;
  bookingCtaLabel?: string;
  bookingHotlinePrefix?: string;
  bookingMediaId: string;
  bookingOverlayColor?: string;
  bookingOverlayOpacity?: number;
}

export interface ContactInfo {
  sectionTitle: string;
  addressShort: string;
  address: string;
  phone: string;
  email: string;
  facebookUrl: string;
  zaloUrl: string;
}

export interface SiteLanguage {
  code: string;
  label: string;
  name: string;
}

export type BackgroundMode = 'inherit' | 'solid' | 'gradient' | 'image';
export type BackgroundRepeat = 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
export type BackgroundSize = 'cover' | 'contain' | 'auto';
export type BackgroundPosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top left'
  | 'top right'
  | 'bottom left'
  | 'bottom right';

export type GradientType = 'linear' | 'radial' | 'conic';

export interface GradientStop {
  id: string;
  color: string;
  position: number; // 0..100
  opacity?: number; // 0..100
}

export interface BackgroundStyleConfig {
  mode: BackgroundMode;
  color?: string;
  gradientType?: GradientType;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  gradientStops?: GradientStop[];
  imageMediaId?: string;
  imageUrl?: string;
  imageRepeat?: BackgroundRepeat;
  imageSize?: BackgroundSize;
  imagePosition?: BackgroundPosition;
  imageOverlayColor?: string;
  imageOverlayOpacity?: number;
}

export type BackgroundZoneKey =
  | 'header'
  | 'heroKeyFacts'
  | 'homeAbout'
  | 'homeAboutBadge'
  | 'homeRooms'
  | 'homeServices'
  | 'homeLocation'
  | 'homeGallery'
  | 'roomsCatalog'
  | 'roomDetailOverview'
  | 'roomDetailHighlights'
  | 'roomDetailAmenities'
  | 'roomDetailOthers'
  | 'roomDetailCta'
  | 'galleryPage'
  | 'newsList'
  | 'newsTestimonials'
  | 'aboutVision'
  | 'aboutDiff'
  | 'aboutBranches'
  | 'aboutBooking'
  | 'footer';

export interface PageSeoConfig {
  title: string;
  description: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImageMediaId?: string;
  ogImageUrl?: string;
}

export type PaginationMode = 'none' | 'pagination' | 'load_more';
export type PaginationListKey = 'rooms' | 'gallery' | 'news' | 'testimonials';

export interface PaginationListConfig {
  mode: PaginationMode;
  perPage: number;
  prevText?: string;
  nextText?: string;
  loadMoreText?: string;
  collapseText?: string;
  buttonBgColor?: string;
  buttonTextColor?: string;
  buttonBorderColor?: string;
  activeBgColor?: string;
  activeTextColor?: string;
}

export interface PaginationSettings {
  prevText: string;
  nextText: string;
  loadMoreText: string;
  collapseText: string;
  summaryTemplate: string;
  showSummary: boolean;
  buttonBgColor?: string;
  buttonTextColor?: string;
  buttonBorderColor?: string;
  activeBgColor?: string;
  activeTextColor?: string;
  lists: Partial<Record<PaginationListKey, PaginationListConfig>>;
}

export interface SiteSettings {
  brandName: string;
  brandSub: string;
  themePreset: ThemePresetId;
  customPrimaryColor?: string;
  customSurfaceLight?: string;
  customSurfaceAlt?: string;
  backgrounds?: Partial<Record<BackgroundZoneKey, BackgroundStyleConfig>>;
  pageSeo?: Partial<Record<SitePageId, PageSeoConfig>>;
  pagination?: PaginationSettings;
  copyrightText: string;
  languages: SiteLanguage[];
  allowSearchIndexing: boolean;
}

export interface HotelCMSState {
  settings: SiteSettings;
  hero: HeroContent;
  keyFacts: KeyFact[];
  about: AboutContent;
  aboutPage: AboutPageContent;
  rooms: RoomItem[];
  services: ServiceItem[];
  landmarks: LandmarkItem[];
  quoteBanner: QuoteBannerContent;
  gallery: GalleryItem[];
  testimonials: TestimonialItem[];
  newsArticles: NewsArticle[];
  contact: ContactInfo;
  sections: SectionConfig[];
  mediaLibrary: MediaItem[];
  bookings: BookingInquiry[];
  updatedAt: string;
}

export type InlineEditTarget =
  | { type: 'hero' }
  | { type: 'about' }
  | { type: 'about_page_hero' }
  | { type: 'about_page_vision' }
  | { type: 'about_page_diff' }
  | { type: 'about_page_branches' }
  | { type: 'about_page_booking' }
  | { type: 'room'; roomId: string }
  | { type: 'service'; serviceId: string }
  | { type: 'location' }
  | { type: 'quote' }
  | { type: 'contact' };

export interface AdminProfile {
  fullName: string;
  roleTitle: string;
  email: string;
  phone: string;
  avatarUrl: string;
  bio: string;
  updatedAt: string;
}

export type MailerType = 'gmail_oauth' | 'smtp';

export interface SmtpSettingsPublic {
  enabled: boolean;
  mailerType: MailerType;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  hasPassword: boolean;
  usesEnvFallback: boolean;
  gmailClientId: string;
  hasGmailClientSecret: boolean;
  gmailUsesEnvFallback: boolean;
  gmailConnected: boolean;
  gmailConnectedEmail: string;
  gmailConnectedAt: string;
  gmailRedirectUri?: string;
  fromName: string;
  fromEmail: string;
  notifyOnBooking: boolean;
  notifyEmails: string;
  bookingSubjectPrefix: string;
  sendGuestConfirmation: boolean;
  updatedAt: string;
}

export interface SmtpSettingsUpdatePayload {
  enabled?: boolean;
  mailerType?: MailerType;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  password?: string;
  clearPassword?: boolean;
  gmailClientId?: string;
  gmailClientSecret?: string;
  clearGmailClientSecret?: boolean;
  disconnectGmail?: boolean;
  fromName?: string;
  fromEmail?: string;
  notifyOnBooking?: boolean;
  notifyEmails?: string;
  bookingSubjectPrefix?: string;
  sendGuestConfirmation?: boolean;
}


