import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { DEFAULT_CMS_DATA } from '../src/data/defaultCmsData.ts';
import type {
  AdminProfile,
  BookingInquiry,
  BookingStatus,
  HotelCMSState,
  MailerType,
  SmtpSettingsPublic,
  SmtpSettingsUpdatePayload,
} from '../src/types/cms.ts';
import { normalizeNewsArticles } from '../src/utils/slug.ts';

export interface SmtpConfigStored {
  enabled: boolean;
  mailerType: MailerType;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  gmailClientId: string;
  gmailClientSecret: string;
  gmailRefreshToken: string;
  gmailConnectedEmail: string;
  gmailConnectedAt: string;
  fromName: string;
  fromEmail: string;
  notifyOnBooking: boolean;
  notifyEmails: string;
  bookingSubjectPrefix: string;
  sendGuestConfirmation: boolean;
  updatedAt: string;
}

interface LocalDbFile {
  cms: HotelCMSState;
  bookings: BookingInquiry[];
  adminPasscodeHash: string | null;
  adminPasscodeUpdatedAt?: string | null;
  adminProfile?: AdminProfile;
  smtpConfig?: SmtpConfigStored;
}

const DEFAULT_SMTP_CONFIG: SmtpConfigStored = {
  enabled: false,
  mailerType: 'gmail_oauth',
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  user: '',
  password: '',
  gmailClientId: '',
  gmailClientSecret: '',
  gmailRefreshToken: '',
  gmailConnectedEmail: '',
  gmailConnectedAt: '',
  fromName: 'Bảo Hân Hotel Hạ Long',
  fromEmail: '',
  notifyOnBooking: true,
  notifyEmails: '',
  bookingSubjectPrefix: '[Bảo Hân Hotel] Yêu cầu đặt phòng mới',
  sendGuestConfirmation: false,
  updatedAt: new Date().toISOString(),
};

const DEFAULT_ADMIN_PROFILE: AdminProfile = {
  fullName: 'Quản trị viên Bảo Hân',
  roleTitle: 'Quản lý Hệ thống Khách sạn',
  email: 'admin@baohanhotel.vn',
  phone: '0971 234 567',
  avatarUrl: '',
  bio: 'Quản lý nội dung, hình ảnh phòng nghỉ và tiếp nhận yêu cầu đặt phòng trực tuyến tại Bảo Hân Hotel Hạ Long.',
  updatedAt: new Date().toISOString(),
};

