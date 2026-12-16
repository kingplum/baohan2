import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  Save,
  Send,
  Server,
  Settings2,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MailerType, SmtpSettingsPublic } from '../types/cms';
import {
  disconnectGmailOAuth,
  fetchAdminSmtpSettings,
  requestGmailOAuthUrl,
  saveAdminSmtpSettings,
  sendTestAdminSmtpEmail,
} from '../utils/api';

interface SmtpSettingsPanelProps {
  adminToken: string | null | undefined;
  initialSmtp?: SmtpSettingsPublic | null;
  onSmtpUpdated?: (next: SmtpSettingsPublic) => void;
  onNotify: (msg: string) => void;
}

const DEFAULT_FORM: SmtpSettingsPublic = {
  enabled: false,
  mailerType: 'gmail_oauth',
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  user: '',
  hasPassword: false,
  usesEnvFallback: false,
  gmailClientId: '',
  hasGmailClientSecret: false,
  gmailUsesEnvFallback: false,
  gmailConnected: false,
  gmailConnectedEmail: '',
  gmailConnectedAt: '',
  gmailRedirectUri: '',
  fromName: 'Bảo Hân Hotel Hạ Long',
  fromEmail: '',
  notifyOnBooking: true,
  notifyEmails: '',
  bookingSubjectPrefix: '[Bảo Hân Hotel] Yêu cầu đặt phòng mới',
  sendGuestConfirmation: false,
  updatedAt: '',
};

