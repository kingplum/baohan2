import { ArrowLeft, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  AuthStatusResponse,
  fetchAuthStatus,
  loginAdminPasscode,
  setupAdminPasscode,
} from '../utils/api';

interface AdminAuthModalProps {
  isOpen: boolean;
  variant?: 'modal' | 'page';
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

export function AdminAuthModal({
  isOpen,
  variant = 'modal',
  onClose,
  onAuthenticated,
}: AdminAuthModalProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoadingStatus(true);
    setErrorMsg('');
    setPasscode('');
    setConfirmPasscode('');

    fetchAuthStatus()
      .then((res) => {
        if (!cancelled) setStatus(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Không thể kết nối máy chủ xác thực.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isSetup = Boolean(status?.needsSetup);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isSetup) {
      if (passcode.trim().length < 6) {
        setErrorMsg('Mật khẩu quản trị cần tối thiểu 6 ký tự.');
        return;
      }
      if (passcode.trim() !== confirmPasscode.trim()) {
        setErrorMsg('Mật khẩu xác nhận chưa trùng khớp.');
        return;
      }
    } else if (!passcode.trim()) {
      setErrorMsg('Vui lòng nhập mật khẩu quản trị.');
      return;
    }

    setSubmitting(true);
    try {
      const token = isSetup
        ? await setupAdminPasscode(passcode.trim())
        : await loginAdminPasscode(passcode.trim());
      onAuthenticated(token);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Xác thực không thành công.');
    } finally {
      setSubmitting(false);
    }
  };

  const card = (
    <div
      className="relative w-full max-w-md bg-[#FAF6EE] border border-[#DFC9A8] rounded-xl shadow-2xl overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-6 py-4 bg-[#4A2E14] text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {isSetup ? (
            <ShieldCheck className="w-5 h-5 text-[#E7C697]" />
          ) : (
            <Lock className="w-5 h-5 text-[#E7C697]" />
          )}
          <h2 className="text-sm font-semibold">
            {isSetup ? 'Thiết lập mật khẩu Quản trị CMS' : 'Đăng nhập Quản trị CMS'}
          </h2>
        </div>
        {variant === 'modal' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {loadingStatus ? (
          <p className="text-xs text-[#6E5640] py-4 text-center">
            Đang kiểm tra cấu hình bảo mật...
          </p>
        ) : (
          <>
            <p className="text-xs text-[#583011]/85 leading-relaxed">
              {isSetup
                ? 'Đây là lần truy cập quản trị đầu tiên (chưa đặt biến ADMIN_PASSCODE trong .env). Hãy tạo mật khẩu quản trị để bảo vệ dữ liệu CMS và danh sách đặt phòng.'
                : 'Nhập mật khẩu quản trị để truy cập hệ thống quản lý nội dung Bảo Hân Hotel.'}
            </p>

            <div>
              <label className="block text-xs font-medium text-[#4A2E14] mb-1">
                {isSetup ? 'Mật khẩu quản trị mới (tối thiểu 6 ký tự)' : 'Mật khẩu quản trị'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#A47B48] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  autoFocus
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#D8C5A8] rounded-lg focus:outline-none focus:border-[#A47B48]"
                />
              </div>
            </div>

            {isSetup && (
              <div>
                <label className="block text-xs font-medium text-[#4A2E14] mb-1">
                  Xác nhận mật khẩu
                </label>
                <input
                  type="password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D8C5A8] rounded-lg focus:outline-none focus:border-[#A47B48]"
                />
              </div>
            )}

            {errorMsg && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#D8C5A8] text-[#583011] rounded-lg hover:bg-white"
              >
                {variant === 'page' && <ArrowLeft className="w-3.5 h-3.5" />}
                {variant === 'page' ? 'Quay về trang chủ' : 'Hủy'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-xs font-semibold bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Đang xử lý...'
                  : isSetup
                    ? 'Lưu mật khẩu & Vào CMS'
                    : 'Đăng nhập'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );

  if (variant === 'page') {
    return (
      <main className="min-h-screen bg-[#EFE5D2] flex flex-col items-center justify-center p-4 notranslate">
        <div className="mb-6 text-center">
          <p className="font-display text-2xl sm:text-3xl font-semibold tracking-[0.06em] uppercase text-[#4A2E14]">
            BẢO HÂN HOTEL
          </p>
          <p className="text-xs text-[#6E5640] mt-1 tracking-wider uppercase">
            Cổng Quản Trị Hệ Thống (/admin)
          </p>
        </div>
        {card}
      </main>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4 notranslate"
      role="dialog"
      aria-modal="true"
      aria-label="Xác thực quản trị CMS"
      onClick={onClose}
    >
      {card}
    </div>
  );
}