function createDefaultPasscodeHash(): string {
  const initialPasscode = process.env.ADMIN_PASSCODE?.trim() || 'abcd@1234';
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(initialPasscode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function sanitizeAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

function normalizeAdminProfile(raw: Partial<AdminProfile> | null | undefined): AdminProfile {
  return {
    fullName:
      typeof raw?.fullName === 'string' && raw.fullName.trim()
        ? raw.fullName.trim().slice(0, 120)
        : DEFAULT_ADMIN_PROFILE.fullName,
    roleTitle:
      typeof raw?.roleTitle === 'string' && raw.roleTitle.trim()
        ? raw.roleTitle.trim().slice(0, 120)
        : DEFAULT_ADMIN_PROFILE.roleTitle,
    email: typeof raw?.email === 'string' ? raw.email.trim().slice(0, 200) : DEFAULT_ADMIN_PROFILE.email,
    phone: typeof raw?.phone === 'string' ? raw.phone.trim().slice(0, 50) : DEFAULT_ADMIN_PROFILE.phone,
    avatarUrl: sanitizeAvatarUrl(raw?.avatarUrl),
    bio: typeof raw?.bio === 'string' ? raw.bio.trim().slice(0, 500) : DEFAULT_ADMIN_PROFILE.bio,
    updatedAt:
      typeof raw?.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt
        : DEFAULT_ADMIN_PROFILE.updatedAt,
  };
}

function normalizeSmtpConfig(raw: Partial<SmtpConfigStored> | null | undefined): SmtpConfigStored {
  const portNum = Number(raw?.port);
  const safePort =
    Number.isInteger(portNum) && portNum >= 1 && portNum <= 65535
      ? portNum
      : DEFAULT_SMTP_CONFIG.port;
  const inferredMailerType: MailerType =
    raw?.mailerType === 'smtp' || raw?.mailerType === 'gmail_oauth'
      ? raw.mailerType
      : raw?.user || raw?.password
        ? 'smtp'
        : DEFAULT_SMTP_CONFIG.mailerType;
  return {
    enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : DEFAULT_SMTP_CONFIG.enabled,
    mailerType: inferredMailerType,
    host:
      typeof raw?.host === 'string' && raw.host.trim()
        ? raw.host.trim().slice(0, 253)
        : DEFAULT_SMTP_CONFIG.host,
    port: safePort,
    secure: typeof raw?.secure === 'boolean' ? raw.secure : safePort === 465,
    user: typeof raw?.user === 'string' ? raw.user.trim().slice(0, 200) : '',
    password: typeof raw?.password === 'string' ? raw.password.slice(0, 500) : '',
    gmailClientId:
      typeof raw?.gmailClientId === 'string' ? raw.gmailClientId.trim().slice(0, 300) : '',
    gmailClientSecret:
      typeof raw?.gmailClientSecret === 'string' ? raw.gmailClientSecret.trim().slice(0, 300) : '',
    gmailRefreshToken:
      typeof raw?.gmailRefreshToken === 'string' ? raw.gmailRefreshToken.trim().slice(0, 2000) : '',
    gmailConnectedEmail:
      typeof raw?.gmailConnectedEmail === 'string'
        ? raw.gmailConnectedEmail.trim().slice(0, 200)
        : '',
    gmailConnectedAt:
      typeof raw?.gmailConnectedAt === 'string' ? raw.gmailConnectedAt.trim().slice(0, 64) : '',
    fromName:
      typeof raw?.fromName === 'string' && raw.fromName.trim()
        ? raw.fromName.trim().slice(0, 120)
        : DEFAULT_SMTP_CONFIG.fromName,
    fromEmail: typeof raw?.fromEmail === 'string' ? raw.fromEmail.trim().slice(0, 200) : '',
    notifyOnBooking:
      typeof raw?.notifyOnBooking === 'boolean'
        ? raw.notifyOnBooking
        : DEFAULT_SMTP_CONFIG.notifyOnBooking,
    notifyEmails: typeof raw?.notifyEmails === 'string' ? raw.notifyEmails.trim().slice(0, 1000) : '',
    bookingSubjectPrefix:
      typeof raw?.bookingSubjectPrefix === 'string' && raw.bookingSubjectPrefix.trim()
        ? raw.bookingSubjectPrefix.trim().slice(0, 160)
        : DEFAULT_SMTP_CONFIG.bookingSubjectPrefix,
    sendGuestConfirmation:
      typeof raw?.sendGuestConfirmation === 'boolean'
        ? raw.sendGuestConfirmation
        : DEFAULT_SMTP_CONFIG.sendGuestConfirmation,
    updatedAt:
      typeof raw?.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt
        : DEFAULT_SMTP_CONFIG.updatedAt,
  };
}

export function toPublicSmtpSettings(
  stored: SmtpConfigStored,
  gmailRedirectUri?: string
): SmtpSettingsPublic {
  const envUser = process.env.SMTP_USER?.trim() || '';
  const envPass = process.env.SMTP_PASS?.trim() || '';
  const usesEnvFallback = Boolean(!stored.password && envPass);
  const envGmailClientId = process.env.GMAIL_OAUTH_CLIENT_ID?.trim() || '';
  const envGmailClientSecret = process.env.GMAIL_OAUTH_CLIENT_SECRET?.trim() || '';
  const gmailUsesEnvFallback = Boolean(!stored.gmailClientSecret && envGmailClientSecret);

  return {
    enabled: stored.enabled,
    mailerType: stored.mailerType,
    host: stored.host || process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
    port: stored.port || Number(process.env.SMTP_PORT) || 465,
    secure: stored.secure,
    user: stored.user || envUser,
    hasPassword: Boolean(stored.password || envPass),
    usesEnvFallback,
    gmailClientId: stored.gmailClientId || envGmailClientId,
    hasGmailClientSecret: Boolean(stored.gmailClientSecret || envGmailClientSecret),
    gmailUsesEnvFallback,
    gmailConnected: Boolean(stored.gmailRefreshToken),
    gmailConnectedEmail: stored.gmailConnectedEmail,
    gmailConnectedAt: stored.gmailConnectedAt,
    gmailRedirectUri,
    fromName: stored.fromName,
    fromEmail: stored.fromEmail || process.env.SMTP_FROM_EMAIL?.trim() || '',
    notifyOnBooking: stored.notifyOnBooking,
    notifyEmails: stored.notifyEmails || process.env.SMTP_NOTIFY_EMAILS?.trim() || '',
    bookingSubjectPrefix: stored.bookingSubjectPrefix,
    sendGuestConfirmation: stored.sendGuestConfirmation,
    updatedAt: stored.updatedAt,
  };
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const LOCAL_DB_FILE = path.join(DATA_DIR, 'baohan-cms-db.json');

let pool: mysql.Pool | null = null;
let initialized = false;
let initPromise: Promise<void> | null = null;

function isMySqlConfigured(): boolean {
  return Boolean(
    process.env.DB_HOST?.trim() &&
      process.env.DB_NAME?.trim() &&
      process.env.DB_USER?.trim()
  );
}

function getPool(): mysql.Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST?.trim(),
      port: Number(process.env.DB_PORT) || 3306,
      database: process.env.DB_NAME?.trim(),
      user: process.env.DB_USER?.trim(),
      password: process.env.DB_PASSWORD ?? '',
      waitForConnections: true,
      connectionLimit: 10,
      charset: 'utf8mb4',
    });
  }
  return pool;
}

