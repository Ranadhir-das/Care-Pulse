import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { getAuthToken, getCustomApiUrl, saveCustomApiUrl } from './storage';
import type {
  Appointment,
  AppointmentStatus,
  ClinicBooking,
  ClinicDashboardResponse,
  ClinicDoctor,
  DoctorCardItem,
  DoctorDetail,
  FollowUp,
  NotificationItem,
  OverviewStats,
  Prescription,
  PublicClinic,
  SlotsResponse,
  User,
} from '@/src/types';

let cachedCustomUrl: string | null | undefined = undefined;
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

function normalizeApiUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

/**
 * Resolves the CarePulse Express API base URL cleanly across:
 * 1. User-saved custom override (Settings -> Server URL)
 * 2. EXPO_PUBLIC_API_URL env var
 * 3. Expo Go LAN host auto-detected from Metro hostUri (works on physical iOS/Android phones over Wi-Fi!)
 * 4. Android Emulator (10.0.2.2:5000) / localhost fallback
 */
export function getDetectedApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) {
    return normalizeApiUrl(envUrl);
  }

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location?.hostname) {
      return `http://${window.location.hostname}:5000/api`;
    }
    return 'http://localhost:5000/api';
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost ||
    '';

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:5000/api`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000/api';
  }
  return 'http://localhost:5000/api';
}

export async function getActiveApiBaseUrl(): Promise<string> {
  if (cachedCustomUrl === undefined) {
    cachedCustomUrl = await getCustomApiUrl();
  }
  if (cachedCustomUrl) {
    return normalizeApiUrl(cachedCustomUrl);
  }
  return getDetectedApiBaseUrl();
}

export async function updateCustomApiUrl(url: string | null): Promise<string> {
  const clean = url && url.trim() ? normalizeApiUrl(url) : null;
  cachedCustomUrl = clean;
  await saveCustomApiUrl(clean);
  return getActiveApiBaseUrl();
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 0, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  auth?: boolean;
  timeoutMs?: number;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, timeoutMs = 12000 } = options;
  const baseUrl = await getActiveApiBaseUrl();

  let url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  if (query) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        params.append(key, String(val));
      }
    });
    const qs = params.toString();
    if (qs) url += `${url.includes('?') ? '&' : '?'}${qs}`;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = await getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { error: text || 'Unexpected server response' };
    }

    if (!res.ok) {
      if (res.status === 401 && auth && path !== '/auth/login' && path !== '/auth/signup') {
        unauthorizedHandler?.();
      }
      const msg =
        data?.error ||
        (Array.isArray(data?.details) && data.details[0]?.message) ||
        `Request failed (${res.status})`;
      throw new ApiError(msg, res.status, data?.details);
    }

    return data as T;
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ApiError(
        `Connection timed out reaching ${baseUrl}. Make sure your phone and computer are on the same Wi-Fi.`,
        0
      );
    }
    throw new ApiError(
      `Cannot reach CarePulse server (${baseUrl}). Check Wi-Fi or update Server URL in Settings.`,
      0
    );
  } finally {
    clearTimeout(timer);
  }
}

export const careApi = {
  health: () =>
    apiRequest<{ status: string; version: string; database: string; timestamp: string }>('/health', {
      auth: false,
      timeoutMs: 6000,
    }),

  // Auth
  login: (email: string, password: string) =>
    apiRequest<{ token: string; user: User; message: string }>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    }),

  signup: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    gender?: string;
    dob?: string;
    blood_group?: string;
    address?: string;
  }) =>
    apiRequest<{ token: string; user: User; message: string }>('/auth/signup', {
      method: 'POST',
      auth: false,
      body: payload,
    }),

  me: () => apiRequest<{ user: User }>('/auth/me'),

  updateProfile: (payload: {
    name: string;
    phone?: string;
    gender?: string;
    dob?: string;
    blood_group?: string;
    address?: string;
  }) =>
    apiRequest<{ user: User; message: string }>('/auth/profile', {
      method: 'PUT',
      body: payload,
    }),

  // Public Discovery (E-Commerce Search)
  getOverview: () => apiRequest<OverviewStats>('/discover/overview', { auth: false }),

  searchDoctors: (params: {
    q?: string;
    specialty?: string;
    timeOfDay?: string;
    day?: string;
    clinicId?: number;
    maxFee?: number;
    maxDistanceKm?: number;
    minRating?: number;
    lat?: number | null;
    lng?: number | null;
    sort?: string;
  }) =>
    apiRequest<DoctorCardItem[]>('/discover/doctors', {
      auth: false,
      query: params,
    }),

  getDoctorDetail: (doctorId: number) =>
    apiRequest<DoctorDetail>(`/discover/doctors/${doctorId}`, { auth: false }),

  getDoctorSlots: (doctorId: number, date: string) =>
    apiRequest<SlotsResponse>(`/discover/doctors/${doctorId}/slots`, {
      auth: false,
      query: { date },
    }),

  getClinics: () => apiRequest<PublicClinic[]>('/discover/clinics', { auth: false }),

  // Appointments
  bookSlot: (payload: {
    doctor_id: number;
    appointment_date: string;
    slot_start_time: string;
    patient_name: string;
    patient_phone: string;
    patient_age?: number | null;
    patient_gender?: string;
    symptoms_note?: string;
    payment_method: 'upi' | 'card' | 'netbanking' | 'counter';
  }) =>
    apiRequest<{ appointment: Appointment; message: string }>('/appointments/book', {
      method: 'POST',
      body: payload,
    }),

  getMyAppointments: () => apiRequest<Appointment[]>('/appointments/my'),

  cancelAppointment: (id: number) =>
    apiRequest<{ message: string }>(`/appointments/${id}/cancel`, { method: 'PATCH' }),

  submitReview: (appointmentId: number, rating: number, comment?: string) =>
    apiRequest<{ rating: number; rating_avg: number; rating_count: number; message: string }>(
      `/appointments/${appointmentId}/review`,
      {
        method: 'POST',
        body: { rating, comment: comment || '' },
      }
    ),

  // Patient Records
  getMyPrescriptions: () => apiRequest<Prescription[]>('/patient/prescriptions'),

  getMyFollowUps: () => apiRequest<FollowUp[]>('/patient/follow-ups'),

  updateFollowUpStatus: (id: number, status: 'upcoming' | 'booked' | 'completed' | 'dismissed') =>
    apiRequest<{ followUp: FollowUp; message: string }>(`/patient/follow-ups/${id}`, {
      method: 'PATCH',
      body: { status },
    }),

  // Notifications
  getNotifications: () =>
    apiRequest<{ unreadCount: number; items: NotificationItem[] }>('/notifications'),

  markNotificationRead: (id: number) =>
    apiRequest<{ message: string }>(`/notifications/${id}/read`, { method: 'PATCH' }),

  markAllNotificationsRead: () =>
    apiRequest<{ message: string }>('/notifications/read-all', { method: 'PATCH' }),

  // Clinic Quick Mode
  getClinicDashboard: () => apiRequest<ClinicDashboardResponse>('/clinic/dashboard'),

  getClinicBookings: (params?: { status?: string; date?: string }) =>
    apiRequest<ClinicBooking[]>('/clinic/bookings', { query: params }),

  updateClinicBookingStatus: (id: number, status: AppointmentStatus) =>
    apiRequest<{ appointment: ClinicBooking; message: string }>(`/clinic/bookings/${id}/status`, {
      method: 'PATCH',
      body: { status },
    }),

  getClinicDoctors: () => apiRequest<ClinicDoctor[]>('/clinic/doctors'),

  getClinicPrescriptions: () => apiRequest<Prescription[]>('/clinic/prescriptions'),

  scheduleClinicFollowUp: (payload: {
    appointment_id: number;
    follow_up_date: string;
    reason: string;
  }) =>
    apiRequest<{ followUp: FollowUp; message: string }>('/clinic/follow-ups', {
      method: 'POST',
      body: payload,
    }),
};
