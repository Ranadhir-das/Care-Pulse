import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Search, Clock, Star } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';
import FormModal from '../shared/FormModal';

const WEEKDAYS = [
  { id: 1, short: 'Mon' },
  { id: 2, short: 'Tue' },
  { id: 3, short: 'Wed' },
  { id: 4, short: 'Thu' },
  { id: 5, short: 'Fri' },
  { id: 6, short: 'Sat' },
  { id: 0, short: 'Sun' },
];

const EMPTY_DOC = {
  clinic_id: '',
  name: '',
  qualification: 'MBBS',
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
};

export default function AdminDoctors() {
  useDocumentTitle('All Visiting Doctors');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [search, setSearch] = useState('');
  const [clinicFilter, setClinicFilter] = useState('all');
  const [showForm, setShowForm] = useState(() => searchParams.get('add') === '1');

  useEffect(() => {
    if (searchParams.get('add') === '1') {
      setShowForm(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [form, setForm] = useState(EMPTY_DOC);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const searchId = useId();
  const tableCaptionId = useId();

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [docsRes, clinicsRes] = await Promise.all([
        api.get('/api/admin/doctors'),
        api.get('/api/admin/clinics'),
      ]);
      setDoctors(Array.isArray(docsRes) ? docsRes : []);
      setClinics(Array.isArray(clinicsRes) ? clinicsRes : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load doctors.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors.filter((d) => {
      if (clinicFilter !== 'all' && String(d.clinic_id) !== clinicFilter) return false;
      if (!q) return true;
      return (
        (d.name || '').toLowerCase().includes(q) ||
        (d.specialization || '').toLowerCase().includes(q) ||
        (d.clinic_name || '').toLowerCase().includes(q) ||
        (d.room_label || '').toLowerCase().includes(q) ||
        (d.diseases || []).some((x) => x.toLowerCase().includes(q))
      );
    });
  }, [doctors, search, clinicFilter]);

  const toggleDay = (dayId) => {
    setForm((p) => ({
      ...p,
      weekdays: p.weekdays.includes(dayId)
        ? p.weekdays.filter((x) => x !== dayId)
        : [...p.weekdays, dayId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const diseases = form.diseases
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (diseases.length === 0) {
      toast.error('Enter at least one disease/symptom treated.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/admin/doctors', {
        ...form,
        clinic_id: Number(form.clinic_id),
        diseases,
        consultation_fee: Number(form.consultation_fee),
        booking_fee: Number(form.booking_fee),
        experience_years: Number(form.experience_years) || 5,
        slot_duration_mins: Number(form.slot_duration_mins) || 15,
        max_patients: Number(form.max_patients) || 16,
      });
      toast.success(`Dr. ${form.name.trim()} added.`);
      setForm(EMPTY_DOC);
      setShowForm(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not add doctor.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/api/admin/doctors/${deleteTarget.id}`);
      toast.success(res.message || 'Doctor removed.');
      setDeleteTarget(null);
      loadAll();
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
            Visiting <span>Doctors &amp; Chambers</span>
          </h1>
          <p className="cp-page-subtitle">
            Every clinic supports multiple doctors—including simultaneous consultations in separate chambers.
          </p>
        </div>
        <button
          type="button"
          className="cp-btn cp-btn--primary cp-btn--sm"
          onClick={() => setShowForm(true)}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Add Doctor</span>
        </button>
      </header>

      <FormModal
        open={showForm}
        title="Add Visiting Doctor"
        subtitle="Assign a specialist to any clinic chamber with fees, weekdays, and slot timing."
        onClose={() => setShowForm(false)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="ad-cl">Clinic / Pharmacy *</label>
              <select
                id="ad-cl"
                autoFocus
                value={form.clinic_id}
                onChange={(e) => setForm((p) => ({ ...p, clinic_id: e.target.value }))}
                required
              >
                <option value="">Select Clinic</option>
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="cp-field">
              <label htmlFor="ad-name">Doctor Name *</label>
              <input
                id="ad-name"
                placeholder="e.g. Arijit Sen"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ad-spec">Specialization *</label>
              <input
                id="ad-spec"
                placeholder="e.g. Cardiology"
                value={form.specialization}
                onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ad-room">Chamber / Room Label</label>
              <input
                id="ad-room"
                placeholder="e.g. Chamber 2"
                value={form.room_label}
                onChange={(e) => setForm((p) => ({ ...p, room_label: e.target.value }))}
              />
            </div>
          </div>

          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="ad-qual">Qualification</label>
              <input
                id="ad-qual"
                value={form.qualification}
                onChange={(e) => setForm((p) => ({ ...p, qualification: e.target.value }))}
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ad-dis">Diseases Treated (comma separated) *</label>
              <input
                id="ad-dis"
                placeholder="Fever, Hypertension, Diabetes"
                value={form.diseases}
                onChange={(e) => setForm((p) => ({ ...p, diseases: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ad-fee">Consult Fee (₹) *</label>
              <input
                id="ad-fee"
                type="number"
                min="0"
                value={form.consultation_fee}
                onChange={(e) => setForm((p) => ({ ...p, consultation_fee: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ad-bfee">Booking Fee (₹) *</label>
              <input
                id="ad-bfee"
                type="number"
                min="0"
                max={form.consultation_fee}
                value={form.booking_fee}
                onChange={(e) => setForm((p) => ({ ...p, booking_fee: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="cp-schedule-builder">
            <div className="cp-weekday-pills" role="group" aria-label="Visiting days">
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
            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor="ad-st">Start Time</label>
                <input
                  id="ad-st"
                  type="time"
                  value={form.start_time}
                  onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
                  required
                />
              </div>
              <div className="cp-field">
                <label htmlFor="ad-et">End Time</label>
                <input
                  id="ad-et"
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
                  required
                />
              </div>
              <div className="cp-field">
                <label htmlFor="ad-dur">Slot Mins</label>
                <input
                  id="ad-dur"
                  type="number"
                  min="5"
                  max="60"
                  value={form.slot_duration_mins}
                  onChange={(e) => setForm((p) => ({ ...p, slot_duration_mins: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '6px' }}>
            <button
              type="button"
              className="cp-btn cp-btn--secondary cp-btn--sm"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="cp-btn cp-btn--primary cp-btn--sm" disabled={saving}>
              <Plus size={15} aria-hidden="true" />
              <span>{saving ? 'Saving…' : 'Save Doctor'}</span>
            </button>
          </div>
        </form>
      </FormModal>

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">Search doctors</label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search doctor, specialty, disease, chamber, or clinic…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="cp-select-control cp-select-control--compact"
          value={clinicFilter}
          onChange={(e) => setClinicFilter(e.target.value)}
          aria-label="Filter by clinic"
        >
          <option value="all">All Clinics ({clinics.length})</option>
          {clinics.map((c) => (
            <option key={c.id} value={String(c.id)}>{c.name}</option>
          ))}
        </select>
      </div>

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">All visiting doctors</caption>
          <thead>
            <tr>
              <th scope="col">Doctor</th>
              <th scope="col">Clinic &amp; Chamber</th>
              <th scope="col">Days &amp; Timing</th>
              <th scope="col">Fees</th>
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
                    <strong>Dr. {doc.name}</strong>
                    <div className="cp-cell-sub">{doc.specialization} · {doc.qualification}</div>
                  </td>
                  <td>
                    <strong>{doc.clinic_name}</strong>
                    <div className="cp-cell-sub">
                      <span className="cp-room-tag">{doc.room_label}</span>
                    </div>
                  </td>
                  <td>
                    <span className="cp-badge cp-badge--info">{doc.available_days}</span>
                    <div className="cp-cell-sub cp-mono" style={{ marginTop: '3px' }}>
                      <Clock size={11} aria-hidden="true" /> {doc.time_range}
                    </div>
                  </td>
                  <td className="cp-mono">
                    <span className="cp-fee-text">₹{doc.consultation_fee}</span>
                    <div className="cp-cell-sub">Book ₹{doc.booking_fee}</div>
                  </td>
                  <td>
                    <span className="cp-rating-pill">
                      <Star size={11} fill="currentColor" aria-hidden="true" />
                      {doc.rating_avg > 0 ? doc.rating_avg.toFixed(1) : 'New'}
                      {doc.rating_count > 0 && <small>({doc.rating_count})</small>}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="cp-btn cp-btn--danger cp-btn--sm"
                      onClick={() => setDeleteTarget(doc)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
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
        message={deleteTarget ? `Remove Dr. ${deleteTarget.name} from ${deleteTarget.clinic_name}?` : ''}
        confirmLabel="Remove"
        isBusy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