export function normalizeCmsState(raw: Partial<HotelCMSState> | null | undefined): HotelCMSState {
  if (!raw || typeof raw !== 'object' || !raw.hero || !Array.isArray(raw.rooms)) {
    return { ...DEFAULT_CMS_DATA, bookings: [] };
  }
  const parsedAboutPage = raw.aboutPage;
  return {
    ...DEFAULT_CMS_DATA,
    ...raw,
    settings: {
      ...DEFAULT_CMS_DATA.settings,
      ...(raw.settings ?? {}),
      backgrounds:
        raw.settings &&
        raw.settings.backgrounds &&
        typeof raw.settings.backgrounds === 'object'
          ? raw.settings.backgrounds
          : {},
      pageSeo:
        raw.settings &&
        raw.settings.pageSeo &&
        typeof raw.settings.pageSeo === 'object'
          ? raw.settings.pageSeo
          : {},
      pagination:
        raw.settings &&
        raw.settings.pagination &&
        typeof raw.settings.pagination === 'object'
          ? raw.settings.pagination
          : undefined,
      languages:
        raw.settings &&
        Array.isArray(raw.settings.languages) &&
        raw.settings.languages.length > 0
          ? raw.settings.languages
          : DEFAULT_CMS_DATA.settings.languages,
      allowSearchIndexing:
        typeof raw.settings?.allowSearchIndexing === 'boolean'
          ? raw.settings.allowSearchIndexing
          : DEFAULT_CMS_DATA.settings.allowSearchIndexing,
    },
    hero: { ...DEFAULT_CMS_DATA.hero, ...(raw.hero ?? {}) },
    about: { ...DEFAULT_CMS_DATA.about, ...(raw.about ?? {}) },
    aboutPage: {
      ...DEFAULT_CMS_DATA.aboutPage,
      ...(parsedAboutPage ?? {}),
      photoStrip:
        parsedAboutPage &&
        Array.isArray(parsedAboutPage.photoStrip) &&
        parsedAboutPage.photoStrip.length > 0
          ? parsedAboutPage.photoStrip
          : DEFAULT_CMS_DATA.aboutPage.photoStrip,
      differentiators:
        parsedAboutPage &&
        Array.isArray(parsedAboutPage.differentiators) &&
        parsedAboutPage.differentiators.length > 0
          ? parsedAboutPage.differentiators
          : DEFAULT_CMS_DATA.aboutPage.differentiators,
      branches:
        parsedAboutPage &&
        Array.isArray(parsedAboutPage.branches) &&
        parsedAboutPage.branches.length > 0
          ? parsedAboutPage.branches
          : DEFAULT_CMS_DATA.aboutPage.branches,
    },
    quoteBanner: { ...DEFAULT_CMS_DATA.quoteBanner, ...(raw.quoteBanner ?? {}) },
    contact: { ...DEFAULT_CMS_DATA.contact, ...(raw.contact ?? {}) },
    keyFacts:
      Array.isArray(raw.keyFacts) && raw.keyFacts.length > 0
        ? raw.keyFacts
        : DEFAULT_CMS_DATA.keyFacts,
    rooms:
      Array.isArray(raw.rooms) && raw.rooms.length > 0
        ? raw.rooms.map((r) => {
            const defRoom = DEFAULT_CMS_DATA.rooms.find((dr) => dr.id === r.id);
            return {
              ...r,
              smokingPolicy: r.smokingPolicy || defRoom?.smokingPolicy || 'Không hút thuốc',
              bathroomDesc:
                r.bathroomDesc ||
                defRoom?.bathroomDesc ||
                'Vòi sen đứng, bồn rửa mặt & máy sấy',
              galleryMediaIds:
                Array.isArray(r.galleryMediaIds) && r.galleryMediaIds.length > 0
                  ? r.galleryMediaIds
                  : defRoom?.galleryMediaIds || [r.coverMediaId],
              showOnHome:
                typeof r.showOnHome === 'boolean'
                  ? r.showOnHome
                  : (defRoom?.showOnHome ?? true),
            };
          })
        : DEFAULT_CMS_DATA.rooms,
    services:
      Array.isArray(raw.services) && raw.services.length > 0
        ? raw.services
        : DEFAULT_CMS_DATA.services,
    gallery:
      Array.isArray(raw.gallery) && raw.gallery.length > 0
        ? raw.gallery.map((g) => {
            const defGal = DEFAULT_CMS_DATA.gallery.find((dg) => dg.id === g.id);
            return {
              ...g,
              category: g.category || defGal?.category || 'Hoạt động',
              galleryMediaIds:
                Array.isArray(g.galleryMediaIds) && g.galleryMediaIds.length > 0
                  ? g.galleryMediaIds
                  : defGal?.galleryMediaIds || [g.mediaId],
            };
          })
        : DEFAULT_CMS_DATA.gallery,
    testimonials:
      Array.isArray(raw.testimonials) && raw.testimonials.length > 0
        ? raw.testimonials
        : DEFAULT_CMS_DATA.testimonials,
    newsArticles: normalizeNewsArticles(
      Array.isArray(raw.newsArticles) && raw.newsArticles.length > 0
        ? raw.newsArticles
        : DEFAULT_CMS_DATA.newsArticles
    ),
    landmarks:
      Array.isArray(raw.landmarks) && raw.landmarks.length > 0
        ? raw.landmarks
        : DEFAULT_CMS_DATA.landmarks,
    mediaLibrary:
      Array.isArray(raw.mediaLibrary) && raw.mediaLibrary.length > 0
        ? raw.mediaLibrary
        : DEFAULT_CMS_DATA.mediaLibrary,
    sections:
      Array.isArray(raw.sections) && raw.sections.length > 0
        ? raw.sections
        : DEFAULT_CMS_DATA.sections,
    bookings: [],
  };
}

