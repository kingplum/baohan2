import net from 'node:net';
import type nodemailer from 'nodemailer';
import type { BookingInquiry, ContactInfo, MailerType, SiteSettings } from '../src/types/cms.ts';
import type { SmtpConfigStored } from './db.ts';
import { sendEmailViaGmailApi } from './gmailOAuth.ts';

async function loadNodemailer(): Promise<typeof nodemailer> {
  try {
    const mod = await import('nodemailer');
    const resolved = (mod as unknown as { default?: typeof nodemailer }).default ?? mod;
    if (!resolved || typeof resolved.createTransport !== 'function') {
      throw new Error('Gói nodemailer không hợp lệ.');
    }
    return resolved;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND') {
      throw new Error(
        'Máy chủ chưa cài đặt thư viện nodemailer. Hãy chạy "npm install" trên host rồi khởi động lại server (pm2 restart).'
      );
    }
    throw err;
  }
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:\s@"]+@[^\s@<>()[\]\\,;:\s@"]+\.[^\s@<>()[\]\\,;:\s@"]{2,}$/;

export function stripHeaderNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseRecipientEmails(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = String(raw || '')
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    if (EMAIL_RE.test(token) && token.length <= 200) {
      valid.push(token);
    } else {
      invalid.push(token);
    }
  }

  return { valid: valid.slice(0, 10), invalid };
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fe80:') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd')
  ) {
    return true;
  }
  const v4 = lower.startsWith('::ffff:') ? lower.slice(7) : lower;
  const parts = v4.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export function validateSmtpHost(rawHost: string): { ok: boolean; host: string; error?: string } {
  const host = stripHeaderNewlines(rawHost).toLowerCase();
  if (!host) {
    return { ok: false, host: '', error: 'Vui lòng nhập máy chủ SMTP (ví dụ: smtp.gmail.com).' };
  }
  if (host.length > 253 || /[^a-z0-9.-]/.test(host)) {
    return { ok: false, host: '', error: 'Tên máy chủ SMTP chứa ký tự không hợp lệ.' };
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return {
      ok: false,
      host: '',
      error: 'Không được sử dụng địa chỉ nội bộ/localhost làm máy chủ SMTP.',
    };
  }
  if (net.isIP(host) && isPrivateOrBlockedIp(host)) {
    return { ok: false, host: '', error: 'Không được sử dụng địa chỉ IP nội bộ làm máy chủ SMTP.' };
  }
  return { ok: true, host };
}

export interface ResolvedSmtpRuntime {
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
  fromName: string;
  fromEmail: string;
  notifyOnBooking: boolean;
  notifyEmails: string[];
  bookingSubjectPrefix: string;
  sendGuestConfirmation: boolean;
}

export function resolveRuntimeSmtpConfig(stored: SmtpConfigStored): ResolvedSmtpRuntime {
  const envHost = process.env.SMTP_HOST?.trim() || '';
  const envPort = Number(process.env.SMTP_PORT) || 0;
  const envSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
  const envUser = process.env.SMTP_USER?.trim() || '';
  const envPass = process.env.SMTP_PASS?.trim() || '';
  const envFromName = process.env.SMTP_FROM_NAME?.trim() || '';
  const envFromEmail = process.env.SMTP_FROM_EMAIL?.trim() || '';
  const envNotifyEmails = process.env.SMTP_NOTIFY_EMAILS?.trim() || '';
  const envGmailClientId = process.env.GMAIL_OAUTH_CLIENT_ID?.trim() || '';
  const envGmailClientSecret = process.env.GMAIL_OAUTH_CLIENT_SECRET?.trim() || '';

  const host = (stored.host || envHost || 'smtp.gmail.com').trim();
  const port = stored.port || envPort || 465;
  const secure =
    typeof stored.secure === 'boolean'
      ? stored.secure
      : envSecure
        ? envSecure === 'true'
        : port === 465;
  const user = (stored.user || envUser).trim();
  const password = stored.password || envPass;
  const gmailClientId = (stored.gmailClientId || envGmailClientId).trim();
  const gmailClientSecret = (stored.gmailClientSecret || envGmailClientSecret).trim();
  const gmailRefreshToken = (stored.gmailRefreshToken || '').trim();
  const gmailConnectedEmail = (stored.gmailConnectedEmail || '').trim();

  const fromName = stripHeaderNewlines(stored.fromName || envFromName || 'Bảo Hân Hotel Hạ Long');
  const fromEmail = stripHeaderNewlines(
    stored.fromEmail ||
      envFromEmail ||
      (stored.mailerType === 'gmail_oauth' ? gmailConnectedEmail : user)
  );
  const { valid: notifyEmails } = parseRecipientEmails(stored.notifyEmails || envNotifyEmails);
  const bookingSubjectPrefix = stripHeaderNewlines(
    stored.bookingSubjectPrefix || '[Bảo Hân Hotel] Yêu cầu đặt phòng mới'
  );

  return {
    enabled: Boolean(stored.enabled),
    mailerType: stored.mailerType === 'smtp' ? 'smtp' : 'gmail_oauth',
    host,
    port,
    secure,
    user,
    password,
    gmailClientId,
    gmailClientSecret,
    gmailRefreshToken,
    gmailConnectedEmail,
    fromName,
    fromEmail,
    notifyOnBooking: Boolean(stored.notifyOnBooking),
    notifyEmails,
    bookingSubjectPrefix,
    sendGuestConfirmation: Boolean(stored.sendGuestConfirmation),
  };
}

