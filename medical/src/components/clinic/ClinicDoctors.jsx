import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Plus, Pencil, Trash2, Search, Clock, Star, X, CalendarPlus } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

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
  diseases: '',
  experience_years: 5,
  room_label: 'Chamber 1',
  consultation_fee: 500,
  booking_fee: 100,
  weekdays: [1, 3, 5],
  start_time: '10:30',
  end_time: '14:00',
  slot_duration_mins: 15,
  max_patients: 16,
  specific_dates: [],
  is_active: true,
};

export default function ClinicDoctors() {
  useDocumentTitle('Doctors & Chambers');
  const toast = useToast();

  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newLeaveDate, setNewLeaveDate] = useState({ date: '', is_cancelled: true, note: '' });
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const searchId = useId();
  const captionId = useId();

  const loadDoctors = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.get('/api/clinic/doctors');
      const list = Array.isArray(data) ? data : [];
      setDoctors(list);
      if (list.length === 0) setShowForm(true);
    } catch (err) {
      toast.error(err.message || 'Failed to load doctors.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        (d.name || '').toLowerCase().includes(q) ||
        (d.specialization || '').toLowerCase().includes(q) ||
        (d.room_label || '').toLowerCase().includes(q) ||
        (d.diseases || []).some((x) => x.toLowerCase().includes(q))
    );
  }, [doctors, search]);

  const toggleDay = (dayId) => {
    setForm((p) => ({
      ...p,
      weekdays: p.weekdays.includes(dayId)
        ? p.weekdays.filter((x) => x !== dayId)
        : [...p.weekdays, dayId],
    }));
  };

  const addSpecificDate = () => {
    if (!newLeaveDate.date) return;
    setForm((p) => ({
      ...p,
      specific_dates: [
        ...p.specific_dates.filter((x) => x.date !== newLeaveDate.date),
        { ...newLeaveDate },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setNewLeaveDate({ date: '', is_cancelled: true, note: '' });
  };

  const openEdit = (doc) => {
    setEditingId(doc.id);
    setForm({
      name: doc.name || '',
      qualification: doc.qualification || 'MBBS',
      registration_no: doc.registration_no || '',
      specialization: doc.specialization || '',
      diseases: (doc.diseases || []).join(', '),
      experience_years: doc.experience_years ?? 5,
      room_label: doc.room_label || 'Chamber 1',
      consultation_fee: doc.consultation_fee ?? 500,
      booking_fee: doc.booking_fee ?? 100,
      weekdays: Array.isArray(doc.weekdays) ? doc.weekdays : [1, 3, 5],
      start_time: doc.start_time || '10:30',
      end_time: doc.end_time || '14:00',
      slot_duration_mins: doc.slot_duration_mins || 15,
      max_patients: doc.max_patients || 16,
      specific_dates: Array.isArray(doc.specific_dates) ? doc.specific_dates : [],
      is_active: doc.is_active ?? true,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const diseases = form.diseases
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    if (diseases.length === 0) {
      toast.error('Enter at least one disease or symptom treated.');
      return;
    }

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      qualification: form.qualification.trim(),
      registration_no: form.registration_no.trim(),
      specialization: form.specialization.trim(),
      diseases,
      experience_years: Number(form.experience_years) || 5,
      room_label: form.room_label.trim() || 'Chamber 1',
      consultation_fee: Number(form.consultation_fee),
      booking_fee: Number(form.booking_fee),
      weekdays: form.weekdays,
      start_time: form.start_time,
      end_time: form.end_time,
      slot_duration_mins: Number(form.slot_duration_mins) || 15,
      max_patients: Number(form.max_patients) || 16,
      specific_dates: form.specific_dates,
      is_active: Boolean(form.is_active),
    };

    try {
      if (editingId) {
        const res = await api.put(`/api/clinic/doctors/${editingId}`, payload);
        toast.success(res.message || 'Doctor updated.');
      } else {
        const res = await api.post('/api/clinic/doctors', payload);
        toast.success(res.message || 'Doctor added.');
      }
      closeForm();
      await loadDoctors();
    } catch (err) {
      toast.error(err.message || 'Could not save doctor.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/api/clinic/doctors/${deleteTarget.id}`);
      toast.success(res.message || 'Doctor removed.');
      setDeleteTarget(null);
      loadDoctors();
    } catch (err) {
      toast.error(err.message || 'Could not remove doctor.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Doctors &amp; <span className="cp-accent-store">Chambers</span>
          </h1>
          <p className="cp-page-subtitle">
            Add multiple doctors with separate chamber labels—even consulting at the same time in parallel slots.
          </p>
        </div>
        <button
          type="button"
          className={`cp-btn cp-btn--sm ${showForm ? 'cp-btn--secondary' : 'cp-btn--primary'}`}
          onClick={showForm ? closeForm : () => { setEditingId(null); setForm(EMPTY_FORM); setShowForm(true); }}
        >
          {showForm ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          <span>{showForm ? 'Close Form' : 'Add Visiting Doctor'}</span>
        </button>
      </header>

      {showForm && (
        <section className="cp-card cp-drawer-form-card">
          <div className="cp-card__header">
            <h2>{editingId ? `Editing Dr. ${form.name}` : 'Add Visiting Doctor & Chamber Schedule'}</h2>
            <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={closeForm}>
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor="cd-name">Doctor Name *</label>
                <input
                  id="cd-name"
                  placeholder="e.g. Priya Banerjee"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="cp-field">
                <label htmlFor="cd-spec">Specialization *</label>
                <input
                  id="cd-spec"
                  placeholder="e.g. Pediatrics"
                  value={form.specialization}
                  onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
                  required
                />
              </div>
              <div className="cp-field">
                <label htmlFor="cd-room">Chamber / Room Label *</label>
                <input
                  id="cd-room"
                  placeholder="e.g. Chamber 2 (for same-time docs)"
                  value={form.room_label}
                  onChange={(e) => setForm((p) => ({ ...p, room_label: e.target.value }))}
                  required
                />
              </div>
              <div className="cp-field">
                <label htmlFor="cd-qual">Qualification</label>
                <input
                  id="cd-qual"
                  value={form.qualification}
                  onChange={(e) => setForm((p) => ({ ...p, qualification: e.target.value }))}
                />
              </div>
            </div>

            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor="cd-reg">Reg. No</label>
                <input
                  id="cd-reg"
                  placeholder="WBMC-51904"
                  value={form.registration_no}
                  onChange={(e) => setForm((p) => ({ ...p, registration_no: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="cd-exp">Experience (Years)</label>
                <input
                  id="cd-exp"
                  type="number"
                  min="0"
                  max="70"
                  value={form.experience_years}
                  onChange={(e) => setForm((p) => ({ ...p, experience_years: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="cd-fee">Consultation Fee (₹) *</label>
                <input
                  id="cd-fee"
                  type="number"
                  min="0"
                  value={form.consultation_fee}
                  onChange={(e) => setForm((p) => ({ ...p, consultation_fee: e.target.value }))}
                  required
                />
              </div>
              <div className="cp-field">
                <label htmlFor="cd-bfee">Online Booking Fee (₹) *</label>
                <input
                  id="cd-bfee"
                  type="number"
                  min="0"
                  max={form.consultation_fee}
                  value={form.booking_fee}
                  onChange={(e) => setForm((p) => ({ ...p, booking_fee: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="cp-field">
              <label htmlFor="cd-dis">Diseases / Symptoms Treated (comma separated) *</label>
              <input
                id="cd-dis"
                placeholder="Child Fever, Cough & Cold, Vaccination, Ear Infection"
                value={form.diseases}
                onChange={(e) => setForm((p) => ({ ...p, diseases: e.target.value }))}
                required
              />
            </div>

            <div className="cp-schedule-builder">
              <div>
                <span style={{ display: 'block', fontSize: '13.5px', fontWeight: 600, marginBottom: '8px' }}>
                  Weekly Visiting Days *
                </span>
                <div className="cp-weekday-pills" role="group" aria-label="Visiting weekdays">
                  {WEEKDAYS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      className={`cp-chip ${form.weekdays.includes(w.id) ? 'cp-chip--active' : ''}`}
                      aria-pressed={form.weekdays.includes(w.id)}
                      onClick={() => toggleDay(w.id)}
                    >
                      {w.short}
                    </button>
                  ))}
                </div>
              </div>

              <div className="cp-inline-form">
                <div className="cp-field">
                  <label htmlFor="cd-st">Start Time *</label>
                  <input
                    id="cd-st"
                    type="time"
                    value={form.start_time}
                    onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
                    required
                  />
                </div>
                <div className="cp-field">
                  <label htmlFor="cd-et">End Time *</label>
                  <input
                    id="cd-et"
                    type="time"
                    value={form.end_time}
                    onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
                    required
                  />
                </div>
                <div className="cp-field">
                  <label htmlFor="cd-dur">Slot Duration</label>
                  <select
                    id="cd-dur"
                    value={form.slot_duration_mins}
                    onChange={(e) => setForm((p) => ({ ...p, slot_duration_mins: Number(e.target.value) }))}
                  >
                    <option value={10}>10 mins</option>
                    <option value={15}>15 mins</option>
                    <option value={20}>20 mins</option>
                    <option value={30}>30 mins</option>
                  </select>
                </div>
                <div className="cp-field">
                  <label htmlFor="cd-max">Max Patients / Day</label>
                  <input
                    id="cd-max"
                    type="number"
                    min="1"
                    max="200"
                    value={form.max_patients}
                    onChange={(e) => setForm((p) => ({ ...p, max_patients: e.target.value }))}
                  />
                </div>
              </div>

              <div className="cp-specific-date-bar">
                <div className="cp-field" style={{ flex: '1 1 150px' }}>
                  <label htmlFor="cd-ld">Extra Visit / Leave Date (Optional)</label>
                  <input
                    id="cd-ld"
                    type="date"
                    value={newLeaveDate.date}
                    onChange={(e) => setNewLeaveDate((p) => ({ ...p, date: e.target.value }))}
                  />
                </div>
                <div className="cp-field" style={{ flex: '1 1 140px' }}>
                  <label htmlFor="cd-lt">Type</label>
                  <select
                    id="cd-lt"
                    value={newLeaveDate.is_cancelled ? 'leave' : 'extra'}
                    onChange={(e) =>
                      setNewLeaveDate((p) => ({ ...p, is_cancelled: e.target.value === 'leave' }))
                    }
                  >
                    <option value="leave">Doctor Leave (Closed)</option>
                    <option value="extra">Special Extra Visit</option>
                  </select>
                </div>
                <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={addSpecificDate}>
                  <CalendarPlus size={14} aria-hidden="true" />
                  <span>Add Date Rule</span>
                </button>
              </div>

              {form.specific_dates.length > 0 && (
                <div className="cp-tag-list">
                  {form.specific_dates.map((sd) => (
                    <span key={sd.date} className="cp-tag cp-mono">
                      {sd.date} ({sd.is_cancelled ? 'Closed' : 'Extra'})
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            specific_dates: p.specific_dates.filter((x) => x.date !== sd.date),
                          }))
                        }
                        style={{ background: 'none', border: 'none', marginLeft: '4px', cursor: 'pointer', color: 'inherit' }}
                        aria-label={`Remove ${sd.date}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="cp-btn cp-btn--primary cp-btn--sm" disabled={saving}>
                <span>{saving ? 'Saving…' : editingId ? 'Update Doctor' : 'Publish Doctor'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">Search doctors</label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search by doctor name, chamber, specialty, or disease…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="cp-mono cp-muted" style={{ fontSize: '13px' }}>
          {filtered.length} visiting doctors
        </span>
      </div>

      <div tabIndex={0} role="region" aria-labelledby={captionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={captionId} className="visually-hidden">Clinic visiting doctors</caption>
          <thead>
            <tr>
              <th scope="col">Doctor &amp; Chamber</th>
              <th scope="col">Diseases Treated</th>
              <th scope="col">Fees</th>
              <th scope="col">Days &amp; Timing</th>
              <th scope="col">Rating</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="cp-table__empty">Loading doctors…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="cp-table__empty">No doctors found.</td></tr>
            ) : (
              filtered.map((doc) => (
                <tr key={doc.id} style={{ opacity: doc.is_active ? 1 : 0.55 }}>
                  <td>
                    <strong>Dr. {doc.name}</strong>{' '}
                    <span className="cp-room-tag">{doc.room_label}</span>
                    <div className="cp-cell-sub">{doc.specialization} · {doc.qualification}</div>
                  </td>
                  <td>
                    <div className="cp-tag-list">
                      {(doc.diseases || []).slice(0, 4).map((t) => (
                        <span key={t} className="cp-tag">{t}</span>
                      ))}
                    </div>
                  </td>
                  <td className="cp-mono">
                    <span className="cp-fee-text">₹{doc.consultation_fee}</span>
                    <div className="cp-cell-sub">Book ₹{doc.booking_fee}</div>
                  </td>
                  <td>
                    <span className="cp-badge cp-badge--info">{doc.available_days}</span>
                    <div className="cp-cell-sub cp-mono" style={{ marginTop: '3px' }}>
                      <Clock size={11} aria-hidden="true" /> {doc.time_range}
                    </div>
                  </td>
                  <td>
                    <span className="cp-rating-pill">
                      <Star size={11} fill="currentColor" aria-hidden="true" />
                      {doc.rating_avg > 0 ? doc.rating_avg.toFixed(1) : 'New'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={() => openEdit(doc)}>
                        <Pencil size={13} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button type="button" className="cp-btn cp-btn--danger cp-btn--sm" onClick={() => setDeleteTarget(doc)}>
                        <Trash2 size={13} aria-hidden="true" />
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
        title="Remove Doctor"
        message={deleteTarget ? `Remove Dr. ${deleteTarget.name} from your clinic?` : ''}
        confirmLabel="Remove"
        isBusy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