async function readLocalDb(): Promise<LocalDbFile> {
  try {
    const text = await fs.readFile(LOCAL_DB_FILE, 'utf8');
    const parsed = JSON.parse(text) as Partial<LocalDbFile>;
    let needsSave = false;
    let passcodeHash =
      typeof parsed.adminPasscodeHash === 'string' && parsed.adminPasscodeHash
        ? parsed.adminPasscodeHash
        : null;
    let passcodeUpdatedAt =
      typeof parsed.adminPasscodeUpdatedAt === 'string' ? parsed.adminPasscodeUpdatedAt : null;

    if (!passcodeHash) {
      passcodeHash = createDefaultPasscodeHash();
      passcodeUpdatedAt = new Date().toISOString();
      needsSave = true;
    }

    const adminProfile = parsed.adminProfile
      ? normalizeAdminProfile(parsed.adminProfile)
      : { ...DEFAULT_ADMIN_PROFILE, updatedAt: new Date().toISOString() };
    if (!parsed.adminProfile) {
      needsSave = true;
    }

    const smtpConfig = normalizeSmtpConfig(parsed.smtpConfig);

    const db: LocalDbFile = {
      cms: normalizeCmsState(parsed.cms),
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : DEFAULT_CMS_DATA.bookings,
      adminPasscodeHash: passcodeHash,
      adminPasscodeUpdatedAt: passcodeUpdatedAt,
      adminProfile,
      smtpConfig,
    };
    if (needsSave) {
      await writeLocalDb(db);
    }
    return db;
  } catch {
    const now = new Date().toISOString();
    const initial: LocalDbFile = {
      cms: { ...DEFAULT_CMS_DATA, bookings: [] },
      bookings: [...DEFAULT_CMS_DATA.bookings],
      adminPasscodeHash: createDefaultPasscodeHash(),
      adminPasscodeUpdatedAt: now,
      adminProfile: { ...DEFAULT_ADMIN_PROFILE, updatedAt: now },
      smtpConfig: { ...DEFAULT_SMTP_CONFIG, updatedAt: now },
    };
    await writeLocalDb(initial);
    return initial;
  }
}

