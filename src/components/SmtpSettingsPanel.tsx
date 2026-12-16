import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Save,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SmtpSettingsPublic } from '../types/cms';
import {
  fetchAdminSmtpSettings,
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
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  user: '',
  hasPassword: false,
  usesEnvFallback: false,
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
  const [loading, setLoading] = useState(!initialSmtp);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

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
        if (!testEmail) {
          const firstRecipient = smtp.notifyEmails.split(/[,\n;]+/)[0]?.trim() || smtp.user || '';
          setTestEmail(firstRecipient);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedback({
            type: 'error',
            text: err instanceof Error ? err.message : 'Không thể tải cấu hình SMTP.',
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

  const applyPreset = (preset: 'gmail_ssl' | 'gmail_tls' | 'custom') => {
    if (preset === 'gmail_ssl') {
      setForm((prev) => ({ ...prev, host: 'smtp.gmail.com', port: 465, secure: true }));
    } else if (preset === 'gmail_tls') {
      setForm((prev) => ({ ...prev, host: 'smtp.gmail.com', port: 587, secure: false }));
    } else {
      setForm((prev) => ({ ...prev, port: 587, secure: false }));
    }
  };

  const handleSave = async () => {
    if (!adminToken) return;
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await saveAdminSmtpSettings(
        {
          enabled: form.enabled,
          host: form.host,
          port: Number(form.port) || 465,
          secure: form.secure,
          user: form.user,
          password: passwordInput.trim() ? passwordInput.trim() : undefined,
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
      onSmtpUpdated?.(saved);
      setFeedback({ type: 'success', text: 'Đã lưu cấu hình SMTP & email nhận thông báo.' });
      onNotify('Đã lưu cấu hình SMTP.');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể lưu cấu hình SMTP.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearPassword = async () => {
    if (!adminToken) return;
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await saveAdminSmtpSettings({ clearPassword: true }, adminToken);
      setForm(saved);
      setPasswordInput('');
      onSmtpUpdated?.(saved);
      onNotify('Đã xóa mật khẩu SMTP đã lưu trên máy chủ.');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể xóa mật khẩu SMTP.',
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
          host: form.host,
          port: Number(form.port) || 465,
          secure: form.secure,
          user: form.user,
          password: passwordInput.trim() ? passwordInput.trim() : undefined,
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
        Đang tải cấu hình SMTP...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Main SMTP Card */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#8A6B3E]" />
                Cấu hình máy chủ gửi Mail (SMTP / Gmail)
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
              Kết nối Gmail hoặc máy chủ SMTP riêng để tự động gửi email thông báo khi có khách đặt phòng. Mật khẩu ứng dụng được lưu riêng trên máy chủ, không gửi ra trình duyệt khách.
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
            <span>{form.enabled ? 'Đang bật SMTP' : 'Bật gửi SMTP'}</span>
          </button>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-200">
          <span className="text-[11px] font-medium text-neutral-500 mr-1">Cấu hình nhanh:</span>
          <button
            type="button"
            onClick={() => applyPreset('gmail_ssl')}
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
            onClick={() => applyPreset('gmail_tls')}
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
            onClick={() => applyPreset('custom')}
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
              Tài khoản Gmail / SMTP Username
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
                Mật khẩu ứng dụng (Gmail App Password)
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
                      : 'Nhập 16 ký tự App Password của Gmail'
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
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              {form.hasPassword && !form.usesEnvFallback && (
                <button
                  type="button"
                  onClick={handleClearPassword}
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

        {/* Gmail App Password Helper Note */}
        <div className="rounded-lg bg-[#FAF6EE] border border-[#E7D8C0] px-4 py-3 text-[11px] text-[#5B432C] space-y-1">
          <p className="font-semibold text-[#4A2E14]">Hướng dẫn lấy Mật khẩu ứng dụng Gmail (App Password):</p>
          <p>
            1. Bật <strong>Xác minh 2 bước (2-Step Verification)</strong> trong tài khoản Google của bạn.
          </p>
          <p>
            2. Truy cập mục <strong>Mật khẩu ứng dụng (App Passwords)</strong> trong Google Account → tạo tên “Bao Han Hotel” → sao chép chuỗi 16 ký tự dán vào ô trên.
          </p>
        </div>

        {/* Sender Display */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-neutral-200">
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
              Email người gửi (From Email — để trống sẽ dùng tài khoản SMTP)
            </label>
            <input
              type="email"
              value={form.fromEmail}
              onChange={(e) => setForm((prev) => ({ ...prev, fromEmail: e.target.value }))}
              placeholder={form.user || 'khachsanbaohan@gmail.com'}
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
            Gửi email kiểm tra kết nối SMTP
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
              disabled={testing || saving}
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
          disabled={saving || testing}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#4A2E14] text-white rounded-lg hover:bg-[#5E3B1B] disabled:opacity-50 shrink-0"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Lưu cấu hình SMTP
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

  const isSmtpReady = Boolean(smtp?.enabled && smtp?.user && smtp?.hasPassword);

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
                isSmtpReady
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {isSmtpReady ? (
                <>
                  <Check className="w-3 h-3" />
                  SMTP đang hoạt động ({smtp?.host})
                </>
              ) : (
                'Chưa bật / chưa cấu hình SMTP'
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
          Cài đặt SMTP (Gmail)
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
