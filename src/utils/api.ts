import type {
  AdminProfile,
  BookingInquiry,
  BookingStatus,
  HotelCMSState,
  SmtpSettingsPublic,
  SmtpSettingsUpdatePayload,
} from '../types/cms';

export interface AuthStatusResponse {
  authenticated: boolean;
  needsSetup: boolean;
  usesEnvPasscode: boolean;
}

export interface AdminProfileResponse {
  profile: AdminProfile;
  usesEnvPasscode: boolean;
  passwordUpdatedAt: string | null;
}

async function parseJsonSafe<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
  }
  return data;
}

export async function fetchPublicCms(): Promise<HotelCMSState> {
  const res = await fetch('/api/cms');
  return parseJsonSafe<HotelCMSState>(res);
}

export async function saveServerCms(
  state: HotelCMSState,
  token: string
): Promise<HotelCMSState> {
  const res = await fetch('/api/cms', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(state),
  });
  return parseJsonSafe<HotelCMSState>(res);
}

export async function resetServerCms(token: string): Promise<HotelCMSState> {
  const res = await fetch('/api/cms/reset', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonSafe<HotelCMSState>(res);
}

export async function submitServerBooking(
  payload: Omit<BookingInquiry, 'id' | 'status' | 'createdAt'>
): Promise<BookingInquiry> {
  const res = await fetch('/api/bookings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return parseJsonSafe<BookingInquiry>(res);
}

export async function fetchServerBookings(token: string): Promise<BookingInquiry[]> {
  const res = await fetch('/api/bookings', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonSafe<BookingInquiry[]>(res);
}

export async function updateServerBookingStatus(
  id: string,
  status: BookingStatus,
  token: string
): Promise<void> {
  const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  await parseJsonSafe<{ ok: boolean }>(res);
}

export async function deleteServerBooking(id: string, token: string): Promise<void> {
  const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  await parseJsonSafe<{ ok: boolean }>(res);
}

export async function fetchAuthStatus(token?: string | null): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return parseJsonSafe<AuthStatusResponse>(res);
}

export async function setupAdminPasscode(passcode: string): Promise<string> {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonSafe<{ token: string }>(res);
  return data.token;
}

export async function loginAdminPasscode(passcode: string): Promise<string> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonSafe<{ token: string }>(res);
  return data.token;
}

export async function fetchAdminProfile(token: string): Promise<AdminProfileResponse> {
  const res = await fetch('/api/admin/profile', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonSafe<AdminProfileResponse>(res);
}

export async function updateAdminProfile(
  profile: Partial<AdminProfile>,
  token: string
): Promise<AdminProfile> {
  const res = await fetch('/api/admin/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(profile),
  });
  const data = await parseJsonSafe<{ profile: AdminProfile }>(res);
  return data.profile;
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
  token: string
): Promise<{ token: string; passwordUpdatedAt: string }> {
  const res = await fetch('/api/admin/password', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseJsonSafe<{ token: string; passwordUpdatedAt: string }>(res);
}

export interface UploadedMediaResponse {
  url: string;
  filename?: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
}

export async function uploadMediaFile(
  blob: Blob,
  token: string,
  fileName?: string
): Promise<UploadedMediaResponse> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': blob.type || 'application/octet-stream',
  };
  if (fileName && fileName.trim()) {
    headers['X-File-Name'] = encodeURIComponent(fileName.trim());
  }
  const res = await fetch('/api/media/upload', {
    method: 'POST',
    headers,
    body: blob,
  });
  return parseJsonSafe<UploadedMediaResponse>(res);
}

export async function fetchAdminSmtpSettings(token: string): Promise<SmtpSettingsPublic> {
  const res = await fetch('/api/admin/smtp', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await parseJsonSafe<{ smtp: SmtpSettingsPublic }>(res);
  return data.smtp;
}

export async function saveAdminSmtpSettings(
  payload: SmtpSettingsUpdatePayload,
  token: string
): Promise<SmtpSettingsPublic> {
  const res = await fetch('/api/admin/smtp', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ smtp: SmtpSettingsPublic }>(res);
  return data.smtp;
}

export async function sendTestAdminSmtpEmail(
  payload: SmtpSettingsUpdatePayload & { testEmail?: string },
  token: string
): Promise<{ ok: boolean; accepted: string[]; message: string }> {
  const res = await fetch('/api/admin/smtp/test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonSafe<{ ok: boolean; accepted: string[]; message: string }>(res);
}

export async function requestGmailOAuthUrl(
  token: string
): Promise<{ url: string; redirectUri: string }> {
  const res = await fetch('/api/admin/smtp/gmail/auth-url', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonSafe<{ url: string; redirectUri: string }>(res);
}

export async function disconnectGmailOAuth(token: string): Promise<SmtpSettingsPublic> {
  const res = await fetch('/api/admin/smtp/gmail/disconnect', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await parseJsonSafe<{ smtp: SmtpSettingsPublic }>(res);
  return data.smtp;
}




