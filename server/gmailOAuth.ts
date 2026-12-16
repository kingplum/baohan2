import crypto from 'node:crypto';
import type { Request } from 'express';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

export const GMAIL_OAUTH_CALLBACK_PATH = '/auth/gmail/callback';
export const GMAIL_STATE_COOKIE_NAME = 'gmail_oauth_state_nonce';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 500;

interface PendingGmailStateEntry {
  nonceHash: string;
  redirectUri: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __gmailOAuthPendingStates?: Map<string, PendingGmailStateEntry>;
};

const pendingStates = (globalStore.__gmailOAuthPendingStates ??= new Map());

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function resolveAppOrigin(req?: Request): string {
  const envUrl = process.env['APP_URL']?.trim() || '';
  if (
    envUrl &&
    envUrl !== 'MY_APP_URL' &&
    (envUrl.startsWith('https://') || envUrl.startsWith('http://'))
  ) {
    return envUrl.replace(/\/+$/, '');
  }
  if (req) {
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim();
    const proto = forwardedProto || req.protocol || 'https';
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || '')
      .split(',')[0]
      .trim();
    if (host) {
      return `${proto}://${host}`.replace(/\/+$/, '');
    }
  }
  return 'http://localhost:3000';
}

export function resolveGmailRedirectUri(req?: Request): string {
  return `${resolveAppOrigin(req)}${GMAIL_OAUTH_CALLBACK_PATH}`;
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export function createGmailOAuthState(redirectUri: string): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    redirectUri,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeGmailOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { valid: boolean; redirectUri?: string } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const match =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
  if (!match) return { valid: false };
  return { valid: true, redirectUri: entry.redirectUri };
}

export function buildGoogleGmailAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const query = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/userinfo.email',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: params.state,
  });
  return `${GOOGLE_AUTH_URL}?${query.toString()}`;
}

export interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

export async function exchangeGoogleCodeForTokens(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<GoogleTokenResponse> {
  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: params.code,
      client_id: params.clientId,
      client_secret: params.clientSecret,
      redirect_uri: params.redirectUri,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as GoogleTokenResponse;
  if (!resp.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || `Không thể đổi mã xác thực Google (HTTP ${resp.status}).`
    );
  }
  return data;
}

export async function refreshGoogleAccessToken(params: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<string> {
  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: params.refreshToken,
      client_id: params.clientId,
      client_secret: params.clientSecret,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as GoogleTokenResponse;
  if (!resp.ok || !data.access_token) {
    if (data.error === 'invalid_grant') {
      throw new Error(
        'Phiên kết nối Gmail OAuth đã hết hạn hoặc bị thu hồi. Hãy vào Admin → Email & SMTP và bấm “Kết nối lại Gmail”.'
      );
    }
    throw new Error(
      data.error_description || data.error || `Không thể làm mới token Gmail (HTTP ${resp.status}).`
    );
  }
  return data.access_token;
}

export async function fetchGoogleUserEmail(accessToken: string): Promise<string> {
  const resp = await fetch(GOOGLE_USERINFO_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!resp.ok) return '';
  const data = (await resp.json().catch(() => ({}))) as { email?: string };
  return typeof data.email === 'string' ? data.email.trim() : '';
}

function encodeRfc2047Utf8(text: string): string {
  const clean = text.replace(/[\r\n]+/g, ' ').trim();
  if (!clean) return '';
  if (/^[\x20-\x7E]+$/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

function formatMimeAddress(displayName: string, email: string): string {
  const cleanEmail = email.replace(/[\r\n<>]+/g, '').trim();
  const cleanName = displayName.replace(/[\r\n"\\]+/g, ' ').trim();
  if (!cleanName) return cleanEmail;
  return `${encodeRfc2047Utf8(cleanName)} <${cleanEmail}>`;
}

function buildMultipartMimeMessage(params: {
  fromName: string;
  fromEmail: string;
  to: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): string {
  const boundary = `baohan_alt_${crypto.randomBytes(12).toString('hex')}`;
  const headers: string[] = [
    `From: ${formatMimeAddress(params.fromName, params.fromEmail)}`,
    `To: ${params.to.map((addr) => addr.replace(/[\r\n]+/g, '').trim()).join(', ')}`,
    `Subject: ${encodeRfc2047Utf8(params.subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  if (params.replyTo) {
    headers.push(`Reply-To: ${params.replyTo.replace(/[\r\n]+/g, '').trim()}`);
  }

  const textB64 = Buffer.from(params.text, 'utf8').toString('base64');
  const htmlB64 = Buffer.from(params.html, 'utf8').toString('base64');

  return [
    ...headers,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    textB64,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    htmlB64,
    '',
    `--${boundary}--`,
  ].join('\r\n');
}

export async function sendEmailViaGmailApi(params: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  fromName: string;
  fromEmail: string;
  to: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ id: string; accepted: string[] }> {
  const accessToken = await refreshGoogleAccessToken({
    refreshToken: params.refreshToken,
    clientId: params.clientId,
    clientSecret: params.clientSecret,
  });

  const rawMime = buildMultipartMimeMessage({
    fromName: params.fromName,
    fromEmail: params.fromEmail,
    to: params.to,
    replyTo: params.replyTo,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  const rawBase64Url = Buffer.from(rawMime, 'utf8').toString('base64url');
  const resp = await fetch(GMAIL_SEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: rawBase64Url }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string; status?: string };
  };
  if (!resp.ok) {
    const apiMsg = data?.error?.message || `Gmail API lỗi (HTTP ${resp.status})`;
    if (apiMsg.toLowerCase().includes('gmail api has not been used') || apiMsg.toLowerCase().includes('disabled')) {
      throw new Error(
        'Gmail API chưa được bật trong Google Cloud Project của bạn. Hãy vào Google Cloud Console → APIs & Services → Library → tìm "Gmail API" và bấm Enable.'
      );
    }
    throw new Error(`Gmail API từ chối gửi thư: ${apiMsg}`);
  }

  return {
    id: data.id || 'sent',
    accepted: params.to,
  };
}

export function renderGmailOAuthCallbackHtml(
  success: boolean,
  details?: { email?: string; error?: string }
): string {
  const payload = success
    ? { type: 'GMAIL_OAUTH_SUCCESS', email: details?.email || '' }
    : { type: 'GMAIL_OAUTH_ERROR', error: details?.error || 'Kết nối Gmail thất bại.' };

  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const titleText = success
    ? 'Kết nối Gmail thành công!'
    : 'Kết nối Gmail chưa thành công';
  const bodyText = success
    ? `Đã cấp quyền gửi email${details?.email ? ` cho tài khoản ${details.email}` : ''}. Cửa sổ này sẽ tự động đóng lại.`
    : details?.error || 'Bạn có thể đóng cửa sổ này và thử lại trong trang quản trị.';

  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${esc(titleText)}</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:#FAF6EE; color:#2B1D10; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; padding:24px; }
      .box { max-width:420px; width:100%; background:#fff; border:1px solid #E5DDD0; padding:24px; text-align:center; }
      h1 { font-size:17px; margin:0 0 8px; color:${success ? '#166534' : '#991B1B'}; }
      p { font-size:13px; line-height:1.55; margin:0; color:#5A4633; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>${esc(titleText)}</h1>
      <p>${esc(bodyText)}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          try {
            window.opener.postMessage(msg, window.location.origin);
          } catch (e) {}
          window.close();
        } else {
          setTimeout(function () {
            window.location.href = '/admin';
          }, 1500);
        }
      })();
    </script>
  </body>
</html>`;
}