async function createSmtpTransporter(cfg: ResolvedSmtpRuntime) {
  const hostCheck = validateSmtpHost(cfg.host);
  if (!hostCheck.ok) {
    throw new Error(hostCheck.error || 'Máy chủ SMTP không hợp lệ.');
  }
  if (!cfg.user || !cfg.password) {
    throw new Error('Thiếu tài khoản email hoặc Mật khẩu ứng dụng (App Password) SMTP.');
  }
  if (!Number.isInteger(cfg.port) || cfg.port < 1 || cfg.port > 65535) {
    throw new Error('Cổng SMTP không hợp lệ (thường là 465 cho SSL hoặc 587 cho TLS).');
  }

  const mailer = await loadNodemailer();
  return mailer.createTransport({
    host: hostCheck.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.password,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

function formatFromHeader(fromName: string, fromEmail: string): string {
  const cleanEmail = stripHeaderNewlines(fromEmail);
  const cleanName = stripHeaderNewlines(fromName).replace(/["\\]/g, '');
  return cleanName ? `"${cleanName}" <${cleanEmail}>` : cleanEmail;
}

async function dispatchMail(
  runtime: ResolvedSmtpRuntime,
  msg: {
    fromName: string;
    fromEmail: string;
    to: string[];
    replyTo?: string;
    subject: string;
    text: string;
    html: string;
  }
): Promise<{ accepted: string[] }> {
  if (runtime.mailerType === 'gmail_oauth') {
    if (!runtime.gmailClientId || !runtime.gmailClientSecret) {
      throw new Error('Thiếu Google Client ID hoặc Client Secret. Hãy điền và lưu trước khi gửi.');
    }
    if (!runtime.gmailRefreshToken) {
      throw new Error(
        'Chưa kết nối tài khoản Gmail OAuth. Hãy bấm nút “Kết nối Gmail (Xin quyền gửi mail)” trước.'
      );
    }
    const senderEmail = msg.fromEmail || runtime.gmailConnectedEmail || 'me';
    const result = await sendEmailViaGmailApi({
      clientId: runtime.gmailClientId,
      clientSecret: runtime.gmailClientSecret,
      refreshToken: runtime.gmailRefreshToken,
      fromName: msg.fromName,
      fromEmail: senderEmail,
      to: msg.to,
      replyTo: msg.replyTo,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
    return { accepted: result.accepted };
  }

  const transporter = await createSmtpTransporter(runtime);
  await transporter.verify();
  const info = await transporter.sendMail({
    from: formatFromHeader(msg.fromName, msg.fromEmail || runtime.user),
    to: msg.to.join(', '),
    replyTo: msg.replyTo,
    subject: msg.subject,
    text: msg.text,
    html: msg.html,
  });
  return {
    accepted: Array.isArray(info.accepted) ? info.accepted.map(String) : msg.to,
  };
}

export function formatFriendlySmtpError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('invalid login') ||
    lower.includes('535') ||
    lower.includes('username and password not accepted')
  ) {
    return 'Xác thực SMTP thất bại (535). Nếu dùng Gmail, hãy bật Xác minh 2 bước và dùng Mật khẩu ứng dụng 16 ký tự (App Password) hoặc chuyển sang chế độ Google / Gmail OAuth 2.0.';
  }
  if (lower.includes('econnrefused') || lower.includes('etimedout') || lower.includes('timeout')) {
    return 'Không thể kết nối tới máy chủ SMTP. Vui lòng kiểm tra lại Host, Port (465 SSL hoặc 587 TLS) hoặc chuyển sang Gmail OAuth 2.0 (chạy qua HTTPS 443 không bị chặn cổng SMTP).';
  }
  if (lower.includes('enotfound')) {
    return 'Không tìm thấy tên miền máy chủ SMTP. Vui lòng kiểm tra lại địa chỉ Host (ví dụ: smtp.gmail.com).';
  }
  if (lower.includes('wrong version number') || lower.includes('ssl')) {
    return 'Lỗi giao thức SSL/TLS. Hãy dùng Port 465 khi bật SSL/TLS, hoặc Port 587 khi tắt SSL/TLS (STARTTLS).';
  }
  return raw ? raw.slice(0, 280) : 'Gửi email thất bại.';
}

export async function sendTestSmtpEmail(
  stored: SmtpConfigStored,
  testRecipient: string
): Promise<{ accepted: string[] }> {
  const runtime = resolveRuntimeSmtpConfig(stored);
  const { valid, invalid } = parseRecipientEmails(testRecipient);
  if (invalid.length > 0 || valid.length === 0) {
    throw new Error('Địa chỉ email nhận thử chưa đúng định dạng.');
  }

  const sentAt = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  const methodLabel =
    runtime.mailerType === 'gmail_oauth'
      ? `Gmail OAuth 2.0 (Gmail API · ${runtime.gmailConnectedEmail || 'đã kết nối'})`
      : `SMTP (${runtime.host}:${runtime.port} · ${runtime.secure ? 'SSL/TLS' : 'STARTTLS'})`;

  const senderEmail =
    runtime.fromEmail ||
    (runtime.mailerType === 'gmail_oauth' ? runtime.gmailConnectedEmail : runtime.user);

  return dispatchMail(runtime, {
    fromName: runtime.fromName,
    fromEmail: senderEmail,
    to: valid,
    subject: stripHeaderNewlines(`[${runtime.fromName}] Kiểm tra gửi email thành công`),
    text: `Xin chào,\n\nĐây là email kiểm tra từ hệ thống quản trị ${runtime.fromName}.\nPhương thức gửi: ${methodLabel}\nThời gian gửi: ${sentAt}\n`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e5ddd0;background:#ffffff;color:#2b1d10;">
        <div style="background:#4A2E14;color:#FAF6EE;padding:20px 24px;">
          <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#DFC9A8;">${escapeHtml(runtime.fromName)}</p>
          <h2 style="margin:6px 0 0;font-size:18px;font-weight:600;">Kiểm tra gửi email thành công</h2>
        </div>
        <div style="padding:24px;font-size:14px;line-height:1.6;">
          <p style="margin-top:0;">Hệ thống gửi email tự động đã kết nối thành công và sẵn sàng gửi thông báo đặt phòng.</p>
          <table style="width:100%;border-collapse:collapse;font-size:13px;background:#FAF6EE;border:1px solid #ece3d5;">
            <tr><td style="padding:8px 12px;color:#735c45;">Phương thức</td><td style="padding:8px 12px;font-weight:600;">${escapeHtml(methodLabel)}</td></tr>
            <tr><td style="padding:8px 12px;color:#735c45;">Email gửi</td><td style="padding:8px 12px;">${escapeHtml(senderEmail)}</td></tr>
            <tr><td style="padding:8px 12px;color:#735c45;">Thời gian gửi</td><td style="padding:8px 12px;">${escapeHtml(sentAt)}</td></tr>
          </table>
          <p style="margin-bottom:0;margin-top:16px;font-size:12px;color:#735c45;">Khi có khách gửi yêu cầu đặt phòng trên website, thông báo sẽ được gửi tự động tới danh sách email bạn đã cài đặt.</p>
        </div>
      </div>
    `,
  });
}

export async function sendBookingNotificationEmails(
  stored: SmtpConfigStored,
  booking: BookingInquiry,
  siteSettings?: SiteSettings,
  contact?: ContactInfo
): Promise<{ sentAdmin: boolean; sentGuest: boolean }> {
  const runtime = resolveRuntimeSmtpConfig(stored);
  if (!runtime.enabled) {
    return { sentAdmin: false, sentGuest: false };
  }

  const isConfigured =
    runtime.mailerType === 'gmail_oauth'
      ? Boolean(runtime.gmailClientId && runtime.gmailClientSecret && runtime.gmailRefreshToken)
      : Boolean(runtime.user && runtime.password);

  if (!isConfigured) {
    return { sentAdmin: false, sentGuest: false };
  }

  const shouldNotifyAdmin = runtime.notifyOnBooking && runtime.notifyEmails.length > 0;
  const shouldNotifyGuest = runtime.sendGuestConfirmation && EMAIL_RE.test(booking.email);
  if (!shouldNotifyAdmin && !shouldNotifyGuest) {
    return { sentAdmin: false, sentGuest: false };
  }

  const hotelName = stripHeaderNewlines(
    runtime.fromName ||
      `${siteSettings?.brandName || 'Bảo Hân Hotel'} ${siteSettings?.brandSub || 'Hạ Long'}`.trim()
  );
  const senderEmail =
    runtime.fromEmail ||
    (runtime.mailerType === 'gmail_oauth' ? runtime.gmailConnectedEmail : runtime.user);

  const createdAtVn = new Date(booking.createdAt).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
  });

  let sentAdmin = false;
  let sentGuest = false;

  if (shouldNotifyAdmin) {
    const subject = stripHeaderNewlines(
      `${runtime.bookingSubjectPrefix} - ${booking.guestName} (${booking.roomName})`
    );
    const safeReplyTo = EMAIL_RE.test(booking.email)
      ? stripHeaderNewlines(booking.email)
      : undefined;
    const textLines = [
      `Có yêu cầu đặt phòng mới từ website ${hotelName}`,
      `Mã yêu cầu: ${booking.id}`,
      `Khách hàng: ${booking.guestName}`,
      `Số điện thoại: ${booking.phone}`,
      `Email: ${booking.email}`,
      `Hạng phòng: ${booking.roomName}`,
      `Số khách: ${booking.guests}`,
      `Nhận phòng: ${booking.checkIn}`,
      `Trả phòng: ${booking.checkOut}`,
      `Ghi chú: ${booking.notes || '(Không có)'}`,
      `Thời gian gửi: ${createdAtVn}`,
    ];

    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5ddd0;background:#ffffff;color:#2b1d10;">
        <div style="background:#4A2E14;color:#FAF6EE;padding:22px 24px;">
          <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#DFC9A8;">${escapeHtml(hotelName)}</p>
          <h2 style="margin:6px 0 0;font-size:19px;font-weight:600;">Yêu cầu đặt phòng mới từ Website</h2>
        </div>
        <div style="padding:24px;font-size:14px;line-height:1.6;">
          <p style="margin-top:0;">Hệ thống vừa tiếp nhận một yêu cầu đặt phòng mới và đã lưu trong trang quản trị Admin:</p>
          <table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #ece3d5;">
            <tr style="background:#FAF6EE;"><td style="padding:10px 12px;color:#735c45;width:36%;">Mã yêu cầu</td><td style="padding:10px 12px;font-family:monospace;font-weight:600;">${escapeHtml(booking.id)}</td></tr>
            <tr><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Khách hàng</td><td style="padding:10px 12px;font-weight:600;border-top:1px solid #ece3d5;">${escapeHtml(booking.guestName)}</td></tr>
            <tr style="background:#FAF6EE;"><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Số điện thoại</td><td style="padding:10px 12px;font-weight:600;border-top:1px solid #ece3d5;">${escapeHtml(booking.phone)}</td></tr>
            <tr><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Email khách</td><td style="padding:10px 12px;border-top:1px solid #ece3d5;">${escapeHtml(booking.email)}</td></tr>
            <tr style="background:#FAF6EE;"><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Hạng phòng</td><td style="padding:10px 12px;font-weight:600;color:#4A2E14;border-top:1px solid #ece3d5;">${escapeHtml(booking.roomName)}</td></tr>
            <tr><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Ngày lưu trú</td><td style="padding:10px 12px;font-weight:600;border-top:1px solid #ece3d5;">${escapeHtml(booking.checkIn)} → ${escapeHtml(booking.checkOut)}</td></tr>
            <tr style="background:#FAF6EE;"><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Số lượng khách</td><td style="padding:10px 12px;border-top:1px solid #ece3d5;">${booking.guests} khách</td></tr>
            <tr><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;vertical-align:top;">Ghi chú</td><td style="padding:10px 12px;border-top:1px solid #ece3d5;white-space:pre-line;">${escapeHtml(booking.notes || 'Không có ghi chú thêm')}</td></tr>
          </table>
          <p style="margin-top:16px;margin-bottom:0;font-size:12px;color:#735c45;">Thời gian gửi: ${escapeHtml(createdAtVn)} · Bạn có thể bấm Trả lời (Reply) trực tiếp email này để phản hồi khách hàng.</p>
        </div>
      </div>
    `;

    await dispatchMail(runtime, {
      fromName: hotelName,
      fromEmail: senderEmail,
      to: runtime.notifyEmails,
      replyTo: safeReplyTo,
      subject,
      text: textLines.join('\n'),
      html,
    });
    sentAdmin = true;
  }

  if (shouldNotifyGuest) {
    const hotline = contact?.phone || '';
    const address = contact?.address || '';
    const guestSubject = stripHeaderNewlines(
      `[${hotelName}] Xác nhận đã nhận yêu cầu đặt phòng ${booking.roomName}`
    );
    const guestText = [
      `Xin chào ${booking.guestName},`,
      '',
      `Cảm ơn Quý khách đã gửi yêu cầu đặt phòng tại ${hotelName}.`,
      `Bộ phận lễ tân của chúng tôi đã tiếp nhận thông tin và sẽ liên hệ xác nhận trong thời gian sớm nhất.`,
      '',
      `- Hạng phòng: ${booking.roomName}`,
      `- Nhận phòng: ${booking.checkIn}`,
      `- Trả phòng: ${booking.checkOut}`,
      `- Số khách: ${booking.guests}`,
      hotline ? `- Hotline hỗ trợ: ${hotline}` : '',
      address ? `- Địa chỉ: ${address}` : '',
      '',
      `Trân trọng,`,
      hotelName,
    ]
      .filter(Boolean)
      .join('\n');

    const guestHtml = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5ddd0;background:#ffffff;color:#2b1d10;">
        <div style="background:#4A2E14;color:#FAF6EE;padding:22px 24px;">
          <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#DFC9A8;">${escapeHtml(hotelName)}</p>
          <h2 style="margin:6px 0 0;font-size:19px;font-weight:600;">Xác nhận tiếp nhận yêu cầu đặt phòng</h2>
        </div>
        <div style="padding:24px;font-size:14px;line-height:1.65;">
          <p style="margin-top:0;">Kính chào <strong>${escapeHtml(booking.guestName)}</strong>,</p>
          <p>Cảm ơn Quý khách đã quan tâm và gửi yêu cầu đặt phòng tại <strong>${escapeHtml(hotelName)}</strong>. Bộ phận lễ tân của chúng tôi sẽ liên hệ lại qua số điện thoại <strong>${escapeHtml(booking.phone)}</strong> để xác nhận tình trạng phòng trong thời gian sớm nhất.</p>
          <table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #ece3d5;margin:16px 0;">
            <tr style="background:#FAF6EE;"><td style="padding:10px 12px;color:#735c45;width:36%;">Hạng phòng</td><td style="padding:10px 12px;font-weight:600;color:#4A2E14;">${escapeHtml(booking.roomName)}</td></tr>
            <tr><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Ngày lưu trú</td><td style="padding:10px 12px;font-weight:600;border-top:1px solid #ece3d5;">${escapeHtml(booking.checkIn)} → ${escapeHtml(booking.checkOut)}</td></tr>
            <tr style="background:#FAF6EE;"><td style="padding:10px 12px;color:#735c45;border-top:1px solid #ece3d5;">Số lượng khách</td><td style="padding:10px 12px;border-top:1px solid #ece3d5;">${booking.guests} khách</td></tr>
          </table>
          ${
            hotline || address
              ? `<p style="font-size:13px;color:#5a4633;margin-bottom:0;">${hotline ? `Hotline hỗ trợ: <strong>${escapeHtml(hotline)}</strong><br/>` : ''}${address ? `Địa chỉ: ${escapeHtml(address)}` : ''}</p>`
              : ''
          }
        </div>
      </div>
    `;

    await dispatchMail(runtime, {
      fromName: hotelName,
      fromEmail: senderEmail,
      to: [stripHeaderNewlines(booking.email)],
      subject: guestSubject,
      text: guestText,
      html: guestHtml,
    });
    sentGuest = true;
  }

  return { sentAdmin, sentGuest };
}