async function writeLocalDb(data: LocalDbFile): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${LOCAL_DB_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpFile, LOCAL_DB_FILE);
}

async function ensureReady(): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!isMySqlConfigured()) {
      await readLocalDb();
      initialized = true;
      return;
    }

    const db = getPool();
    await db.query(`
      CREATE TABLE IF NOT EXISTS hotel_cms_documents (
        doc_key VARCHAR(64) NOT NULL,
        payload LONGTEXT NOT NULL,
        updated_at VARCHAR(64) NOT NULL,
        PRIMARY KEY (doc_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS hotel_bookings (
        id VARCHAR(64) NOT NULL,
        guest_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(64) NOT NULL,
        room_id VARCHAR(64) NOT NULL,
        room_name VARCHAR(255) NOT NULL,
        check_in VARCHAR(32) NOT NULL,
        check_out VARCHAR(32) NOT NULL,
        guests INT NOT NULL DEFAULT 2,
        notes TEXT NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'pending',
        created_at VARCHAR(64) NOT NULL,
        PRIMARY KEY (id),
        KEY idx_hotel_bookings_created_at (created_at),
        KEY idx_hotel_bookings_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS hotel_admin_auth (
        id VARCHAR(32) NOT NULL,
        passcode_hash VARCHAR(255) NOT NULL,
        updated_at VARCHAR(64) NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS hotel_admin_profile (
        id VARCHAR(32) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        role_title VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(64) NOT NULL,
        avatar_url MEDIUMTEXT NOT NULL,
        bio TEXT NOT NULL,
        updated_at VARCHAR(64) NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS hotel_smtp_config (
        id VARCHAR(32) NOT NULL,
        payload LONGTEXT NOT NULL,
        updated_at VARCHAR(64) NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const seedNow = new Date().toISOString();
    await db.execute(
      'INSERT IGNORE INTO hotel_admin_auth (id, passcode_hash, updated_at) VALUES (?, ?, ?)',
      ['admin', createDefaultPasscodeHash(), seedNow]
    );

    await db.execute(
      `INSERT IGNORE INTO hotel_admin_profile
        (id, full_name, role_title, email, phone, avatar_url, bio, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'admin',
        DEFAULT_ADMIN_PROFILE.fullName,
        DEFAULT_ADMIN_PROFILE.roleTitle,
        DEFAULT_ADMIN_PROFILE.email,
        DEFAULT_ADMIN_PROFILE.phone,
        DEFAULT_ADMIN_PROFILE.avatarUrl,
        DEFAULT_ADMIN_PROFILE.bio,
        seedNow,
      ]
    );

    const [docRows] = await db.query<mysql.RowDataPacket[]>(
      'SELECT doc_key FROM hotel_cms_documents WHERE doc_key = ? LIMIT 1',
      ['main']
    );
    if (docRows.length === 0) {
      const seeded = { ...DEFAULT_CMS_DATA, bookings: [] };
      await db.execute(
        'INSERT INTO hotel_cms_documents (doc_key, payload, updated_at) VALUES (?, ?, ?)',
        ['main', JSON.stringify(seeded), seeded.updatedAt]
      );
    }

    const [bookingCountRows] = await db.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM hotel_bookings'
    );
    const count = Number(bookingCountRows[0]?.cnt ?? 0);
    if (count === 0 && DEFAULT_CMS_DATA.bookings.length > 0) {
      for (const bk of DEFAULT_CMS_DATA.bookings) {
        await db.execute(
          `INSERT INTO hotel_bookings
            (id, guest_name, email, phone, room_id, room_name, check_in, check_out, guests, notes, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            bk.id,
            bk.guestName,
            bk.email,
            bk.phone,
            bk.roomId,
            bk.roomName,
            bk.checkIn,
            bk.checkOut,
            bk.guests,
            bk.notes,
            bk.status,
            bk.createdAt,
          ]
        );
      }
    }

    initialized = true;
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function getPublicCms(): Promise<HotelCMSState> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    return { ...db.cms, bookings: [] };
  }

  const db = getPool();
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT payload FROM hotel_cms_documents WHERE doc_key = ? LIMIT 1',
    ['main']
  );
  if (rows.length === 0) {
    return { ...DEFAULT_CMS_DATA, bookings: [] };
  }
  const parsed = JSON.parse(String(rows[0].payload)) as Partial<HotelCMSState>;
  return normalizeCmsState(parsed);
}

export async function saveCmsDocument(input: Partial<HotelCMSState>): Promise<HotelCMSState> {
  await ensureReady();
  const clean = normalizeCmsState({
    ...input,
    updatedAt: new Date().toISOString(),
  });
  clean.updatedAt = new Date().toISOString();
  clean.bookings = [];

  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    db.cms = clean;
    await writeLocalDb(db);
    return clean;
  }

  const db = getPool();
  await db.execute(
    `INSERT INTO hotel_cms_documents (doc_key, payload, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = VALUES(updated_at)`,
    ['main', JSON.stringify(clean), clean.updatedAt]
  );
  return clean;
}

export async function resetCmsDocument(): Promise<HotelCMSState> {
  const clean: HotelCMSState = {
    ...DEFAULT_CMS_DATA,
    bookings: [],
    updatedAt: new Date().toISOString(),
  };
  return saveCmsDocument(clean);
}

export async function listBookings(): Promise<BookingInquiry[]> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    return db.bookings;
  }

  const db = getPool();
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    `SELECT id, guest_name, email, phone, room_id, room_name, check_in, check_out, guests, notes, status, created_at
     FROM hotel_bookings
     ORDER BY created_at DESC`
  );
  return rows.map((row) => ({
    id: String(row.id),
    guestName: String(row.guest_name),
    email: String(row.email),
    phone: String(row.phone),
    roomId: String(row.room_id),
    roomName: String(row.room_name),
    checkIn: String(row.check_in),
    checkOut: String(row.check_out),
    guests: Number(row.guests),
    notes: String(row.notes ?? ''),
    status: String(row.status) as BookingStatus,
    createdAt: String(row.created_at),
  }));
}

export async function createBooking(
  payload: Omit<BookingInquiry, 'id' | 'status' | 'createdAt'>
): Promise<BookingInquiry> {
  await ensureReady();
  const newBooking: BookingInquiry = {
    ...payload,
    id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    db.bookings = [newBooking, ...db.bookings];
    await writeLocalDb(db);
    return newBooking;
  }

  const db = getPool();
  await db.execute(
    `INSERT INTO hotel_bookings
      (id, guest_name, email, phone, room_id, room_name, check_in, check_out, guests, notes, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newBooking.id,
      newBooking.guestName,
      newBooking.email,
      newBooking.phone,
      newBooking.roomId,
      newBooking.roomName,
      newBooking.checkIn,
      newBooking.checkOut,
      newBooking.guests,
      newBooking.notes,
      newBooking.status,
      newBooking.createdAt,
    ]
  );
  return newBooking;
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus
): Promise<boolean> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    let updated = false;
    db.bookings = db.bookings.map((b) => {
      if (b.id === id) {
        updated = true;
        return { ...b, status };
      }
      return b;
    });
    if (updated) await writeLocalDb(db);
    return updated;
  }

  const db = getPool();
  const [result] = await db.execute<mysql.ResultSetHeader>(
    'UPDATE hotel_bookings SET status = ? WHERE id = ?',
    [status, id]
  );
  return result.affectedRows > 0;
}

