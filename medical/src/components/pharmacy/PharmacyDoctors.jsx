import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Plus, Pencil, Trash2, CalendarPlus, X, Search, Clock } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

const formatTime12h = (hhmm) => {
  if (!hhmm) return '';
  const [hStr, mStr] = String(hhmm).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr || '00'} ${suffix}`;
};

const WEEKDAYS = [
  { id: 1, short: 'Mon' },
  { id: 2, short: 'Tue' },
  { id: 3, short: 'Wed' },
  { id: 4, short: 'Thu' },
  { id: 5, short: 'Fri' },
  { id: 6, short: 'Sat' },
  { id: 0, short: 'Sun' },
];

const EMPTY_FORM = {
  name: '',
  qualification: 'MBBS',
  registration_no: '',
  specialization: '',
  expertise: '',
  experience_years: 5,
  consultation_fee: 500,
  booking_fee: 100,
  schedule_type: 'weekly',
  weekdays: [1, 4, 6], // Mon, Thu, Sat default example
  start_time: '10:30',
  end_time: '14:00',
  slot_duration_mins: 15,
  max_patients: 16,
  is_active: true,
  specific_dates: [],
};

const computeSlotPreviewCount = (start, end, dur, max) => {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diff = eh * 60 + em - (sh * 60 + sm);
  if (diff <= 0) return 0;
  return Math.min(Number(max) || 20, Math.floor(diff / (Number(dur) || 15)));
};

export default function PharmacyDoctors() {
  useDocumentTitle('Doctors & Chamber Schedules');
  const toast = useToast();

  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newDateEntry, setNewDateEntry] = useState({
    visit_date: '',
    is_cancelled: false,
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const searchId = useId();
  const tableCaptionId = useId();

  const fetchDoctors = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.get('/api/pharmacy/doctors');
      const list = Array.isArray(data) ? data : [];
      setDoctors(list);
      if (list.length === 0) setShowForm(true);
    } catch (err) {
      toast.error(err.message || 'Failed to load pharmacy doctors.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (doc) =>
        (doc.name || '').toLowerCase().includes(q) ||
        (doc.specialization || '').toLowerCase().includes(q) ||
        (doc.available_days || '').toLowerCase().includes(q) ||
        (doc.disease_expertise || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [doctors, search]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const toggleWeekday = (dayId) => {
    setForm((prev) => ({
      ...prev,
      weekdays: prev.weekdays.includes(dayId)
        ? prev.weekdays.filter((d) => d !== dayId)
        : [...prev.weekdays, dayId],
    }));
  };

  const handleAddSpecificDate = () => {
    if (!newDateEntry.visit_date) {
      toast.error('Choose a date first.');
      return;
    }
    setForm((prev) => {
      const filtered = prev.specific_dates.filter((d) => d.visit_date !== newDateEntry.visit_date);
      return {
        ...prev,
        specific_dates: [...filtered, { ...newDateEntry }].sort((a, b) =>
          a.visit_date.localeCompare(b.visit_date)
        ),
      };
    });
    setNewDateEntry({ visit_date: '', is_cancelled: false, note: '' });
  };

  const removeSpecificDate = (visitDate) => {
    setForm((prev) => ({
      ...prev,
      specific_dates: prev.specific_dates.filter((d) => d.visit_date !== visitDate),
    }));
  };

  const handleEditClick = (item) => {
    setEditingId(item.schedule_id);
    setShowForm(true);
    setForm({
      name: item.name || '',
      qualification: item.qualification || 'MBBS',
      registration_no: item.registration_no || '',
      specialization: item.specialization || '',
      expertise: Array.isArray(item.disease_expertise) ? item.disease_expertise.join(', ') : '',
      experience_years: item.experience_years ?? 5,
      consultation_fee: item.consultation_fee ?? 500,
      booking_fee: item.booking_fee ?? 100,
      schedule_type: item.schedule_type || 'weekly',
      weekdays: Array.isArray(item.weekdays) ? item.weekdays.map(Number) : [1, 4, 6],
      start_time: item.start_time || '10:30',
      end_time: item.end_time || '14:00',
      slot_duration_mins: item.slot_duration_mins || 15,
      max_patients: item.max_patients || 16,
      is_active: item.is_active ?? true,
      specific_dates: item.specific_dates || [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const expertiseArr = form.expertise
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (expertiseArr.length === 0) {
      toast.error('Add at least one disease or symptom treated (comma-separated).');
      return;
    }

    setSubmitting(true);
    const payload = {
      name: form.name.trim(),
      qualification: form.qualification.trim(),
      registration_no: form.registration_no.trim(),
      specialization: form.specialization.trim(),
      disease_expertise: expertiseArr,
      experience_years: Number(form.experience_years || 0),
      consultation_fee: Number(form.consultation_fee),
      booking_fee: Number(form.booking_fee),
      schedule_type: form.schedule_type,
      weekdays: form.weekdays,
      start_time: form.start_time,
      end_time: form.end_time,
      slot_duration_mins: Number(form.slot_duration_mins),
      max_patients: Number(form.max_patients),
      is_active: Boolean(form.is_active),
      specific_dates: form.specific_dates,
    };

    try {
      if (editingId) {
        await api.put(`/api/pharmacy/doctors/${editingId}`, payload);
        toast.success(`Updated Dr. ${payload.name} and schedule.`);
      } else {
        await api.post('/api/pharmacy/doctors', payload);
        toast.success(`Added Dr. ${payload.name} to your chamber.`);
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      setShowForm(false);
      await fetchDoctors();
    } catch (err) {
      toast.error(err.message || 'Could not save doctor schedule.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/api/pharmacy/doctors/${deleteTarget.schedule_id}`);
      toast.success(res.message || 'Doctor removed.');
      setDeleteTarget(null);
      await fetchDoctors();
    } catch (err) {
      toast.error(err.message || 'Failed to remove doctor.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const slotCount = computeSlotPreviewCount(
    form.start_time,
    form.end_time,
    form.slot_duration_mins,
    form.max_patients
  );
  const dueAtCounter = Math.max(0, Number(form.consultation_fee || 0) - Number(form.booking_fee || 0));

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Doctors &amp; <span className="cp-accent-store">Chamber Timing</span>
          </h1>
          <p className="cp-page-subtitle">
            Manage visiting doctors, consultation/booking fees, weekly days, visit dates, and slot timings.
          </p>
        </div>
        <button
          type="button"
          className={`cp-btn cp-btn--sm ${showForm ? 'cp-btn--secondary' : 'cp-btn--primary'}`}
          onClick={() => {
            if (showForm) {
              handleCancelEdit();
            } else {
              setEditingId(null);
              setForm(EMPTY_FORM);
              setShowForm(true);
            }
          }}
        >
          {showForm ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          <span>{showForm ? 'Close Form' : 'Add Visiting Doctor'}</span>
        </button>
      </header>

      {/* Add / Edit Doctor + Schedule Builder */}
      {showForm && (
      <section className="cp-card cp-drawer-form-card">
        <div className="cp-card__header">
          <h2>{editingId ? `Editing Dr. ${form.name}` : 'Add Visiting Doctor & Schedule'}</h2>
          <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={handleCancelEdit}>
            Cancel
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '18px' }}>
          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="doc-name">Doctor Name *</label>
              <input
                id="doc-name"
                type="text"
                placeholder="e.g. Arijit Sen"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor="doc-qual">Qualification</label>
              <input
                id="doc-qual"
                type="text"
                placeholder="e.g. MBBS, MD (Medicine)"
                value={form.qualification}
                onChange={(e) => setForm((p) => ({ ...p, qualification: e.target.value }))}
              />
            </div>

            <div className="cp-field">
              <label htmlFor="doc-reg">Medical Reg. No (for Rx PDF)</label>
              <input
                id="doc-reg"
                type="text"
                placeholder="e.g. WBMC-48219"
                value={form.registration_no}
                onChange={(e) => setForm((p) => ({ ...p, registration_no: e.target.value }))}
              />
            </div>

            <div className="cp-field">
              <label htmlFor="doc-spec">Speciality *</label>
              <input
                id="doc-spec"
                type="text"
                placeholder="e.g. Cardiology"
                value={form.specialization}
                onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="cp-inline-form">
            <div className="cp-field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="doc-exp">Diseases / Symptoms Treated (comma separated) *</label>
              <input
                id="doc-exp"
                type="text"
                placeholder="e.g. Chest pain, Blood pressure, Heart disease, ECG"
                value={form.expertise}
                onChange={(e) => setForm((p) => ({ ...p, expertise: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor="doc-fee">Total Consultation Fee (₹) *</label>
              <input
                id="doc-fee"
                type="number"
                min="0"
                value={form.consultation_fee}
                onChange={(e) => setForm((p) => ({ ...p, consultation_fee: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor="doc-book-fee">
                Online Booking Fee (₹) * <span className="cp-field-hint">(₹{dueAtCounter} due at store)</span>
              </label>
              <input
                id="doc-book-fee"
                type="number"
                min="0"
                max={form.consultation_fee}
                value={form.booking_fee}
                onChange={(e) => setForm((p) => ({ ...p, booking_fee: e.target.value }))}
                required
              />
            </div>
          </div>

          {/* Schedule Builder */}
          <div className="cp-schedule-builder">
            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor="sched-type">Schedule Pattern</label>
                <select
                  id="sched-type"
                  value={form.schedule_type}
                  onChange={(e) => setForm((p) => ({ ...p, schedule_type: e.target.value }))}
                >
                  <option value="weekly">Selected weekdays every week</option>
                  <option value="specific_dates">Specific visit dates only</option>
                  <option value="both">Weekdays + Specific dates / leave overrides</option>
                </select>
              </div>

              <div className="cp-field">
                <label htmlFor="sched-start">Start Time *</label>
                <input
                  id="sched-start"
                  type="time"
                  value={form.start_time}
                  onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
                  required
                />
              </div>

              <div className="cp-field">
                <label htmlFor="sched-end">End Time *</label>
                <input
                  id="sched-end"
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
                  required
                />
              </div>

              <div className="cp-field">
                <label htmlFor="sched-dur">Slot Duration</label>
                <select
                  id="sched-dur"
                  value={form.slot_duration_mins}
                  onChange={(e) => setForm((p) => ({ ...p, slot_duration_mins: Number(e.target.value) }))}
                >
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={20}>20 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>

              <div className="cp-field">
                <label htmlFor="sched-max">Max Patients / Day</label>
                <input
                  id="sched-max"
                  type="number"
                  min="1"
                  max="120"
                  value={form.max_patients}
                  onChange={(e) => setForm((p) => ({ ...p, max_patients: e.target.value }))}
                />
              </div>
            </div>

            {form.schedule_type !== 'specific_dates' && (
              <div>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: '8px' }}>
                  Select Visiting Weekdays (e.g. Mon, Thu, Sat) ·{' '}
                  <span className="cp-mono" style={{ color: 'var(--primary)' }}>
                    {slotCount} slots/day
                  </span>
                </p>
                <div className="cp-weekday-pills" role="group" aria-label="Visiting weekdays">
                  {WEEKDAYS.map((day) => {
                    const active = form.weekdays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        className={`cp-chip ${active ? '' : ''}`}
                        aria-pressed={active}
                        onClick={() => toggleWeekday(day.id)}
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Specific visit dates / leave overrides */}
            <div>
              <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: '8px' }}>
                Specific Available Visit Dates or Leave Dates (optional)
              </p>
              <div className="cp-specific-date-bar">
                <input
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={newDateEntry.visit_date}
                  onChange={(e) => setNewDateEntry((p) => ({ ...p, visit_date: e.target.value }))}
                  aria-label="Specific visit date"
                />
                <select
                  value={newDateEntry.is_cancelled ? 'cancel' : 'visit'}
                  onChange={(e) =>
                    setNewDateEntry((p) => ({ ...p, is_cancelled: e.target.value === 'cancel' }))
                  }
                  aria-label="Date entry type"
                >
                  <option value="visit">Available visit date</option>
                  <option value="cancel">Doctor on leave (cancel)</option>
                </select>
                <input
                  type="text"
                  placeholder="Optional note (e.g. Special camp)"
                  value={newDateEntry.note}
                  onChange={(e) => setNewDateEntry((p) => ({ ...p, note: e.target.value }))}
                />
                <button
                  type="button"
                  className="cp-btn cp-btn--secondary cp-btn--sm"
                  onClick={handleAddSpecificDate}
                >
                  <CalendarPlus size={15} aria-hidden="true" />
                  <span>Add date</span>
                </button>
              </div>

              {form.specific_dates.length > 0 && (
                <div className="cp-tag-list" style={{ marginTop: '10px' }}>
                  {form.specific_dates.map((d) => (
                    <span
                      key={d.visit_date}
                      className={`cp-badge ${d.is_cancelled ? 'cp-badge--danger' : 'cp-badge--success'}`}
                    >
                      <span className="cp-mono">{d.visit_date}</span>
                      <span>{d.is_cancelled ? '(Leave)' : '(Open)'}</span>
                      <button
                        type="button"
                        onClick={() => removeSpecificDate(d.visit_date)}
                        aria-label={`Remove date ${d.visit_date}`}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: 'inherit',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'inline-flex',
                        }}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <button type="submit" className="cp-btn cp-btn--store" disabled={submitting}>
              <Plus size={16} aria-hidden="true" />
              <span>
                {submitting
                  ? 'Saving…'
                  : editingId
                    ? 'Update Doctor & Schedule'
                    : 'Add Doctor to Pharmacy'}
              </span>
            </button>
          </div>
        </form>
      </section>
      )}

      {/* Search Toolbar */}
      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">
            Search visiting doctors
          </label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search by doctor name, specialty, disease, or visiting day…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="cp-mono cp-muted" style={{ fontSize: '13px' }}>
          {filteredDoctors.length} of {doctors.length} doctors
        </span>
      </div>

      {/* Doctors Table */}
      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Visiting doctors at your pharmacy
          </caption>
          <thead>
            <tr>
              <th scope="col">Doctor</th>
              <th scope="col">Diseases</th>
              <th scope="col">Fees (Consult / Booking)</th>
              <th scope="col">Schedule &amp; Time Range</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading doctors…
                </td>
              </tr>
            ) : filteredDoctors.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  {search
                    ? 'No visiting doctors match your search.'
                    : 'No visiting doctors added yet. Click "Add Visiting Doctor" to publish your first schedule.'}
                </td>
              </tr>
            ) : (
              filteredDoctors.map((doc) => (
                <tr key={doc.schedule_id} style={{ opacity: doc.is_active ? 1 : 0.55 }}>
                  <td>
                    <strong>Dr. {doc.name}</strong>
                    <div className="cp-cell-sub">
                      {doc.specialization} · {doc.qualification}
                    </div>
                  </td>
                  <td>
                    <div className="cp-tag-list">
                      {(doc.disease_expertise || []).map((tag) => (
                        <span key={tag} className="cp-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="cp-mono">
                    <strong style={{ color: 'var(--store)' }}>₹{doc.consultation_fee}</strong>
                    <div className="cp-cell-sub">₹{doc.booking_fee} online</div>
                  </td>
                  <td>
                    <span className="cp-badge cp-badge--info cp-mono">{doc.available_days}</span>
                    {doc.start_time && doc.end_time && (
                      <div className="cp-cell-sub cp-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        <Clock size={11} aria-hidden="true" />
                        {formatTime12h(doc.start_time)} – {formatTime12h(doc.end_time)}
                      </div>
                    )}
                    {doc.specific_dates?.length > 0 && (
                      <div className="cp-cell-sub" style={{ marginTop: '2px' }}>
                        +{doc.specific_dates.length} date rule(s)
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                        onClick={() => handleEditClick(doc)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="cp-btn cp-btn--danger cp-btn--sm"
                        onClick={() => setDeleteTarget(doc)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Visiting Doctor"
        message={
          deleteTarget
            ? `Remove Dr. ${deleteTarget.name} from your pharmacy? If historical bookings exist, the schedule will be archived instead of permanently deleted.`
            : ''
        }
        confirmLabel="Remove Doctor"
        isBusy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
