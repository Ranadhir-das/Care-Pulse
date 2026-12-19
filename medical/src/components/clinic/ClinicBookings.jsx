import React, { useState, useEffect, useCallback, useMemo, useRef, useId } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  FileText,
  CheckCircle2,
  UserCheck,
  Search,
  CalendarCheck,
  Clock,
  IndianRupee,
  CalendarClock,
  X,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const STATUS_BADGE = {
  confirmed: 'info',
  checked_in: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
};

const addDaysISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export default function ClinicBookings() {
  useDocumentTitle('Bookings Queue & Follow-Ups');
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Follow-Up Reminder Modal State
  const [followTarget, setFollowTarget] = useState(null);
  const [followDate, setFollowDate] = useState(addDaysISO(7));
  const [followReason, setFollowReason] = useState('');
  const [savingFollow, setSavingFollow] = useState(false);
  const dialogRef = useRef(null);

  const searchId = useId();
  const captionId = useId();

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (dateFilter) params.set('date', dateFilter);
      const data = await api.get(`/api/clinic/bookings?${params.toString()}`);
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load bookings.');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, dateFilter, toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (followTarget && !dlg.open) dlg.showModal();
    if (!followTarget && dlg.open) dlg.close();
  }, [followTarget]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        (b.patient_name || '').toLowerCase().includes(q) ||
        (b.patient_phone || '').toLowerCase().includes(q) ||
        (b.doctor_name || '').toLowerCase().includes(q) ||
        (b.booking_code || '').toLowerCase().includes(q) ||
        String(b.token_number || '').includes(q)
    );
  }, [bookings, search]);

  const metrics = useMemo(
    () => ({
      total: filtered.length,
      waiting: filtered.filter((b) => b.status === 'confirmed').length,
      checkedIn: filtered.filter((b) => b.status === 'checked_in').length,
      dueTotal: filtered
        .filter((b) => ['confirmed', 'checked_in'].includes(b.status))
        .reduce((s, b) => s + Number(b.due_at_clinic || 0), 0),
    }),
    [filtered]
  );

  const updateStatus = async (id, status) => {
    setBusyId(id);
    try {
      await api.patch(`/api/clinic/bookings/${id}/status`, { status });
      toast.success(`Marked as ${status.replace('_', ' ')}.`);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const openFollowUpModal = (booking) => {
    setFollowTarget(booking);
    setFollowDate(booking.follow_up_date || addDaysISO(7));
    setFollowReason(
      booking.follow_up_reason ||
        `Dr. ${booking.doctor_name} called you for a second check-up & progress review.`
    );
  };

  const saveFollowUp = async (e) => {
    e.preventDefault();
    if (!followTarget) return;
    setSavingFollow(true);
    try {
      const res = await api.post('/api/clinic/follow-ups', {
        appointment_id: followTarget.id,
        follow_up_date: followDate,
        reason: followReason.trim(),
      });
      toast.success(res.message || 'Follow-up reminder sent to patient!');
      setFollowTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Could not save follow-up reminder.');
    } finally {
      setSavingFollow(false);
    }
  };

  const today = addDaysISO(0);

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Bookings <span className="cp-accent-store">Queue &amp; Follow-Ups</span>
          </h1>
          <p className="cp-page-subtitle">
            Check patients in, write PDF/WhatsApp prescriptions, and set 2nd check-up follow-up reminders.
          </p>
        </div>
        <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={loadBookings}>
          <RefreshCw size={15} className={isLoading ? 'cp-spin' : ''} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      <section className="cp-kpi-grid cp-kpi-grid--4">
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">In View</span>
            <span className="cp-kpi-icon cp-kpi-icon--blue"><CalendarCheck size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">{metrics.total}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Waiting Check-In</span>
            <span className="cp-kpi-icon cp-kpi-icon--sky"><Clock size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">{metrics.waiting}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Checked In</span>
            <span className="cp-kpi-icon cp-kpi-icon--emerald"><UserCheck size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">{metrics.checkedIn}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Balance Due at Desk</span>
            <span className="cp-kpi-icon cp-kpi-icon--indigo"><IndianRupee size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">₹{metrics.dueTotal.toLocaleString('en-IN')}</p>
        </div>
      </section>

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">Search bookings</label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search patient, phone, token #, or doctor…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="cp-filter-pills" role="group" aria-label="Quick date filter">
          <button
            type="button"
            className={`cp-filter-pill ${dateFilter === '' ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={dateFilter === ''}
            onClick={() => setDateFilter('')}
          >
            All Dates
          </button>
          <button
            type="button"
            className={`cp-filter-pill ${dateFilter === today ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={dateFilter === today}
            onClick={() => setDateFilter(today)}
          >
            Today
          </button>
        </div>

        <input
          type="date"
          className="cp-select-control cp-select-control--compact"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter by date"
        />

        <select
          className="cp-select-control cp-select-control--compact"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="checked_in">Checked In</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div tabIndex={0} role="region" aria-labelledby={captionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={captionId} className="visually-hidden">Clinic patient bookings queue</caption>
          <thead>
            <tr>
              <th scope="col">Token / Ref</th>
              <th scope="col">Patient</th>
              <th scope="col">Doctor &amp; Chamber</th>
              <th scope="col">Slot</th>
              <th scope="col">Fee Split</th>
              <th scope="col">Status &amp; Follow-Up</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="cp-table__empty">Loading queue…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="cp-table__empty">No bookings match this filter.</td></tr>
            ) : (
              filtered.map((b) => (
                <tr key={b.id}>
                  <td className="cp-mono">
                    <strong>#{b.token_number}</strong>
                    <div className="cp-cell-sub">{b.booking_code}</div>
                  </td>
                  <td>
                    <strong>{b.patient_name}</strong>
                    <div className="cp-cell-sub cp-mono">{b.patient_phone}</div>
                    {b.symptoms_note && (
                      <div className="cp-cell-sub" style={{ color: 'var(--primary)' }}>
                        Note: {b.symptoms_note}
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>Dr. {b.doctor_name}</strong>
                    <div className="cp-cell-sub">
                      <span className="cp-room-tag">{b.room_label}</span> · {b.doctor_specialization}
                    </div>
                  </td>
                  <td className="cp-mono">
                    <strong>{b.appointment_date}</strong>
                    <div className="cp-cell-sub">{b.slot_label}</div>
                  </td>
                  <td className="cp-mono">
                    <span className="cp-badge cp-badge--success">Paid ₹{b.booking_fee_paid}</span>
                    <div className="cp-cell-sub">Due ₹{b.due_at_clinic}</div>
                  </td>
                  <td>
                    <span className={`cp-badge cp-badge--${STATUS_BADGE[b.status] || 'info'}`}>
                      {b.status.replace('_', ' ')}
                    </span>
                    {b.follow_up_date && (
                      <div className="cp-cell-sub cp-mono" style={{ marginTop: '4px', color: 'var(--primary)' }}>
                        Follow-up: {b.follow_up_date}
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {b.status === 'confirmed' && (
                        <button
                          type="button"
                          className="cp-btn cp-btn--secondary cp-btn--sm"
                          disabled={busyId === b.id}
                          onClick={() => updateStatus(b.id, 'checked_in')}
                        >
                          <UserCheck size={14} aria-hidden="true" />
                          <span>Check In</span>
                        </button>
                      )}
                      {b.status === 'checked_in' && (
                        <button
                          type="button"
                          className="cp-btn cp-btn--secondary cp-btn--sm"
                          disabled={busyId === b.id}
                          onClick={() => updateStatus(b.id, 'completed')}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>Complete</span>
                        </button>
                      )}
                      {b.status !== 'cancelled' && (
                        <>
                          <Link
                            to={`/clinic/prescriptions?appointmentId=${b.id}`}
                            className="cp-btn cp-btn--store cp-btn--sm"
                          >
                            <FileText size={14} aria-hidden="true" />
                            <span>{b.rx_number ? 'Rx / WA' : 'PDF Rx'}</span>
                          </Link>
                          <button
                            type="button"
                            className="cp-btn cp-btn--secondary cp-btn--sm"
                            onClick={() => openFollowUpModal(b)}
                            title="Schedule Follow-Up Reminder"
                          >
                            <CalendarClock size={14} aria-hidden="true" />
                            <span>{b.follow_up_date ? 'Edit Follow-Up' : 'Follow-Up'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Follow-Up Reminder Modal */}
      <dialog
        ref={dialogRef}
        className="cp-dialog"
        onCancel={(e) => {
          e.preventDefault();
          setFollowTarget(null);
        }}
      >
        <div className="cp-dialog__body">
          <div className="cp-dialog__header">
            <div>
              <h2 className="cp-dialog__title" style={{ fontSize: '20px' }}>
                Set Follow-Up Check-Up Reminder
              </h2>
              {followTarget && (
                <p className="cp-muted" style={{ margin: 0, fontSize: '13.5px' }}>
                  Patient: <strong>{followTarget.patient_name}</strong> · Dr. {followTarget.doctor_name}
                </p>
              )}
            </div>
            <button
              type="button"
              className="cp-icon-btn"
              onClick={() => setFollowTarget(null)}
              aria-label="Close modal"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={saveFollowUp} style={{ display: 'grid', gap: '14px', marginTop: '14px' }}>
            <div>
              <span style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                Quick Recall Interval
              </span>
              <div className="cp-weekday-pills">
                {[
                  { label: '+3 Days', days: 3 },
                  { label: '+7 Days (1 Week)', days: 7 },
                  { label: '+14 Days (2 Weeks)', days: 14 },
                  { label: '+30 Days (1 Month)', days: 30 },
                ].map((opt) => {
                  const target = addDaysISO(opt.days);
                  return (
                    <button
                      key={opt.days}
                      type="button"
                      className={`cp-chip ${followDate === target ? 'cp-chip--active' : ''}`}
                      onClick={() => setFollowDate(target)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cp-field">
              <label htmlFor="fu-date">Follow-Up Date *</label>
              <input
                id="fu-date"
                type="date"
                min={today}
                value={followDate}
                onChange={(e) => setFollowDate(e.target.value)}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor="fu-note">Reminder Note for Patient *</label>
              <textarea
                id="fu-note"
                rows={3}
                placeholder="e.g. Bring blood test report for 2nd check-up"
                value={followReason}
                onChange={(e) => setFollowReason(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="cp-btn cp-btn--secondary cp-btn--sm"
                onClick={() => setFollowTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="cp-btn cp-btn--primary cp-btn--sm" disabled={savingFollow}>
                <CalendarClock size={14} aria-hidden="true" />
                <span>{savingFollow ? 'Saving…' : 'Send Reminder to Patient'}</span>
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