export async function deleteBooking(id: string): Promise<boolean> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    const before = db.bookings.length;
    db.bookings = db.bookings.filter((b) => b.id !== id);
    if (db.bookings.length === before) return false;
    await writeLocalDb(db);
    return true;
  }

  const db = getPool();
  const [result] = await db.execute<mysql.ResultSetHeader>(
    'DELETE FROM hotel_bookings WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
}

export async function getAdminPasscodeHash(): Promise<string | null> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    return db.adminPasscodeHash;
  }

  const db = getPool();
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT passcode_hash FROM hotel_admin_auth WHERE id = ? LIMIT 1',
    ['admin']
  );
  if (rows.length === 0) return null;
  return String(rows[0].passcode_hash);
}

export async function getAdminPasscodeUpdatedAt(): Promise<string | null> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    return db.adminPasscodeUpdatedAt || null;
  }

  const db = getPool();
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT updated_at FROM hotel_admin_auth WHERE id = ? LIMIT 1',
    ['admin']
  );
  if (rows.length === 0) return null;
  return String(rows[0].updated_at);
}

export async function saveAdminPasscodeHashOnce(passcodeHash: string): Promise<boolean> {
  await ensureReady();
  const now = new Date().toISOString();

  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    if (db.adminPasscodeHash) return false;
    db.adminPasscodeHash = passcodeHash;
    db.adminPasscodeUpdatedAt = now;
    await writeLocalDb(db);
    return true;
  }

  const db = getPool();
  const [result] = await db.execute<mysql.ResultSetHeader>(
    'INSERT IGNORE INTO hotel_admin_auth (id, passcode_hash, updated_at) VALUES (?, ?, ?)',
    ['admin', passcodeHash, now]
  );
  return result.affectedRows > 0;
}

