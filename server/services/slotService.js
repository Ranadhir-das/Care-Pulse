const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const normalizeTime = (timeStr) => {
  if (!timeStr) return '10:30';
  const [h = '10', m = '30'] = String(timeStr).split(':');
  return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
};

const parseTimeToMinutes = (timeStr) => {
  const [h, m] = normalizeTime(timeStr).split(':').map(Number);
  return h * 60 + m;
};

const minutesToTime = (totalMinutes) => {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const formatTime12h = (timeStr) => {
  const [hRaw, mRaw] = normalizeTime(timeStr).split(':').map(Number);
  const suffix = hRaw >= 12 ? 'PM' : 'AM';
  const hour12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${hour12}:${String(mRaw).padStart(2, '0')} ${suffix}`;
};

const formatDateISO = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toDateISO = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  if (val instanceof Date) return formatDateISO(val);
  return String(val).slice(0, 10);
};

const buildScheduleSummary = ({ schedule_type, weekdays = [], start_time, end_time, specific_dates = [] }) => {
  const sortedDays = [...new Set(weekdays.map(Number))]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b);

  const dayText =
    sortedDays.length > 0
      ? sortedDays.map((d) => WEEKDAY_LABELS[d]).join(', ')
      : specific_dates.length > 0
        ? `${specific_dates.length} specific date${specific_dates.length === 1 ? '' : 's'}`
        : schedule_type === 'specific_dates'
          ? 'Specific dates'
          : 'By appointment';

  const rangeText = `${formatTime12h(start_time)} - ${formatTime12h(end_time)}`;
  return `${dayText} · ${rangeText}`;
};

const generateTimeSlots = (startTime, endTime, slotDurationMins = 15, maxPatients = 20) => {
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  const duration = Math.max(5, Number(slotDurationMins) || 15);
  const cap = Math.max(1, Number(maxPatients) || 20);

  if (endMins <= startMins) return [];

  const slots = [];
  for (let t = startMins; t + duration <= endMins && slots.length < cap; t += duration) {
    const start = minutesToTime(t);
    const end = minutesToTime(t + duration);
    slots.push({
      start_time: start,
      end_time: end,
      label: `${formatTime12h(start)} – ${formatTime12h(end)}`,
    });
  }

  return slots;
};

const getUpcomingAvailableDates = (schedule, dateOverrides = [], daysAhead = 28) => {
  const overrideMap = new Map();
  dateOverrides.forEach((entry) => {
    const iso = toDateISO(entry.visit_date);
    if (iso) overrideMap.set(iso, entry);
  });

  const weekdaysSet = new Set((schedule.weekdays || []).map(Number));
  const includeWeekly = schedule.schedule_type === 'weekly' || schedule.schedule_type === 'both';

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dates = [];
  for (let offset = 0; offset < daysAhead; offset += 1) {
    const current = new Date(today);
    current.setDate(today.getDate() + offset);
    const iso = formatDateISO(current);
    const dow = current.getDay();

    const override = overrideMap.get(iso);
    if (override?.is_cancelled) {
      continue;
    }

    const isSpecialDate = Boolean(override && !override.is_cancelled);
    const isWeeklyMatch = includeWeekly && weekdaysSet.has(dow);

    if (isSpecialDate || isWeeklyMatch) {
      const startTime = normalizeTime(override?.start_time || schedule.start_time);
      const endTime = normalizeTime(override?.end_time || schedule.end_time);
      const maxPatients = override?.max_patients || schedule.max_patients || 16;

      dates.push({
        date: iso,
        weekday: WEEKDAY_LABELS[dow],
        weekday_full: WEEKDAY_FULL[dow],
        start_time: startTime,
        end_time: endTime,
        time_range: `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`,
        max_patients: maxPatients,
        is_special_date: isSpecialDate,
        note: override?.note || null,
      });
    }
  }

  return dates;
};

const expireStaleHolds = async (dbClient) => {
  await dbClient.query(
    `UPDATE appointments
     SET status = 'expired'
     WHERE status = 'pending_payment'
       AND hold_expires_at IS NOT NULL
       AND hold_expires_at < NOW()`
  );
};

module.exports = {
  WEEKDAY_LABELS,
  WEEKDAY_FULL,
  normalizeTime,
  parseTimeToMinutes,
  minutesToTime,
  formatTime12h,
  formatDateISO,
  toDateISO,
  buildScheduleSummary,
  generateTimeSlots,
  getUpcomingAvailableDates,
  expireStaleHolds,
};
