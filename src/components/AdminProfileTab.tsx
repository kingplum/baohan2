import {
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Mail,
  Phone,
  Save,
  ShieldAlert,
  UserCircle2,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import type { AdminProfile, MediaItem } from '../types/cms';
import {
  changeAdminPassword,
  fetchAdminProfile,
  updateAdminProfile,
} from '../utils/api';
import { resolveMedia } from '../utils/storage';
import { ResilientImage } from './ResilientImage';

interface AdminProfileTabProps {
  adminToken: string;
  mediaLibrary: MediaItem[];
  onOpenMediaPicker: (currentMediaId: string, onPicked: (newId: string) => void) => void;
  onTokenRefreshed: (newToken: string) => void;
  onProfileUpdated: (profile: AdminProfile) => void;
  onNotify: (msg: string) => void;
}

export function AdminProfileTab({
  adminToken,
  mediaLibrary,
  onOpenMediaPicker,
  onTokenRefreshed,
  onProfileUpdated,
  onNotify,
}: AdminProfileTabProps) {
  const [loading, setLoading] = useState(true);
  const [usesEnvPasscode, setUsesEnvPasscode] = useState(false);
  const [passwordUpdatedAt, setPasswordUpdatedAt] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchAdminProfile(adminToken)
      .then((res) => {
        if (cancelled) return;
        setFullName(res.profile.fullName);
        setRoleTitle(res.profile.roleTitle);
        setEmail(res.profile.email);
        setPhone(res.profile.phone);
        setAvatarUrl(res.profile.avatarUrl);
        setBio(res.profile.bio);
        setUpdatedAt(res.profile.updatedAt);
        setUsesEnvPasscode(res.usesEnvPasscode);
        setPasswordUpdatedAt(res.passwordUpdatedAt);
        onProfileUpdated(res.profile);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setProfileError(
            err instanceof Error ? err.message : 'Không thể tải thông tin hồ sơ quản trị viên.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [adminToken, onProfileUpdated]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError('');

    if (!fullName.trim()) {
      setProfileError('Vui lòng nhập họ và tên quản trị viên.');
      return;
    }

    setSavingProfile(true);
    try {
      const saved = await updateAdminProfile(
        {
          fullName: fullName.trim(),
          roleTitle: roleTitle.trim(),
          email: email.trim(),
          phone: phone.trim(),
          avatarUrl: avatarUrl.trim(),
          bio: bio.trim(),
        },
        adminToken
      );
      setUpdatedAt(saved.updatedAt);
      onProfileUpdated(saved);
      onNotify('Đã lưu thông tin hồ sơ quản trị viên.');
    } catch (err: unknown) {
      setProfileError(
        err instanceof Error ? err.message : 'Không thể lưu thông tin hồ sơ.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!currentPassword.trim()) {
      setPasswordError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.trim().length < 6) {
      setPasswordError('Mật khẩu mới cần tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setPasswordError('Mật khẩu xác nhận chưa trùng khớp.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await changeAdminPassword(
        currentPassword.trim(),
        newPassword.trim(),
        adminToken
      );
      onTokenRefreshed(res.token);
      setPasswordUpdatedAt(res.passwordUpdatedAt);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Đã đổi mật khẩu đăng nhập /admin thành công.');
      onNotify('Đã cập nhật mật khẩu quản trị mới.');
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error ? err.message : 'Không thể đổi mật khẩu lúc này.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl bg-white border border-neutral-200 rounded-xl p-8 text-center text-xs text-neutral-500">
        Đang tải hồ sơ quản trị viên...
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* 1. Admin Profile Info Card */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
              <UserCircle2 className="w-4 h-4 text-[#A47B48]" />
              Hồ sơ Quản trị viên
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Thông tin tài khoản quản trị được lưu bảo mật trong cơ sở dữ liệu hệ thống.
            </p>
          </div>
          {updatedAt && (
            <span className="text-[11px] text-neutral-400 tabular-nums">
              Cập nhật: {new Date(updatedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        {/* Avatar Row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-20 h-20 rounded-full overflow-hidden border border-[#DFC9A8] bg-[#FAF6EE] flex items-center justify-center shrink-0">
            {avatarUrl ? (
              <ResilientImage
                src={avatarUrl}
                alt={fullName || 'Admin Avatar'}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserCircle2 className="w-10 h-10 text-[#A47B48]" />
            )}
          </div>
          <div className="space-y-2 flex-1 min-w-0">
            <p className="text-xs font-medium text-neutral-800">Ảnh đại diện quản trị</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenMediaPicker('', (newMediaId) => {
                    const picked = resolveMedia(mediaLibrary, newMediaId);
                    if (picked?.url) {
                      setAvatarUrl(picked.url);
                    }
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Chọn từ Thư viện Media
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="px-3 py-1.5 text-xs text-neutral-500 hover:text-red-600 border border-neutral-200 rounded-lg"
                >
                  Xóa ảnh
                </button>
              )}
            </div>
            <input
              type="text"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="Hoặc dán đường dẫn ảnh (https://... hoặc /assets/...)"
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-lg text-neutral-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Họ và tên <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Chức danh / Vai trò
            </label>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Quản lý Hệ thống Khách sạn"
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Email quản trị
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@baohanhotel.vn"
                className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Số điện thoại nội bộ
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0971 234 567"
                className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Giới thiệu / Ghi chú quản trị
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Mô tả ngắn về tài khoản quản trị..."
            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
          />
        </div>

        {profileError && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {profileError}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#4A2E14] text-white rounded-lg hover:bg-[#A47B48] disabled:opacity-60 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            {savingProfile ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}
          </button>
        </div>
      </form>

      {/* 2. Change Password Card */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-4">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 inline-flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#A47B48]" />
              Đổi mật khẩu đăng nhập (/admin)
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Mật khẩu được mã hóa an toàn trên máy chủ trước khi lưu vào cơ sở dữ liệu.
            </p>
          </div>
          {passwordUpdatedAt && (
            <span className="text-[11px] text-neutral-400 tabular-nums">
              Đổi gần nhất: {new Date(passwordUpdatedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        {usesEnvPasscode ? (
          <div className="flex items-start gap-2.5 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              Máy chủ đang bật biến môi trường <code className="font-mono font-semibold">ADMIN_PASSCODE</code> trong tệp <code className="font-mono">.env</code>. Để đổi mật khẩu trực tiếp tại đây, hãy để trống <code className="font-mono">ADMIN_PASSCODE=</code> trong <code className="font-mono">.env</code> rồi khởi động lại máy chủ.
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Mật khẩu hiện tại
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Nhập mật khẩu cũ"
                  autoComplete="current-password"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu mới"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A47B48]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs text-neutral-600 hover:text-neutral-900"
              >
                {showPasswords ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                {showPasswords ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              </button>

              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#A47B48] text-white rounded-lg hover:bg-[#8C6536] disabled:opacity-60 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {savingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
              </button>
            </div>

            {passwordError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                {passwordSuccess}
              </div>
            )}
          </>
        )}
      </form>
    </div>
  );
}
