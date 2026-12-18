import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createBooking,
  deleteBooking,
  getAdminPasscodeHash,
  getAdminPasscodeUpdatedAt,
  getAdminProfile,
  getPublicCms,
  getSmtpConfig,
  listBookings,
  resetCmsDocument,
  saveAdminPasscodeHashOnce,
  saveAdminProfile,
  saveCmsDocument,
  saveGmailOAuthConnection,
  saveSmtpConfig,
  toPublicSmtpSettings,
  updateAdminPasscodeHash,
  updateBookingStatus,
} from './server/db.ts';
import {
  buildGoogleGmailAuthorizeUrl,
  consumeGmailOAuthState,
  createGmailOAuthState,
  exchangeGoogleCodeForTokens,
  fetchGoogleUserEmail,
  GMAIL_OAUTH_CALLBACK_PATH,
  GMAIL_STATE_COOKIE_NAME,
  parseCookieHeader,
  renderGmailOAuthCallbackHtml,
  resolveGmailRedirectUri,
} from './server/gmailOAuth.ts';
import { handleResponsiveImageRequest } from './server/imageOptimizer.ts';
import {
  formatFriendlySmtpError,
  parseRecipientEmails,
  sendBookingNotificationEmails,
  sendTestSmtpEmail,
  validateSmtpHost,
} from './server/mailer.ts';
import type {
  AdminProfile,
  BookingStatus,
  HotelCMSState,
  SmtpSettingsUpdatePayload,
} from './src/types/cms.ts';
import { buildHotelJsonLd, injectSeoIntoHtml, resolveSeoForPath } from './src/utils/seo.ts';
import { findArticleByParam, getArticleSlug } from './src/utils/slug.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function getEnvPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

