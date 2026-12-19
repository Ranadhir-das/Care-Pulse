import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Link2, Unlink, Plus, X, Search, Clock } from 'lucide-react';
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

const formatTime12h = (hhmm) => {
  if (!hhmm) return '';
  const [hStr, mStr] = String(hhmm).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr || '00'} ${suffix}`;
};

const EMPTY_FORM = {
  doctor_id: '',
  store_id: '',
  consultation_fee: 500,
  booking_fee: 100,
  weekdays: [1, 4, 6],
  start_time: '10:30',
  end_time: '14:00',
  slot_duration_mins: 15,
  max_patients: 16,
};

export default function LinkDoctor() {
  useDocumentTitle('Chamber Schedules');
  const toast = useToast();

  const [doctors, setDoctors] = useState([]);
  const [stores, setStores] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState(null);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const doctorId = useId();
  const storeId = useId();
  const feeId = useId();
  const bookFeeId = useId();
  const startId = useId();
  const endId = useId();
  const durId = useId();
  const maxId = useId();
  const searchId = useId();
  const tableCaptionId = useId();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [docData, storeData, assignData] = await Promise.all([
        api.get('/api/doctors/all'),
        api.get('/api/stores/admin'),
        api.get('/api/store-doctors'),
      ]);
      setDoctors(Array.isArray(docData) ? docData : []);
      setStores(Array.isArray(storeData) ? storeData : []);
      setAssignments(Array.isArray(assignData) ? assignData : []);
    } catch (err) {
      setError(err.message || 'Failed to load chamber schedules.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(
      (a) =>
        (a.doctor_name || '').toLowerCase().includes(q) ||
        (a.specialization || '').toLowerCase().includes(q) ||
        (a.store_name || '').toLowerCase().includes(q) ||
        (a.available_days || '').toLowerCase().includes(q)
    );
  }, [assignments, search]);

  const toggleWeekday = (dayId) => {
    setFormData((prev) => ({
      ...prev,
      weekdays: prev.weekdays.includes(dayId)
        ? prev.weekdays.filter((d) => d !== dayId)
        : [...prev.weekdays, dayId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.weekdays.length === 0) {
      toast.error('Select at least one visiting weekday.');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.post('/api/store-doctors/link', {
        doctor_id: Number(formData.doctor_id),
        store_id: Number(formData.store_id),
        consultation_fee: Number(formData.consultation_fee),
        booking_fee: Number(formData.booking_fee),
        weekdays: formData.weekdays,
        start_time: formData.start_time,
        end_time: formData.end_time,
        slot_duration_mins: Number(formData.slot_duration_mins) || 15,
        max_patients: Number(formData.max_patients) || 16,
      });
      toast.success('Chamber schedule linked and published for slot booking.');
      setFormData(EMPTY_FORM);
      setShowForm(false);
      await fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to link doctor to pharmacy.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmUnlink = async () => {
    if (!unlinkTarget) return;
    setIsUnlinking(true);
    try {
      await api.delete(`/api/store-doctors/${unlinkTarget.id}`);
      setAssignments((prev) => prev.filter((item) => item.id !== unlinkTarget.id));
      toast.success('Chamber schedule unlinked.');
      setUnlinkTarget(null);
    } catch (err) {
      toast.error(err.message || 'Failed to unlink schedule.');
      setUnlinkTarget(null);
    } finally {
      setIsUnlinking(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Chamber <span>Schedules</span>
          </h1>
          <p className="cp-page-subtitle">
            Link visiting doctors to partner pharmacies with consultation/booking fees, weekdays, and slot timings.
          </p>
        </div>
        <button
          type="button"
          className={`cp-btn cp-btn--sm ${showForm ? 'cp-btn--secondary' : 'cp-btn--primary'}`}
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          <span>{showForm ? 'Close Form' : 'Link Schedule'}</span>
        </button>
      </header>

      {showForm && (
        <section className="cp-card cp-drawer-form-card" aria-label="Link doctor schedule">
          <div className="cp-card__header">
            <h2>Assign Doctor to Pharmacy Chamber</h2>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor={doctorId}>Doctor *</label>
                <select
                  id={doctorId}
                  value={formData.doctor_id}
                  onChange={(e) => setFormData((p) => ({ ...p, doctor_id: e.target.value }))}
                  required
                >
                  <option value="">Select Doctor</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      Dr. {d.name} ({d.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div className="cp-field">
                <label htmlFor={storeId}>Partner Pharmacy *</label>
                <select
                  id={storeId}
                  value={formData.store_id}
                  onChange={(e) => setFormData((p) => ({ ...p, store_id: e.target.value }))}
                  required
                >
                  <option value="">Select Pharmacy</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.store_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cp-field">
                <label htmlFor={feeId}>Consultation Fee (₹) *</label>
                <input
                  id={feeId}
                  type="number"
                  min="0"
                  value={formData.consultation_fee}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, consultation_fee: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="cp-field">
                <label htmlFor={bookFeeId}>Online Booking Fee (₹) *</label>
                <input
                  id={bookFeeId}
                  type="number"
                  min="0"
                  max={formData.consultation_fee}
                  value={formData.booking_fee}
                  onChange={(e) => setFormData((p) => ({ ...p, booking_fee: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="cp-schedule-builder">
              <div>
                <span className="cp-field-label" style={{ display: 'block', marginBottom: '8px', fontWeight: 600, fontSize: '13.5px' }}>
                  Visiting Weekdays *
                </span>
                <div className="cp-weekday-pills" role="group" aria-label="Select visiting weekdays">
                  {WEEKDAYS.map((day) => {
                    const active = formData.weekdays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        className={`cp-chip ${active ? 'cp-chip--active' : ''}`}
                        aria-pressed={active}
                        onClick={() => toggleWeekday(day.id)}
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="cp-inline-form">
                <div className="cp-field">
                  <label htmlFor={startId}>Start Time *</label>
                  <input
                    id={startId}
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData((p) => ({ ...p, start_time: e.target.value }))}
                    required
                  />
                </div>
                <div className="cp-field">
                  <label htmlFor={endId}>End Time *</label>
                  <input
                    id={endId}
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData((p) => ({ ...p, end_time: e.target.value }))}
                    required
                  />
                </div>
                <div className="cp-field">
                  <label htmlFor={durId}>Slot Duration (mins)</label>
                  <select
                    id={durId}
                    value={formData.slot_duration_mins}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, slot_duration_mins: Number(e.target.value) }))
                    }
                  >
                    <option value={10}>10 mins</option>
                    <option value={15}>15 mins</option>
                    <option value={20}>20 mins</option>
                    <option value={30}>30 mins</option>
                  </select>
                </div>
                <div className="cp-field">
                  <label htmlFor={maxId}>Max Patients / Day</label>
                  <input
                    id={maxId}
                    type="number"
                    min="1"
                    max="200"
                    value={formData.max_patients}
                    onChange={(e) => setFormData((p) => ({ ...p, max_patients: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="cp-btn cp-btn--primary cp-btn--sm" disabled={isSubmitting}>
                <Link2 size={15} aria-hidden="true" />
                <span>{isSubmitting ? 'Publishing…' : 'Publish Schedule'}</span>
              </button>
              <button
                type="button"
                className="cp-btn cp-btn--secondary cp-btn--sm"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">
            Search schedules
          </label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Filter by doctor, specialty, pharmacy, or visiting days…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="cp-mono cp-muted" style={{ fontSize: '13px' }}>
          {filteredAssignments.length} active schedules
        </span>
      </div>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Current Doctor and Pharmacy Chamber Schedules
          </caption>
          <thead>
            <tr>
              <th scope="col">Doctor</th>
              <th scope="col">Pharmacy Location</th>
              <th scope="col">Fees (Total / Online)</th>
              <th scope="col">Days &amp; Timing</th>
              <th scope="col">Bookings</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="cp-table__empty">
                  Loading chamber schedules…
                </td>
              </tr>
            ) : filteredAssignments.length === 0 ? (
              <tr>
                <td colSpan={6} className="cp-table__empty">
                  No chamber schedules found.
                </td>
              </tr>
            ) : (
              filteredAssignments.map((asgn) => (
                <tr key={asgn.id}>
                  <td>
                    <strong>Dr. {asgn.doctor_name}</strong>
                    <div className="cp-cell-sub">{asgn.specialization}</div>
                  </td>
                  <td>
                    <strong>{asgn.store_name}</strong>
                    {asgn.city && <div className="cp-cell-sub">{asgn.city}</div>}
                  </td>
                  <td className="cp-mono">
                    <span className="cp-fee-text">
                      ₹{Number(asgn.consultation_fee || 0).toLocaleString('en-IN')}
                    </span>
                    <div className="cp-cell-sub">
                      Book ₹{Number(asgn.booking_fee || 0).toLocaleString('en-IN')}
                    </div>
                  </td>
                  <td>
                    <span className="cp-badge cp-badge--info">{asgn.available_days}</span>
                    {asgn.start_time && asgn.end_time && (
                      <div className="cp-cell-sub cp-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        <Clock size={11} aria-hidden="true" />
                        {formatTime12h(asgn.start_time)} – {formatTime12h(asgn.end_time)} ·{' '}
                        {asgn.slot_duration_mins || 15}m
                      </div>
                    )}
                  </td>
                  <td className="cp-mono">{asgn.booking_count ?? 0}</td>
                  <td>
                    <button
                      type="button"
                      className="cp-btn cp-btn--danger cp-btn--sm"
                      onClick={() => setUnlinkTarget(asgn)}
                      aria-label={`Unlink Dr. ${asgn.doctor_name} from ${asgn.store_name}`}
                    >
                      <Unlink size={14} aria-hidden="true" />
                      <span>Unlink</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(unlinkTarget)}
        title="Unlink Chamber Schedule"
        message={
          unlinkTarget
            ? `Remove Dr. ${unlinkTarget.doctor_name} from ${unlinkTarget.store_name}?`
            : ''
        }
        confirmLabel="Unlink"
        isBusy={isUnlinking}
        onConfirm={confirmUnlink}
        onCancel={() => setUnlinkTarget(null)}
      />
    </div>
  );
}
