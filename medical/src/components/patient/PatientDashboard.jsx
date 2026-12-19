import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CalendarCheck,
  CalendarClock,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Ticket,
  FileText,
  FileDown,
  XCircle,
  Search,
  Map as MapIcon,
  Star,
  ArrowRight,
  X,
  BellRing,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import CountdownTimer from '../shared/CountdownTimer';
import LocationMapPicker from '../shared/LocationMapPicker';
import ConfirmDialog from '../shared/ConfirmDialog';
import { downloadPrescriptionPdf } from '../../utils/pdfPrescription';

const STATUS_TONE = {
  confirmed: 'info',
  checked_in: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
};

const QUICK_SYMPTOMS = [
  'Fever',
  'Chest Pain',
  'Skin Allergy',
  'Knee Pain',
  'Child Fever',
  'Diabetes',
];

const formatDaysBadge = (days) => {
  if (days === null || days === undefined) return 'Scheduled';
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Due Today!';
  if (days === 1) return 'Due Tomorrow';
  return `In ${days} days`;
};

export default function PatientDashboard() {
  useDocumentTitle('Patient Health Dashboard');
  const { user } = useAuth();
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('upcoming');
  const [expandedMapId, setExpandedMapId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // Doctor Rating / Review Modal
  const [reviewTarget, setReviewTarget] = useState(null);
  const [ratingVal, setRatingVal] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const reviewDialogRef = useRef(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bData, rxData, fuData] = await Promise.all([
        api.get('/api/appointments/my'),
        api.get('/api/patient/prescriptions'),
        api.get('/api/patient/follow-ups'),
      ]);
      setBookings(Array.isArray(bData) ? bData : []);
      setPrescriptions(Array.isArray(rxData) ? rxData : []);
      setFollowUps(Array.isArray(fuData) ? fuData : []);
    } catch (err) {
      toast.error(err.message || 'Unable to load dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const dlg = reviewDialogRef.current;
    if (!dlg) return;
    if (reviewTarget && !dlg.open) dlg.showModal();
    if (!reviewTarget && dlg.open) dlg.close();
  }, [reviewTarget]);

  const upcomingBookings = useMemo(
    () =>
      bookings
        .filter((b) => ['confirmed', 'checked_in'].includes(b.status))
        .sort((a, b) =>
          `${a.appointment_date}T${a.slot_start_time}`.localeCompare(
            `${b.appointment_date}T${b.slot_start_time}`
          )
        ),
    [bookings]
  );

  const pastBookings = useMemo(
    () => bookings.filter((b) => !['confirmed', 'checked_in'].includes(b.status)),
    [bookings]
  );

  const activeFollowUps = useMemo(
    () => followUps.filter((f) => f.status === 'upcoming'),
    [followUps]
  );

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await api.patch(`/api/appointments/${cancelTarget.id}/cancel`);
      toast.info(res.message || 'Appointment cancelled.');
      setCancelTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not cancel booking.');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const dismissFollowUp = async (id) => {
    try {
      await api.patch(`/api/patient/follow-ups/${id}`, { status: 'dismissed' });
      toast.info('Follow-up reminder dismissed.');
      setFollowUps((prev) => prev.map((f) => (f.id === id ? { ...f, status: 'dismissed' } : f)));
    } catch (err) {
      toast.error(err.message || 'Could not dismiss reminder.');
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSavingReview(true);
    try {
      const res = await api.post(`/api/appointments/${reviewTarget.id}/review`, {
        rating: ratingVal,
        comment: reviewComment.trim(),
      });
      toast.success(res.message || 'Review submitted!');
      setReviewTarget(null);
      setReviewComment('');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not submit review.');
    } finally {
      setSavingReview(false);
    }
  };

  const nextVisit = upcomingBookings[0] || null;
  const visibleBookings = filterTab === 'upcoming' ? upcomingBookings : pastBookings;
  const firstName = (user?.name || 'Patient').split(' ')[0];

  return (
    <div className="cp-portal-page cp-dash-page">
      {/* Greeting Strip */}
      <section className="cp-dash-hero" aria-label="Patient welcome">
        <div className="cp-dash-hero__copy">
          <span className="cp-dash-hero__date">Your CarePulse Health Hub</span>
          <h1>Hello, {firstName}</h1>
          <p>Track upcoming doctor slots, clinic routes, follow-up check-up reminders, and PDF prescriptions.</p>
        </div>
        <div className="cp-dash-hero__actions">
          <Link to="/doctors" className="cp-btn cp-btn--primary cp-btn--sm">
            <Search size={15} aria-hidden="true" />
            <span>Find &amp; Book Doctor</span>
          </Link>
        </div>
      </section>

      {/* Active Follow-Up Check-Up Reminders (Highlighted automatically!) */}
      {!isLoading && activeFollowUps.length > 0 && (
        <section className="cp-followup-stack" aria-label="Follow-up check-up reminders">
          {activeFollowUps.map((fu) => (
            <div key={fu.id} className="cp-followup-banner" role="status">
              <div className="cp-followup-banner__icon" aria-hidden="true">
                <BellRing size={20} />
              </div>
              <div className="cp-followup-banner__body">
                <div className="cp-row-title-line">
                  <span className="cp-badge cp-badge--warning cp-mono">
                    <CalendarClock size={12} aria-hidden="true" /> {formatDaysBadge(fu.days_until)} · {fu.follow_up_date}
                  </span>
                  <strong>Follow-Up Check-Up with Dr. {fu.doctor_name}</strong>
                </div>
                <p>{fu.reason}</p>
                <small className="cp-muted">
                  {fu.clinic_name} ({fu.room_label}) · Previous visit: {fu.previous_visit_date}
                </small>
              </div>
              <div className="cp-followup-banner__actions">
                <Link to={`/book/${fu.doctor_id}`} className="cp-btn cp-btn--primary cp-btn--sm">
                  Book Follow-Up Slot
                </Link>
                <button
                  type="button"
                  className="cp-btn cp-btn--ghost cp-btn--sm"
                  onClick={() => dismissFollowUp(fu.id)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* 3 Simple Summary Cards */}
      <section className="cp-kpi-grid cp-kpi-grid--3" aria-label="Health summary">
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Upcoming Visits</span>
            <span className="cp-kpi-icon cp-kpi-icon--blue"><CalendarCheck size={17} /></span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : upcomingBookings.length}</p>
          <span className="cp-kpi-card__hint">
            {nextVisit ? `Next on ${nextVisit.appointment_date}` : 'No active visits booked'}
          </span>
        </div>

        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Follow-Up Reminders</span>
            <span className="cp-kpi-icon cp-kpi-icon--sky"><CalendarClock size={17} /></span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : activeFollowUps.length}</p>
          <span className="cp-kpi-card__hint">
            {activeFollowUps[0]
              ? `Next recall: ${activeFollowUps[0].follow_up_date}`
              : 'All check-ups up to date'}
          </span>
        </div>

        <Link to="/dashboard/prescriptions" className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Saved PDF Prescriptions</span>
            <span className="cp-kpi-icon cp-kpi-icon--emerald"><FileText size={17} /></span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : prescriptions.length}</p>
          <span className="cp-kpi-card__hint">Download or print anytime</span>
        </Link>
      </section>

      {/* Featured Next Visit Pass OR Quick Symptom Search */}
      {!isLoading && nextVisit ? (
        <section className="cp-spotlight-card" aria-label="Next upcoming appointment">
          <div className="cp-spotlight-card__head">
            <div className="cp-row-title-line">
              <span className="cp-spotlight-label">Next Appointment</span>
              <span className="cp-token-pill">
                <Ticket size={13} aria-hidden="true" /> Token #{nextVisit.token_number}
              </span>
              <span className="cp-mono cp-spotlight-code">{nextVisit.booking_code}</span>
            </div>
            <CountdownTimer
              targetISO={`${nextVisit.appointment_date}T${nextVisit.slot_start_time}:00`}
              endISO={`${nextVisit.appointment_date}T${nextVisit.slot_end_time}:00`}
              status={nextVisit.status}
            />
          </div>

          <div className="cp-spotlight-card__body">
            <div>
              <h2>Dr. {nextVisit.doctor_name}</h2>
              <p className="cp-spotlight-spec">
                {nextVisit.specialization} · {nextVisit.clinic_name} ({nextVisit.room_label})
              </p>
              <p className="cp-spotlight-meta">
                <Calendar size={14} aria-hidden="true" />
                <strong>{nextVisit.appointment_date}</strong>
                <span aria-hidden="true">·</span>
                <Clock size={14} aria-hidden="true" />
                <span className="cp-mono">{nextVisit.slot_label}</span>
              </p>
              <p className="cp-spotlight-meta">
                <MapPin size={14} aria-hidden="true" />
                <span>{nextVisit.clinic_address}</span>
              </p>
            </div>

            <div className="cp-spotlight-side">
              <div className="cp-spotlight-fee">
                <span>Paid Online</span>
                <strong className="cp-mono" style={{ color: 'var(--store)' }}>
                  ₹{nextVisit.booking_fee_paid}
                </strong>
                <span>Due at Clinic</span>
                <strong className="cp-mono">₹{nextVisit.due_at_clinic}</strong>
              </div>

              <div className="cp-spotlight-actions">
                {nextVisit.directions_url && (
                  <a
                    href={nextVisit.directions_url}
                    target="_blank"
                    rel="noreferrer"
                    className="cp-btn cp-btn--primary cp-btn--sm"
                  >
                    <Navigation size={14} aria-hidden="true" />
                    <span>Distance Route</span>
                  </a>
                )}
                {nextVisit.latitude && nextVisit.longitude && (
                  <button
                    type="button"
                    className="cp-btn cp-btn--secondary cp-btn--sm"
                    onClick={() =>
                      setExpandedMapId(expandedMapId === nextVisit.id ? null : nextVisit.id)
                    }
                  >
                    <MapIcon size={14} aria-hidden="true" />
                    <span>{expandedMapId === nextVisit.id ? 'Hide Map' : 'Map'}</span>
                  </button>
                )}
                {nextVisit.clinic_phone && (
                  <a
                    href={`tel:${nextVisit.clinic_phone.replace(/\s+/g, '')}`}
                    className="cp-btn cp-btn--secondary cp-btn--sm"
                  >
                    <Phone size={14} aria-hidden="true" />
                    <span>Call</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {expandedMapId === nextVisit.id && nextVisit.latitude && nextVisit.longitude && (
            <div className="cp-spotlight-map">
              <LocationMapPicker
                latitude={nextVisit.latitude}
                longitude={nextVisit.longitude}
                editable={false}
                height="220px"
                label={nextVisit.clinic_name}
              />
            </div>
          )}
        </section>
      ) : (
        !isLoading && (
          <section className="cp-quick-book-card" aria-label="Quick disease search">
            <div>
              <h2>Need to consult a doctor?</h2>
              <p>Tap a common symptom or disease to filter nearby doctors by time, distance, fee, and reviews.</p>
            </div>
            <div className="cp-symptom-chips">
              {QUICK_SYMPTOMS.map((term) => (
                <Link key={term} to={`/doctors?q=${encodeURIComponent(term)}`} className="cp-symptom-chip">
                  {term}
                </Link>
              ))}
            </div>
          </section>
        )
      )}

      {/* 2-Column Workspace: Appointments + Recent Prescriptions */}
      <section className="cp-dash-grid" aria-label="Appointments and prescriptions">
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>My Appointments</h2>
              <p className="cp-panel-sub">Directions, cancellation, and post-visit doctor ratings</p>
            </div>
            <div className="cp-filter-pills" role="group" aria-label="Filter appointments">
              <button
                type="button"
                className={`cp-filter-pill ${filterTab === 'upcoming' ? 'cp-filter-pill--active' : ''}`}
                aria-pressed={filterTab === 'upcoming'}
                onClick={() => setFilterTab('upcoming')}
              >
                Upcoming ({upcomingBookings.length})
              </button>
              <button
                type="button"
                className={`cp-filter-pill ${filterTab === 'past' ? 'cp-filter-pill--active' : ''}`}
                aria-pressed={filterTab === 'past'}
                onClick={() => setFilterTab('past')}
              >
                Past ({pastBookings.length})
              </button>
            </div>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading appointments…</p>
          ) : visibleBookings.length === 0 ? (
            <div className="cp-dash-empty">
              <Calendar size={26} aria-hidden="true" />
              <p>
                {filterTab === 'upcoming'
                  ? 'No upcoming appointments booked.'
                  : 'No past consultations yet.'}
              </p>
              {filterTab === 'upcoming' && (
                <Link to="/doctors" className="cp-btn cp-btn--primary cp-btn--sm">
                  Find Doctors
                </Link>
              )}
            </div>
          ) : (
            <ul className="cp-clean-list">
              {visibleBookings.map((b) => (
                <li key={b.id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <div className="cp-row-title-line">
                      <span className="cp-token-mini">#{b.token_number}</span>
                      <strong>Dr. {b.doctor_name}</strong>
                      <span className={`cp-badge cp-badge--${STATUS_TONE[b.status] || 'info'}`}>
                        {b.status.replace('_', ' ')}
                      </span>
                    </div>
                    <span>
                      {b.specialization} · {b.clinic_name} ({b.room_label})
                    </span>
                    <small className="cp-mono">
                      {b.appointment_date} · {b.slot_label} · Paid ₹{b.booking_fee_paid} / Due ₹{b.due_at_clinic}
                    </small>
                  </div>

                  <div className="cp-clean-list__actions">
                    {b.directions_url && b.status !== 'cancelled' && (
                      <a
                        href={b.directions_url}
                        target="_blank"
                        rel="noreferrer"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                      >
                        <Navigation size={13} aria-hidden="true" />
                        <span>Route</span>
                      </a>
                    )}
                    {b.status === 'completed' && (
                      <button
                        type="button"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                        onClick={() => {
                          setReviewTarget(b);
                          setRatingVal(b.my_rating || 5);
                          setReviewComment(b.my_review || '');
                        }}
                      >
                        <Star size={13} fill={b.my_rating ? 'currentColor' : 'none'} aria-hidden="true" />
                        <span>{b.my_rating ? `Rated ${b.my_rating}★` : 'Rate Doctor'}</span>
                      </button>
                    )}
                    {b.rx_number && (
                      <Link to="/dashboard/prescriptions" className="cp-btn cp-btn--store cp-btn--sm">
                        <FileText size={13} aria-hidden="true" />
                        <span>PDF Rx</span>
                      </Link>
                    )}
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        className="cp-icon-btn cp-icon-btn--danger"
                        onClick={() => setCancelTarget(b)}
                        aria-label={`Cancel ${b.booking_code}`}
                        title="Cancel booking"
                      >
                        <XCircle size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Prescriptions */}
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Recent Prescriptions</h2>
              <p className="cp-panel-sub">Download your PDF reports anytime</p>
            </div>
            <Link to="/dashboard/prescriptions" className="cp-link-btn">
              <span>All Rx</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {prescriptions.length > 0 ? (
            <ul className="cp-clean-list">
              {prescriptions.slice(0, 4).map((rx) => (
                <li key={rx.id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <strong>Dr. {rx.doctor_snapshot?.name}</strong>
                    <span>{rx.diagnosis}</span>
                    <small className="cp-mono">
                      {rx.clinic_snapshot?.name} · {rx.rx_number}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="cp-btn cp-btn--secondary cp-btn--sm"
                    onClick={() => downloadPrescriptionPdf(rx)}
                  >
                    <FileDown size={14} aria-hidden="true" />
                    <span>PDF</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cp-dash-empty">
              <FileText size={26} aria-hidden="true" />
              <p>No prescriptions yet.</p>
              <span>Prescriptions issued by your clinic appear right here.</span>
            </div>
          )}
        </div>
      </section>

      {/* Cancel Dialog */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Appointment"
        message={
          cancelTarget
            ? `Cancel your slot (${cancelTarget.booking_code}) with Dr. ${cancelTarget.doctor_name} at ${cancelTarget.clinic_name}?`
            : ''
        }
        confirmLabel="Yes, Cancel"
        isBusy={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />

      {/* Rate Doctor Review Dialog */}
      <dialog
        ref={reviewDialogRef}
        className="cp-dialog"
        onCancel={(e) => {
          e.preventDefault();
          setReviewTarget(null);
        }}
      >
        <div className="cp-dialog__body">
          <div className="cp-dialog__header">
            <div>
              <h2 className="cp-dialog__title" style={{ fontSize: '20px' }}>
                Rate Your Consultation
              </h2>
              {reviewTarget && (
                <p className="cp-muted" style={{ margin: 0, fontSize: '13.5px' }}>
                  Dr. {reviewTarget.doctor_name} · {reviewTarget.clinic_name}
                </p>
              )}
            </div>
            <button type="button" className="cp-icon-btn" onClick={() => setReviewTarget(null)} aria-label="Close">
              <X size={17} aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={submitReview} style={{ display: 'grid', gap: '14px', marginTop: '14px' }}>
            <div>
              <span style={{ display: 'block', fontSize: '13.5px', fontWeight: 600, marginBottom: '8px' }}>
                Your Rating
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={`cp-chip ${ratingVal >= star ? 'cp-chip--active' : ''}`}
                    onClick={() => setRatingVal(star)}
                    aria-label={`${star} stars`}
                  >
                    <Star size={14} fill={ratingVal >= star ? 'currentColor' : 'none'} aria-hidden="true" /> {star}
                  </button>
                ))}
              </div>
            </div>

            <div className="cp-field">
              <label htmlFor="rev-txt">Share your experience (helps other patients)</label>
              <textarea
                id="rev-txt"
                rows={3}
                placeholder="How was the doctor's explanation, clinic cleanliness, and waiting time?"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={() => setReviewTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="cp-btn cp-btn--primary cp-btn--sm" disabled={savingReview}>
                {savingReview ? 'Saving…' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