function hashPasscodeScrypt(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeScrypt(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function verifyConstantTimeString(input: string, expected: string): boolean {
  const digestA = crypto.createHash('sha256').update(input).digest();
  const digestB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifySessionToken(token: string): boolean {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token || !verifySessionToken(token)) {
    res.status(401).json({ error: 'Phiên quản trị không hợp lệ hoặc đã hết hạn.' });
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  const UPLOADS_DIR = path.resolve(process.cwd(), '.data', 'uploads');
  const ALLOWED_IMAGE_EXT_MIME: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    avif: 'image/avif',
  };

  function detectImageTypeFromBuffer(buf: Buffer): { ext: string; mime: string } | null {
    if (buf.length < 12) return null;
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { ext: 'jpg', mime: 'image/jpeg' };
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return { ext: 'png', mime: 'image/png' };
    }
    // GIF: GIF87a or GIF89a
    const gifHeader = buf.subarray(0, 6).toString('ascii');
    if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
      return { ext: 'gif', mime: 'image/gif' };
    }
    // WebP: RIFF....WEBP
    if (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { ext: 'webp', mime: 'image/webp' };
    }
    // AVIF: ....ftypavif or ....ftypavis
    if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
      const brand = buf.subarray(8, 12).toString('ascii');
      if (brand === 'avif' || brand === 'avis' || brand === 'mif1') {
        return { ext: 'avif', mime: 'image/avif' };
      }
    }
    return null;
  }

  function formatByteSize(bytes: number): string {
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  // Serve uploaded full-quality images safely from .data/uploads/
  app.get('/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '').trim();
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|avif)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    const contentType = ALLOWED_IMAGE_EXT_MIME[ext];
    if (!contentType) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).end();
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // On-demand cached responsive image resizing for srcset (WebP/JPEG/PNG, strictly confined to local /uploads and /assets)
  app.get('/api/img', handleResponsiveImageRequest);

  function sanitizeUploadBaseName(rawHeader: unknown): string {
    if (typeof rawHeader !== 'string' || !rawHeader.trim()) {
      return `media-${Date.now()}`;
    }
    let decoded = rawHeader.trim();
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // Keep raw string if not URI-encoded
    }
    const baseOnly = path.basename(decoded).replace(/\.[^/.]+$/, '');
    const ascii = baseOnly
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '')
      .slice(0, 60);
    return ascii || `media-${Date.now()}`;
  }

  async function writeUniqueUploadFile(
    baseName: string,
    ext: string,
    buffer: Buffer
  ): Promise<string> {
    for (let index = 1; index <= 999; index += 1) {
      const candidate = index === 1 ? `${baseName}.${ext}` : `${baseName}-${index}.${ext}`;
      const destPath = path.resolve(UPLOADS_DIR, candidate);
      if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
        throw new Error('Đường dẫn lưu tệp không hợp lệ.');
      }
      try {
        // Atomic exclusive creation: throws EEXIST if file already exists (never overwrites)
        await fs.promises.writeFile(destPath, buffer, { flag: 'wx' });
        return candidate;
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code === 'EEXIST') continue;
        throw err;
      }
    }
    const fallbackName = `${baseName}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const fallbackPath = path.resolve(UPLOADS_DIR, fallbackName);
    if (!fallbackPath.startsWith(UPLOADS_DIR + path.sep)) {
      throw new Error('Đường dẫn lưu tệp không hợp lệ.');
    }
    await fs.promises.writeFile(fallbackPath, buffer, { flag: 'wx' });
    return fallbackName;
  }

  // Protected binary image upload endpoint (preserves exact quality & dimensions, auto-numbers duplicate filenames)
  app.post(
    '/api/media/upload',
    requireAdmin,
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'application/octet-stream'],
      limit: '25mb',
    }),
    async (req, res) => {
      try {
        const buffer = req.body;
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
          res.status(400).json({ error: 'Không nhận được dữ liệu hình ảnh.' });
          return;
        }
        const detected = detectImageTypeFromBuffer(buffer);
        if (!detected) {
          res.status(400).json({
            error: 'Định dạng ảnh không hợp lệ. Chỉ hỗ trợ JPG, PNG, WebP, GIF, AVIF.',
          });
          return;
        }

        await fs.promises.mkdir(UPLOADS_DIR, { recursive: true });
        const baseName = sanitizeUploadBaseName(req.headers['x-file-name']);
        const finalFileName = await writeUniqueUploadFile(baseName, detected.ext, buffer);

        res.status(201).json({
          url: `/uploads/${finalFileName}`,
          filename: finalFileName,
          mimeType: detected.mime,
          sizeBytes: buffer.length,
          sizeLabel: formatByteSize(buffer.length),
        });
      } catch (err) {
        console.error('POST /api/media/upload failed:', err);
        res.status(500).json({ error: 'Không thể lưu tệp hình ảnh lên máy chủ.' });
      }
    }
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Short-lived cache for public CMS so /robots.txt, X-Robots-Tag, and SSR SEO injection stay fast and fresh
  let cmsCache: { cms: HotelCMSState; expiresAt: number } | null = null;
  const CMS_CACHE_TTL_MS = 5000;

  async function getCachedPublicCms(): Promise<HotelCMSState | null> {
    const now = Date.now();
    if (cmsCache && now < cmsCache.expiresAt) {
      return cmsCache.cms;
    }
    try {
      const cms = await getPublicCms();
      cmsCache = { cms, expiresAt: now + CMS_CACHE_TTL_MS };
      return cms;
    } catch {
      return null;
    }
  }

  async function isSearchIndexingAllowed(): Promise<boolean> {
    const cms = await getCachedPublicCms();
    return Boolean(cms?.settings?.allowSearchIndexing);
  }

  function invalidateCmsCache(nextCms?: HotelCMSState): void {
    if (nextCms) {
      cmsCache = { cms: nextCms, expiresAt: Date.now() + CMS_CACHE_TTL_MS };
    } else {
      cmsCache = null;
    }
  }

  // Dynamic robots.txt controlled directly from Admin CMS settings
  app.get('/robots.txt', async (_req, res) => {
    const allow = await isSearchIndexingAllowed();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    if (!allow) {
      res.send('User-agent: *\nDisallow: /\n');
      return;
    }
    res.send('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n');
  });

  // Apply X-Robots-Tag HTTP header across all non-API routes (always noindex on /admin)
  app.use(async (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path === '/robots.txt') {
      next();
      return;
    }
    const isAdminPath = req.path === '/admin' || req.path.startsWith('/admin/');
    if (isAdminPath) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      next();
      return;
    }
    const allow = await isSearchIndexingAllowed();
    res.setHeader('X-Robots-Tag', allow ? 'index, follow' : 'noindex, nofollow, noarchive');
    next();
  });

  // Public CMS content (never includes customer booking PII)
  app.get('/api/cms', async (_req, res) => {
    try {
      const cms = await getPublicCms();
      res.json(cms);
    } catch (err) {
      console.error('GET /api/cms failed:', err);
      res.status(500).json({ error: 'Không thể tải dữ liệu nội dung khách sạn.' });
    }
  });

  // Admin auth status
  app.get('/api/auth/status', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      const authenticated = Boolean(token && verifySessionToken(token));
      const envPasscode = getEnvPasscode();
      if (envPasscode) {
        res.json({ authenticated, needsSetup: false, usesEnvPasscode: true });
        return;
      }
      const existingHash = await getAdminPasscodeHash();
      res.json({
        authenticated,
        needsSetup: !existingHash,
        usesEnvPasscode: false,
      });
    } catch (err) {
      console.error('GET /api/auth/status failed:', err);
      res.status(500).json({ error: 'Không thể kiểm tra trạng thái xác thực.' });
    }
  });

  // First-run admin setup (only allowed when ADMIN_PASSCODE env is unset and no passcode claimed yet)
  app.post('/api/auth/setup', async (req, res) => {
    try {
      if (getEnvPasscode()) {
        res.status(403).json({
          error: 'Hệ thống đã cấu hình ADMIN_PASSCODE trên máy chủ, không thể thiết lập lại tại đây.',
        });
        return;
      }
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (passcode.length < 6) {
        res.status(400).json({ error: 'Mật khẩu quản trị phải có tối thiểu 6 ký tự.' });
        return;
      }
      const hash = hashPasscodeScrypt(passcode);
      const created = await saveAdminPasscodeHashOnce(hash);
      if (!created) {
        res.status(409).json({
          error: 'Mật khẩu quản trị đã được thiết lập trước đó. Vui lòng đăng nhập.',
        });
        return;
      }
      res.status(201).json({ token: signSessionToken() });
    } catch (err) {
      console.error('POST /api/auth/setup failed:', err);
      res.status(500).json({ error: 'Không thể lưu mật khẩu quản trị.' });
    }
  });

  // Admin login
  app.post('/api/auth/login', async (req, res) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (!passcode) {
        res.status(400).json({ error: 'Vui lòng nhập mật khẩu quản trị.' });
        return;
      }

      const envPasscode = getEnvPasscode();
      if (envPasscode) {
        if (!verifyConstantTimeString(passcode, envPasscode)) {
          res.status(401).json({ error: 'Mật khẩu quản trị chưa chính xác.' });
          return;
        }
        res.json({ token: signSessionToken() });
        return;
      }

      const storedHash = await getAdminPasscodeHash();
      if (!storedHash) {
        res.status(409).json({ error: 'Chưa thiết lập mật khẩu quản trị lần đầu.' });
        return;
      }

      if (!verifyPasscodeScrypt(passcode, storedHash)) {
        res.status(401).json({ error: 'Mật khẩu quản trị chưa chính xác.' });
        return;
      }

      res.json({ token: signSessionToken() });
    } catch (err) {
      console.error('POST /api/auth/login failed:', err);
      res.status(500).json({ error: 'Không thể xác thực mật khẩu quản trị.' });
    }
  });

  // Protected Admin Profile
  app.get('/api/admin/profile', requireAdmin, async (_req, res) => {
    try {
      const [profile, passwordUpdatedAt] = await Promise.all([
        getAdminProfile(),
        getAdminPasscodeUpdatedAt(),
      ]);
      res.json({
        profile,
        usesEnvPasscode: Boolean(getEnvPasscode()),
        passwordUpdatedAt,
      });
    } catch (err) {
      console.error('GET /api/admin/profile failed:', err);
      res.status(500).json({ error: 'Không thể tải thông tin hồ sơ quản trị viên.' });
    }
  });

  app.put('/api/admin/profile', requireAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<AdminProfile>;
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const roleTitle = typeof body.roleTitle === 'string' ? body.roleTitle.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : '';
      const bio = typeof body.bio === 'string' ? body.bio.trim() : '';

      if (!fullName) {
        res.status(400).json({ error: 'Vui lòng nhập họ và tên quản trị viên.' });
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Địa chỉ email chưa đúng định dạng.' });
        return;
      }
      if (
        avatarUrl &&
        !avatarUrl.startsWith('https://') &&
        !avatarUrl.startsWith('http://') &&
        !avatarUrl.startsWith('/') &&
        !avatarUrl.startsWith('data:image/')
      ) {
        res.status(400).json({ error: 'Đường dẫn ảnh đại diện không hợp lệ.' });
        return;
      }

      const profile = await saveAdminProfile({
        fullName,
        roleTitle,
        email,
        phone,
        avatarUrl,
        bio,
      });
      res.json({ profile });
    } catch (err) {
      console.error('PUT /api/admin/profile failed:', err);
      res.status(500).json({ error: 'Không thể lưu hồ sơ quản trị viên.' });
    }
  });

  // Protected Admin Password Change
  app.put('/api/admin/password', requireAdmin, async (req, res) => {
    try {
      if (getEnvPasscode()) {
        res.status(403).json({
          error:
            'Mật khẩu quản trị đang được khóa bởi biến môi trường ADMIN_PASSCODE trên máy chủ (.env). Hãy xóa hoặc sửa biến này trong .env để đổi mật khẩu tại đây.',
        });
        return;
      }

      const currentPassword =
        typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

      if (!currentPassword) {
        res.status(400).json({ error: 'Vui lòng nhập mật khẩu hiện tại.' });
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'Mật khẩu mới phải từ 6 đến 128 ký tự.' });
        return;
      }

      const storedHash = await getAdminPasscodeHash();
      if (!storedHash || !verifyPasscodeScrypt(currentPassword, storedHash)) {
        res.status(401).json({ error: 'Mật khẩu hiện tại chưa chính xác.' });
        return;
      }

      const nextHash = hashPasscodeScrypt(newPassword);
      const passwordUpdatedAt = await updateAdminPasscodeHash(nextHash);
      res.json({
        ok: true,
        token: signSessionToken(),
        passwordUpdatedAt,
      });
    } catch (err) {
      console.error('PUT /api/admin/password failed:', err);
      res.status(500).json({ error: 'Không thể cập nhật mật khẩu quản trị.' });
    }
  });

  // Protected SMTP & Booking Email Notification Settings (supports both Gmail OAuth 2.0 & classic SMTP)
  app.get('/api/admin/smtp', requireAdmin, async (req, res) => {
    try {
      const stored = await getSmtpConfig();
      res.json({ smtp: toPublicSmtpSettings(stored, resolveGmailRedirectUri(req)) });
    } catch (err) {
      console.error('GET /api/admin/smtp failed:', err);
      res.status(500).json({ error: 'Không thể tải cấu hình email SMTP.' });
    }
  });

  app.put('/api/admin/smtp', requireAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as SmtpSettingsUpdatePayload;
      const update: SmtpSettingsUpdatePayload = {};

      if (typeof body.enabled === 'boolean') update.enabled = body.enabled;
      if (body.mailerType === 'gmail_oauth' || body.mailerType === 'smtp') {
        update.mailerType = body.mailerType;
      }
      if (typeof body.notifyOnBooking === 'boolean') update.notifyOnBooking = body.notifyOnBooking;
      if (typeof body.sendGuestConfirmation === 'boolean') {
        update.sendGuestConfirmation = body.sendGuestConfirmation;
      }
      if (typeof body.secure === 'boolean') update.secure = body.secure;

      if (typeof body.host === 'string' && body.host.trim()) {
        const hostCheck = validateSmtpHost(body.host);
        if (!hostCheck.ok) {
          res.status(400).json({ error: hostCheck.error });
          return;
        }
        update.host = hostCheck.host;
      }

      if (body.port !== undefined) {
        const portNum = Number(body.port);
        if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
          res.status(400).json({ error: 'Cổng SMTP phải là số nguyên từ 1 đến 65535.' });
          return;
        }
        update.port = portNum;
      }

      if (typeof body.user === 'string') {
        update.user = body.user.trim().slice(0, 200);
      }

      if (body.clearPassword === true) {
        update.clearPassword = true;
      } else if (typeof body.password === 'string' && body.password.length > 0) {
        update.password = body.password.slice(0, 500);
      }

      if (typeof body.gmailClientId === 'string') {
        update.gmailClientId = body.gmailClientId.trim().slice(0, 300);
      }

      if (body.clearGmailClientSecret === true) {
        update.clearGmailClientSecret = true;
      } else if (typeof body.gmailClientSecret === 'string' && body.gmailClientSecret.trim().length > 0) {
        update.gmailClientSecret = body.gmailClientSecret.trim().slice(0, 300);
      }

      if (body.disconnectGmail === true) {
        update.disconnectGmail = true;
      }

      if (typeof body.fromName === 'string') {
        update.fromName = body.fromName.trim().slice(0, 120);
      }

      if (typeof body.fromEmail === 'string') {
        const trimmedFrom = body.fromEmail.trim();
        if (trimmedFrom && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedFrom)) {
          res.status(400).json({ error: 'Địa chỉ email người gửi (From Email) chưa đúng định dạng.' });
          return;
        }
        update.fromEmail = trimmedFrom.slice(0, 200);
      }

      if (typeof body.notifyEmails === 'string') {
        const parsed = parseRecipientEmails(body.notifyEmails);
        if (parsed.invalid.length > 0) {
          res.status(400).json({
            error: `Địa chỉ email nhận thông báo không hợp lệ: ${parsed.invalid.slice(0, 3).join(', ')}`,
          });
          return;
        }
        update.notifyEmails = parsed.valid.join(', ');
      }

      if (typeof body.bookingSubjectPrefix === 'string') {
        update.bookingSubjectPrefix = body.bookingSubjectPrefix.trim().slice(0, 160);
      }

      const saved = await saveSmtpConfig(update);
      res.json({ smtp: toPublicSmtpSettings(saved, resolveGmailRedirectUri(req)) });
    } catch (err) {
      console.error('PUT /api/admin/smtp failed:', err);
      res.status(500).json({ error: 'Không thể lưu cấu hình email SMTP.' });
    }
  });

  // Start Google / Gmail OAuth 2.0 popup consent flow (WP Mail SMTP style)
  app.post('/api/admin/smtp/gmail/auth-url', requireAdmin, async (req, res) => {
    try {
      const stored = await getSmtpConfig();
      const clientId = (
        stored.gmailClientId ||
        process.env.GMAIL_OAUTH_CLIENT_ID?.trim() ||
        ''
      ).trim();
      const clientSecret = (
        stored.gmailClientSecret ||
        process.env.GMAIL_OAUTH_CLIENT_SECRET?.trim() ||
        ''
      ).trim();

      if (!clientId || !clientSecret) {
        res.status(400).json({
          error:
            'Vui lòng nhập đầy đủ Client ID và Client Secret (và bấm Lưu) trước khi kết nối Gmail.',
        });
        return;
      }

      const redirectUri = resolveGmailRedirectUri(req);
      const { state, nonce } = createGmailOAuthState(redirectUri);
      const isHttps = redirectUri.startsWith('https://');

      res.cookie(GMAIL_STATE_COOKIE_NAME, nonce, {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? 'none' : 'lax',
        path: GMAIL_OAUTH_CALLBACK_PATH,
        maxAge: 10 * 60 * 1000,
      });

      const url = buildGoogleGmailAuthorizeUrl({
        clientId,
        redirectUri,
        state,
      });

      res.json({ url, redirectUri });
    } catch (err) {
      console.error('POST /api/admin/smtp/gmail/auth-url failed:', err);
      res.status(500).json({ error: 'Không thể khởi tạo liên kết cấp quyền Gmail.' });
    }
  });

  // Disconnect Gmail OAuth tokens
  app.post('/api/admin/smtp/gmail/disconnect', requireAdmin, async (req, res) => {
    try {
      const saved = await saveSmtpConfig({ disconnectGmail: true });
      res.json({ smtp: toPublicSmtpSettings(saved, resolveGmailRedirectUri(req)) });
    } catch (err) {
      console.error('POST /api/admin/smtp/gmail/disconnect failed:', err);
      res.status(500).json({ error: 'Không thể ngắt kết nối Gmail.' });
    }
  });

  // Google OAuth 2.0 callback handler (supports both with and without trailing slash)
  app.get([GMAIL_OAUTH_CALLBACK_PATH, `${GMAIL_OAUTH_CALLBACK_PATH}/`], async (req, res) => {
    const errorParam = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieNonce = cookies[GMAIL_STATE_COOKIE_NAME];

    const fallbackRedirectUri = resolveGmailRedirectUri(req);
    const isHttps = fallbackRedirectUri.startsWith('https://');
    res.clearCookie(GMAIL_STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      path: GMAIL_OAUTH_CALLBACK_PATH,
    });

    if (errorParam) {
      const friendly =
        errorParam === 'access_denied'
          ? 'Bạn đã hủy cấp quyền truy cập Gmail.'
          : `Google trả về lỗi xác thực: ${errorParam}`;
      res.status(400).type('html').send(renderGmailOAuthCallbackHtml(false, { error: friendly }));
      return;
    }

    const stateCheck = consumeGmailOAuthState(state, cookieNonce);
    if (!code || !stateCheck.valid) {
      res.status(400).type('html').send(
        renderGmailOAuthCallbackHtml(false, {
          error:
            'Phiên xác thực Gmail không hợp lệ hoặc đã hết hạn (cookie bên thứ ba có thể đang bị chặn). Vui lòng thử lại.',
        })
      );
      return;
    }

    try {
      const stored = await getSmtpConfig();
      const clientId = (
        stored.gmailClientId ||
        process.env.GMAIL_OAUTH_CLIENT_ID?.trim() ||
        ''
      ).trim();
      const clientSecret = (
        stored.gmailClientSecret ||
        process.env.GMAIL_OAUTH_CLIENT_SECRET?.trim() ||
        ''
      ).trim();

      if (!clientId || !clientSecret) {
        res.status(400).type('html').send(
          renderGmailOAuthCallbackHtml(false, {
            error: 'Thiếu Client ID hoặc Client Secret trên máy chủ.',
          })
        );
        return;
      }

      const tokenData = await exchangeGoogleCodeForTokens({
        code,
        clientId,
        clientSecret,
        redirectUri: stateCheck.redirectUri || fallbackRedirectUri,
      });

      const refreshToken = tokenData.refresh_token || stored.gmailRefreshToken;
      if (!refreshToken) {
        res.status(400).type('html').send(
          renderGmailOAuthCallbackHtml(false, {
            error:
              'Google không cấp Refresh Token. Hãy thử thu hồi quyền cũ trong Google Account → Third-party access rồi kết nối lại.',
          })
        );
        return;
      }

      const connectedEmail = tokenData.access_token
        ? await fetchGoogleUserEmail(tokenData.access_token)
        : '';

      await saveGmailOAuthConnection({
        refreshToken,
        connectedEmail,
      });

      res
        .status(200)
        .type('html')
        .send(renderGmailOAuthCallbackHtml(true, { email: connectedEmail }));
    } catch (err) {
      console.error('GET /auth/gmail/callback failed:', err);
      const errMsg = err instanceof Error ? err.message : 'Đổi mã xác thực Google thất bại.';
      res.status(500).type('html').send(renderGmailOAuthCallbackHtml(false, { error: errMsg }));
    }
  });

  app.post('/api/admin/smtp/test', requireAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as SmtpSettingsUpdatePayload & { testEmail?: string };
      const existing = await getSmtpConfig();
      const candidateMailerType =
        body.mailerType === 'gmail_oauth' || body.mailerType === 'smtp'
          ? body.mailerType
          : existing.mailerType;

      let candidateHost = existing.host;
      let candidatePort = existing.port;

      if (candidateMailerType === 'smtp') {
        const rawHost = typeof body.host === 'string' && body.host.trim() ? body.host : existing.host;
        const hostCheck = validateSmtpHost(rawHost);
        if (!hostCheck.ok) {
          res.status(400).json({ error: hostCheck.error });
          return;
        }
        candidateHost = hostCheck.host;

        candidatePort = body.port !== undefined ? Number(body.port) : existing.port;
        if (!Number.isInteger(candidatePort) || candidatePort < 1 || candidatePort > 65535) {
          res.status(400).json({ error: 'Cổng SMTP không hợp lệ.' });
          return;
        }
      }

      const candidateConfig = {
        ...existing,
        mailerType: candidateMailerType,
        host: candidateHost,
        port: candidatePort,
        secure: typeof body.secure === 'boolean' ? body.secure : existing.secure,
        user: typeof body.user === 'string' ? body.user.trim() : existing.user,
        password:
          typeof body.password === 'string' && body.password.length > 0
            ? body.password
            : existing.password,
        gmailClientId:
          typeof body.gmailClientId === 'string' && body.gmailClientId.trim()
            ? body.gmailClientId.trim()
            : existing.gmailClientId,
        gmailClientSecret:
          typeof body.gmailClientSecret === 'string' && body.gmailClientSecret.trim()
            ? body.gmailClientSecret.trim()
            : existing.gmailClientSecret,
        fromName:
          typeof body.fromName === 'string' && body.fromName.trim()
            ? body.fromName.trim()
            : existing.fromName,
        fromEmail: typeof body.fromEmail === 'string' ? body.fromEmail.trim() : existing.fromEmail,
        notifyEmails:
          typeof body.notifyEmails === 'string' ? body.notifyEmails.trim() : existing.notifyEmails,
      };

      const targetEmail =
        (typeof body.testEmail === 'string' && body.testEmail.trim()) ||
        parseRecipientEmails(candidateConfig.notifyEmails).valid[0] ||
        (candidateMailerType === 'gmail_oauth'
          ? candidateConfig.gmailConnectedEmail
          : candidateConfig.user);

      if (!targetEmail) {
        res.status(400).json({ error: 'Vui lòng nhập địa chỉ email nhận thử.' });
        return;
      }

      const result = await sendTestSmtpEmail(candidateConfig, targetEmail);
      res.json({
        ok: true,
        accepted: result.accepted,
        message: `Đã gửi email kiểm tra thành công tới ${result.accepted.join(', ')}.`,
      });
    } catch (err) {
      res.status(400).json({ error: formatFriendlySmtpError(err) });
    }
  });

  // Protected CMS save
  app.put('/api/cms', requireAdmin, async (req, res) => {
    try {
      const body = req.body as Partial<HotelCMSState> | undefined;
      if (!body || typeof body !== 'object' || !body.hero || !Array.isArray(body.rooms)) {
        res.status(400).json({ error: 'Dữ liệu CMS không hợp lệ.' });
        return;
      }
      const saved = await saveCmsDocument(body);
      invalidateCmsCache(saved);
      res.json(saved);
    } catch (err) {
      console.error('PUT /api/cms failed:', err);
      res.status(500).json({ error: 'Không thể lưu dữ liệu vào cơ sở dữ liệu.' });
    }
  });

  // Protected CMS reset to defaults
  app.post('/api/cms/reset', requireAdmin, async (_req, res) => {
    try {
      const resetState = await resetCmsDocument();
      invalidateCmsCache(resetState);
      res.json(resetState);
    } catch (err) {
      console.error('POST /api/cms/reset failed:', err);
      res.status(500).json({ error: 'Không thể khôi phục dữ liệu mặc định.' });
    }
  });

  // Public guest booking inquiry submission
  app.post('/api/bookings', async (req, res) => {
    try {
      const body = req.body ?? {};
      const guestName = typeof body.guestName === 'string' ? body.guestName.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
      const roomName = typeof body.roomName === 'string' ? body.roomName.trim() : '';
      const checkIn = typeof body.checkIn === 'string' ? body.checkIn.trim() : '';
      const checkOut = typeof body.checkOut === 'string' ? body.checkOut.trim() : '';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : '';
      const guestsNum = Number(body.guests);

      if (!guestName || !phone || !email || !roomId || !roomName || !checkIn || !checkOut) {
        res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin đặt phòng.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Địa chỉ email chưa đúng định dạng.' });
        return;
      }
      const checkInTime = new Date(checkIn).getTime();
      const checkOutTime = new Date(checkOut).getTime();
      if (Number.isNaN(checkInTime) || Number.isNaN(checkOutTime) || checkOutTime <= checkInTime) {
        res.status(400).json({ error: 'Ngày trả phòng phải sau ngày nhận phòng.' });
        return;
      }
      const guests = Number.isFinite(guestsNum)
        ? Math.max(1, Math.min(20, Math.round(guestsNum)))
        : 2;

      const created = await createBooking({
        guestName: guestName.slice(0, 200),
        email: email.slice(0, 200),
        phone: phone.slice(0, 50),
        roomId: roomId.slice(0, 64),
        roomName: roomName.slice(0, 200),
        checkIn: checkIn.slice(0, 32),
        checkOut: checkOut.slice(0, 32),
        guests,
        notes,
      });

      // Dispatch booking email notifications in background so guest booking never fails if SMTP is slow or offline
      void (async () => {
        try {
          const [smtpCfg, cms] = await Promise.all([getSmtpConfig(), getCachedPublicCms()]);
          await sendBookingNotificationEmails(smtpCfg, created, cms?.settings, cms?.contact);
        } catch (mailErr) {
          console.error('Booking notification email failed:', formatFriendlySmtpError(mailErr));
        }
      })();

      res.status(201).json(created);
    } catch (err) {
      console.error('POST /api/bookings failed:', err);
      res.status(500).json({ error: 'Không thể gửi yêu cầu đặt phòng lúc này.' });
    }
  });

  // Protected booking management
  app.get('/api/bookings', requireAdmin, async (_req, res) => {
    try {
      const bookings = await listBookings();
      res.json(bookings);
    } catch (err) {
      console.error('GET /api/bookings failed:', err);
      res.status(500).json({ error: 'Không thể tải danh sách đặt phòng.' });
    }
  });

  app.patch('/api/bookings/:id', requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const status = String(req.body?.status || '') as BookingStatus;
      if (!id || !['pending', 'confirmed', 'completed'].includes(status)) {
        res.status(400).json({ error: 'Trạng thái đặt phòng không hợp lệ.' });
        return;
      }
      const ok = await updateBookingStatus(id, status);
      if (!ok) {
        res.status(404).json({ error: 'Không tìm thấy yêu cầu đặt phòng.' });
        return;
      }
      res.json({ ok: true, id, status });
    } catch (err) {
      console.error('PATCH /api/bookings/:id failed:', err);
      res.status(500).json({ error: 'Không thể cập nhật trạng thái đặt phòng.' });
    }
  });

  app.delete('/api/bookings/:id', requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      if (!id) {
        res.status(400).json({ error: 'Thiếu mã đặt phòng.' });
        return;
      }
      const ok = await deleteBooking(id);
      if (!ok) {
        res.status(404).json({ error: 'Không tìm thấy yêu cầu đặt phòng.' });
        return;
      }
      res.json({ ok: true, id });
    } catch (err) {
      console.error('DELETE /api/bookings/:id failed:', err);
      res.status(500).json({ error: 'Không thể xóa yêu cầu đặt phòng.' });
    }
  });

  // Mount Vite middleware in development, static dist/ in production
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    // Disable auto-serving index.html from static so "/" also receives dynamic meta robots injection
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (!fs.existsSync(indexHtml)) {
        res.status(500).send('Build not found. Run npm run build first.');
        return;
      }
      try {
        const isAdminPath = req.path === '/admin' || req.path.startsWith('/admin/');
        const cms = await getCachedPublicCms();
        const allow = !isAdminPath && Boolean(cms?.settings?.allowSearchIndexing);
        const robotsValue = allow ? 'index, follow' : 'noindex, nofollow, noarchive';
        const html = await fs.promises.readFile(indexHtml, 'utf8');
        if (cms) {
          // 301 redirect legacy /tin-tuc/news-1 or non-canonical slugs to the article's canonical title slug
          const pathParts = req.path.split('/').filter(Boolean);
          if (pathParts.length === 2 && pathParts[0] === 'tin-tuc') {
            const matchedArticle = findArticleByParam(cms.newsArticles, pathParts[1]);
            if (matchedArticle) {
              const canonicalSlug = getArticleSlug(matchedArticle);
              let decodedParam = pathParts[1];
              try {
                decodedParam = decodeURIComponent(pathParts[1]);
              } catch {
                decodedParam = pathParts[1];
              }
              if (decodedParam !== canonicalSlug) {
                res.redirect(301, `/tin-tuc/${encodeURIComponent(canonicalSlug)}`);
                return;
              }
            }
          }

          const envOrigin = process.env.APP_URL?.trim().replace(/\/+$/, '');
          const host = req.get('host');
          const origin = envOrigin || (host ? `${req.protocol}://${host}` : '');
          const seo = resolveSeoForPath(cms, req.path, origin);
          const jsonLd = !isAdminPath ? buildHotelJsonLd(cms, origin) : undefined;
          const injected = injectSeoIntoHtml(html, seo, robotsValue, jsonLd);
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.send(injected);
          return;
        }
        const robotsMetaTag = `<meta name="robots" content="${robotsValue}" />`;
        const injected = html.includes('name="robots"')
          ? html.replace(/<meta\s+name="robots"[^>]*>/i, robotsMetaTag)
          : html.replace('</head>', `    ${robotsMetaTag}\n  </head>`);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(injected);
      } catch {
        res.sendFile(indexHtml);
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bao Han Hotel server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