export async function updateAdminPasscodeHash(passcodeHash: string): Promise<string> {
  await ensureReady();
  const now = new Date().toISOString();

  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    db.adminPasscodeHash = passcodeHash;
    db.adminPasscodeUpdatedAt = now;
    await writeLocalDb(db);
    return now;
  }

  const db = getPool();
  await db.execute(
    `INSERT INTO hotel_admin_auth (id, passcode_hash, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE passcode_hash = VALUES(passcode_hash), updated_at = VALUES(updated_at)`,
    ['admin', passcodeHash, now]
  );
  return now;
}

export async function getAdminProfile(): Promise<AdminProfile> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    return normalizeAdminProfile(db.adminProfile);
  }

  const db = getPool();
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    `SELECT full_name, role_title, email, phone, avatar_url, bio, updated_at
     FROM hotel_admin_profile WHERE id = ? LIMIT 1`,
    ['admin']
  );
  if (rows.length === 0) {
    return { ...DEFAULT_ADMIN_PROFILE };
  }
  const row = rows[0];
  return normalizeAdminProfile({
    fullName: String(row.full_name ?? ''),
    roleTitle: String(row.role_title ?? ''),
    email: String(row.email ?? ''),
    phone: String(row.phone ?? ''),
    avatarUrl: String(row.avatar_url ?? ''),
    bio: String(row.bio ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  });
}

