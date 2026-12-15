import { Calendar, CheckCircle2, Users, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { THEME_PRESETS } from '../data/defaultCmsData';
import { BookingInquiry, MediaItem, RoomItem, ThemePresetId } from '../types/cms';
import { sanitizeHexColor } from '../utils/backgroundStyle';
import { formatVND, resolveMedia } from '../utils/storage';
import { ResilientImage } from './ResilientImage';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  rooms: RoomItem[];
  mediaLibrary: MediaItem[];
  themePreset: ThemePresetId;
  customPrimaryColor?: string;
  initialRoomId?: string;
  initialPrefill?: { checkIn: string; checkOut: string; guests: number };
  onSubmitBooking: (booking: Omit<BookingInquiry, 'id' | 'status' | 'createdAt'>) => void;
}

export function BookingModal({
  isOpen,
  onClose,
  rooms,
  mediaLibrary,
  themePreset,
  customPrimaryColor,
  initialRoomId,
  initialPrefill,
  onSubmitBooking,
}: BookingModalProps) {
  const baseTheme = THEME_PRESETS[themePreset];
  const theme = {
    ...baseTheme,
    primaryHex: sanitizeHexColor(customPrimaryColor, baseTheme.primaryHex),
  };
  const [selectedRoomId, setSelectedRoomId] = useState(initialRoomId || rooms[0]?.id || '');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [guestName, setGuestName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [checkIn, setCheckIn] = useState(initialPrefill?.checkIn || '2026-12-20');
  const [checkOut, setCheckOut] = useState(initialPrefill?.checkOut || '2026-12-22');
  const [guests, setGuests] = useState(initialPrefill?.guests || 2);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedRoomId(initialRoomId || rooms[0]?.id || '');
      if (initialPrefill) {
        setCheckIn(initialPrefill.checkIn);
        setCheckOut(initialPrefill.checkOut);
        setGuests(initialPrefill.guests);
      }
      setActiveImageIdx(0);
      setErrorMsg('');
      setSubmitted(false);
    }
  }, [isOpen, initialRoomId, initialPrefill, rooms]);

  if (!isOpen) return null;

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0];
  const galleryIds = selectedRoom
    ? Array.from(new Set([selectedRoom.coverMediaId, ...selectedRoom.galleryMediaIds])).filter(Boolean)
    : [];
  const activeMedia = resolveMedia(mediaLibrary, galleryIds[activeImageIdx] || selectedRoom?.coverMediaId || '');

  const nights = (() => {
    const start = new Date(checkIn).getTime();
    const end = new Date(checkOut).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 1;
    return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
  })();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !phone.trim() || !email.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ họ tên, email và số điện thoại liên hệ.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Địa chỉ email chưa đúng định dạng.');
      return;
    }
    if (new Date(checkOut) <= new Date(checkIn)) {
      setErrorMsg('Ngày trả phòng phải sau ngày nhận phòng.');
      return;
    }
    if (!selectedRoom) return;

    onSubmitBooking({
      guestName: guestName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      roomId: selectedRoom.id,
      roomName: selectedRoom.name,
      checkIn,
      checkOut,
      guests,
      notes: notes.trim(),
    });
    setSubmitted(true);
    setErrorMsg('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Đặt phòng Bảo Hân Hotel"
    >
      <div className="relative w-full max-w-4xl bg-[#FAF9F6] border border-[#E5E0D8] rounded-xl shadow-2xl overflow-hidden my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ đặt phòng"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/90 border border-[#E5E0D8] flex items-center justify-center text-[#171614] hover:bg-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="p-8 md:p-12 text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#1D4E42]/10 text-[#1D4E42] flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="font-display text-3xl font-semibold text-[#171614]">
              Đã ghi nhận yêu cầu đặt phòng
            </h3>
            <p className="text-sm text-[#5C564E] mt-3 leading-relaxed">
              Cảm ơn <span className="font-medium text-[#171614]">{guestName}</span>. Bộ phận lễ tân
              sẽ liên hệ xác nhận hạng phòng <span className="font-medium text-[#171614]">{selectedRoom?.name}</span>{' '}
              trong vòng 30 phút. Yêu cầu cũng đã được lưu vào mục Quản lý Đặt phòng trong CMS.
            </p>
            <button
              type="button"
              onClick={onClose}
              className={`mt-7 px-6 py-2.5 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap ${theme.accentBg} ${theme.accentHover}`}
            >
              Hoàn tất
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Room Showcase */}
            <div className="lg:col-span-5 bg-[#F2EFE9] p-6 border-b lg:border-b-0 lg:border-r border-[#E5E0D8] flex flex-col justify-between">
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#E5E0D8]">
                  <ResilientImage
                    src={activeMedia?.url}
                    alt={activeMedia?.alt || selectedRoom?.name || 'Phòng Bảo Hân Hotel'}
                    fallbackTitle={selectedRoom?.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                {galleryIds.length > 1 && (
                  <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1">
                    {galleryIds.map((mId, idx) => {
                      const item = resolveMedia(mediaLibrary, mId);
                      return (
                        <button
                          key={mId + idx}
                          type="button"
                          onClick={() => setActiveImageIdx(idx)}
                          className={`w-16 h-12 rounded-md overflow-hidden border transition-all shrink-0 ${
                            idx === activeImageIdx
                              ? `${theme.accentBorder} ring-1 ring-[#7A5C32]`
                              : 'border-[#E5E0D8] opacity-70 hover:opacity-100'
                          }`}
                        >
                          <ResilientImage
                            src={item?.url}
                            alt={item?.alt || 'Ảnh thu nhỏ'}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedRoom && (
                  <div className="mt-5">
                    <div className="flex items-center gap-2 text-xs text-[#6E675F]">
                      <span>{selectedRoom.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{selectedRoom.areaSqm} m²</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedRoom.viewLabel}</span>
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-[#171614] mt-1">
                      {selectedRoom.name}
                    </h3>
                    <p className="text-sm text-[#5C564E] mt-2 leading-relaxed">
                      {selectedRoom.description}
                    </p>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#3D3934]">
                      {selectedRoom.amenities.map((amenity, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-[#7A5C32] mt-0.5">—</span>
                          <span>{amenity}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {selectedRoom && (
                <div className="mt-6 pt-4 border-t border-[#E5E0D8] flex items-baseline justify-between">
                  <span className="text-xs text-[#6E675F]">
                    Tạm tính ({nights} đêm)
                  </span>
                  <span className="font-display text-2xl font-semibold text-[#171614] tabular-nums">
                    {formatVND(selectedRoom.pricePerNight * nights)}
                  </span>
                </div>
              )}
            </div>

            {/* Right: Booking Form */}
            <form onSubmit={handleSubmit} className="lg:col-span-7 p-6 md:p-8 space-y-4">
              <div>
                <h2 className="font-display text-3xl font-semibold text-[#171614]">
                  Đặt phòng trực tuyến
                </h2>
                <p className="text-sm text-[#5C564E] mt-1">
                  Đảm bảo giá tốt nhất trực tiếp tại Bảo Hân Hotel, không phí trung gian.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3D3934] mb-1.5">
                  Chọn hạng phòng
                </label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => {
                    setSelectedRoomId(e.target.value);
                    setActiveImageIdx(0);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCD5CA] rounded-lg focus:outline-none focus:border-[#7A5C32]"
                >
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} — {formatVND(room.pricePerNight)} / đêm
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#3D3934] mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#6E675F]" />
                    Nhận phòng
                  </label>
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DCD5CA] rounded-lg tabular-nums focus:outline-none focus:border-[#7A5C32]"
                    required
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#3D3934] mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#6E675F]" />
                    Trả phòng
                  </label>
                  <input
                    type="date"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DCD5CA] rounded-lg tabular-nums focus:outline-none focus:border-[#7A5C32]"
                    required
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#3D3934] mb-1.5">
                    <Users className="w-3.5 h-3.5 text-[#6E675F]" />
                    Số khách
                  </label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DCD5CA] rounded-lg tabular-nums focus:outline-none focus:border-[#7A5C32]"
                  >
                    {[1, 2, 3, 4].map((num) => (
                      <option key={num} value={num}>
                        {num} khách
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#3D3934] mb-1.5">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Nguyễn Văn An"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCD5CA] rounded-lg focus:outline-none focus:border-[#7A5C32]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D3934] mb-1.5">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0903 123 456"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCD5CA] rounded-lg tabular-nums focus:outline-none focus:border-[#7A5C32]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3D3934] mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="khachhang@email.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCD5CA] rounded-lg focus:outline-none focus:border-[#7A5C32]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3D3934] mb-1.5">
                  Ghi chú đặc biệt (tuỳ chọn)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Giờ đến dự kiến, đón sân bay, yêu cầu giường phụ..."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DCD5CA] rounded-lg focus:outline-none focus:border-[#7A5C32]"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-[#5C564E] hover:text-[#171614] transition-colors whitespace-nowrap"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className={`px-6 py-2.5 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap ${theme.accentBg} ${theme.accentHover}`}
                >
                  Gửi yêu cầu đặt phòng
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
