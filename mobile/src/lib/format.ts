import type { AppointmentStatus, Prescription } from '@/src/types';

export const WEEKDAY_OPTIONS = [
  { label: 'All Days', value: 'all' },
  { label: 'Mon', value: 'mon' },
  { label: 'Tue', value: 'tue' },
  { label: 'Wed', value: 'wed' },
  { label: 'Thu', value: 'thu' },
  { label: 'Fri', value: 'fri' },
  { label: 'Sat', value: 'sat' },
  { label: 'Sun', value: 'sun' },
];

export const TIME_BUCKETS = [
  { label: 'Any Time', value: 'all' },
  { label: 'Morning', value: 'morning' },
  { label: 'Afternoon', value: 'afternoon' },
  { label: 'Evening', value: 'evening' },
];

export const SORT_OPTIONS = [
  { label: 'Recommended', value: 'recommended' },
  { label: 'Nearest', value: 'distance' },
  { label: 'Lowest Fee', value: 'fee_asc' },
  { label: 'Top Rated', value: 'rating' },
  { label: 'Soonest', value: 'soonest' },
] as const;

export function formatCurrency(amount?: number | null): string {
  const num = Number(amount ?? 0);
  return `₹${Number.isFinite(num) ? Math.round(num).toLocaleString('en-IN') : '0'}`;
}

export function formatDateNice(iso?: string | null): string {
  if (!iso) return '—';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeCountdown(dateISO?: string | null, startTime?: string | null): {
  label: string;
  isPast: boolean;
  isSoon: boolean;
} {
  if (!dateISO || !startTime) return { label: 'Scheduled', isPast: false, isSoon: false };
  const [y, m, d] = dateISO.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  if ([y, m, d, hh, mm].some(Number.isNaN)) {
    return { label: 'Scheduled', isPast: false, isSoon: false };
  }
  const target = new Date(y, m - 1, d, hh, mm, 0);
  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) {
    const minsAgo = Math.abs(Math.floor(diffMs / 60000));
    if (minsAgo < 90) return { label: 'In progress / Now', isPast: false, isSoon: true };
    return { label: 'Slot time passed', isPast: true, isSoon: false };
  }
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;

  if (days >= 1) {
    return {
      label: `In ${days}d ${hours}h`,
      isPast: false,
      isSoon: days === 1 && hours < 6,
    };
  }
  if (hours >= 1) {
    return {
      label: `Starts in ${hours}h ${mins}m`,
      isPast: false,
      isSoon: hours < 3,
    };
  }
  return {
    label: `Starts in ${Math.max(1, mins)}m`,
    isPast: false,
    isSoon: true,
  };
}

export function getStatusLabel(status: AppointmentStatus | string): {
  label: string;
  tone: 'primary' | 'success' | 'warning' | 'danger' | 'muted';
} {
  switch (status) {
    case 'confirmed':
      return { label: 'Confirmed', tone: 'primary' };
    case 'checked_in':
      return { label: 'Checked In', tone: 'warning' };
    case 'completed':
      return { label: 'Completed', tone: 'success' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'danger' };
    case 'no_show':
      return { label: 'No Show', tone: 'muted' };
    default:
      return { label: status, tone: 'muted' };
  }
}

export function formatDistanceKm(km?: number | null): string | null {
  if (km === null || km === undefined || !Number.isFinite(km)) return null;
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  return `${km.toFixed(1)} km away`;
}

export function buildWhatsAppRxText(rx: Prescription): string {
  const clinic = rx.clinic_snapshot?.name || 'CarePulse Clinic';
  const doc = rx.doctor_snapshot?.name || 'Doctor';
  const patient = rx.patient_snapshot?.name || 'Patient';
  const meds = (rx.medications || [])
    .map(
      (m, i) =>
        `${i + 1}. ${m.name}${m.dosage ? ` (${m.dosage})` : ''}${m.frequency ? ` — ${m.frequency}` : ''}${
          m.duration ? ` for ${m.duration}` : ''
        }`
    )
    .join('\n');

  const lines = [
    `*CarePulse Digital Prescription (${rx.rx_number})*`,
    `Clinic: ${clinic}`,
    `Doctor: Dr. ${doc} (${rx.doctor_snapshot?.specialization || ''})`,
    `Patient: ${patient}`,
    rx.diagnosis ? `Diagnosis: ${rx.diagnosis}` : '',
    meds ? `\n*Medicines:*\n${meds}` : '',
    rx.lab_tests ? `\n*Tests:* ${rx.lab_tests}` : '',
    rx.advice ? `\n*Advice:* ${rx.advice}` : '',
    rx.follow_up_date
      ? `\n*Next Follow-Up:* ${formatDateNice(rx.follow_up_date)}${
          rx.follow_up_note ? ` (${rx.follow_up_note})` : ''
        }`
      : '',
  ].filter(Boolean);

  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  const prefix = digits.length === 10 ? `91${digits}` : digits;
  const encoded = encodeURIComponent(message);
  return prefix ? `https://wa.me/${prefix}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