export function SmtpSettingsPanel({
  adminToken,
  initialSmtp,
  onSmtpUpdated,
  onNotify,
}: SmtpSettingsPanelProps) {
  const [form, setForm] = useState<SmtpSettingsPublic>(initialSmtp ?? DEFAULT_FORM);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [gmailSecretInput, setGmailSecretInput] = useState('');
  const [showGmailSecret, setShowGmailSecret] = useState(false);
  const [loading, setLoading] = useState(!initialSmtp);
  const [saving, setSaving] = useState(false);
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [disconnectingGmail, setDisconnectingGmail] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPopupPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const reloadFromServer = useCallback(async () => {
    if (!adminToken) return null;
    const smtp = await fetchAdminSmtpSettings(adminToken);
    setForm(smtp);
    onSmtpUpdated?.(smtp);
    return smtp;
  }, [adminToken, onSmtpUpdated]);

  useEffect(() => {
    if (initialSmtp) {
      setForm(initialSmtp);
      setLoading(false);
    }
  }, [initialSmtp]);

  useEffect(() => {
    if (!adminToken) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(!initialSmtp);
    fetchAdminSmtpSettings(adminToken)
      .then((smtp) => {
        if (cancelled) return;
        setForm(smtp);
        onSmtpUpdated?.(smtp);
        setTestEmail((prev) => {
          if (prev) return prev;
          return (
            smtp.notifyEmails.split(/[,\n;]+/)[0]?.trim() ||
            smtp.gmailConnectedEmail ||
            smtp.user ||
            ''
          );
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedback({
            type: 'error',
            text: err instanceof Error ? err.message : 'Không thể tải cấu hình gửi mail.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  // Listen for popup postMessage on exact same origin
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const data = event.data as { type?: string; email?: string; error?: string } | null;
      if (data?.type === 'GMAIL_OAUTH_SUCCESS') {
        stopPopupPolling();
        popupRef.current = null;
        setConnectingGmail(false);
        void reloadFromServer().then((updated) => {
          const emailLabel = data.email || updated?.gmailConnectedEmail || '';
          const msg = emailLabel
            ? `Đã kết nối Gmail (${emailLabel}) và bật gửi mail thành công!`
            : 'Đã kết nối Gmail và bật gửi mail thành công!';
          setFeedback({ type: 'success', text: msg });
          onNotify(msg);
          if (emailLabel) {
            setTestEmail((prev) => prev || emailLabel);
          }
        });
      } else if (data?.type === 'GMAIL_OAUTH_ERROR') {
        stopPopupPolling();
        popupRef.current = null;
        setConnectingGmail(false);
        setFeedback({
          type: 'error',
          text: data.error || 'Kết nối Gmail chưa thành công. Vui lòng thử lại.',
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPopupPolling();
    };
  }, [onNotify, reloadFromServer, stopPopupPolling]);

  const redirectUriDisplay =
    form.gmailRedirectUri || `${window.location.origin}/auth/gmail/callback`;

  const handleCopyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUriDisplay);
      setCopiedUri(true);
      onNotify('Đã sao chép Authorized Redirect URI.');
      window.setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      onNotify('Hãy bôi đen và sao chép đường dẫn Redirect URI thủ công.');
    }
  };

  const applySmtpPreset = (preset: 'gmail_ssl' | 'gmail_tls' | 'custom') => {
    if (preset === 'gmail_ssl') {
      setForm((prev) => ({ ...prev, host: 'smtp.gmail.com', port: 465, secure: true }));
    } else if (preset === 'gmail_tls') {
      setForm((prev) => ({ ...prev, host: 'smtp.gmail.com', port: 587, secure: false }));
    } else {
      setForm((prev) => ({ ...prev, port: 587, secure: false }));
    }
  };

  const persistCurrentSettings = async (overrideMailerType?: MailerType) => {
    if (!adminToken) return null;
    const saved = await saveAdminSmtpSettings(
      {
        enabled: form.enabled,
        mailerType: overrideMailerType ?? form.mailerType,
        host: form.host,
        port: Number(form.port) || 465,
        secure: form.secure,
        user: form.user,
        password: passwordInput.trim() ? passwordInput.trim() : undefined,
        gmailClientId: form.gmailClientId,
        gmailClientSecret: gmailSecretInput.trim() ? gmailSecretInput.trim() : undefined,
        fromName: form.fromName,
        fromEmail: form.fromEmail,
        notifyOnBooking: form.notifyOnBooking,
        notifyEmails: form.notifyEmails,
        bookingSubjectPrefix: form.bookingSubjectPrefix,
        sendGuestConfirmation: form.sendGuestConfirmation,
      },
      adminToken
    );
    setForm(saved);
    setPasswordInput('');
    setGmailSecretInput('');
    onSmtpUpdated?.(saved);
    return saved;
  };

  const handleSave = async () => {
    if (!adminToken) return;
    setSaving(true);
    setFeedback(null);
    try {
      await persistCurrentSettings();
      setFeedback({ type: 'success', text: 'Đã lưu cấu hình gửi mail & danh sách email nhận thông báo.' });
      onNotify('Đã lưu cấu hình Email & SMTP.');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể lưu cấu hình gửi mail.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConnectGmail = async () => {
    if (!adminToken) return;
    setConnectingGmail(true);
    setFeedback(null);
    try {
      // Save Client ID / Client Secret and settings first so the server has the latest keys
      const saved = await persistCurrentSettings('gmail_oauth');
      if (!saved?.gmailClientId || !saved?.hasGmailClientSecret) {
        setConnectingGmail(false);
        setFeedback({
          type: 'error',
          text: 'Vui lòng nhập đầy đủ Client ID (App Key) và Client Secret (Secret Key) trước khi xin quyền Gmail.',
        });
        return;
      }

      const { url } = await requestGmailOAuthUrl(adminToken);
      const popup = window.open(url, 'gmail_oauth_popup', 'width=560,height=680');
      if (!popup) {
        setConnectingGmail(false);
        setFeedback({
          type: 'error',
          text: 'Trình duyệt đang chặn cửa sổ bật lên (Popup). Hãy cho phép Popup cho trang này rồi bấm lại.',
        });
        return;
      }

      popupRef.current = popup;
      stopPopupPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPopupPolling();
        popupRef.current = null;
        setConnectingGmail(false);
        try {
          const refreshed = await reloadFromServer();
          if (refreshed?.gmailConnected) {
            const msg = refreshed.gmailConnectedEmail
              ? `Đã kết nối Gmail (${refreshed.gmailConnectedEmail}) thành công!`
              : 'Đã kết nối Gmail thành công!';
            setFeedback({ type: 'success', text: msg });
            onNotify(msg);
          }
        } catch {
          // Ignore transient status refresh error when user manually closed popup
        }
      }, 500);
    } catch (err) {
      setConnectingGmail(false);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể khởi tạo kết nối Gmail.',
      });
    }
  };

  const handleDisconnectGmail = async () => {
    if (!adminToken) return;
    setDisconnectingGmail(true);
    setFeedback(null);
    try {
      const saved = await disconnectGmailOAuth(adminToken);
      setForm(saved);
      onSmtpUpdated?.(saved);
      setFeedback({ type: 'success', text: 'Đã ngắt kết nối tài khoản Gmail OAuth.' });
      onNotify('Đã ngắt kết nối Gmail.');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể ngắt kết nối Gmail.',
      });
    } finally {
      setDisconnectingGmail(false);
    }
  };

  const handleClearSecret = async (which: 'smtp_password' | 'gmail_secret') => {
    if (!adminToken) return;
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await saveAdminSmtpSettings(
        which === 'gmail_secret' ? { clearGmailClientSecret: true } : { clearPassword: true },
        adminToken
      );
      setForm(saved);
      if (which === 'gmail_secret') setGmailSecretInput('');
      else setPasswordInput('');
      onSmtpUpdated?.(saved);
      onNotify(
        which === 'gmail_secret'
          ? 'Đã xóa Client Secret đã lưu trên máy chủ.'
          : 'Đã xóa mật khẩu SMTP đã lưu trên máy chủ.'
      );
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể xóa khóa bảo mật.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!adminToken) return;
    setTesting(true);
    setFeedback(null);
    try {
      const result = await sendTestAdminSmtpEmail(
        {
          mailerType: form.mailerType,
          host: form.host,
          port: Number(form.port) || 465,
          secure: form.secure,
          user: form.user,
          password: passwordInput.trim() ? passwordInput.trim() : undefined,
          gmailClientId: form.gmailClientId,
          gmailClientSecret: gmailSecretInput.trim() ? gmailSecretInput.trim() : undefined,
          fromName: form.fromName,
          fromEmail: form.fromEmail,
          notifyEmails: form.notifyEmails,
          testEmail: testEmail.trim() || undefined,
        },
        adminToken
      );
      setFeedback({ type: 'success', text: result.message });
      onNotify('Đã gửi email kiểm tra thành công.');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gửi email kiểm tra thất bại.',
      });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-neutral-200 rounded-xl p-8 flex items-center justify-center gap-2 text-xs text-neutral-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#8A6B3E]" />
        Đang tải cấu hình Email &amp; SMTP...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Main Mailer Card */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#8A6B3E]" />
                Cấu hình Gửi Mail (Gmail OAuth / SMTP)
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                  form.enabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                }`}
              >
                {form.enabled ? 'Đang bật gửi mail' : 'Đang tắt gửi mail'}
              </span>
            </div>
            <p className="text-xs text-neutral-500 leading-relaxed">
              Hỗ trợ kết nối <strong>Google / Gmail OAuth 2.0</strong> (nhập Client ID &amp; Client Secret rồi bấm xin quyền giống WP Mail SMTP, không cần App Password) hoặc <strong>SMTP truyền thống</strong>.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={form.enabled}
            onClick={() => setForm((prev) => ({ ...prev, enabled: !prev.enabled }))}
            className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors shrink-0 ${
              form.enabled
                ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                : 'bg-neutral-100 text-neutral-700 border-neutral-200 hover:bg-neutral-200'
            }`}
          >
            <span
              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                form.enabled ? 'bg-white/30' : 'bg-neutral-300'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  form.enabled ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>{form.enabled ? 'Đang bật gửi mail' : 'Bật gửi mail'}</span>
          </button>
        </div>

        {/* Mailer Type Switcher (WP Mail SMTP style) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-neutral-200">
          <button
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, mailerType: 'gmail_oauth' }))}
            className={`text-left p-4 rounded-xl border transition-all ${
              form.mailerType === 'gmail_oauth'
                ? 'border-[#4A2E14] bg-[#FAF6EE] ring-1 ring-[#4A2E14]'
                : 'border-neutral-200 hover:border-neutral-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
                <KeyRound className="w-4 h-4 text-[#8A6B3E]" />
                Google / Gmail (OAuth 2.0)
              </span>
              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                Giống WP Mail SMTP
              </span>
            </div>
            <p className="text-[11px] text-neutral-600 leading-relaxed">
              Nhập Client ID &amp; Client Secret từ Google Cloud rồi bấm nút cấp quyền qua Google. Không cần App Password, gửi qua Gmail API (HTTPS) không bị chặn cổng trên VPS.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, mailerType: 'smtp' }))}
            className={`text-left p-4 rounded-xl border transition-all ${
              form.mailerType === 'smtp'
                ? 'border-[#4A2E14] bg-[#FAF6EE] ring-1 ring-[#4A2E14]'
                : 'border-neutral-200 hover:border-neutral-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
                <Server className="w-4 h-4 text-[#8A6B3E]" />
                SMTP truyền thống
              </span>
              <span className="px-1.5 py-0.5 text-[10px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200 rounded">
                Host / Port / Pass
              </span>
            </div>
            <p className="text-[11px] text-neutral-600 leading-relaxed">
              Kết nối trực tiếp máy chủ SMTP tên miền riêng (Zoho, Yandex, Hosting Mail...) hoặc Gmail bằng Mật khẩu ứng dụng (App Password).
            </p>
          </button>
        </div>

        {/* MODE 1: GMAIL OAUTH 2.0 (WP MAIL SMTP STYLE) */}
        {form.mailerType === 'gmail_oauth' && (
          <div className="space-y-4 pt-2">
            {/* Redirect URI Box */}
            <div className="rounded-xl border border-neutral-200 bg-neutral-50/80 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-800">
                  Authorized Redirect URI (Dán vào Google Cloud Console)
                </label>
                <a
                  href="https://console.cloud.google.com/apis/credentials"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A6B3E] hover:underline"
                >
                  Mở Google Cloud Credentials
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={redirectUriDisplay}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white border border-neutral-200 rounded-lg text-neutral-800"
                />
                <button
                  type="button"
                  onClick={handleCopyRedirectUri}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-neutral-300 text-neutral-800 rounded-lg hover:bg-neutral-50 shrink-0"
                >
                  {copiedUri ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Sao chép
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Client ID & Client Secret */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Client ID (App Key)
                </label>
                <input
                  type="text"
                  value={form.gmailClientId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, gmailClientId: e.target.value }))
                  }
                  placeholder="xxxxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
                  autoComplete="off"
                  className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-neutral-700">
                    Client Secret (Secret Key)
                  </label>
                  {form.hasGmailClientSecret && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                      <ShieldCheck className="w-3 h-3" />
                      {form.gmailUsesEnvFallback ? 'Đang dùng .env' : 'Đã lưu Secret'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showGmailSecret ? 'text' : 'password'}
                      value={gmailSecretInput}
                      onChange={(e) => setGmailSecretInput(e.target.value)}
                      placeholder={
                        form.hasGmailClientSecret
                          ? 'Để trống để giữ nguyên Client Secret đã lưu'
                          : 'GOCSPX-xxxxxxxxxxxxxxxxxxxxxxxx'
                      }
                      autoComplete="new-password"
                      className="w-full pl-3 pr-9 py-2 text-xs font-mono border border-neutral-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGmailSecret((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                      aria-label={showGmailSecret ? 'Ẩn Client Secret' : 'Hiện Client Secret'}
                    >
                      {showGmailSecret ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  {form.hasGmailClientSecret && !form.gmailUsesEnvFallback && (
                    <button
                      type="button"
                      onClick={() => handleClearSecret('gmail_secret')}
                      disabled={saving}
                      title="Xóa Client Secret đã lưu"
                      className="p-2 text-neutral-400 hover:text-red-600 border border-neutral-200 rounded-lg hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Authorization Action Box */}
            <div
              className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                form.gmailConnected
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-[#FAF6EE] border-[#E7D8C0]'
              }`}
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  {form.gmailConnected ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Link2 className="w-4 h-4 text-[#8A6B3E] shrink-0" />
                  )}
                  <p className="text-xs font-semibold text-neutral-900">
                    {form.gmailConnected
                      ? `Đã kết nối Gmail: ${form.gmailConnectedEmail || 'Tài khoản Google'}`
                      : 'Bước tiếp theo: Cấp quyền gửi email qua Google'}
                  </p>
                </div>
                <p className="text-[11px] text-neutral-600 pl-6">
                  {form.gmailConnected
                    ? `Kết nối lúc ${
                        form.gmailConnectedAt
                          ? new Date(form.gmailConnectedAt).toLocaleString('vi-VN')
                          : 'vừa xong'
                      }. Bạn có thể gửi email thử ngay bên dưới hoặc đổi sang tài khoản Gmail khác.`
                    : 'Sau khi dán Client ID và Client Secret ở trên, bấm nút bên phải để đăng nhập Google và cấp quyền gửi mail.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleConnectGmail}
                  disabled={connectingGmail || saving || disconnectingGmail}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#4A2E14] text-white rounded-lg hover:bg-[#5E3B1B] disabled:opacity-50 whitespace-nowrap"
                >
                  {connectingGmail ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  {form.gmailConnected
                    ? 'Kết nối lại / Đổi Gmail'
                    : 'Lưu & Kết nối Gmail (Xin quyền gửi mail)'}
                </button>

                {form.gmailConnected && (
                  <button
                    type="button"
                    onClick={handleDisconnectGmail}
                    disabled={disconnectingGmail || connectingGmail}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    {disconnectingGmail ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Unlink className="w-3.5 h-3.5" />
                    )}
                    Ngắt kết nối
                  </button>
                )}
              </div>
            </div>

            {/* Compact 4-step Setup Instructions */}
            <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-4 py-3 text-[11px] text-neutral-600 space-y-1 leading-relaxed">
              <p className="font-semibold text-neutral-800">
                Hướng dẫn tạo Client ID &amp; Client Secret trên Google Cloud (tương tự WP Mail SMTP):
              </p>
              <p>
                1. Vào <strong>Google Cloud Console</strong> → tạo Project mới → vào <strong>APIs &amp; Services → Library</strong> → tìm <strong>Gmail API</strong> và bấm <strong>Enable</strong>.
              </p>
              <p>
                2. Vào <strong>OAuth consent screen</strong> (Google Auth Platform) → chọn <strong>External</strong> → thêm địa chỉ Gmail của bạn vào mục <strong>Test users</strong> (hoặc bấm Publish App).
              </p>
              <p>
                3. Vào <strong>Credentials → Create Credentials → OAuth client ID</strong> → chọn <strong>Web application</strong> → dán <strong>Authorized Redirect URI</strong> ở trên vào mục <em>Authorized redirect URIs</em>.
              </p>
              <p>
                4. Dán <strong>Client ID</strong> và <strong>Client Secret</strong> vừa tạo vào 2 ô phía trên rồi bấm <strong>Lưu &amp; Kết nối Gmail</strong>.
              </p>
            </div>
          </div>
        )}

        {/* MODE 2: CLASSIC SMTP */}
        {form.mailerType === 'smtp' && (
          <div className="space-y-4 pt-2">
            {/* Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-neutral-500 mr-1">Cấu hình nhanh:</span>
              <button
                type="button"
                onClick={() => applySmtpPreset('gmail_ssl')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  form.host === 'smtp.gmail.com' && form.port === 465 && form.secure
                    ? 'bg-[#FAF6EE] text-[#4A2E14] border-[#C9AD82]'
                    : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                Gmail (SSL · Cổng 465)
              </button>
              <button
                type="button"
                onClick={() => applySmtpPreset('gmail_tls')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  form.host === 'smtp.gmail.com' && form.port === 587 && !form.secure
                    ? 'bg-[#FAF6EE] text-[#4A2E14] border-[#C9AD82]'
                    : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                Gmail (TLS · Cổng 587)
              </button>
              <button
                type="button"
                onClick={() => applySmtpPreset('custom')}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
              >
                SMTP tên miền riêng
              </button>
            </div>

            {/* Server Connection Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-6">
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Máy chủ SMTP (Host)
                </label>
                <input
                  type="text"
                  value={form.host}
                  onChange={(e) => setForm((prev) => ({ ...prev, host: e.target.value }))}
                  placeholder="smtp.gmail.com"
                  className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Cổng (Port)
                </label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={form.port}
                  onChange={(e) => {
                    const nextPort = Number(e.target.value) || 465;
                    setForm((prev) => ({
                      ...prev,
                      port: nextPort,
                      secure: nextPort === 465 ? true : nextPort === 587 ? false : prev.secure,
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Mã hóa kết nối
                </label>
                <select
                  value={form.secure ? 'ssl' : 'starttls'}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, secure: e.target.value === 'ssl' }))
                  }
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="ssl">SSL/TLS (Cổng 465)</option>
                  <option value="starttls">STARTTLS (Cổng 587)</option>
                </select>
              </div>
            </div>

            {/* Credentials */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Tài khoản SMTP (Username / Email)
                </label>
                <input
                  type="email"
                  value={form.user}
                  onChange={(e) => setForm((prev) => ({ ...prev, user: e.target.value }))}
                  placeholder="khachsanbaohan@gmail.com"
                  autoComplete="off"
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-neutral-700">
                    Mật khẩu SMTP / Gmail App Password
                  </label>
                  {form.hasPassword && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                      <ShieldCheck className="w-3 h-3" />
                      {form.usesEnvFallback ? 'Đang dùng .env' : 'Đã lưu mật khẩu'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={
                        form.hasPassword
                          ? 'Để trống để giữ nguyên mật khẩu đã lưu'
                          : 'Nhập mật khẩu SMTP hoặc 16 ký tự App Password'
                      }
                      autoComplete="new-password"
                      className="w-full pl-3 pr-9 py-2 text-xs font-mono border border-neutral-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  {form.hasPassword && !form.usesEnvFallback && (
                    <button
                      type="button"
                      onClick={() => handleClearSecret('smtp_password')}
                      disabled={saving}
                      title="Xóa mật khẩu SMTP đã lưu"
                      className="p-2 text-neutral-400 hover:text-red-600 border border-neutral-200 rounded-lg hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sender Display */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-200">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Tên người gửi hiển thị (From Name)
            </label>
            <input
              type="text"
              value={form.fromName}
              onChange={(e) => setForm((prev) => ({ ...prev, fromName: e.target.value }))}
              placeholder="Bảo Hân Hotel Hạ Long"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Email người gửi (From Email — để trống sẽ tự lấy email đã kết nối)
            </label>
            <input
              type="email"
              value={form.fromEmail}
              onChange={(e) => setForm((prev) => ({ ...prev, fromEmail: e.target.value }))}
              placeholder={
                form.mailerType === 'gmail_oauth'
                  ? form.gmailConnectedEmail || 'khachsanbaohan@gmail.com'
                  : form.user || 'khachsanbaohan@gmail.com'
              }
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Booking Notification Recipients Card */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#8A6B3E]" />
              Email nhận thông báo Yêu cầu Đặt phòng
            </h3>
            <p className="text-xs text-neutral-500 mt-1">
              Mỗi khi khách gửi form đặt phòng trên website, hệ thống vừa lưu vào mục Yêu cầu Đặt phòng trong Admin vừa gửi email chi tiết tới các địa chỉ bên dưới.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={form.notifyOnBooking}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notifyOnBooking: e.target.checked }))
              }
              className="w-4 h-4 rounded accent-[#4A2E14]"
            />
            Gửi mail khi có đặt phòng mới
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Danh sách Email nhận thông báo (cách nhau bởi dấu phẩy hoặc xuống dòng, tối đa 10 email)
            </label>
            <textarea
              rows={2}
              value={form.notifyEmails}
              onChange={(e) => setForm((prev) => ({ ...prev, notifyEmails: e.target.value }))}
              placeholder="letan@baohanhotel.vn, quanly@baohanhotel.vn"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Tiền tố tiêu đề email thông báo
            </label>
            <input
              type="text"
              value={form.bookingSubjectPrefix}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, bookingSubjectPrefix: e.target.value }))
              }
              placeholder="[Bảo Hân Hotel] Yêu cầu đặt phòng mới"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-neutral-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.sendGuestConfirmation}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, sendGuestConfirmation: e.target.checked }))
                }
                className="w-4 h-4 rounded accent-[#4A2E14]"
              />
              Gửi thêm email xác nhận tự động cho khách hàng
            </label>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{feedback.text}</span>
        </div>
      )}

      {/* Save & Test Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex-1 max-w-md">
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Gửi email kiểm tra
          </label>
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Nhập email nhận thư thử..."
              className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg"
            />
            <button
              type="button"
              onClick={handleSendTest}
              disabled={testing || saving || connectingGmail}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-neutral-300 text-neutral-800 rounded-lg hover:bg-neutral-50 disabled:opacity-50 whitespace-nowrap"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#8A6B3E]" />
              )}
              Gửi thử
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || testing || connectingGmail}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#4A2E14] text-white rounded-lg hover:bg-[#5E3B1B] disabled:opacity-50 shrink-0"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Lưu cấu hình
        </button>
      </div>
    </div>
  );
}

interface BookingEmailNotifyCardProps {
  adminToken: string | null | undefined;
  smtp: SmtpSettingsPublic | null;
  onSmtpUpdated: (next: SmtpSettingsPublic) => void;
  onOpenSmtpConfig: () => void;
  onNotify: (msg: string) => void;
}

export function BookingEmailNotifyCard({
  adminToken,
  smtp,
  onSmtpUpdated,
  onOpenSmtpConfig,
  onNotify,
}: BookingEmailNotifyCardProps) {
  const [notifyEmails, setNotifyEmails] = useState(smtp?.notifyEmails ?? '');
  const [notifyOnBooking, setNotifyOnBooking] = useState(smtp?.notifyOnBooking ?? true);
  const [sendGuestConfirmation, setSendGuestConfirmation] = useState(
    smtp?.sendGuestConfirmation ?? false
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!smtp) return;
    setNotifyEmails(smtp.notifyEmails);
    setNotifyOnBooking(smtp.notifyOnBooking);
    setSendGuestConfirmation(smtp.sendGuestConfirmation);
  }, [smtp]);

  const isGmailReady = Boolean(
    smtp?.enabled &&
      smtp.mailerType === 'gmail_oauth' &&
      smtp.gmailClientId &&
      smtp.hasGmailClientSecret &&
      smtp.gmailConnected
  );
  const isClassicSmtpReady = Boolean(
    smtp?.enabled && smtp.mailerType === 'smtp' && smtp.user && smtp.hasPassword
  );
  const isMailReady = isGmailReady || isClassicSmtpReady;

  const handleQuickSave = async () => {
    if (!adminToken) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const saved = await saveAdminSmtpSettings(
        {
          notifyEmails,
          notifyOnBooking,
          sendGuestConfirmation,
        },
        adminToken
      );
      onSmtpUpdated(saved);
      onNotify('Đã lưu danh sách email nhận thông báo đặt phòng.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu email nhận thông báo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#8A6B3E]" />
              Email nhận thông báo khi có đặt phòng mới
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                isMailReady
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {isGmailReady ? (
                <>
                  <Check className="w-3 h-3" />
                  Gmail OAuth đang hoạt động
                  {smtp?.gmailConnectedEmail ? ` (${smtp.gmailConnectedEmail})` : ''}
                </>
              ) : isClassicSmtpReady ? (
                <>
                  <Check className="w-3 h-3" />
                  SMTP đang hoạt động ({smtp?.host})
                </>
              ) : (
                'Chưa bật / chưa kết nối gửi mail'
              )}
            </span>
          </div>
          <p className="text-xs text-neutral-500">
            Nhập một hoặc nhiều địa chỉ email lễ tân / quản lý (cách nhau bằng dấu phẩy) để nhận thông báo ngay khi khách đặt phòng.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSmtpConfig}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#4A2E14] bg-[#FAF6EE] border border-[#DFC9A8] rounded-lg hover:bg-[#F3E9D8] shrink-0 whitespace-nowrap"
        >
          <Settings2 className="w-3.5 h-3.5" />
          Cài đặt Gmail / SMTP
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <input
          type="text"
          value={notifyEmails}
          onChange={(e) => setNotifyEmails(e.target.value)}
          placeholder="letan@baohanhotel.vn, quanly@baohanhotel.vn"
          className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg"
        />

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs text-neutral-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={notifyOnBooking}
              onChange={(e) => setNotifyOnBooking(e.target.checked)}
              className="w-4 h-4 rounded accent-[#4A2E14]"
            />
            Bật nhận mail
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-neutral-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sendGuestConfirmation}
              onChange={(e) => setSendGuestConfirmation(e.target.checked)}
              className="w-4 h-4 rounded accent-[#4A2E14]"
            />
            Mail xác nhận cho khách
          </label>

          <button
            type="button"
            onClick={handleQuickSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#4A2E14] text-white rounded-lg hover:bg-[#5E3B1B] disabled:opacity-50 whitespace-nowrap"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Lưu email nhận
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs text-red-600 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {errorMsg}
        </p>
      )}
    </div>
  );
}
