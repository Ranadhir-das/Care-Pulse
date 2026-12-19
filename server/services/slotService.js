const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const normalizeTime = (timeVal) => {
  if (!timeVal) return '10:30';
  const str = String(timeVal).trim();
  return str.length >= 5 ? str.slice(0, 5) : str;
};

const parseTimeToMinutes = (hhmm) => {
  const [h, m] = normalizeTime(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
};

const minutesToHHMM = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const formatTime12h = (hhmm) => {
  const [h, m] = normalizeTime(hhmm).split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m || 0).padStart(2, '0')} ${period}`;
};

const formatDateISO = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toDateISO = (val) => {
  if (!val) return null;
  if (val instanceof Date) return formatDateISO(val);
  return String(val).slice(0, 10);
};

// Classify a doctor's visiting window into time-of-day buckets for e-commerce filters
const getTimeBuckets = (startTime, endTime) => {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  const buckets = [];
  if (startMin < 12 * 60 && endMin > 5 * 60) buckets.push('morning');
  if (startMin < 17 * 60 && endMin > 12 * 60) buckets.push('afternoon');
  if (endMin > 17 * 60) buckets.push('evening');
  return buckets;
};

const buildScheduleSummary = (weekdays = []) => {
  const sorted = [...new Set((weekdays || []).map(Number))]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  if (sorted.length === 7) return 'Daily';
  if (sorted.length === 0) return 'By specific dates';
  return sorted.map((d) => DAY_SHORT[d]).join(', ');
};

const generateTimeSlots = (startTime, endTime, durationMins = 15, maxPatients = 20) => {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  const step = Math.max(5, Number(durationMins) || 15);
  const cap = Math.max(1, Number(maxPatients) || 20);
  if (end <= start) return [];

  const slots = [];
  for (let cur = start; cur + step <= end && slots.length < cap; cur += step) {
    const s = minutesToHHMM(cur);
    const e = minutesToHHMM(cur + step);
    slots.push({
      start_time: s,
      end_time: e,
      label: `${formatTime12h(s)} – ${formatTime12h(e)}`,
    });
  }
  return slots;
};

const getUpcomingAvailableDates = (doctor, horizonDays = 21) => {
  const weekdays = new Set((doctor.weekdays || []).map(Number));
  const specificList = Array.isArray(doctor.specific_dates) ? doctor.specific_dates : [];
  const overrideMap = new Map();
  specificList.forEach((entry) => {
    const key = toDateISO(entry.date || entry.visit_date);
    if (key) overrideMap.set(key, entry);
  });

  const startTime = normalizeTime(doctor.start_time);
  const endTime = normalizeTime(doctor.end_time);
  const dates = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = 0; offset < horizonDays; offset += 1) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    const iso = formatDateISO(d);
    const wd = d.getDay();
    const override = overrideMap.get(iso);

    if (override?.is_cancelled) continue;
    const isOpen = Boolean(override) || weekdays.has(wd);
    if (!isOpen) continue;

    dates.push({
      date: iso,
      weekday: DAY_SHORT[wd],
      weekday_full: DAY_FULL[wd],
      start_time: startTime,
      end_time: endTime,
      time_range: `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`,
      note: override?.note || null,
    });
  }

  return dates;
};

module.exports = {
  DAY_SHORT,
  normalizeTime,
  parseTimeToMinutes,
  formatTime12h,
  formatDateISO,
  toDateISO,
  getTimeBuckets,
  buildScheduleSummary,
  generateTimeSlots,
  getUpcomingAvailableDates,
};