export async function saveAdminProfile(input: Partial<AdminProfile>): Promise<AdminProfile> {
  await ensureReady();
  const existing = await getAdminProfile();
  const now = new Date().toISOString();
  const next = normalizeAdminProfile({
    ...existing,
    ...input,
    updatedAt: now,
  });
  next.updatedAt = now;

  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    db.adminProfile = next;
    await writeLocalDb(db);
    return next;
  }

  const db = getPool();
  await db.execute(
    `INSERT INTO hotel_admin_profile
      (id, full_name, role_title, email, phone, avatar_url, bio, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      full_name = VALUES(full_name),
      role_title = VALUES(role_title),
      email = VALUES(email),
      phone = VALUES(phone),
      avatar_url = VALUES(avatar_url),
      bio = VALUES(bio),
      updated_at = VALUES(updated_at)`,
    [
      'admin',
      next.fullName,
      next.roleTitle,
      next.email,
      next.phone,
      next.avatarUrl,
      next.bio,
      next.updatedAt,
    ]
  );
  return next;
}

export async function getSmtpConfig(): Promise<SmtpConfigStored> {
  await ensureReady();
  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    return normalizeSmtpConfig(db.smtpConfig);
  }

  const db = getPool();
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT payload FROM hotel_smtp_config WHERE id = ? LIMIT 1',
    ['default']
  );
  if (rows.length === 0) {
    return { ...DEFAULT_SMTP_CONFIG };
  }
  try {
    const parsed = JSON.parse(String(rows[0].payload)) as Partial<SmtpConfigStored>;
    return normalizeSmtpConfig(parsed);
  } catch {
    return { ...DEFAULT_SMTP_CONFIG };
  }
}

export async function saveSmtpConfig(
  input: SmtpSettingsUpdatePayload
): Promise<SmtpConfigStored> {
  await ensureReady();
  const existing = await getSmtpConfig();
  const now = new Date().toISOString();

  let nextPassword = existing.password;
  if (input.clearPassword) {
    nextPassword = '';
  } else if (typeof input.password === 'string' && input.password.length > 0) {
    nextPassword = input.password;
  }

  let nextGmailSecret = existing.gmailClientSecret;
  if (input.clearGmailClientSecret) {
    nextGmailSecret = '';
  } else if (typeof input.gmailClientSecret === 'string' && input.gmailClientSecret.trim().length > 0) {
    nextGmailSecret = input.gmailClientSecret.trim();
  }

  const nextRefreshToken = input.disconnectGmail ? '' : existing.gmailRefreshToken;
  const nextConnectedEmail = input.disconnectGmail ? '' : existing.gmailConnectedEmail;
  const nextConnectedAt = input.disconnectGmail ? '' : existing.gmailConnectedAt;

  const next = normalizeSmtpConfig({
    ...existing,
    ...input,
    password: nextPassword,
    gmailClientSecret: nextGmailSecret,
    gmailRefreshToken: nextRefreshToken,
    gmailConnectedEmail: nextConnectedEmail,
    gmailConnectedAt: nextConnectedAt,
    updatedAt: now,
  });
  next.updatedAt = now;

  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    db.smtpConfig = next;
    await writeLocalDb(db);
    return next;
  }

  const db = getPool();
  await db.execute(
    `INSERT INTO hotel_smtp_config (id, payload, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = VALUES(updated_at)`,
    ['default', JSON.stringify(next), next.updatedAt]
  );
  return next;
}

export async function saveGmailOAuthConnection(params: {
  refreshToken: string;
  connectedEmail: string;
}): Promise<SmtpConfigStored> {
  await ensureReady();
  const existing = await getSmtpConfig();
  const now = new Date().toISOString();

  const next = normalizeSmtpConfig({
    ...existing,
    enabled: true,
    mailerType: 'gmail_oauth',
    gmailRefreshToken: params.refreshToken || existing.gmailRefreshToken,
    gmailConnectedEmail: params.connectedEmail || existing.gmailConnectedEmail,
    gmailConnectedAt: now,
    fromEmail: existing.fromEmail || params.connectedEmail || existing.gmailConnectedEmail,
    updatedAt: now,
  });
  next.updatedAt = now;

  if (!isMySqlConfigured()) {
    const db = await readLocalDb();
    db.smtpConfig = next;
    await writeLocalDb(db);
    return next;
  }

  const db = getPool();
  await db.execute(
    `INSERT INTO hotel_smtp_config (id, payload, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = VALUES(updated_at)`,
    ['default', JSON.stringify(next), next.updatedAt]
  );
  return next;
}



